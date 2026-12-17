import {applyIncomingItems} from './groceryMerge.js';
import {ingredientNameKey} from './ingredientName.js';
import type {Unit} from './units.js';

export type MenuIngredientLine = {
    id: string;
    name: string;
    quantity: string | null;
    unit: Unit | null;
};

type IngredientSource = {
    name?: string | null;
    quantity?: string | null;
    unit?: string | null;
    section?: boolean | null;
};

/** One grocery line per matching ingredient, using the same merge rules as a grocery list. */
export function combineMenuIngredients(groups: IngredientSource[][]): MenuIngredientLine[] {
    const incoming = groups.flatMap((group) => group
        .filter((item) => item.name?.trim() && !item.section)
        .map((item) => ({
            name: item.name ?? '',
            quantity: item.quantity ?? null,
            unit: item.unit ?? null,
            note: null,
        })));
    let nextId = 0;
    return applyIncomingItems([], incoming, () => `line-${nextId++}`).map((line, index) => ({
        id: `${ingredientNameKey(line.name)}:${line.unit ?? ''}:${index}`,
        name: line.name,
        quantity: line.quantity,
        unit: line.unit,
    }));
}
