import {GraphQLError} from 'graphql';
import {Recipes, Spaces, type RecipeType} from './dynamoTable.js';
import {activeOrNull, nowIso} from './graphql/helpers.js';
import {combineMenuIngredients, type MenuIngredientLine} from './menuIngredients.js';

export type {MenuIngredientLine} from './menuIngredients.js';

async function menuState(spaceId: string): Promise<{recipeIds: string[]; addedIds: string[]}> {
    const space = await Spaces.get({id: spaceId});
    const recipeIds = [...(space?.menuRecipeIds ?? [])];
    const onMenu = new Set(recipeIds);
    const addedIds = [...(space?.menuGroceryAddedRecipeIds ?? [])].filter((id) => onMenu.has(id));
    return {recipeIds, addedIds};
}

async function writeMenu(spaceId: string, recipeIds: string[], addedIds: string[]): Promise<void> {
    const onMenu = new Set(recipeIds);
    const prunedAdded = [...new Set(addedIds.filter((id) => onMenu.has(id)))];
    await Spaces.update({
        id: spaceId,
        menuRecipeIds: recipeIds.length > 0 ? recipeIds : null,
        menuGroceryAddedRecipeIds: prunedAdded.length > 0 ? prunedAdded : null,
        modifiedAt: nowIso(),
    } as never);
}

export async function listMenuRecipes(spaceId: string): Promise<RecipeType[]> {
    const {recipeIds} = await menuState(spaceId);
    const recipes: RecipeType[] = [];
    for (const id of recipeIds) {
        const recipe = activeOrNull(await Recipes.get({spaceId, id}));
        if (recipe) {
            recipes.push(recipe);
        }
    }
    return recipes;
}

export async function menuForSpace(spaceId: string): Promise<{recipes: RecipeType[]; ingredients: MenuIngredientLine[]}> {
    const {addedIds} = await menuState(spaceId);
    const added = new Set(addedIds);
    const recipes = await listMenuRecipes(spaceId);
    return {
        recipes,
        ingredients: combineMenuIngredients(
            recipes.filter((recipe) => !added.has(recipe.id)).map((recipe) => recipe.ingredients ?? []),
        ),
    };
}

export async function addRecipeToMenu(spaceId: string, recipeId: string) {
    const recipe = activeOrNull(await Recipes.get({spaceId, id: recipeId}));
    if (!recipe) {
        throw new GraphQLError('Recipe not found');
    }
    const {recipeIds, addedIds} = await menuState(spaceId);
    if (!recipeIds.includes(recipeId)) {
        await writeMenu(spaceId, [...recipeIds, recipeId], addedIds);
    }
    return menuForSpace(spaceId);
}

export async function removeRecipeFromMenu(spaceId: string, recipeId: string) {
    const {recipeIds, addedIds} = await menuState(spaceId);
    await writeMenu(spaceId, recipeIds.filter((id) => id !== recipeId), addedIds);
    return menuForSpace(spaceId);
}

export async function clearMenu(spaceId: string) {
    await writeMenu(spaceId, [], []);
    return menuForSpace(spaceId);
}

export async function markMenuRecipesGroceryAdded(spaceId: string, recipeIds: string[]) {
    const current = await menuState(spaceId);
    const onMenu = new Set(current.recipeIds);
    const nextAdded = [...current.addedIds];
    for (const recipeId of recipeIds) {
        if (onMenu.has(recipeId) && !nextAdded.includes(recipeId)) {
            nextAdded.push(recipeId);
        }
    }
    await writeMenu(spaceId, current.recipeIds, nextAdded);
    return menuForSpace(spaceId);
}
