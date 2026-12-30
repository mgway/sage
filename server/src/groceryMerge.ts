import {ingredientNameKey} from './ingredientName.js';
import {
    addQuantities,
    convertQuantity,
    normalizeQuantity,
    normalizeUnit,
    unitsCompatible,
    type Unit,
} from './units.js';

export type GroceryLine = {
    id: string;
    name: string;
    note: string | null;
    quantity: string | null;
    unit: Unit | null;
    checked: boolean;
    position: number;
};

export type IncomingGroceryItem = {
    name: string;
    note?: string | null;
    quantity?: string | null;
    unit?: string | null;
};

/**
 * Apply adds to a grocery list.
 * Matching ignores notes. A merge keeps the note already on the line.
 * A new line is appended and keeps the incoming note.
 * Checked lines are not merge targets.
 * With place "start", new lines move to the top in the order they were added.
 */
export function applyIncomingItems(
    lines: GroceryLine[],
    incoming: IncomingGroceryItem[],
    nextId: () => string,
    options?: {merge?: boolean; place?: 'start' | 'end'},
): GroceryLine[] {
    const merge = options?.merge ?? true;
    const place = options?.place ?? 'end';
    const existingIds = new Set(lines.map((line) => line.id));
    let current = lines.map((line) => ({...line}));
    for (const item of incoming) {
        current = applyOne(current, item, nextId, merge);
    }
    if (place === 'start') {
        const created = current.filter((line) => !existingIds.has(line.id));
        const kept = current.filter((line) => existingIds.has(line.id));
        current = [...created, ...kept].map((line, position) => ({...line, position}));
    }
    return current;
}

export function groceryLineChanges(before: GroceryLine[], after: GroceryLine[]): {
    create: GroceryLine[];
    update: GroceryLine[];
} {
    const beforeById = new Map(before.map((line) => [line.id, line]));
    const create: GroceryLine[] = [];
    const update: GroceryLine[] = [];
    for (const line of after) {
        const previous = beforeById.get(line.id);
        if (!previous) {
            create.push(line);
            continue;
        }
        if (
            previous.quantity !== line.quantity
            || previous.unit !== line.unit
            || previous.position !== line.position
        ) {
            update.push(line);
        }
    }
    return {create, update};
}

function applyOne(lines: GroceryLine[], incoming: IncomingGroceryItem, nextId: () => string, merge: boolean): GroceryLine[] {
    const name = incoming.name.trim().replace(/\s+/g, ' ');
    if (!name) {
        throw new Error('Item name is required');
    }
    const quantity = normalizeQuantity(incoming.quantity);
    const unit = normalizeUnit(incoming.unit);
    const note = cleanNote(incoming.note);
    if (merge) {
        const key = ingredientNameKey(name);
        const candidates = lines
            .filter((line) => !line.checked && ingredientNameKey(line.name) === key)
            .sort((left, right) => left.position - right.position);

        for (const line of candidates) {
            if (quantity && line.quantity && unitsCompatible(line.unit, unit)) {
                const added = line.unit === unit || (line.unit == null && unit == null)
                    ? quantity
                    : convertQuantity(quantity, unit as Unit, line.unit as Unit);
                return lines.map((existing) => existing.id === line.id
                    ? {...existing, quantity: addQuantities(existing.quantity as string, added)}
                    : existing);
            }
            if (!quantity && !line.quantity && unitsCompatible(line.unit, unit) && line.unit === unit) {
                return lines;
            }
        }
    }

    const position = lines.reduce((max, line) => Math.max(max, line.position), -1) + 1;
    return [
        ...lines,
        {
            id: nextId(),
            name,
            note,
            quantity,
            unit,
            checked: false,
            position,
        },
    ];
}

function cleanNote(note: string | null | undefined): string | null {
    if (note == null) {
        return null;
    }
    const trimmed = note.trim();
    return trimmed || null;
}
