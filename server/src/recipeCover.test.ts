import assert from 'node:assert/strict';
import test from 'node:test';
import {coverPhotoFrom, IMPORT_PHOTO_TAG} from './recipeCover.js';

test('import photos are not used as the cover', () => {
    const cover = coverPhotoFrom([
        {url: 'https://media.example/import.jpg', position: 0, tags: [IMPORT_PHOTO_TAG]},
        {url: 'https://media.example/kitchen.jpg', position: 1, tags: []},
    ]);
    assert.equal(cover?.url, 'https://media.example/kitchen.jpg');
});

test('a recipe with only import photos has no cover', () => {
    const cover = coverPhotoFrom([
        {url: 'https://media.example/import.jpg', position: 0, tags: [IMPORT_PHOTO_TAG]},
    ]);
    assert.equal(cover, undefined);
});
