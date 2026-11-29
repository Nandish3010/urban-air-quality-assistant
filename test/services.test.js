'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createRateLimiter } = require('../src/rateLimiter');
const { fetchAirQuality } = require('../src/airQuality');
const { askGemini, getVertexUrl, resetTokenCache } = require('../src/vertex');
const { goodAdvice: advice, sampleInput: input } = require('./fixtures');

const jsonResponse = (body, ok = true) => ({
  ok,
  status: ok ? 200 : 500,
  json: async () => body,
  text: async () => String(body),
});
test('rate limiter blocks after max and recovers after the window', () => {
  let clock = 0;
  const allow = createRateLimiter({ windowMs: 1000, max: 2 }, () => clock);
  assert.deepStrictEqual([allow('a'), allow('a'), allow('a')], [true, true, false]);
  assert.strictEqual(allow('b'), true);
  clock = 2000;
  assert.strictEqual(allow('a'), true);
});

test('fetchAirQuality returns parsed readings', async () => {
  const fakeFetch = async (url) =>
    url.includes('geocoding')
      ? jsonResponse({ results: [{ name: 'Delhi', admin1: 'NCT', country: 'India', latitude: 1, longitude: 2 }] })
      : jsonResponse({ current: { us_aqi: 210, pm2_5: 150, pm10: 180 } });
  assert.deepStrictEqual(await fetchAirQuality('Delhi', fakeFetch), {
    place: 'Delhi, NCT, India',
    aqi: 210,
    pm25: 150,
    pm10: 180,
  });
});

test('fetchAirQuality returns null for unknown places and on failures', async () => {
  assert.strictEqual(await fetchAirQuality('zzz', async () => jsonResponse({ results: [] })), null);
  assert.strictEqual(
    await fetchAirQuality('x', async () => {
      throw new Error('offline');
    }),
    null,
  );
  assert.strictEqual(await fetchAirQuality('x', async () => jsonResponse({}, false)), null);
});

test('askGemini returns validated advice and sends a bearer token', async () => {
  process.env.VERTEX_ACCESS_TOKEN = 'test-token';
  process.env.GOOGLE_CLOUD_PROJECT = 'demo-project';
  let seen;
  const fakeFetch = async (url, options) => {
    seen = { url, options };
    return jsonResponse({ candidates: [{ content: { parts: [{ text: JSON.stringify(advice) }] } }] });
  };
  assert.deepStrictEqual(await askGemini(input, null, fakeFetch), advice);
  assert.match(seen.url, /projects\/demo-project\/locations\/.+\/publishers\/google\/models\//);
  assert.strictEqual(seen.options.headers.Authorization, 'Bearer test-token');
});

test('askGemini rejects malformed model output and upstream errors', async () => {
  process.env.VERTEX_ACCESS_TOKEN = 'test-token';
  process.env.GOOGLE_CLOUD_PROJECT = 'demo-project';
  const bad = async () => jsonResponse({ candidates: [{ content: { parts: [{ text: '{"summary":"only"}' }] } }] });
  await assert.rejects(() => askGemini(input, null, bad), /unexpected shape/);
  await assert.rejects(() => askGemini(input, null, async () => jsonResponse({}, false)), /Gemini returned/);
});

test('askGemini falls back to the Cloud Run metadata server and caches the token', async () => {
  resetTokenCache();
  delete process.env.VERTEX_ACCESS_TOKEN;
  delete process.env.GOOGLE_CLOUD_PROJECT;
  const calls = [];
  const fakeFetch = async (url, options) => {
    calls.push(url);
    if (url.endsWith('/token')) return jsonResponse({ access_token: 'meta-token', expires_in: 3600 });
    if (url.endsWith('project/project-id')) return jsonResponse('meta-project');
    assert.strictEqual(options.headers.Authorization, 'Bearer meta-token');
    assert.match(url, /projects\/meta-project\//);
    return jsonResponse({ candidates: [{ content: { parts: [{ text: JSON.stringify(advice) }] } }] });
  };
  await askGemini(input, null, fakeFetch);
  await askGemini(input, null, fakeFetch);
  assert.strictEqual(calls.filter((url) => url.endsWith('/token')).length, 1);
});

test('getVertexUrl uses the configured project and surfaces metadata failures', async () => {
  delete process.env.VERTEX_ACCESS_TOKEN;
  process.env.GOOGLE_CLOUD_PROJECT = 'demo-project';
  assert.match(await getVertexUrl(async () => jsonResponse({}, false)), /demo-project/);
  delete process.env.GOOGLE_CLOUD_PROJECT;
  await assert.rejects(() => getVertexUrl(async () => jsonResponse({}, false)), /metadata/);
});

test('askGemini reports a clear error when the model returns no content', async () => {
  process.env.VERTEX_ACCESS_TOKEN = 'test-token';
  process.env.GOOGLE_CLOUD_PROJECT = 'demo-project';
  const blocked = async () => jsonResponse({ candidates: [{ finishReason: 'SAFETY' }] });
  await assert.rejects(() => askGemini(input, null, blocked), /no content \(finish: SAFETY\)/);
  await assert.rejects(() => askGemini(input, null, async () => jsonResponse({})), /finish: unknown/);
});

test('metadata token without access_token is rejected', async () => {
  resetTokenCache();
  delete process.env.VERTEX_ACCESS_TOKEN;
  process.env.GOOGLE_CLOUD_PROJECT = 'demo-project';
  await assert.rejects(() => askGemini(input, null, async () => jsonResponse({})), /no access token/);
});

test('rate limiter sweeps stale keys once the window has passed', () => {
  let clock = 0;
  const allow = createRateLimiter({ windowMs: 1000, max: 1 }, () => clock);
  assert.strictEqual(allow('x'), true);
  assert.strictEqual(allow('x'), false);
  clock = 5000;
  assert.strictEqual(allow('y'), true);
  assert.strictEqual(allow('x'), true);
});
