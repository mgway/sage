import assert from 'node:assert/strict';
import test from 'node:test';
import {comparePhotosByFileName, normalizeOriginalFileName} from './photoFileName.js';

test('original file names keep the base name', () => {
    assert.equal(normalizeOriginalFileName('  card-2.jpg '), 'card-2.jpg');
    assert.equal(normalizeOriginalFileName('C:\\scans\\card-2.jpg'), 'card-2.jpg');
    assert.equal(normalizeOriginalFileName('scans/card-2.jpg'), 'card-2.jpg');
    assert.equal(normalizeOriginalFileName('   '), null);
});

test('photos sort in filename order', () => {
    const photos = [
        {fileName: 'card-10.jpg', position: 0},
        {fileName: 'card-2.jpg', position: 1},
        {fileName: 'Card-1.JPG', position: 2},
    ];
    const ordered = [...photos].sort(comparePhotosByFileName).map((photo) => photo.fileName);
    assert.deepEqual(ordered, ['Card-1.JPG', 'card-2.jpg', 'card-10.jpg']);
});

test('photos without a file name keep their position', () => {
    const photos = [
        {fileName: null, position: 1},
        {fileName: null, position: 0},
    ];
    const ordered = [...photos].sort(comparePhotosByFileName).map((photo) => photo.position);
    assert.deepEqual(ordered, [0, 1]);
});
