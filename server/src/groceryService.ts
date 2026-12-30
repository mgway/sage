import {GraphQLError} from 'graphql';
import {ulid} from 'ulid';
import {GroceryItems, GroceryLists, type GroceryItemType, type GroceryListType} from './dynamoTable.js';
import {publishGroceryListChanged} from './groceryEvents.js';
import {applyIncomingItems, groceryLineChanges, type GroceryLine, type IncomingGroceryItem} from './groceryMerge.js';
import {activeOnly, activeOrNull, cleanName, nowIso} from './graphql/helpers.js';
import {isUnit, normalizeQuantity, normalizeUnit, type Unit} from './units.js';

export async function createGroceryList(spaceId: string, name: string): Promise<GroceryListType> {
    const timestamp = nowIso();
    return GroceryLists.create({
        id: ulid(),
        spaceId,
        name: cleanName(name, 'List name'),
        createdAt: timestamp,
        modifiedAt: timestamp,
    });
}

export async function renameGroceryList(spaceId: string, listId: string, name: string): Promise<GroceryListType> {
    await requireList(spaceId, listId);
    const updated = await GroceryLists.update({
        spaceId,
        id: listId,
        name: cleanName(name, 'List name'),
        modifiedAt: nowIso(),
    });
    if (!updated) {
        throw new GraphQLError('Grocery list not found');
    }
    await publishGroceryListChanged(spaceId, listId);
    return updated;
}

export async function deleteGroceryList(spaceId: string, listId: string): Promise<boolean> {
    await requireList(spaceId, listId);
    const timestamp = nowIso();
    await GroceryLists.update({spaceId, id: listId, deletedAt: timestamp, modifiedAt: timestamp});
    const items = activeOnly(await GroceryItems.find({spaceId, listId}));
    for (const item of items) {
        await GroceryItems.update({
            spaceId,
            listId,
            id: item.id,
            deletedAt: timestamp,
            modifiedAt: timestamp,
        });
    }
    await publishGroceryListChanged(spaceId, listId);
    return true;
}

export async function addGroceryItems(
    spaceId: string,
    listId: string,
    items: IncomingGroceryItem[],
    merge = true,
): Promise<GroceryListType> {
    const list = await requireList(spaceId, listId);
    if (items.length === 0) {
        throw new GraphQLError('Choose at least one item');
    }
    const before = (await loadItems(spaceId, listId)).map(toLine);
    let after: GroceryLine[];
    try {
        after = applyIncomingItems(before, items, () => ulid(), {merge, place: 'start'});
    } catch (error) {
        throw new GraphQLError(error instanceof Error ? error.message : 'Could not add items');
    }
    const timestamp = nowIso();
    const {create, update} = groceryLineChanges(before, after);
    for (const line of create) {
        await GroceryItems.create({
            id: line.id,
            spaceId,
            listId,
            name: line.name,
            note: line.note,
            quantity: line.quantity,
            unit: line.unit,
            checked: false,
            position: line.position,
            createdAt: timestamp,
            modifiedAt: timestamp,
        } as never);
    }
    for (const line of update) {
        await GroceryItems.update({
            spaceId,
            listId,
            id: line.id,
            quantity: line.quantity,
            unit: line.unit,
            position: line.position,
            modifiedAt: timestamp,
        });
    }
    await publishGroceryListChanged(spaceId, listId);
    return list;
}

export async function modifyGroceryItem(
    spaceId: string,
    listId: string,
    itemId: string,
    input: {name: string; note?: string | null; quantity?: string | null; unit?: string | null; checked: boolean},
): Promise<GroceryItemType> {
    await requireList(spaceId, listId);
    const existing = activeOrNull(await GroceryItems.get({spaceId, listId, id: itemId}));
    if (!existing) {
        throw new GraphQLError('Grocery item not found');
    }
    let quantity: string | null;
    let unit: Unit | null;
    try {
        quantity = normalizeQuantity(input.quantity);
        unit = normalizeUnit(input.unit);
    } catch (error) {
        throw new GraphQLError(error instanceof Error ? error.message : 'Invalid item');
    }
    const updated = await GroceryItems.update({
        spaceId,
        listId,
        id: itemId,
        name: cleanName(input.name, 'Item name'),
        note: input.note?.trim() || null,
        quantity,
        unit,
        checked: input.checked,
        modifiedAt: nowIso(),
    } as never);
    if (!updated) {
        throw new GraphQLError('Grocery item not found');
    }
    await publishGroceryListChanged(spaceId, listId);
    return updated;
}

export async function deleteGroceryItem(spaceId: string, listId: string, itemId: string): Promise<boolean> {
    await requireList(spaceId, listId);
    const existing = activeOrNull(await GroceryItems.get({spaceId, listId, id: itemId}));
    if (!existing) {
        return false;
    }
    const timestamp = nowIso();
    await GroceryItems.update({spaceId, listId, id: itemId, deletedAt: timestamp, modifiedAt: timestamp});
    await publishGroceryListChanged(spaceId, listId);
    return true;
}

export async function clearCheckedGroceryItems(spaceId: string, listId: string): Promise<GroceryListType> {
    const list = await requireList(spaceId, listId);
    const items = await loadItems(spaceId, listId);
    const timestamp = nowIso();
    const remaining = items.filter((item) => !item.checked).sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
    for (const item of items) {
        if (item.checked) {
            await GroceryItems.update({spaceId, listId, id: item.id, deletedAt: timestamp, modifiedAt: timestamp});
        }
    }
    for (let position = 0; position < remaining.length; position += 1) {
        const item = remaining[position];
        if (!item || item.position === position) {
            continue;
        }
        await GroceryItems.update({spaceId, listId, id: item.id, position, modifiedAt: timestamp});
    }
    await publishGroceryListChanged(spaceId, listId);
    return list;
}

export async function reorderGroceryItems(spaceId: string, listId: string, itemIds: string[]): Promise<GroceryListType> {
    const list = await requireList(spaceId, listId);
    const items = await loadItems(spaceId, listId);
    if (new Set(itemIds).size !== itemIds.length) {
        throw new GraphQLError('Each item can only appear once');
    }
    const existingIds = new Set(items.map((item) => item.id));
    if (itemIds.length !== items.length || itemIds.some((id) => !existingIds.has(id))) {
        throw new GraphQLError('Reorder must include every item');
    }
    const timestamp = nowIso();
    for (let position = 0; position < itemIds.length; position += 1) {
        await GroceryItems.update({spaceId, listId, id: itemIds[position], position, modifiedAt: timestamp});
    }
    await publishGroceryListChanged(spaceId, listId);
    return list;
}

async function requireList(spaceId: string, listId: string): Promise<GroceryListType> {
    const list = activeOrNull(await GroceryLists.get({spaceId, id: listId}));
    if (!list) {
        throw new GraphQLError('Grocery list not found');
    }
    return list;
}

async function loadItems(spaceId: string, listId: string): Promise<GroceryItemType[]> {
    return activeOnly(await GroceryItems.find({spaceId, listId}));
}

function toLine(item: GroceryItemType): GroceryLine {
    return {
        id: item.id,
        name: item.name,
        note: item.note ?? null,
        quantity: item.quantity ?? null,
        unit: item.unit && isUnit(item.unit) ? item.unit : null,
        checked: Boolean(item.checked),
        position: item.position ?? 0,
    };
}

