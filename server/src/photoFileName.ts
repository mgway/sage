export function normalizeOriginalFileName(name: string | null | undefined): string | null {
    const base = (name ?? '').replace(/\\/g, '/').split('/').pop()?.trim() ?? '';
    if (!base || base === '.' || base === '..') {
        return null;
    }
    return base.slice(0, 255);
}

type NamedPhoto = {
    fileName?: string | null;
    position?: number | null;
};

/** Filename order, with position as the tiebreaker when a name is missing or repeated. */
export function comparePhotosByFileName(left: NamedPhoto, right: NamedPhoto): number {
    const leftName = left.fileName?.trim() ?? '';
    const rightName = right.fileName?.trim() ?? '';
    if (leftName && rightName) {
        const byName = leftName.localeCompare(rightName, undefined, {numeric: true, sensitivity: 'base'});
        if (byName !== 0) {
            return byName;
        }
    } else if (leftName !== rightName) {
        return leftName ? -1 : 1;
    }
    return (left.position ?? 0) - (right.position ?? 0);
}
