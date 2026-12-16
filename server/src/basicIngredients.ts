import {GraphQLError} from 'graphql';
import {Spaces} from './dynamoTable.js';
import {nowIso} from './graphql/helpers.js';
import {ingredientNameKey} from './ingredientName.js';

export async function listBasicIngredients(spaceId: string): Promise<string[]> {
    const space = await Spaces.get({id: spaceId});
    return [...(space?.basicIngredients ?? [])];
}

export async function addBasicIngredient(spaceId: string, name: string): Promise<string[]> {
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (!cleaned) {
        throw new GraphQLError('Enter an ingredient name');
    }
    const current = await listBasicIngredients(spaceId);
    if (current.some((item) => ingredientNameKey(item) === ingredientNameKey(cleaned))) {
        return current;
    }
    const next = [...current, cleaned];
    await Spaces.update({id: spaceId, basicIngredients: next, modifiedAt: nowIso()});
    return next;
}

export async function removeBasicIngredient(spaceId: string, name: string): Promise<string[]> {
    const key = ingredientNameKey(name);
    const next = (await listBasicIngredients(spaceId)).filter((item) => ingredientNameKey(item) !== key);
    await Spaces.update({
        id: spaceId,
        basicIngredients: next.length > 0 ? next : null,
        modifiedAt: nowIso(),
    } as never);
    return next;
}
