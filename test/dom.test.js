'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { JSDOM } = require('jsdom');
const { goodAdvice } = require('./fixtures');

const PAGE = `<form id="form"><select id="homeType"></select><select id="commute"></select>
<input id="city" maxlength="10"><textarea id="notes" maxlength="10"></textarea></form><div id="results" tabindex="-1"></div>`;

/** Create a fresh DOM and expose it as globals for the browser modules. */
function setupDom() {
  const dom = new JSDOM(PAGE);
  globalThis.document = dom.window.document;
  return dom.window.document;
}

test('renderResults builds all sections and focuses the region', async () => {
  const doc = setupDom();
  const { renderResults } = await import('../public/js/render.mjs');
  const results = doc.getElementById('results');
  renderResults(results, { air: { place: 'Delhi', aqi: 220, pm25: 150, pm10: 200 }, advice: goodAdvice });
  assert.deepStrictEqual(
    [...results.querySelectorAll('h2')].map((h) => h.textContent),
    ['Low-emission daily routines', 'Indoor air quality hacks', 'Sustainable alternatives', 'Your overall impact'],
  );
  assert.match(results.textContent, /AQI 220/);
  assert.match(results.textContent, /Risk level: High/);
  assert.strictEqual(doc.activeElement, results);
});

test('renderResults escapes model output instead of injecting markup', async () => {
  const doc = setupDom();
  const { renderResults } = await import('../public/js/render.mjs');
  const results = doc.getElementById('results');
  const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  renderResults(results, { air: null, advice: { ...goodAdvice, summary: evil } });
  assert.strictEqual(results.querySelectorAll('img, script').length, 0);
  assert.ok(results.textContent.includes(evil));
  assert.match(results.textContent, /Live air data was unavailable/);
});

test('renderStatus and renderError set accessible roles', async () => {
  const doc = setupDom();
  const { renderStatus, renderError } = await import('../public/js/render.mjs');
  const results = doc.getElementById('results');
  renderStatus(results, 'Loading');
  assert.strictEqual(results.querySelector('[role=status]').textContent, 'Loading');
  renderError(results, 'Oops');
  assert.strictEqual(results.querySelector('[role=alert]').textContent, 'Oops');
});

test('applyOptions fills selects from server options and applies length limits', async () => {
  const doc = setupDom();
  const { applyOptions } = await import('../public/js/options.mjs');
  applyOptions(doc, { homeTypes: ['a', 'b'], commuteModes: ['x', 'y'], defaultCommute: 'y', maxFieldLength: 42 });
  assert.deepStrictEqual(
    [...doc.getElementById('homeType').options].map((o) => o.value),
    ['a', 'b'],
  );
  assert.strictEqual(doc.getElementById('homeType').value, 'a');
  assert.strictEqual(doc.getElementById('commute').value, 'y');
  assert.strictEqual(doc.getElementById('city').maxLength, 42);
  assert.strictEqual(doc.getElementById('notes').maxLength, 42);
});

test('byId throws a clear error for missing elements', async () => {
  const doc = setupDom();
  const { byId } = await import('../public/js/dom.mjs');
  assert.strictEqual(byId('city', doc).id, 'city');
  assert.throws(() => byId('nope', doc), /Missing element #nope/);
});
