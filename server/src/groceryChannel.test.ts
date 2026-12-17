import assert from 'node:assert/strict';
import test from 'node:test';
import {groceryListChannel, parseGroceryListChannel} from './groceryChannel.js';

const SPACE = '01ARZ3NDEKTSV4RRFFQ69G5FAV';
const LIST = '01BX5ZZKBKACTAV9WEVGEMMVRZ';

test('a grocery channel is the space and list', () => {
    assert.equal(groceryListChannel(SPACE, LIST), `/grocery/${SPACE}/${LIST}`);
    assert.deepEqual(parseGroceryListChannel(`/grocery/${SPACE}/${LIST}`), {spaceId: SPACE, listId: LIST});
    assert.deepEqual(parseGroceryListChannel(['grocery', SPACE, LIST]), {spaceId: SPACE, listId: LIST});
});

test('a grocery channel rejects wildcards and other namespaces', () => {
    assert.equal(parseGroceryListChannel('/grocery/*'), null);
    assert.equal(parseGroceryListChannel(`/grocery/${SPACE}/*`), null);
    assert.equal(parseGroceryListChannel(`/recipes/${SPACE}/${LIST}`), null);
    assert.equal(parseGroceryListChannel(`/grocery/${SPACE}`), null);
    assert.equal(parseGroceryListChannel(`/grocery/${SPACE}/${LIST}/extra`), null);
    assert.equal(parseGroceryListChannel(`/grocery/${SPACE.toLowerCase()}/${LIST}`), null);
});
