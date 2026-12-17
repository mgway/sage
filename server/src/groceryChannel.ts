const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export function groceryListChannel(spaceId: string, listId: string): string {
    return `/grocery/${spaceId}/${listId}`;
}

export function parseGroceryListChannel(path: string | readonly string[]): {spaceId: string; listId: string} | null {
    const segments = typeof path === 'string' ? path.split('/').filter((segment) => segment.length > 0) : path;
    if (segments.length !== 3 || segments[0] !== 'grocery') {
        return null;
    }
    const spaceId = segments[1];
    const listId = segments[2];
    if (!spaceId || !listId || !ULID.test(spaceId) || !ULID.test(listId)) {
        return null;
    }
    return {spaceId, listId};
}
