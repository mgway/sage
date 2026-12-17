import assert from 'node:assert/strict';
import test from 'node:test';
import {combineMenuIngredients} from './menuIngredients.js';

test('combineMenuIngredients sums matching names and compatible units', () => {
    const lines = combineMenuIngredients([
        [
            {name: 'For the cake', section: true},
            {name: 'onion', quantity: '1', unit: 'CUP'},
            {name: 'salt', quantity: null, unit: null},
        ],
        [
            {name: 'Frosting', section: true},
            {name: 'onions', quantity: '8', unit: 'TBSP'},
            {name: 'Salt', quantity: null, unit: null},
            {name: 'butter', quantity: '2', unit: 'TBSP'},
        ],
    ]);
    assert.deepEqual(lines.map((line) => [line.name, line.quantity, line.unit]), [
        ['onion', '1.5', 'CUP'],
        ['salt', null, null],
        ['butter', '2', 'TBSP'],
    ]);
});
