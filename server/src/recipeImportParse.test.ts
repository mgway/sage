import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {extractJsonObject, mapExtractedRecipe} from './recipeImportParse.js';

describe('recipe import parse', () => {
    it('reads JSON wrapped in a fence', () => {
        const parsed = extractJsonObject('```json\n{"title":"Soup"}\n```');
        assert.deepEqual(parsed, {title: 'Soup'});
    });

    it('maps a recipe and keeps ranges out of the quantity', () => {
        const recipe = mapExtractedRecipe({
            title: '  Tomato soup ',
            servings: '4',
            prepMinutes: 10,
            cookMinutes: 0,
            notes: 'Family recipe',
            source: 'Card box',
            tags: ['Italian cuisine', 'soup', ' Weeknight ', 'entree'],
            ingredients: [
                {quantity: '1/2', unit: 'cup', name: 'onion', note: 'diced'},
                {quantity: '1 1/2', unit: 'tsp', name: 'salt'},
                {quantity: 'to taste', unit: 'pinch', name: 'pepper'},
                {quantity: '2', unit: 'handfuls', name: 'basil', note: 'torn'},
                {quantity: null, unit: null, name: 'olive oil'},
            ],
            steps: [' Simmer ', '', 'Serve'],
        });
        assert.equal(recipe.title, 'Tomato soup');
        assert.equal(recipe.servings, 4);
        assert.equal(recipe.prepMinutes, 10);
        assert.equal(recipe.cookMinutes, null);
        assert.deepEqual(recipe.tags, ['italian', 'soup']);
        assert.deepEqual(recipe.ingredients[0], {quantity: '0.5', unit: 'CUP', name: 'onion', note: 'diced'});
        assert.equal(recipe.ingredients[1]?.quantity, '1.5');
        assert.equal(recipe.ingredients[1]?.unit, 'TSP');
        assert.equal(recipe.ingredients[2]?.quantity, null);
        assert.equal(recipe.ingredients[2]?.unit, 'PINCH');
        assert.equal(recipe.ingredients[2]?.note, 'to taste');
        assert.equal(recipe.ingredients[3]?.unit, null);
        assert.match(recipe.ingredients[3]?.note ?? '', /handfuls/);
        assert.equal(recipe.ingredients[4]?.quantity, null);
        assert.deepEqual(recipe.steps, ['Simmer', 'Serve']);
    });

    it('keeps one cuisine and one course from suggested tags', () => {
        const recipe = mapExtractedRecipe({
            title: 'Hummus',
            tags: ['middle eastern', 'side dish', 'easy', "hors d'oeuvre"],
        });
        assert.deepEqual(recipe.tags, ['middle eastern', 'side']);
    });
});
