'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { aqiCategory } = require('../src/aqi');
const { buildPrompt, RESPONSE_SCHEMA } = require('../src/prompt');
const { isValidAdvice } = require('../src/advice');
const { validateInput } = require('../src/validation');

const tip = { title: 't', action: 'a', impact: 'i' };
const goodAdvice = {
  summary: 's',
  risk_level: 'High',
  impact_summary: 'x',
  daily_routines: [tip],
  indoor_hacks: [tip],
  alternatives: [{ instead_of: 'a', switch_to: 'b', impact: 'c' }],
};

test('aqi categories cover every band', () => {
  assert.strictEqual(aqiCategory(40), 'Good');
  assert.strictEqual(aqiCategory(100), 'Moderate');
  assert.strictEqual(aqiCategory(150), 'Unhealthy for sensitive groups');
  assert.strictEqual(aqiCategory(180), 'Unhealthy');
  assert.strictEqual(aqiCategory(250), 'Very unhealthy');
  assert.strictEqual(aqiCategory(400), 'Hazardous');
});

test('prompt includes live data when available and flags absence otherwise', () => {
  const input = validateInput({ city: 'Delhi', health: 'asthma' }).value;
  const withAir = buildPrompt(input, { place: 'Delhi', aqi: 320, pm25: 200, pm10: 300 });
  assert.match(withAir, /US AQI 320 \(Hazardous\)/);
  assert.match(withAir, /asthma/);
  assert.match(buildPrompt(input, null), /unavailable/);
});

test('response schema requires every advice section', () => {
  assert.deepStrictEqual(RESPONSE_SCHEMA.required.sort(), [
    'alternatives',
    'daily_routines',
    'impact_summary',
    'indoor_hacks',
    'risk_level',
    'summary',
  ]);
});

test('isValidAdvice accepts good advice and rejects malformed shapes', () => {
  assert.strictEqual(isValidAdvice(goodAdvice), true);
  assert.strictEqual(isValidAdvice(null), false);
  assert.strictEqual(isValidAdvice({ ...goodAdvice, summary: '' }), false);
  assert.strictEqual(isValidAdvice({ ...goodAdvice, daily_routines: [] }), false);
  assert.strictEqual(isValidAdvice({ ...goodAdvice, alternatives: [{ instead_of: 'a' }] }), false);
});
