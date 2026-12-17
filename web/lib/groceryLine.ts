import {parseQuantityInput, type Unit} from './units';

export type ParsedGroceryLine = {
  name: string;
  note: string | null;
  quantity: string | null;
  unit: Unit | null;
};

const UNIT_ALIASES: Array<[string, Unit]> = [
  ['fluid ounces', 'FL_OZ'],
  ['fluid ounce', 'FL_OZ'],
  ['tablespoons', 'TBSP'],
  ['tablespoon', 'TBSP'],
  ['teaspoons', 'TSP'],
  ['teaspoon', 'TSP'],
  ['milliliters', 'ML'],
  ['milliliter', 'ML'],
  ['kilograms', 'KG'],
  ['kilogram', 'KG'],
  ['packages', 'PACKAGE'],
  ['package', 'PACKAGE'],
  ['pinches', 'PINCH'],
  ['ounces', 'OZ'],
  ['ounce', 'OZ'],
  ['pounds', 'LB'],
  ['pound', 'LB'],
  ['liters', 'L'],
  ['liter', 'L'],
  ['cloves', 'CLOVE'],
  ['clove', 'CLOVE'],
  ['bunches', 'BUNCH'],
  ['slices', 'SLICE'],
  ['pieces', 'PIECE'],
  ['dashes', 'DASH'],
  ['grams', 'G'],
  ['gram', 'G'],
  ['fl oz', 'FL_OZ'],
  ['floz', 'FL_OZ'],
  ['cups', 'CUP'],
  ['cup', 'CUP'],
  ['gallons', 'GAL'],
  ['gallon', 'GAL'],
  ['quarts', 'QT'],
  ['quart', 'QT'],
  ['pints', 'PT'],
  ['pint', 'PT'],
  ['gals', 'GAL'],
  ['gal', 'GAL'],
  ['qts', 'QT'],
  ['qt', 'QT'],
  ['pts', 'PT'],
  ['pt', 'PT'],
  ['tbsp', 'TBSP'],
  ['tsp', 'TSP'],
  ['lbs', 'LB'],
  ['lb', 'LB'],
  ['pkg', 'PACKAGE'],
  ['ml', 'ML'],
  ['kg', 'KG'],
  ['oz', 'OZ'],
  ['pinch', 'PINCH'],
  ['dash', 'DASH'],
  ['can', 'CAN'],
  ['cans', 'CAN'],
  ['bunch', 'BUNCH'],
  ['slice', 'SLICE'],
  ['piece', 'PIECE'],
  ['g', 'G'],
  ['l', 'L'],
];

const QUANTITY = /^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|(?:\d+(?:\.\d+)?|\.\d+))/;

/** Parses "[Quantity] [Unit] Name -- [Note]". Quantity and unit are optional. */
export function parseGroceryLine(input: string): ParsedGroceryLine | {error: string} {
  const trimmed = input.trim();
  if (!trimmed) {
    return {error: 'Enter an item'};
  }
  const separator = trimmed.indexOf('--');
  const body = (separator >= 0 ? trimmed.slice(0, separator) : trimmed).trim();
  const note = separator >= 0 ? trimmed.slice(separator + 2).trim() || null : null;
  if (!body) {
    return {error: 'Enter an item name'};
  }

  let rest = body;
  let quantity: string | null = null;
  const quantityMatch = QUANTITY.exec(rest);
  if (quantityMatch?.[1] && (quantityMatch[0].length === rest.length || /\s/.test(rest[quantityMatch[0].length] ?? ''))) {
    const parsed = parseQuantityInput(quantityMatch[1].replace(/\s+/g, ' '));
    if (parsed === undefined) {
      return {error: 'Quantity must be a number or a fraction, such as 1/2'};
    }
    quantity = parsed;
    rest = rest.slice(quantityMatch[0].length).trim();
  }

  let unit: Unit | null = null;
  const unitMatch = matchUnit(rest);
  if (unitMatch) {
    unit = unitMatch.unit;
    rest = rest.slice(unitMatch.length).trim();
    if (/^of\b/i.test(rest)) {
      rest = rest.slice(2).trim();
    }
  }

  if (!rest) {
    return {error: 'Enter an item name'};
  }
  return {name: rest, note, quantity, unit};
}

function matchUnit(text: string): {unit: Unit; length: number} | null {
  const lower = text.toLowerCase();
  const aliases = [...UNIT_ALIASES].sort((left, right) => right[0].length - left[0].length);
  for (const [alias, unit] of aliases) {
    if (!lower.startsWith(alias)) {
      continue;
    }
    const next = lower[alias.length];
    if (next !== undefined && next !== ' ' && next !== '.') {
      continue;
    }
    return {unit, length: alias.length + (next === '.' ? 1 : 0)};
  }
  return null;
}
