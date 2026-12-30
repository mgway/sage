import {GetObjectCommand} from '@aws-sdk/client-s3';
import {BedrockRuntimeClient, ConverseCommand} from '@aws-sdk/client-bedrock-runtime';
import {ulid} from 'ulid';
import sharp from 'sharp';
import {Photos, Recipes} from './dynamoTable.js';
import {nowIso} from './graphql/helpers.js';
import {getS3Client, requireMediaUploadConfig} from './photoMedia.js';
import {comparePhotosByFileName} from './photoFileName.js';
import {extractJsonObject, mapExtractedRecipe} from './recipeImportParse.js';
import {fetchRecipePage} from './recipeImportUrl.js';

const bedrock = new BedrockRuntimeClient({});
const SCHEMA_INSTRUCTIONS = `Return only JSON with this shape:
{
  "title": string,
  "servings": number | null,
  "prepMinutes": number | null,
  "cookMinutes": number | null,
  "notes": string | null,
  "source": string | null,
  "tags": string[],
  "ingredients": [{"quantity": string | null, "unit": string | null, "name": string, "note": string | null}],
  "steps": string[]
}
Units must be one of TSP, TBSP, CUP, PT, QT, GAL, FL_OZ, ML, L, OZ, LB, G, KG, PINCH, DASH, CLOVE, CAN, BUNCH, SLICE, PIECE, PACKAGE, or null.
quantity is one number as a string, such as "0.5" or "2". If the amount is a range, "to taste", or not a number, set quantity to null and keep the original wording in note.
Write fractions with digits and a slash, such as "1/2" or "1 1/2". Do not use fraction characters such as "½" or "¾" in any field.
The ingredient name does not include the preparation. Put words such as "diced" in note.
tags suggest the kind of dish. Include at most one cuisine and one course, inferred from the food even when not explicitly stated. Cuisine is a short lowercase name such as italian, american, mediterranean, mexican, french, indian, chinese, japanese, thai, greek, middle eastern, korean, or vietnamese. Course is one of main, appetizer, side, dessert, salad, soup, breakfast, snack, or drink. Omit a tag when you cannot tell. Do not add other labels such as weeknight or easy.`;

const PHOTO_PROMPT = `Extract one recipe from these photos of a recipe card or article.
${SCHEMA_INSTRUCTIONS}
Use only what is visible in the photos for the title, ingredients, steps, times, and notes.`;

const URL_PROMPT = `Extract one recipe from this web page content (which may include JSON-LD structured data and cleaned page text).
${SCHEMA_INSTRUCTIONS}
Ignore navigation, ads, comments, author bios, and unrelated stories. Set source to the page URL unless a clearer original publication or source is explicitly credited. Use only what is on the page for the title, ingredients, steps, times, and notes.`;

export async function runRecipeImport(spaceId: string, recipeId: string): Promise<void> {
    const existing = await Recipes.get({spaceId, id: recipeId});
    if (!existing || existing.deletedAt) {
        return;
    }
    const timestamp = nowIso();
    try {
        await Recipes.update({spaceId, id: recipeId, importStatus: 'RUNNING', modifiedAt: timestamp});
        const modelId = process.env.BEDROCK_MODEL_ID?.trim();
        if (!modelId) {
            throw new Error('BEDROCK_MODEL_ID is not set');
        }
        const importUrl = typeof existing.importUrl === 'string' && existing.importUrl.trim()
            ? existing.importUrl.trim()
            : null;
        const content = importUrl
            ? [
                {text: URL_PROMPT},
                {text: await fetchRecipePage(importUrl)},
            ]
            : await loadPhotoMessageContent(spaceId, recipeId);
        const response = await bedrock.send(new ConverseCommand({
            modelId,
            messages: [{
                role: 'user',
                content,
            }],
            inferenceConfig: {temperature: 0, maxTokens: 4096},
        }));
        const text = (response.output?.message?.content ?? [])
            .map((block) => ('text' in block ? block.text : ''))
            .filter(Boolean)
            .join('\n');
        const parsed = mapExtractedRecipe(extractJsonObject(text));
        await Recipes.update({
            spaceId,
            id: recipeId,
            title: parsed.title,
            servings: parsed.servings,
            prepMinutes: parsed.prepMinutes,
            cookMinutes: parsed.cookMinutes,
            notes: parsed.notes,
            source: parsed.source || importUrl,
            tags: parsed.tags,
            ingredients: parsed.ingredients.map((ingredient, position) => ({
                id: ulid(),
                quantity: ingredient.quantity,
                unit: ingredient.unit,
                name: ingredient.name,
                note: ingredient.note,
                position,
                section: false,
            })),
            steps: parsed.steps.map((step, position) => ({
                id: ulid(),
                text: step,
                position,
            })),
            draft: true,
            importStatus: 'SUCCEEDED',
            importError: null,
            modifiedAt: nowIso(),
        } as never, {partial: false});
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not read the recipe';
        console.error('runRecipeImport failed', {spaceId, recipeId, message});
        await Recipes.update({
            spaceId,
            id: recipeId,
            importStatus: 'FAILED',
            importError: message.slice(0, 500),
            modifiedAt: nowIso(),
        });
    }
}

async function loadPhotoMessageContent(spaceId: string, recipeId: string) {
    const images = await loadJpegImages(spaceId, recipeId);
    if (images.length === 0) {
        throw new Error('No photos were uploaded for this recipe');
    }
    return [
        {text: PHOTO_PROMPT},
        ...images.map((bytes) => ({
            image: {
                format: 'jpeg' as const,
                source: {bytes},
            },
        })),
    ];
}

async function loadJpegImages(spaceId: string, recipeId: string): Promise<Uint8Array[]> {
    const config = requireMediaUploadConfig();
    const photos = (await Photos.find({spaceId, recipeId}))
        .filter((photo) => !photo.deletedAt && photo.url)
        .sort(comparePhotosByFileName);
    const images: Uint8Array[] = [];
    for (const photo of photos) {
        const key = objectKeyFromUrl(photo.url as string);
        const object = await getS3Client().send(new GetObjectCommand({Bucket: config.bucket, Key: key}));
        if (!object.Body) {
            continue;
        }
        const bytes = await object.Body.transformToByteArray();
        images.push(await toBedrockJpeg(bytes));
    }
    return images;
}

async function toBedrockJpeg(bytes: Uint8Array): Promise<Uint8Array> {
    const source = Buffer.from(bytes);
    let jpeg = await sharp(source)
        .rotate()
        .resize(2000, 2000, {fit: 'inside', withoutEnlargement: true})
        .jpeg({quality: 85})
        .toBuffer();
    if (jpeg.length > 4_500_000) {
        jpeg = await sharp(jpeg)
            .resize(1600, 1600, {fit: 'inside', withoutEnlargement: true})
            .jpeg({quality: 60})
            .toBuffer();
    }
    if (jpeg.length > 4_500_000) {
        throw new Error('A photo is too large to read');
    }
    return new Uint8Array(jpeg);
}

function objectKeyFromUrl(url: string): string {
    const path = new URL(url).pathname.replace(/^\/+/, '');
    if (!path) {
        throw new Error('Photo URL is missing an object key');
    }
    return decodeURIComponent(path);
}
