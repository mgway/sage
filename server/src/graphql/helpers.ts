export function nowIso(): string {
    return new Date().toISOString();
}

export function photoThumbnailUrlFromOriginalUrl(url: string): string | null {
    const pathOnly = url.split('?')[0] ?? '';
    const match = pathOnly.match(/^(.*\/)original\.[^/]+$/i);
    return match ? `${match[1]}thumb.webp` : null;
}

export function activeOnly<T extends {deletedAt?: string | null}>(items: T[]): T[] {
    return items.filter((item) => !item.deletedAt);
}

export function activeOrNull<T extends {deletedAt?: string | null}>(item: T | undefined | null): T | null {
    return item && !item.deletedAt ? item : null;
}

export function cleanName(value: string, label: string): string {
    const trimmed = value.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
        throw new Error(`${label} is required`);
    }
    return trimmed;
}
