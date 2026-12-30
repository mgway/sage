import {GraphQLError} from 'graphql';
import {ulid} from 'ulid';
import type {PhotoType, RecipeType} from './dynamoTable.js';
import {activeOnly, activeOrNull, cleanName, nowIso, photoThumbnailUrlFromOriginalUrl} from './graphql/helpers.js';
import {
    copyObject,
    getMediaUploadConfig,
    imageExtensionForContentType,
    objectKeyFromPublicUrl,
    originalExists,
    photoExtensionFromKey,
    presignPutOriginal,
    recipePhotoOriginalKey,
    recipePhotoThumbKey,
    requireMediaUploadConfig,
    tagPhotoRemoved,
    urlsForPhotoKey,
} from './photoMedia.js';
import {normalizeOriginalFileName} from './photoFileName.js';
import {coverPhotoFrom, IMPORT_PHOTO_TAG} from './recipeCover.js';
import {startRecipeImportJob} from './recipeImportStart.js';
import {validateImportUrl} from './recipeImportUrl.js';
import {normalizeQuantity, normalizeUnit, type Unit} from './units.js';
import {Photos, Recipes} from './dynamoTable.js';

const MAX_IMPORT_PHOTOS = 8;
const MAX_COLLECTION_PHOTOS = 50;

export type IngredientWrite = {
    id?: string | null;
    quantity?: string | null;
    unit?: string | null;
    name: string;
    note?: string | null;
    section?: boolean | null;
};

export type StepWrite = {
    id?: string | null;
    text: string;
};

export type RecipeWrite = {
    title: string;
    servings?: number | null;
    prepMinutes?: number | null;
    cookMinutes?: number | null;
    notes?: string | null;
    source?: string | null;
    tags?: string[] | null;
    ingredients?: IngredientWrite[] | null;
    steps?: StepWrite[] | null;
    draft?: boolean | null;
};

export async function createRecipe(spaceId: string, input: RecipeWrite): Promise<RecipeType> {
    const timestamp = nowIso();
    const normalized = normalizeRecipeWrite(input);
    return Recipes.create({
        id: ulid(),
        spaceId,
        title: normalized.title,
        servings: normalized.servings,
        prepMinutes: normalized.prepMinutes,
        cookMinutes: normalized.cookMinutes,
        notes: normalized.notes,
        source: normalized.source,
        tags: normalized.tags,
        ingredients: normalized.ingredients,
        steps: normalized.steps,
        draft: input.draft ?? false,
        createdAt: timestamp,
        modifiedAt: timestamp,
    } as never);
}

export async function modifyRecipe(spaceId: string, id: string, input: RecipeWrite): Promise<RecipeType> {
    await requireRecipe(spaceId, id);
    const timestamp = nowIso();
    const normalized = normalizeRecipeWrite(input);
    const updated = await Recipes.update({
        spaceId,
        id,
        title: normalized.title,
        servings: normalized.servings,
        prepMinutes: normalized.prepMinutes,
        cookMinutes: normalized.cookMinutes,
        notes: normalized.notes,
        source: normalized.source,
        tags: normalized.tags,
        ingredients: normalized.ingredients,
        steps: normalized.steps,
        ...(input.draft == null ? {} : {draft: input.draft}),
        modifiedAt: timestamp,
    } as never, {partial: false});
    if (!updated) {
        throw new GraphQLError('Recipe not found');
    }
    return updated;
}

export async function shareRecipe(spaceId: string, id: string): Promise<RecipeType> {
    const recipe = await requireRecipe(spaceId, id);
    if (recipe.draft) {
        throw new GraphQLError('Draft recipes cannot be shared');
    }
    if (recipe.shareToken) {
        return recipe;
    }
    const shareToken = ulid();
    await Recipes.update({
        spaceId,
        id,
        shareToken,
        modifiedAt: nowIso(),
    });
    const updated = await requireRecipe(spaceId, id);
    if (updated.shareToken !== shareToken) {
        throw new GraphQLError('Could not share the recipe');
    }
    return updated;
}

export async function sharedRecipe(token: string): Promise<RecipeType | null> {
    const trimmed = token.trim();
    if (!trimmed) {
        return null;
    }
    const matches = await Recipes.find({gs3pk: `SHARE#${trimmed}`}, {index: 'gs3'});
    const recipe = matches.map((entry) => activeOrNull(entry)).find((entry) => entry && !entry.draft && entry.shareToken === trimmed);
    return recipe ?? null;
}

export async function copySharedRecipe(token: string, spaceId: string): Promise<RecipeType> {
    const source = await sharedRecipe(token);
    if (!source) {
        throw new GraphQLError('Shared recipe not found');
    }
    const copied = await createRecipe(spaceId, {
        title: source.title ?? 'Untitled recipe',
        servings: source.servings ?? null,
        prepMinutes: source.prepMinutes ?? null,
        cookMinutes: source.cookMinutes ?? null,
        notes: source.notes ?? null,
        source: source.source ?? null,
        tags: source.tags ?? [],
        ingredients: (source.ingredients ?? []).map((ingredient) => ({
            quantity: ingredient.quantity ?? null,
            unit: ingredient.unit ?? null,
            name: ingredient.name ?? '',
            note: ingredient.note ?? null,
            section: Boolean(ingredient.section),
        })),
        steps: (source.steps ?? []).map((step) => ({text: step.text ?? ''})),
        draft: false,
    });
    await copyRecipePhotos(source.spaceId, source.id, spaceId, copied.id);
    return (await Recipes.get({spaceId, id: copied.id})) ?? copied;
}

export async function deleteRecipe(spaceId: string, id: string): Promise<boolean> {
    const recipe = await requireRecipe(spaceId, id);
    const timestamp = nowIso();
    await Recipes.update({spaceId, id, deletedAt: timestamp, modifiedAt: timestamp});
    const photos = activeOnly(await Photos.find({spaceId, recipeId: id}));
    for (const photo of photos) {
        await Photos.update({spaceId, recipeId: id, id: photo.id, deletedAt: timestamp, modifiedAt: timestamp});
        if (photo.url) {
            await markPhotoRemoved(spaceId, id, photo.id, photo.url);
        }
    }
    return Boolean(recipe);
}

export async function prepareRecipeImport(
    spaceId: string,
    files: {contentType: string; fileName?: string | null}[],
): Promise<{recipe: RecipeType; uploads: {photoId: string; uploadUrl: string; contentType: string}[]}> {
    if (files.length < 1 || files.length > MAX_IMPORT_PHOTOS) {
        throw new GraphQLError(`Choose between 1 and ${MAX_IMPORT_PHOTOS} photos`);
    }
    const media = requireMediaUploadConfig();
    const timestamp = nowIso();
    const recipe = await Recipes.create({
        id: ulid(),
        spaceId,
        title: 'Untitled recipe',
        tags: [],
        ingredients: [],
        steps: [],
        draft: true,
        importStatus: 'PENDING',
        createdAt: timestamp,
        modifiedAt: timestamp,
    });
    const uploads = [];
    for (let position = 0; position < files.length; position += 1) {
        const file = files[position];
        if (!file) {
            continue;
        }
        const contentType = file.contentType.trim().toLowerCase();
        const ext = imageExtensionForContentType(contentType);
        if (!ext) {
            throw new GraphQLError('Photos must be jpeg, png, or webp');
        }
        const photoId = ulid();
        const key = recipePhotoOriginalKey(spaceId, recipe.id, photoId, ext);
        const urls = urlsForPhotoKey(media.publicBaseUrl, key);
        const fileName = normalizeOriginalFileName(file.fileName);
        await Photos.create({
            id: photoId,
            spaceId,
            recipeId: recipe.id,
            url: urls.originalUrl,
            position,
            tags: [IMPORT_PHOTO_TAG],
            ...(fileName ? {fileName} : {}),
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
        uploads.push({
            photoId,
            uploadUrl: await presignPutOriginal(media.bucket, key, contentType),
            contentType,
        });
    }
    await syncRecipeCover(spaceId, recipe.id);
    const stored = await Recipes.get({spaceId, id: recipe.id});
    return {recipe: stored ?? recipe, uploads};
}

export async function startRecipeImport(spaceId: string, recipeId: string): Promise<RecipeType> {
    const recipe = await requireRecipe(spaceId, recipeId);
    if (recipe.importStatus !== 'PENDING' && recipe.importStatus !== 'FAILED') {
        throw new GraphQLError('This recipe is not waiting to be read');
    }
    const photos = activeOnly(await Photos.find({spaceId, recipeId}));
    if (photos.length === 0) {
        throw new GraphQLError('Add a photo before reading the recipe');
    }
    const updated = await Recipes.update({
        spaceId,
        id: recipeId,
        importStatus: 'RUNNING',
        importError: null,
        modifiedAt: nowIso(),
    });
    try {
        await startRecipeImportJob(spaceId, recipeId);
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not start recipe import';
        await Recipes.update({
            spaceId,
            id: recipeId,
            importStatus: 'FAILED',
            importError: message.slice(0, 500),
            modifiedAt: nowIso(),
        });
        throw new GraphQLError(message);
    }
    return updated ?? recipe;
}

export async function importRecipeFromUrl(spaceId: string, url: string): Promise<RecipeType> {
    let normalizedUrl: string;
    try {
        normalizedUrl = validateImportUrl(url);
    } catch (error) {
        throw new GraphQLError(error instanceof Error ? error.message : 'Enter a valid recipe URL');
    }
    const timestamp = nowIso();
    const recipe = await Recipes.create({
        id: ulid(),
        spaceId,
        title: 'Untitled recipe',
        source: normalizedUrl,
        importUrl: normalizedUrl,
        tags: [],
        ingredients: [],
        steps: [],
        draft: true,
        importStatus: 'RUNNING',
        createdAt: timestamp,
        modifiedAt: timestamp,
    });
    try {
        await startRecipeImportJob(spaceId, recipe.id);
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not start recipe import';
        await Recipes.update({
            spaceId,
            id: recipe.id,
            importStatus: 'FAILED',
            importError: message.slice(0, 500),
            modifiedAt: nowIso(),
        });
        throw new GraphQLError(message);
    }
    return recipe;
}

export async function prepareRecipeCollectionImport(
    spaceId: string,
    files: {contentType: string; fileName?: string | null}[],
): Promise<{
    recipes: RecipeType[];
    uploads: {recipeId: string; photoId: string; uploadUrl: string; contentType: string}[];
}> {
    if (files.length < 1 || files.length > MAX_COLLECTION_PHOTOS) {
        throw new GraphQLError(`Choose between 1 and ${MAX_COLLECTION_PHOTOS} photos`);
    }
    const media = requireMediaUploadConfig();
    const timestamp = nowIso();
    const recipes: RecipeType[] = [];
    const uploads: {recipeId: string; photoId: string; uploadUrl: string; contentType: string}[] = [];
    for (const file of files) {
        const contentType = file.contentType.trim().toLowerCase();
        const ext = imageExtensionForContentType(contentType);
        if (!ext) {
            throw new GraphQLError('Photos must be jpeg, png, or webp');
        }
        const recipe = await Recipes.create({
            id: ulid(),
            spaceId,
            title: 'Untitled recipe',
            tags: [],
            ingredients: [],
            steps: [],
            draft: true,
            importStatus: 'PENDING',
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
        const photoId = ulid();
        const key = recipePhotoOriginalKey(spaceId, recipe.id, photoId, ext);
        const urls = urlsForPhotoKey(media.publicBaseUrl, key);
        const fileName = normalizeOriginalFileName(file.fileName);
        await Photos.create({
            id: photoId,
            spaceId,
            recipeId: recipe.id,
            url: urls.originalUrl,
            position: 0,
            tags: [IMPORT_PHOTO_TAG],
            ...(fileName ? {fileName} : {}),
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
        await syncRecipeCover(spaceId, recipe.id);
        const stored = await Recipes.get({spaceId, id: recipe.id});
        recipes.push(stored ?? recipe);
        uploads.push({
            recipeId: recipe.id,
            photoId,
            uploadUrl: await presignPutOriginal(media.bucket, key, contentType),
            contentType,
        });
    }
    return {recipes, uploads};
}

export async function startRecipeCollectionImport(
    spaceId: string,
    recipeIds: string[],
): Promise<{queued: number; failed: {recipeId: string; message: string}[]}> {
    if (recipeIds.length < 1 || recipeIds.length > MAX_COLLECTION_PHOTOS) {
        throw new GraphQLError(`Choose between 1 and ${MAX_COLLECTION_PHOTOS} recipes`);
    }
    if (new Set(recipeIds).size !== recipeIds.length) {
        throw new GraphQLError('Each recipe can only appear once');
    }
    let queued = 0;
    const failed: {recipeId: string; message: string}[] = [];
    for (const recipeId of recipeIds) {
        try {
            const recipe = activeOrNull(await Recipes.get({spaceId, id: recipeId}));
            if (!recipe) {
                throw new Error('Recipe not found');
            }
            if (recipe.importStatus !== 'PENDING' && recipe.importStatus !== 'FAILED') {
                throw new Error('This recipe is not waiting to be read');
            }
            const photos = activeOnly(await Photos.find({spaceId, recipeId}));
            if (photos.length === 0) {
                throw new Error('Add a photo before reading the recipe');
            }
            await Recipes.update({
                spaceId,
                id: recipeId,
                importStatus: 'RUNNING',
                importError: null,
                modifiedAt: nowIso(),
            });
            try {
                await startRecipeImportJob(spaceId, recipeId);
                queued += 1;
            } catch (error) {
                const message = error instanceof Error ? error.message : 'Could not start recipe import';
                await Recipes.update({
                    spaceId,
                    id: recipeId,
                    importStatus: 'FAILED',
                    importError: message.slice(0, 500),
                    modifiedAt: nowIso(),
                });
                failed.push({recipeId, message});
            }
        } catch (error) {
            failed.push({
                recipeId,
                message: error instanceof Error ? error.message : 'Could not start recipe import',
            });
        }
    }
    return {queued, failed};
}

export async function requestRecipePhotoUpload(
    spaceId: string,
    recipeId: string,
    contentType: string,
): Promise<{photoId: string; uploadUrl: string; contentType: string}> {
    await requireRecipe(spaceId, recipeId);
    const normalizedType = contentType.trim().toLowerCase();
    const ext = imageExtensionForContentType(normalizedType);
    if (!ext) {
        throw new GraphQLError('Photos must be jpeg, png, or webp');
    }
    const media = requireMediaUploadConfig();
    const photoId = ulid();
    const key = recipePhotoOriginalKey(spaceId, recipeId, photoId, ext);
    return {
        photoId,
        uploadUrl: await presignPutOriginal(media.bucket, key, normalizedType),
        contentType: normalizedType,
    };
}

export async function confirmRecipePhotoUpload(
    spaceId: string,
    recipeId: string,
    photoId: string,
    contentType: string,
): Promise<PhotoType> {
    await requireRecipe(spaceId, recipeId);
    const normalizedType = contentType.trim().toLowerCase();
    const ext = imageExtensionForContentType(normalizedType);
    if (!ext) {
        throw new GraphQLError('Photos must be jpeg, png, or webp');
    }
    const media = requireMediaUploadConfig();
    const key = recipePhotoOriginalKey(spaceId, recipeId, photoId, ext);
    if (!(await originalExists(media.bucket, key))) {
        throw new GraphQLError('Upload was not found. Try adding the photo again.');
    }
    const urls = urlsForPhotoKey(media.publicBaseUrl, key);
    const existing = activeOnly(await Photos.find({spaceId, recipeId}));
    const position = existing.reduce((max, photo) => Math.max(max, photo.position ?? 0), -1) + 1;
    const timestamp = nowIso();
    const prior = await Photos.get({spaceId, recipeId, id: photoId});
    const photo = prior
        ? await Photos.update({
            spaceId,
            recipeId,
            id: photoId,
            url: urls.originalUrl,
            position: prior.position ?? position,
            deletedAt: null,
            modifiedAt: timestamp,
        })
        : await Photos.create({
            id: photoId,
            spaceId,
            recipeId,
            url: urls.originalUrl,
            position,
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
    await syncRecipeCover(spaceId, recipeId);
    if (!photo) {
        throw new GraphQLError('Could not save the photo');
    }
    return photo;
}

export async function removeRecipePhoto(spaceId: string, recipeId: string, photoId: string): Promise<boolean> {
    await requireRecipe(spaceId, recipeId);
    const photo = activeOrNull(await Photos.get({spaceId, recipeId, id: photoId}));
    if (!photo) {
        return false;
    }
    const timestamp = nowIso();
    await Photos.update({spaceId, recipeId, id: photoId, deletedAt: timestamp, modifiedAt: timestamp});
    if (photo.url) {
        await markPhotoRemoved(spaceId, recipeId, photoId, photo.url);
    }
    await syncRecipeCover(spaceId, recipeId);
    return true;
}

export async function reorderRecipePhotos(spaceId: string, recipeId: string, photoIds: string[]): Promise<RecipeType> {
    const recipe = await requireRecipe(spaceId, recipeId);
    const photos = activeOnly(await Photos.find({spaceId, recipeId}));
    assertSameIds(photoIds, photos.map((photo) => photo.id), 'photo');
    const timestamp = nowIso();
    for (let position = 0; position < photoIds.length; position += 1) {
        await Photos.update({spaceId, recipeId, id: photoIds[position], position, modifiedAt: timestamp});
    }
    await syncRecipeCover(spaceId, recipeId);
    return (await Recipes.get({spaceId, id: recipeId})) ?? recipe;
}

export async function syncRecipeCover(spaceId: string, recipeId: string): Promise<void> {
    const photos = activeOnly(await Photos.find({spaceId, recipeId}));
    const cover = coverPhotoFrom(photos)?.url ?? null;
    await Recipes.update({
        spaceId,
        id: recipeId,
        coverPhotoUrl: cover,
        coverThumbnailUrl: cover ? photoThumbnailUrlFromOriginalUrl(cover) : null,
        modifiedAt: nowIso(),
    });
}

async function copyRecipePhotos(
    sourceSpaceId: string,
    sourceRecipeId: string,
    destinationSpaceId: string,
    destinationRecipeId: string,
): Promise<void> {
    const media = getMediaUploadConfig();
    if (!media) {
        return;
    }
    const photos = activeOnly(await Photos.find({spaceId: sourceSpaceId, recipeId: sourceRecipeId}))
        .sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
    const timestamp = nowIso();
    for (const photo of photos) {
        if (!photo.url) {
            continue;
        }
        const sourceKey = objectKeyFromPublicUrl(media.publicBaseUrl, photo.url);
        if (!sourceKey) {
            continue;
        }
        const photoId = ulid();
        const ext = photoExtensionFromKey(sourceKey);
        const destinationKey = recipePhotoOriginalKey(destinationSpaceId, destinationRecipeId, photoId, ext);
        const copied = await copyObject(media.bucket, sourceKey, destinationKey);
        if (!copied) {
            continue;
        }
        const sourceThumbKey = recipePhotoThumbKey(sourceSpaceId, sourceRecipeId, photo.id);
        await copyObject(media.bucket, sourceThumbKey, recipePhotoThumbKey(destinationSpaceId, destinationRecipeId, photoId));
        const urls = urlsForPhotoKey(media.publicBaseUrl, destinationKey);
        await Photos.create({
            id: photoId,
            spaceId: destinationSpaceId,
            recipeId: destinationRecipeId,
            url: urls.originalUrl,
            position: photo.position ?? 0,
            tags: photo.tags ?? [],
            ...(photo.fileName ? {fileName: photo.fileName} : {}),
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
    }
    await syncRecipeCover(destinationSpaceId, destinationRecipeId);
}

async function requireRecipe(spaceId: string, id: string): Promise<RecipeType> {
    const recipe = activeOrNull(await Recipes.get({spaceId, id}));
    if (!recipe) {
        throw new GraphQLError('Recipe not found');
    }
    return recipe;
}

async function markPhotoRemoved(spaceId: string, recipeId: string, photoId: string, photoUrl: string): Promise<void> {
    const media = getMediaUploadConfig();
    if (!media) {
        return;
    }
    await tagPhotoRemoved(media.bucket, spaceId, recipeId, photoId, photoUrl);
}

function normalizeRecipeWrite(input: RecipeWrite) {
    const title = cleanName(input.title, 'Title');
    return {
        title,
        servings: optionalMinutes(input.servings, 'Servings'),
        prepMinutes: optionalMinutes(input.prepMinutes, 'Prep time'),
        cookMinutes: optionalMinutes(input.cookMinutes, 'Cook time'),
        notes: optionalText(input.notes),
        source: optionalText(input.source),
        tags: normalizeTags(input.tags ?? []),
        ingredients: normalizeIngredients(input.ingredients ?? []),
        steps: normalizeSteps(input.steps ?? []),
    };
}

function optionalMinutes(value: number | null | undefined, label: string): number | null {
    if (value == null) {
        return null;
    }
    if (!Number.isInteger(value) || value <= 0) {
        throw new GraphQLError(`${label} must be a positive whole number`);
    }
    return value;
}

function optionalText(value: string | null | undefined): string | null {
    if (value == null) {
        return null;
    }
    const trimmed = value.trim();
    return trimmed || null;
}

function normalizeTags(tags: string[]): string[] {
    const result: string[] = [];
    const seen = new Set<string>();
    for (const tag of tags) {
        const trimmed = tag.trim().replace(/\s+/g, ' ').toLowerCase();
        if (!trimmed || seen.has(trimmed)) {
            continue;
        }
        seen.add(trimmed);
        result.push(trimmed);
    }
    return result;
}

function normalizeIngredients(ingredients: IngredientWrite[]) {
    return ingredients.map((ingredient, position) => {
        const name = cleanName(ingredient.name, ingredient.section ? 'Section name' : 'Ingredient name');
        if (ingredient.section) {
            return {
                id: ingredient.id?.trim() || ulid(),
                quantity: null,
                unit: null,
                name,
                note: null,
                position,
                section: true,
            };
        }
        let quantity: string | null = null;
        let unit: Unit | null = null;
        try {
            quantity = normalizeQuantity(ingredient.quantity);
            unit = normalizeUnit(ingredient.unit);
        } catch (error) {
            throw new GraphQLError(error instanceof Error ? error.message : 'Invalid ingredient');
        }
        return {
            id: ingredient.id?.trim() || ulid(),
            quantity,
            unit,
            name,
            note: optionalText(ingredient.note),
            position,
            section: false,
        };
    });
}

function normalizeSteps(steps: StepWrite[]) {
    const result = [];
    for (const step of steps) {
        const text = optionalText(step.text);
        if (!text) {
            continue;
        }
        result.push({
            id: step.id?.trim() || ulid(),
            text,
            position: result.length,
        });
    }
    return result;
}

function assertSameIds(requested: string[], existing: string[], label: string): void {
    if (new Set(requested).size !== requested.length) {
        throw new GraphQLError(`Each ${label} can only appear once`);
    }
    if (requested.length !== existing.length || existing.some((id) => !requested.includes(id))) {
        throw new GraphQLError(`Reorder must include every ${label}`);
    }
}
