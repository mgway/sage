import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {addQuantities, convertQuantity, normalizeQuantity, unitsCompatible} from './units.js';

describe('units', () => {
    it('normalizes decimals and rejects junk', () => {
        assert.equal(normalizeQuantity(' 1.50 '), '1.5');
        assert.equal(normalizeQuantity(''), null);
        assert.equal(normalizeQuantity(null), null);
        assert.throws(() => normalizeQuantity('-1'));
        assert.throws(() => normalizeQuantity('a lot'));
    });

    it('converts common volume and weight units', () => {
        assert.equal(convertQuantity('2', 'TBSP', 'CUP'), '0.125');
        assert.equal(convertQuantity('16', 'TBSP', 'CUP'), '1');
        assert.equal(convertQuantity('1', 'PT', 'CUP'), '2');
        assert.equal(convertQuantity('1', 'QT', 'CUP'), '4');
        assert.equal(convertQuantity('1', 'GAL', 'QT'), '4');
        assert.equal(convertQuantity('2', 'CUP', 'PT'), '1');
        assert.equal(convertQuantity('8', 'OZ', 'LB'), '0.5');
        assert.equal(convertQuantity('500', 'G', 'KG'), '0.5');
        assert.equal(addQuantities('1', '0.125'), '1.125');
        assert.equal(addQuantities('1', '0.5'), '1.5');
    });

    it('treats volume and weight as incompatible and blank as its own unit', () => {
        assert.equal(unitsCompatible('CUP', 'TBSP'), true);
        assert.equal(unitsCompatible('GAL', 'PT'), true);
        assert.equal(unitsCompatible('CUP', 'G'), false);
        assert.equal(unitsCompatible('CUP', null), false);
        assert.equal(unitsCompatible(null, null), true);
        assert.equal(unitsCompatible('CLOVE', 'CLOVE'), true);
        assert.equal(unitsCompatible('CLOVE', 'CAN'), false);
    });
});
