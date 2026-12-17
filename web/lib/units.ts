export const UNITS = [
  'TSP',
  'TBSP',
  'CUP',
  'PT',
  'QT',
  'GAL',
  'FL_OZ',
  'ML',
  'L',
  'OZ',
  'LB',
  'G',
  'KG',
  'PINCH',
  'DASH',
  'CLOVE',
  'CAN',
  'BUNCH',
  'SLICE',
  'PIECE',
  'PACKAGE',
] as const;

export type Unit = (typeof UNITS)[number];

export const NO_UNIT = '__none__';

const LABELS: Record<Unit, {one: string; many: string}> = {
  TSP: {one: 'tsp', many: 'tsp'},
  TBSP: {one: 'tbsp', many: 'tbsp'},
  CUP: {one: 'cup', many: 'cups'},
  PT: {one: 'pt', many: 'pt'},
  QT: {one: 'qt', many: 'qt'},
  GAL: {one: 'gal', many: 'gal'},
  FL_OZ: {one: 'fl oz', many: 'fl oz'},
  ML: {one: 'ml', many: 'ml'},
  L: {one: 'L', many: 'L'},
  OZ: {one: 'oz', many: 'oz'},
  LB: {one: 'lb', many: 'lb'},
  G: {one: 'g', many: 'g'},
  KG: {one: 'kg', many: 'kg'},
  PINCH: {one: 'pinch', many: 'pinches'},
  DASH: {one: 'dash', many: 'dashes'},
  CLOVE: {one: 'clove', many: 'cloves'},
  CAN: {one: 'can', many: 'cans'},
  BUNCH: {one: 'bunch', many: 'bunches'},
  SLICE: {one: 'slice', many: 'slices'},
  PIECE: {one: 'piece', many: 'pieces'},
  PACKAGE: {one: 'package', many: 'packages'},
};

const FRACTIONS: Array<[number, string]> = [
  [0.125, '1/8'],
  [0.25, '1/4'],
  [0.333333, '1/3'],
  [0.375, '3/8'],
  [0.5, '1/2'],
  [0.625, '5/8'],
  [0.666667, '2/3'],
  [0.75, '3/4'],
  [0.875, '7/8'],
];

export function unitLabel(unit: string | null | undefined, quantity?: string | null): string {
  if (!unit || !(unit in LABELS)) {
    return '';
  }
  const labels = LABELS[unit as Unit];
  const amount = quantity == null || quantity === '' ? null : Number(quantity);
  if (amount != null && Number.isFinite(amount) && Math.abs(amount - 1) < 0.001) {
    return labels.one;
  }
  return labels.many;
}

export function formatQuantity(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return value;
  }
  const sign = amount < 0 ? '-' : '';
  const absolute = Math.abs(amount);
  const whole = Math.floor(absolute + 1e-9);
  const fraction = absolute - whole;
  const match = FRACTIONS.find(([candidate]) => Math.abs(fraction - candidate) < 0.01);
  if (match && whole === 0) {
    return `${sign}${match[1]}`;
  }
  if (match) {
    return `${sign}${whole} ${match[1]}`;
  }
  if (fraction < 0.001) {
    return `${sign}${whole}`;
  }
  return value;
}

export function formatAmount(quantity?: string | null, unit?: string | null): string {
  return [formatQuantity(quantity), unitLabel(unit, quantity)].filter(Boolean).join(' ');
}

/** Accepts a decimal or a common fraction such as 1/2 or 1 1/2. Empty is null. Invalid is undefined. */
export function parseQuantityInput(value: string): string | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(trimmed);
  if (mixed) {
    return fractionToDecimal(Number(mixed[1]), Number(mixed[2]), Number(mixed[3]));
  }
  const fraction = /^(\d+)\/(\d+)$/.exec(trimmed);
  if (fraction) {
    return fractionToDecimal(0, Number(fraction[1]), Number(fraction[2]));
  }
  if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function fractionToDecimal(whole: number, numerator: number, denominator: number): string | undefined {
  if (!Number.isInteger(denominator) || denominator <= 0 || !Number.isInteger(numerator) || numerator < 0) {
    return undefined;
  }
  const value = whole + numerator / denominator;
  const scaled = Math.round(value * 1_000_000) / 1_000_000;
  return String(scaled);
}
