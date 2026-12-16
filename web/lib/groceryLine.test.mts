import assert from 'node:assert/strict';
import test from 'node:test';
import {parseGroceryLine} from './groceryLine.ts';

test('parses quantity, unit, name, and note', () => {
  assert.deepEqual(parseGroceryLine('1.5 lbs ground beef -- 80/20'), {
    name: 'ground beef',
    note: '80/20',
    quantity: '1.5',
    unit: 'LB',
  });
});

test('parses a quantity without a unit', () => {
  assert.deepEqual(parseGroceryLine('1 white bread'), {
    name: 'white bread',
    note: null,
    quantity: '1',
    unit: null,
  });
});

test('parses a name alone', () => {
  assert.deepEqual(parseGroceryLine('paper towels'), {
    name: 'paper towels',
    note: null,
    quantity: null,
    unit: null,
  });
});

test('parses a fraction and a multi-word unit', () => {
  assert.deepEqual(parseGroceryLine('1/2 fl oz vanilla'), {
    name: 'vanilla',
    note: null,
    quantity: '0.5',
    unit: 'FL_OZ',
  });
});
