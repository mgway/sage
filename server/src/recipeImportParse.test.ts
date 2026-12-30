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

    it('rewrites fraction glyphs as digits and a slash', () => {
        const recipe = mapExtractedRecipe({
            title: '½ Batch cookies',
            notes: 'Use 1½ cups water',
            ingredients: [
                {quantity: '½', unit: 'cup', name: 'flour'},
                {quantity: '1½', unit: 'tsp', name: 'salt'},
                {quantity: 'to taste', unit: null, name: 'pepper', note: 'about ¼ tsp'},
                {quantity: null, unit: null, name: 'milk', note: '1⁄2 cup if needed'},
            ],
            steps: ['Stir in ¾ cup sugar', 'Bake 1 ½ hours'],
        });
        assert.equal(recipe.title, '1/2 Batch cookies');
        assert.equal(recipe.notes, 'Use 1 1/2 cups water');
        assert.equal(recipe.ingredients[0]?.quantity, '0.5');
        assert.equal(recipe.ingredients[1]?.quantity, '1.5');
        assert.equal(recipe.ingredients[2]?.note, 'about 1/4 tsp; to taste');
        assert.equal(recipe.ingredients[3]?.note, '1/2 cup if needed');
        assert.deepEqual(recipe.steps, ['Stir in 3/4 cup sugar', 'Bake 1 1/2 hours']);
    });

    it('keeps one cuisine and one course from suggested tags', () => {
        const recipe = mapExtractedRecipe({
            title: 'Hummus',
            tags: ['middle eastern', 'side dish', 'easy', "hors d'oeuvre"],
        });
        assert.deepEqual(recipe.tags, ['middle eastern', 'side']);
    });
});
