import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {extractPageContentForLlm, validateImportUrl} from './recipeImportUrl.js';

describe('validateImportUrl', () => {
    it('accepts http and https urls', () => {
        assert.equal(validateImportUrl(' https://example.com/recipes/soup '), 'https://example.com/recipes/soup');
        assert.equal(validateImportUrl('http://cooking.example.org/pasta?a=1'), 'http://cooking.example.org/pasta?a=1');
    });

    it('rejects non-http protocols and local/private hosts', () => {
        assert.throws(() => validateImportUrl(''));
        assert.throws(() => validateImportUrl('ftp://example.com/recipe'));
        assert.throws(() => validateImportUrl('file:///etc/passwd'));
        assert.throws(() => validateImportUrl('http://localhost:3000/recipe'));
        assert.throws(() => validateImportUrl('http://127.0.0.1/recipe'));
        assert.throws(() => validateImportUrl('http://169.254.169.254/latest/meta-data/'));
        assert.throws(() => validateImportUrl('http://192.168.1.5/recipe'));
        assert.throws(() => validateImportUrl('http://10.0.0.1/recipe'));
        assert.throws(() => validateImportUrl('https://user:pass@example.com/recipe'));
    });
});

describe('extractPageContentForLlm', () => {
    it('extracts recipe json-ld and strips scripts/styles from visible text', () => {
        const html = `
            <html>
              <head>
                <title>Tomato Soup</title>
                <style>.ad { display: none; }</style>
                <script>console.log('tracking');</script>
                <script type="application/ld+json">
                  {"@type":"Recipe","name":"Tomato Soup","recipeIngredient":["2 cans tomatoes"]}
                </script>
              </head>
              <body>
                <h1>Tomato Soup</h1>
                <p>Simmer 1 &frac12; cups broth &amp; tomatoes.</p>
              </body>
            </html>
        `;
        const extracted = extractPageContentForLlm(html, 'https://example.com/soup');
        assert.match(extracted, /URL: https:\/\/example\.com\/soup/);
        assert.match(extracted, /Structured recipe data \(JSON-LD\):/);
        assert.match(extracted, /"recipeIngredient":\["2 cans tomatoes"\]/);
        assert.match(extracted, /Simmer 1 1\/2 cups broth & tomatoes\./);
        assert.doesNotMatch(extracted, /tracking/);
        assert.doesNotMatch(extracted, /\.ad \{/);
    });
});
