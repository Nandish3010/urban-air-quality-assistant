'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateInput, cleanText } = require('../src/validation');

test('rejects empty or too-short city', () => {
  assert.strictEqual(validateInput({ city: ' ' }).ok, false);
  assert.strictEqual(validateInput({ city: 'x' }).ok, false);
  assert.strictEqual(validateInput(undefined).ok, false);
});

test('normalises unknown options to defaults and strips control chars', () => {
  const result = validateInput({ city: 'Delhi\n', homeType: 'castle', commute: 'jetpack' });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.value.city, 'Delhi');
  assert.strictEqual(result.value.homeType, 'apartment');
  assert.strictEqual(result.value.commute, 'public transport');
});

test('accepts allowed options', () => {
  const result = validateInput({ city: 'Lahore', homeType: 'independent house', commute: 'cycle / walk' });
  assert.strictEqual(result.value.homeType, 'independent house');
  assert.strictEqual(result.value.commute, 'cycle / walk');
});

test('caps long free text and coerces non-strings', () => {
  assert.strictEqual(validateInput({ city: 'x'.repeat(1000) }).value.city.length, 300);
  assert.strictEqual(cleanText(12345), '12345');
  assert.strictEqual(cleanText(null), '');
});
