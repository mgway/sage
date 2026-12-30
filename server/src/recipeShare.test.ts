import assert from 'node:assert/strict';
import test from 'node:test';
import {objectKeyFromPublicUrl, photoExtensionFromKey, recipePhotoOriginalKey, recipePhotoThumbKey} from './photoMedia.js';

test('share photo keys stay under the destination recipe', () => {
    assert.equal(
        recipePhotoOriginalKey('space-b', 'recipe-b', 'photo-b', 'jpg'),
        'spaces/space-b/recipes/recipe-b/photos/photo-b/original.jpg',
    );
    assert.equal(
        recipePhotoThumbKey('space-b', 'recipe-b', 'photo-b'),
        'spaces/space-b/recipes/recipe-b/photos/photo-b/thumb.webp',
    );
});

test('public photo urls resolve to object keys for copying', () => {
    assert.equal(
        objectKeyFromPublicUrl(
            'https://media.example',
            'https://media.example/spaces/space-a/recipes/recipe-a/photos/photo-a/original.jpg',
        ),
        'spaces/space-a/recipes/recipe-a/photos/photo-a/original.jpg',
    );
    assert.equal(photoExtensionFromKey('spaces/space-a/recipes/recipe-a/photos/photo-a/original.webp'), 'webp');
});
