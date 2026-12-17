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

const UNIT_SET = new Set<string>(UNITS);

const VOLUME = new Set<Unit>(['TSP', 'TBSP', 'CUP', 'PT', 'QT', 'GAL', 'FL_OZ', 'ML', 'L']);
const WEIGHT = new Set<Unit>(['OZ', 'LB', 'G', 'KG']);

/** One unit, expressed in microliters (volume) or micrograms (weight). */
const FACTOR: Partial<Record<Unit, bigint>> = {
    TSP: 4_928_922n,
    TBSP: 14_786_766n,
    FL_OZ: 29_573_532n,
    CUP: 236_588_256n,
    PT: 473_176_512n,
    QT: 946_353_024n,
    GAL: 3_785_412_096n,
    ML: 1_000_000n,
    L: 1_000_000_000n,
    G: 1_000_000n,
    KG: 1_000_000_000n,
    OZ: 28_349_523n,
    LB: 453_592_368n,
};

const SCALE = 1_000_000n;

export function isUnit(value: string | null | undefined): value is Unit {
    return typeof value === 'string' && UNIT_SET.has(value);
}

export function normalizeUnit(value: string | null | undefined): Unit | null {
    if (value == null) {
        return null;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }
    if (!isUnit(trimmed)) {
        throw new Error(`Unknown unit: ${trimmed}`);
    }
    return trimmed;
}

export function unitsCompatible(left: Unit | null, right: Unit | null): boolean {
    if (left == null && right == null) {
        return true;
    }
    if (left == null || right == null) {
        return false;
    }
    if (left === right) {
        return true;
    }
    if (VOLUME.has(left) && VOLUME.has(right)) {
        return true;
    }
    if (WEIGHT.has(left) && WEIGHT.has(right)) {
        return true;
    }
    return false;
}

export function normalizeQuantity(value: string | null | undefined): string | null {
    if (value == null) {
        return null;
    }
    const trimmed = String(value).trim();
    if (!trimmed) {
        return null;
    }
    return formatScaled(parseScaled(trimmed));
}

export function addQuantities(left: string, right: string): string {
    return formatScaled(parseScaled(left) + parseScaled(right));
}

export function convertQuantity(quantity: string, from: Unit, to: Unit): string {
    if (from === to) {
        return normalizeQuantity(quantity) ?? quantity;
    }
    const fromFactor = FACTOR[from];
    const toFactor = FACTOR[to];
    if (fromFactor == null || toFactor == null) {
        throw new Error(`Cannot convert ${from} to ${to}`);
    }
    const scaled = (parseScaled(quantity) * fromFactor) / toFactor;
    return formatScaled(scaled);
}

function parseScaled(value: string): bigint {
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) {
        throw new Error(`Quantity must be a non-negative number: ${value}`);
    }
    const [whole, frac = ''] = value.split('.');
    const fracDigits = `${frac}000000`.slice(0, 6);
    return BigInt(whole || '0') * SCALE + BigInt(fracDigits);
}

function formatScaled(value: bigint): string {
    if (value < 0n) {
        throw new Error('Quantity cannot be negative');
    }
    const whole = value / SCALE;
    const frac = (value % SCALE).toString().padStart(6, '0').replace(/0+$/, '');
    return frac ? `${whole.toString()}.${frac}` : whole.toString();
}
