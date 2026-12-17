import {GraphQLError} from 'graphql';
import {Recipes, Spaces, type RecipeType} from './dynamoTable.js';
import {activeOrNull, nowIso} from './graphql/helpers.js';
import {combineMenuIngredients, type MenuIngredientLine} from './menuIngredients.js';

export type {MenuIngredientLine} from './menuIngredients.js';

async function recipeIds(spaceId: string): Promise<string[]> {
    const space = await Spaces.get({id: spaceId});
    return [...(space?.menuRecipeIds ?? [])];
}

async function writeRecipeIds(spaceId: string, ids: string[]): Promise<void> {
    await Spaces.update({
        id: spaceId,
        menuRecipeIds: ids.length > 0 ? ids : null,
        modifiedAt: nowIso(),
    } as never);
}

export async function listMenuRecipes(spaceId: string): Promise<RecipeType[]> {
    const ids = await recipeIds(spaceId);
    const recipes: RecipeType[] = [];
    for (const id of ids) {
        const recipe = activeOrNull(await Recipes.get({spaceId, id}));
        if (recipe) {
            recipes.push(recipe);
        }
    }
    return recipes;
}

export async function menuForSpace(spaceId: string): Promise<{recipes: RecipeType[]; ingredients: MenuIngredientLine[]}> {
    const recipes = await listMenuRecipes(spaceId);
    return {
        recipes,
        ingredients: combineMenuIngredients(recipes.map((recipe) => recipe.ingredients ?? [])),
    };
}

export async function addRecipeToMenu(spaceId: string, recipeId: string) {
    const recipe = activeOrNull(await Recipes.get({spaceId, id: recipeId}));
    if (!recipe) {
        throw new GraphQLError('Recipe not found');
    }
    const current = await recipeIds(spaceId);
    if (!current.includes(recipeId)) {
        await writeRecipeIds(spaceId, [...current, recipeId]);
    }
    return menuForSpace(spaceId);
}

export async function removeRecipeFromMenu(spaceId: string, recipeId: string) {
    const current = await recipeIds(spaceId);
    await writeRecipeIds(spaceId, current.filter((id) => id !== recipeId));
    return menuForSpace(spaceId);
}

export async function clearMenu(spaceId: string) {
    await writeRecipeIds(spaceId, []);
    return menuForSpace(spaceId);
}
