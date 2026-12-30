import {GraphQLError} from 'graphql';
import {addBasicIngredient, removeBasicIngredient} from '../basicIngredients.js';
import {
    addRecipeToMenu as saveRecipeOnMenu,
    clearMenu as clearSpaceMenu,
    markMenuRecipesGroceryAdded,
    removeRecipeFromMenu as dropRecipeFromMenu,
} from '../menu.js';
import {
    addGroceryItems,
    clearCheckedGroceryItems,
    createGroceryList,
    deleteGroceryItem,
    deleteGroceryList,
    modifyGroceryItem,
    renameGroceryList,
    reorderGroceryItems,
} from '../groceryService.js';
import {
    confirmRecipePhotoUpload,
    copySharedRecipe,
    createRecipe,
    deleteRecipe,
    shareRecipe,
    importRecipeFromUrl,
    modifyRecipe,
    prepareRecipeCollectionImport,
    prepareRecipeImport,
    removeRecipePhoto,
    reorderRecipePhotos,
    requestRecipePhotoUpload,
    startRecipeCollectionImport,
    startRecipeImport,
    type RecipeWrite,
} from '../recipeService.js';
import {modifyCurrentUser} from '../userService.js';
import {
    createSpace,
    deleteSpace,
    inviteSpaceMember,
    modifySpace,
    removeSpaceMember,
    revokeSpaceInvite,
} from '../spaceService.js';
import type {GraphQLContext} from './context.js';
import {requireSpaceMember, requireSpaceOwner} from './spaceAccess.js';

type SpaceId = {spaceId: string};

function userId(context: GraphQLContext): string {
    if (!context.user.id) {
        throw new GraphQLError('Authentication required');
    }
    return context.user.id;
}

export const mutationResolvers = {
    Mutation: {
        async modifyCurrentUser(_: unknown, {displayName}: {displayName: string}, context: GraphQLContext) {
            return modifyCurrentUser(userId(context), displayName);
        },
        async createSpace(_: unknown, {name}: {name: string}, context: GraphQLContext) {
            return createSpace(userId(context), name);
        },
        async modifySpace(_: unknown, {spaceId, name}: SpaceId & {name: string}, context: GraphQLContext) {
            await requireSpaceOwner(context, spaceId);
            return modifySpace(spaceId, name);
        },
        async deleteSpace(_: unknown, {spaceId}: SpaceId, context: GraphQLContext) {
            await requireSpaceOwner(context, spaceId);
            return deleteSpace(spaceId);
        },
        async inviteSpaceMember(_: unknown, {spaceId, email}: SpaceId & {email: string}, context: GraphQLContext) {
            await requireSpaceOwner(context, spaceId);
            return inviteSpaceMember(spaceId, email, userId(context));
        },
        async revokeSpaceInvite(_: unknown, {spaceId, email}: SpaceId & {email: string}, context: GraphQLContext) {
            await requireSpaceOwner(context, spaceId);
            return revokeSpaceInvite(spaceId, email);
        },
        async removeSpaceMember(_: unknown, {spaceId, userId: memberId}: SpaceId & {userId: string}, context: GraphQLContext) {
            await requireSpaceOwner(context, spaceId);
            return removeSpaceMember(spaceId, memberId);
        },

        async createRecipe(_: unknown, {spaceId, input}: SpaceId & {input: RecipeWrite}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return createRecipe(spaceId, input);
        },
        async modifyRecipe(_: unknown, {spaceId, id, input}: SpaceId & {id: string; input: RecipeWrite}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return modifyRecipe(spaceId, id, input);
        },
        async deleteRecipe(_: unknown, {spaceId, id}: SpaceId & {id: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return deleteRecipe(spaceId, id);
        },
        async shareRecipe(_: unknown, {spaceId, id}: SpaceId & {id: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return shareRecipe(spaceId, id);
        },
        async copySharedRecipe(_: unknown, {token, spaceId}: {token: string; spaceId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return copySharedRecipe(token, spaceId);
        },
        async prepareRecipeImport(
            _: unknown,
            {spaceId, files}: SpaceId & {files: {contentType: string; fileName?: string | null}[]},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return prepareRecipeImport(spaceId, files);
        },
        async startRecipeImport(_: unknown, {spaceId, recipeId}: SpaceId & {recipeId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return startRecipeImport(spaceId, recipeId);
        },
        async importRecipeFromUrl(_: unknown, {spaceId, url}: SpaceId & {url: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return importRecipeFromUrl(spaceId, url);
        },
        async prepareRecipeCollectionImport(
            _: unknown,
            {spaceId, files}: SpaceId & {files: {contentType: string; fileName?: string | null}[]},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return prepareRecipeCollectionImport(spaceId, files);
        },
        async startRecipeCollectionImport(
            _: unknown,
            {spaceId, recipeIds}: SpaceId & {recipeIds: string[]},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return startRecipeCollectionImport(spaceId, recipeIds);
        },
        async requestRecipePhotoUpload(
            _: unknown,
            {spaceId, recipeId, contentType}: SpaceId & {recipeId: string; contentType: string},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return requestRecipePhotoUpload(spaceId, recipeId, contentType);
        },
        async confirmRecipePhotoUpload(
            _: unknown,
            args: SpaceId & {recipeId: string; photoId: string; contentType: string},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, args.spaceId);
            return confirmRecipePhotoUpload(args.spaceId, args.recipeId, args.photoId, args.contentType);
        },
        async removeRecipePhoto(
            _: unknown,
            {spaceId, recipeId, photoId}: SpaceId & {recipeId: string; photoId: string},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return removeRecipePhoto(spaceId, recipeId, photoId);
        },
        async reorderRecipePhotos(
            _: unknown,
            {spaceId, recipeId, photoIds}: SpaceId & {recipeId: string; photoIds: string[]},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return reorderRecipePhotos(spaceId, recipeId, photoIds);
        },

        async createGroceryList(_: unknown, {spaceId, name}: SpaceId & {name: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return createGroceryList(spaceId, name);
        },
        async renameGroceryList(
            _: unknown,
            {spaceId, listId, name}: SpaceId & {listId: string; name: string},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return renameGroceryList(spaceId, listId, name);
        },
        async deleteGroceryList(_: unknown, {spaceId, listId}: SpaceId & {listId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return deleteGroceryList(spaceId, listId);
        },
        async addGroceryItems(
            _: unknown,
            {spaceId, listId, items, merge}: SpaceId & {
                listId: string;
                items: {name: string; note?: string | null; quantity?: string | null; unit?: string | null}[];
                merge?: boolean | null;
            },
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return addGroceryItems(spaceId, listId, items, merge ?? true);
        },
        async modifyGroceryItem(
            _: unknown,
            args: SpaceId & {
                listId: string;
                itemId: string;
                name: string;
                note?: string | null;
                quantity?: string | null;
                unit?: string | null;
                checked: boolean;
            },
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, args.spaceId);
            return modifyGroceryItem(args.spaceId, args.listId, args.itemId, args);
        },
        async deleteGroceryItem(
            _: unknown,
            {spaceId, listId, itemId}: SpaceId & {listId: string; itemId: string},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return deleteGroceryItem(spaceId, listId, itemId);
        },
        async clearCheckedGroceryItems(_: unknown, {spaceId, listId}: SpaceId & {listId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return clearCheckedGroceryItems(spaceId, listId);
        },
        async addRecipeToMenu(_: unknown, {spaceId, recipeId}: SpaceId & {recipeId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return saveRecipeOnMenu(spaceId, recipeId);
        },
        async removeRecipeFromMenu(_: unknown, {spaceId, recipeId}: SpaceId & {recipeId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return dropRecipeFromMenu(spaceId, recipeId);
        },
        async clearMenu(_: unknown, {spaceId}: SpaceId, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return clearSpaceMenu(spaceId);
        },
        async markMenuRecipesGroceryAdded(
            _: unknown,
            {spaceId, recipeIds}: SpaceId & {recipeIds: string[]},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return markMenuRecipesGroceryAdded(spaceId, recipeIds);
        },
        async addBasicIngredient(_: unknown, {spaceId, name}: SpaceId & {name: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return addBasicIngredient(spaceId, name);
        },
        async removeBasicIngredient(_: unknown, {spaceId, name}: SpaceId & {name: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return removeBasicIngredient(spaceId, name);
        },
        async reorderGroceryItems(
            _: unknown,
            {spaceId, listId, itemIds}: SpaceId & {listId: string; itemIds: string[]},
            context: GraphQLContext,
        ) {
            await requireSpaceMember(context, spaceId);
            return reorderGroceryItems(spaceId, listId, itemIds);
        },
    },
};
