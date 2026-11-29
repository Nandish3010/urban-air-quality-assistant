'use strict';
const test = require('node:test');
const assert = require('node:assert');

const load = () => import('../public/js/viewModel.mjs');

test('tipsToCards maps title/action/impact to heading/detail/impact', async () => {
  const { tipsToCards } = await load();
  assert.deepStrictEqual(tipsToCards([{ title: 'T', action: 'A', impact: 'I' }]), [
    { heading: 'T', detail: 'A', impact: 'I' },
  ]);
});

test('swapsToCards prefixes the heading with "Instead of"', async () => {
  const { swapsToCards } = await load();
  assert.deepStrictEqual(swapsToCards([{ instead_of: 'car', switch_to: 'metro', impact: 'less CO2' }]), [
    { heading: 'Instead of car', detail: 'metro', impact: 'less CO2' },
  ]);
});

test('describeAir formats live data and returns null without it', async () => {
  const { describeAir, SECTIONS } = await load();
  assert.strictEqual(describeAir(null), null);
  assert.deepStrictEqual(describeAir({ place: 'Delhi', aqi: 220, pm25: 150 }), {
    headline: 'AQI 220',
    detail: 'Delhi · PM2.5 150 µg/m³',
  });
  assert.strictEqual(SECTIONS.length, 2);
});
