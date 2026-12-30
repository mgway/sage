import {isUnit, normalizeQuantity, type Unit} from './units.js';

export type ParsedIngredient = {
    quantity: string | null;
    unit: Unit | null;
    name: string;
    note: string | null;
};

export type ParsedRecipe = {
    title: string;
    servings: number | null;
    prepMinutes: number | null;
    cookMinutes: number | null;
    notes: string | null;
    source: string | null;
    tags: string[];
    ingredients: ParsedIngredient[];
    steps: string[];
};

const UNIT_ALIASES: Record<string, Unit> = {
    tsp: 'TSP',
    teaspoon: 'TSP',
    teaspoons: 'TSP',
    tbsp: 'TBSP',
    tablespoon: 'TBSP',
    tablespoons: 'TBSP',
    cup: 'CUP',
    cups: 'CUP',
    pt: 'PT',
    pts: 'PT',
    pint: 'PT',
    pints: 'PT',
    qt: 'QT',
    qts: 'QT',
    quart: 'QT',
    quarts: 'QT',
    gal: 'GAL',
    gals: 'GAL',
    gallon: 'GAL',
    gallons: 'GAL',
    'fl oz': 'FL_OZ',
    floz: 'FL_OZ',
    'fluid ounce': 'FL_OZ',
    'fluid ounces': 'FL_OZ',
    ml: 'ML',
    milliliter: 'ML',
    milliliters: 'ML',
    l: 'L',
    liter: 'L',
    liters: 'L',
    oz: 'OZ',
    ounce: 'OZ',
    ounces: 'OZ',
    lb: 'LB',
    lbs: 'LB',
    pound: 'LB',
    pounds: 'LB',
    g: 'G',
    gram: 'G',
    grams: 'G',
    kg: 'KG',
    kilogram: 'KG',
    kilograms: 'KG',
    pinch: 'PINCH',
    dash: 'DASH',
    clove: 'CLOVE',
    cloves: 'CLOVE',
    can: 'CAN',
    cans: 'CAN',
    bunch: 'BUNCH',
    slice: 'SLICE',
    slices: 'SLICE',
    piece: 'PIECE',
    pieces: 'PIECE',
    package: 'PACKAGE',
    pkg: 'PACKAGE',
};

export function extractJsonObject(text: string): unknown {
    const trimmed = text.trim();
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const body = fenced?.[1] ?? trimmed;
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start < 0 || end <= start) {
        throw new Error('Model did not return JSON');
    }
    return JSON.parse(body.slice(start, end + 1)) as unknown;
}

export function mapExtractedRecipe(value: unknown): ParsedRecipe {
    const record = asRecord(value);
    const title = cleanText(record?.title) || 'Untitled recipe';
    return {
        title,
        servings: asPositiveInt(record?.servings),
        prepMinutes: asPositiveInt(record?.prepMinutes),
        cookMinutes: asPositiveInt(record?.cookMinutes),
        notes: cleanText(record?.notes),
        source: cleanText(record?.source),
        tags: asTags(record?.tags),
        ingredients: asIngredients(record?.ingredients),
        steps: asSteps(record?.steps),
    };
}

function asIngredients(value: unknown): ParsedIngredient[] {
    if (!Array.isArray(value)) {
        return [];
    }
    const ingredients: ParsedIngredient[] = [];
    for (const entry of value) {
        const record = asRecord(entry);
        const name = cleanText(record?.name);
        if (!name) {
            continue;
        }
        const rawUnit = cleanText(record?.unit);
        const unit = resolveUnit(rawUnit);
        const parsedQuantity = parseQuantity(record?.quantity);
        let note = cleanText(record?.note);
        if (!parsedQuantity.ok) {
            note = joinNotes(note, parsedQuantity.original);
        }
        if (rawUnit && !unit) {
            note = joinNotes(note, rawUnit);
        }
        ingredients.push({
            quantity: parsedQuantity.ok ? parsedQuantity.quantity : null,
            unit,
            name,
            note,
        });
    }
    return ingredients;
}

function parseQuantity(value: unknown): {ok: true; quantity: string | null} | {ok: false; original: string | null} {
    if (value == null || value === '') {
        return {ok: true, quantity: null};
    }
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        return {ok: true, quantity: normalizeQuantity(String(value))};
    }
    if (typeof value !== 'string') {
        return {ok: false, original: null};
    }
    const trimmed = normalizeFractionGlyphs(value.trim()).replace(/\s+/g, ' ');
    if (!trimmed) {
        return {ok: true, quantity: null};
    }
    const mixed = trimmed.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixed) {
        const whole = Number(mixed[1]);
        const numerator = Number(mixed[2]);
        const denominator = Number(mixed[3]);
        if (denominator > 0) {
            return {ok: true, quantity: normalizeQuantity(String(whole + numerator / denominator))};
        }
    }
    const fraction = trimmed.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (fraction) {
        const denominator = Number(fraction[2]);
        if (denominator > 0) {
            return {ok: true, quantity: normalizeQuantity(String(Number(fraction[1]) / denominator))};
        }
    }
    if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
        return {ok: true, quantity: normalizeQuantity(trimmed)};
    }
    return {ok: false, original: trimmed};
}

function resolveUnit(value: string | null): Unit | null {
    if (!value) {
        return null;
    }
    if (isUnit(value)) {
        return value;
    }
    const alias = UNIT_ALIASES[value.toLowerCase()];
    return alias ?? null;
}

function asSteps(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map((step) => cleanText(step)).filter((step): step is string => Boolean(step));
}

const SUGGESTED_TAGS = suggestedTags();

function asTags(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }
    let cuisine: string | null = null;
    let course: string | null = null;
    for (const entry of value) {
        const tag = cleanText(entry);
        const match = tag ? SUGGESTED_TAGS.get(tagKey(tag)) : undefined;
        if (!match) {
            continue;
        }
        if (match.kind === 'cuisine' && !cuisine) {
            cuisine = match.label;
        }
        if (match.kind === 'course' && !course) {
            course = match.label;
        }
    }
    return [cuisine, course].filter((tag): tag is string => Boolean(tag));
}

function tagKey(value: string): string {
    return value.normalize('NFD').replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/ (cuisine|food)$/, '');
}

function suggestedTags(): Map<string, {kind: 'cuisine' | 'course'; label: string}> {
    const tags = new Map<string, {kind: 'cuisine' | 'course'; label: string}>();
    const add = (kind: 'cuisine' | 'course', label: string, aliases: string[]) => {
        for (const alias of [label, ...aliases]) {
            tags.set(tagKey(alias), {kind, label});
        }
    };
    add('cuisine', 'italian', ['Italy']);
    add('cuisine', 'american', []);
    add('cuisine', 'mediterranean', []);
    add('cuisine', 'mexican', ['Mexico']);
    add('cuisine', 'french', ['France']);
    add('cuisine', 'indian', ['India']);
    add('cuisine', 'chinese', ['China']);
    add('cuisine', 'japanese', ['Japan']);
    add('cuisine', 'thai', ['Thailand']);
    add('cuisine', 'greek', ['Greece']);
    add('cuisine', 'middle eastern', ['Mideast']);
    add('cuisine', 'korean', ['Korea']);
    add('cuisine', 'vietnamese', ['Vietnam']);
    add('cuisine', 'spanish', ['Spain']);
    add('cuisine', 'tex-mex', ['Texmex', 'Tex-Mex']);
    add('cuisine', 'cajun', ['Creole']);
    add('cuisine', 'southern', []);
    add('cuisine', 'caribbean', []);
    add('cuisine', 'moroccan', ['Morocco']);
    add('cuisine', 'ethiopian', ['Ethiopia']);
    add('cuisine', 'turkish', ['Turkey']);
    add('cuisine', 'lebanese', ['Lebanon']);
    add('course', 'main', ['Main course', 'Entree', 'Entrée', 'Dinner']);
    add('course', 'appetizer', ['Starter', 'Starters', "Hors d'oeuvre"]);
    add('course', 'side', ['Side dish', 'Sides']);
    add('course', 'dessert', ['Desserts', 'Sweet']);
    add('course', 'salad', []);
    add('course', 'soup', []);
    add('course', 'breakfast', ['Brunch']);
    add('course', 'snack', []);
    add('course', 'drink', ['Beverage', 'Cocktail']);
    return tags;
}

function asPositiveInt(value: unknown): number | null {
    const number = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : null;
    if (number == null || !Number.isInteger(number) || number <= 0) {
        return null;
    }
    return number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    return value as Record<string, unknown>;
}

function cleanText(value: unknown): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = normalizeFractionGlyphs(value).trim().replace(/\s+/g, ' ');
    return trimmed || null;
}

const FRACTION_GLYPHS: Record<string, string> = {
    '¼': '1/4',
    '½': '1/2',
    '¾': '3/4',
    '⅐': '1/7',
    '⅑': '1/9',
    '⅒': '1/10',
    '⅓': '1/3',
    '⅔': '2/3',
    '⅕': '1/5',
    '⅖': '2/5',
    '⅗': '3/5',
    '⅘': '4/5',
    '⅙': '1/6',
    '⅚': '5/6',
    '⅛': '1/8',
    '⅜': '3/8',
    '⅝': '5/8',
    '⅞': '7/8',
    '⅟': '1/',
    '↉': '0/3',
};

function normalizeFractionGlyphs(value: string): string {
    return value
        .replace(/[¼½¾⅐-⅟↉]/g, (glyph, offset: number, text: string) => {
            const ascii = FRACTION_GLYPHS[glyph];
            if (!ascii) {
                return glyph;
            }
            const previous = text[offset - 1];
            return previous && /\d/.test(previous) ? ` ${ascii}` : ascii;
        })
        .replace(/[⁄∕]/g, '/');
}

function joinNotes(left: string | null, right: string | null): string | null {
    if (left && right && !left.toLowerCase().includes(right.toLowerCase())) {
        return `${left}; ${right}`;
    }
    return left ?? right;
}
