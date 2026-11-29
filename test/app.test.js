'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createApp, clientKey } = require('../src/app');

const air = { place: 'Delhi', aqi: 200, pm25: 100, pm10: 120 };
const { goodAdvice: advice } = require('./fixtures');

/** Start an app on a random port and return its base URL plus a closer. */
async function start(deps) {
  const server = createApp(deps);
  await new Promise((resolve) => server.listen(0, resolve));
  const close = () => {
    server.closeAllConnections();
    server.close();
  };
  return { base: `http://127.0.0.1:${server.address().port}`, close };
}
const post = (base, body) =>
  fetch(`${base}/api/advice`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('serves static files with security headers and a healthcheck', async (t) => {
  const { base, close } = await start({});
  t.after(close);
  const page = await fetch(`${base}/`);
  assert.strictEqual(page.status, 200);
  assert.match(await page.text(), /Urban Air Quality Assistant/);
  assert.match(page.headers.get('content-security-policy'), /default-src 'none'/);
  assert.doesNotMatch(page.headers.get('content-security-policy'), /unsafe-inline/);
  assert.strictEqual(page.headers.get('x-content-type-options'), 'nosniff');
  assert.strictEqual((await fetch(`${base}/js/main.mjs`)).status, 200);
  assert.strictEqual((await fetch(`${base}/styles.css`)).status, 200);
  assert.strictEqual((await fetch(`${base}/api/health`)).status, 200);
});

test('unknown paths and path traversal return 404', async (t) => {
  const { base, close } = await start({});
  t.after(close);
  assert.strictEqual((await fetch(`${base}/nope`)).status, 404);
  assert.strictEqual((await fetch(`${base}/../server.js`)).status, 404);
});

test('POST /api/advice validates input', async (t) => {
  const { base, close } = await start({ getAir: async () => air, getAdvice: async () => advice });
  t.after(close);
  assert.strictEqual((await post(base, { city: '' })).status, 400);
  assert.strictEqual((await post(base, '{nope')).status, 400);
});

test('POST /api/advice returns air and advice on success', async (t) => {
  const { base, close } = await start({ getAir: async () => air, getAdvice: async () => advice });
  t.after(close);
  const response = await post(base, { city: 'Delhi' });
  assert.strictEqual(response.status, 200);
  assert.deepStrictEqual(await response.json(), { air, advice });
});

test('POST /api/advice maps upstream failures to 502 without leaking details', async (t) => {
  const { base, close } = await start({
    getAir: async () => air,
    getAdvice: async () => {
      throw new Error('secret detail');
    },
  });
  t.after(close);
  const response = await post(base, { city: 'Delhi' });
  assert.strictEqual(response.status, 502);
  assert.doesNotMatch(JSON.stringify(await response.json()), /secret/);
});

test('POST /api/advice is rate limited', async (t) => {
  const { base, close } = await start({ getAir: async () => air, getAdvice: async () => advice, limiter: () => false });
  t.after(close);
  assert.strictEqual((await post(base, { city: 'Delhi' })).status, 429);
});

test('oversized bodies get 413', async (t) => {
  const { base, close } = await start({ getAir: async () => air, getAdvice: async () => advice });
  t.after(close);
  const response = await post(base, { city: 'Delhi', notes: 'x'.repeat(20000) });
  assert.strictEqual(response.status, 413);
});

test('clientKey uses the rightmost X-Forwarded-For entry, then the socket address', () => {
  assert.strictEqual(clientKey({ headers: { 'x-forwarded-for': 'spoofed, 1.2.3.4' }, socket: {} }), '1.2.3.4');
  assert.strictEqual(clientKey({ headers: {}, socket: { remoteAddress: '9.9.9.9' } }), '9.9.9.9');
  assert.strictEqual(clientKey({ headers: {}, socket: {} }), 'unknown');
});

test('non-GET requests to static routes return 404', async (t) => {
  const { base, close } = await start({});
  t.after(close);
  assert.strictEqual((await fetch(`${base}/`, { method: 'POST', body: '{}' })).status, 404);
});

test('GET /api/options exposes the shared option lists', async (t) => {
  const { base, close } = await start({});
  t.after(close);
  const options = await (await fetch(`${base}/api/options`)).json();
  assert.ok(options.homeTypes.includes('apartment'));
  assert.ok(options.commuteModes.includes(options.defaultCommute));
  assert.strictEqual(options.maxFieldLength, 300);
});

test('serves every frontend module', async (t) => {
  const { base, close } = await start({});
  t.after(close);
  for (const file of ['main', 'render', 'viewModel', 'options', 'dom']) {
    const response = await fetch(`${base}/js/${file}.mjs`);
    assert.strictEqual(response.status, 200, file);
    assert.match(response.headers.get('content-type'), /javascript/);
  }
});
