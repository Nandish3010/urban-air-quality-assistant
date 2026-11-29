'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

/** Start the server on a random port for a test. */
function listen() {
  return new Promise((resolve) => server.listen(0, () => resolve(server.address().port)));
}

test('healthz, index, validation and 404', async (t) => {
  const port = await listen();
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${port}`;
  assert.strictEqual((await fetch(`${base}/healthz`)).status, 200);
  const page = await fetch(`${base}/`);
  assert.match(await page.text(), /Urban Air Quality Assistant/);
  const bad = await fetch(`${base}/api/advice`, { method: 'POST', body: JSON.stringify({ city: '' }) });
  assert.strictEqual(bad.status, 400);
  const garbage = await fetch(`${base}/api/advice`, { method: 'POST', body: '{nope' });
  assert.strictEqual(garbage.status, 400);
  assert.strictEqual((await fetch(`${base}/nope`)).status, 404);
});
