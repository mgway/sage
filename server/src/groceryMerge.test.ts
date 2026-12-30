import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {applyIncomingItems, type GroceryLine, type IncomingGroceryItem} from './groceryMerge.js';

function line(partial: Partial<GroceryLine> & Pick<GroceryLine, 'id' | 'name'>): GroceryLine {
    return {
        note: null,
        quantity: null,
        unit: null,
        checked: false,
        position: 0,
        ...partial,
    };
}

function apply(lines: GroceryLine[], incoming: IncomingGroceryItem[], place?: 'start' | 'end'): GroceryLine[] {
    let n = 0;
    return applyIncomingItems(lines, incoming, () => `new-${++n}`, place ? {place} : undefined);
}

describe('applyIncomingItems', () => {
    it('sums compatible units into the unit already on the list', () => {
        const result = apply(
            [line({id: 'a', name: 'flour', quantity: '1', unit: 'CUP', position: 0})],
            [{name: 'Flour', quantity: '2', unit: 'TBSP'}],
        );
        assert.equal(result.length, 1);
        assert.equal(result[0]?.quantity, '1.125');
        assert.equal(result[0]?.unit, 'CUP');
        assert.equal(result[0]?.position, 0);
    });

    it('folds plurals and ignores notes when matching', () => {
        const result = apply(
            [line({id: 'a', name: 'onion', quantity: '1', unit: 'PIECE', note: 'the good brand', position: 2})],
            [{name: 'Onions', quantity: '2', unit: 'PIECE', note: 'if on sale'}],
        );
        assert.equal(result.length, 1);
        assert.equal(result[0]?.quantity, '3');
        assert.equal(result[0]?.note, 'the good brand');
    });

    it('keeps an incoming note only when a new line is created', () => {
        const result = apply([], [{name: 'butter', quantity: '1', unit: 'LB', note: 'unsalted'}]);
        assert.equal(result[0]?.note, 'unsalted');
        assert.equal(result[0]?.position, 0);
    });

    it('does not merge different words, incompatible units, or a measured line with an unmeasured one', () => {
        const start = [
            line({id: 'a', name: 'onion', quantity: '1', unit: 'PIECE', position: 0}),
            line({id: 'b', name: 'flour', quantity: '1', unit: 'CUP', position: 1}),
            line({id: 'c', name: 'salt', position: 2}),
        ];
        const result = apply(start, [
            {name: 'yellow onion', quantity: '1', unit: 'PIECE'},
            {name: 'flour', quantity: '100', unit: 'G'},
            {name: 'salt', quantity: '1', unit: 'TSP'},
        ]);
        assert.equal(result.length, 6);
        assert.equal(result[3]?.name, 'yellow onion');
        assert.equal(result[4]?.unit, 'G');
        assert.equal(result[5]?.name, 'salt');
        assert.equal(result[2]?.quantity, null);
    });

    it('does not duplicate an unmeasured line and does not merge into a checked line', () => {
        const unmeasured = apply(
            [line({id: 'a', name: 'parsley', position: 0})],
            [{name: 'Parsley'}],
        );
        assert.equal(unmeasured.length, 1);

        const checked = apply(
            [line({id: 'a', name: 'milk', quantity: '1', unit: 'CUP', checked: true, position: 0})],
            [{name: 'milk', quantity: '1', unit: 'CUP'}],
        );
        assert.equal(checked.length, 2);
        assert.equal(checked[1]?.checked, false);
        assert.equal(checked[1]?.position, 1);
    });

    it('sums weight conversions and a second add of the same item', () => {
        const once = apply(
            [line({id: 'a', name: 'chicken', quantity: '1', unit: 'KG', position: 4})],
            [{name: 'chicken', quantity: '500', unit: 'G'}],
        );
        assert.equal(once[0]?.quantity, '1.5');
        const twice = apply(once, [{name: 'chicken', quantity: '8', unit: 'OZ'}]);
        assert.equal(twice.length, 1);
        assert.equal(twice[0]?.unit, 'KG');
        assert.equal(twice[0]?.quantity, '1.726796');
    });

    it('appends after checked lines and leaves their positions alone', () => {
        const result = apply(
            [
                line({id: 'a', name: 'eggs', quantity: '6', unit: 'PIECE', position: 0}),
                line({id: 'b', name: 'bread', checked: true, position: 5}),
            ],
            [{name: 'butter', quantity: '1', unit: 'LB'}],
        );
        assert.equal(result[2]?.position, 6);
        assert.equal(result[1]?.position, 5);
    });

    it('places new lines at the top in add order and shifts existing positions', () => {
        const result = apply(
            [
                line({id: 'a', name: 'eggs', quantity: '6', unit: 'PIECE', position: 0}),
                line({id: 'b', name: 'bread', position: 1}),
            ],
            [
                {name: 'milk'},
                {name: 'butter'},
            ],
            'start',
        );
        assert.deepEqual(result.map((item) => item.name), ['milk', 'butter', 'eggs', 'bread']);
        assert.deepEqual(result.map((item) => item.position), [0, 1, 2, 3]);
    });
});
