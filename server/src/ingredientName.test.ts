import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {ingredientNameKey} from './ingredientName.js';

describe('ingredientNameKey', () => {
    it('folds case, whitespace, and regular plurals', () => {
        assert.equal(ingredientNameKey('  Onions '), ingredientNameKey('onion'));
        assert.equal(ingredientNameKey('Tomatoes'), ingredientNameKey('tomato'));
        assert.equal(ingredientNameKey('berries'), ingredientNameKey('berry'));
        assert.equal(ingredientNameKey('yellow onions'), ingredientNameKey('yellow onion'));
        assert.equal(ingredientNameKey('glasses'), ingredientNameKey('glass'));
    });

    it('keeps different words apart and does not stem non-plurals', () => {
        assert.notEqual(ingredientNameKey('yellow onion'), ingredientNameKey('onion'));
        assert.equal(ingredientNameKey('Asparagus'), 'asparagus');
        assert.equal(ingredientNameKey('couscous'), 'couscous');
        assert.equal(ingredientNameKey('rice'), 'rice');
        assert.equal(ingredientNameKey('glass'), 'glass');
    });
});
