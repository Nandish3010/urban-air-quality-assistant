'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateInput, aqiCategory, buildPrompt } = require('../lib');

test('rejects empty city', () => {
  assert.strictEqual(validateInput({ city: ' ' }).ok, false);
});

test('normalises unknown options to defaults and strips control chars', () => {
  const result = validateInput({ city: 'Delhi\n', homeType: 'castle', commute: 'jetpack' });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.value.city, 'Delhi');
  assert.strictEqual(result.value.homeType, 'apartment');
  assert.strictEqual(result.value.commute, 'public transport');
});

test('caps long free text', () => {
  const result = validateInput({ city: 'x'.repeat(1000) });
  assert.strictEqual(result.value.city.length, 300);
});

test('aqi categories', () => {
  assert.strictEqual(aqiCategory(40), 'Good');
  assert.strictEqual(aqiCategory(180), 'Unhealthy');
  assert.strictEqual(aqiCategory(400), 'Hazardous');
});

test('prompt includes live data when available and flags absence otherwise', () => {
  const input = validateInput({ city: 'Delhi' }).value;
  assert.match(buildPrompt(input, { place: 'Delhi', aqi: 320, pm25: 200, pm10: 300 }), /US AQI 320/);
  assert.match(buildPrompt(input, null), /unavailable/);
});
