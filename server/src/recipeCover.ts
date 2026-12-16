export const IMPORT_PHOTO_TAG = 'recipe-import';

type TaggedPhoto = {
    url?: string | null;
    position?: number | null;
    tags?: string[] | null;
};

export function isImportPhoto(photo: {tags?: string[] | null}): boolean {
    return (photo.tags ?? []).includes(IMPORT_PHOTO_TAG);
}

/** First photo that can be a cover. Import photos are never covers, even when they are the only photos. */
export function coverPhotoFrom<T extends TaggedPhoto>(photos: T[]): T | undefined {
    return photos
        .filter((photo) => Boolean(photo.url) && !isImportPhoto(photo))
        .sort((left, right) => (left.position ?? 0) - (right.position ?? 0))[0];
}
