export const IMPORT_PHOTO_TAG = 'recipe-import';

export function recipeDisplayPhotos<T extends {tags?: string[] | null; position: number}>(photos: T[]): T[] {
  return [...photos]
    .filter((photo) => !(photo.tags ?? []).includes(IMPORT_PHOTO_TAG))
    .sort((left, right) => left.position - right.position);
}
