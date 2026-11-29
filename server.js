'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { validateInput, buildPrompt, SYSTEM_INSTRUCTION, RESPONSE_SCHEMA } = require('./lib');

const PORT = Number(process.env.PORT) || 8080;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const VERTEX_LOCATION = process.env.VERTEX_LOCATION || 'us-central1';
const METADATA_URL = 'http://metadata.google.internal/computeMetadata/v1';
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const MAX_BODY_BYTES = 10_000;
const RATE_LIMIT = { windowMs: 60_000, max: 12 };
const hits = new Map();

/**
 * Simple in-memory per-IP rate limiter.
 * @param {string} ip client address
 * @returns {boolean} true if the request is allowed
 */
function allowRequest(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length <= RATE_LIMIT.max;
}

/**
 * Fetch live air quality for a place name (no API key needed).
 * @param {string} city place name
 * @returns {Promise<object|null>} air data or null on any failure
 */
async function fetchAirQuality(city) {
  try {
    const geo = await (await fetch(`${GEOCODE_URL}?name=${encodeURIComponent(city)}&count=1`)).json();
    const spot = geo.results?.[0];
    if (!spot) return null;
    const query = `latitude=${spot.latitude}&longitude=${spot.longitude}&current=us_aqi,pm2_5,pm10`;
    const air = (await (await fetch(`${AIR_URL}?${query}`)).json()).current;
    if (!air || typeof air.us_aqi !== 'number') return null;
    const place = [spot.name, spot.admin1, spot.country].filter(Boolean).join(', ');
    return { place, aqi: air.us_aqi, pm25: air.pm2_5, pm10: air.pm10 };
  } catch {
    return null;
  }
}

/**
 * Read a value from the Cloud Run metadata server.
 * @param {string} route metadata path
 * @returns {Promise<object|string>} response body
 */
async function readMetadata(route) {
  const response = await fetch(`${METADATA_URL}/${route}`, { headers: { 'Metadata-Flavor': 'Google' } });
  if (!response.ok) throw new Error(`metadata ${response.status}`);
  return route.endsWith('/token') ? response.json() : response.text();
}

let cachedToken = { value: '', expiresAt: 0 };

/**
 * Get an OAuth token for Vertex AI: the Cloud Run service account in production,
 * or VERTEX_ACCESS_TOKEN for local development. Tokens are cached until near expiry.
 * @returns {Promise<string>} bearer token
 */
async function getAccessToken() {
  if (process.env.VERTEX_ACCESS_TOKEN) return process.env.VERTEX_ACCESS_TOKEN;
  if (Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const token = await readMetadata('instance/service-accounts/default/token');
  cachedToken = { value: token.access_token, expiresAt: Date.now() + (token.expires_in - 60) * 1000 };
  return cachedToken.value;
}

/**
 * Resolve the Vertex AI generateContent URL for the current project.
 * @returns {Promise<string>} endpoint URL
 */
async function getVertexUrl() {
  const project = process.env.GOOGLE_CLOUD_PROJECT || (await readMetadata('project/project-id'));
  const host = `${VERTEX_LOCATION}-aiplatform.googleapis.com`;
  return `https://${host}/v1/projects/${project}/locations/${VERTEX_LOCATION}/publishers/google/models/${GEMINI_MODEL}:generateContent`;
}

/**
 * Ask Gemini (via Vertex AI) for structured, personalised advice.
 * @param {object} input validated user input
 * @param {object|null} air live air data
 * @returns {Promise<object>} parsed advice JSON
 */
async function askGemini(input, air) {
  const response = await fetch(await getVertexUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getAccessToken()}` },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts: [{ text: buildPrompt(input, air) }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });
  if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
  const data = await response.json();
  return JSON.parse(data.candidates[0].content.parts[0].text);
}

/**
 * Read and parse a size-limited JSON request body.
 * @param {http.IncomingMessage} req request
 * @returns {Promise<object>} parsed body
 */
function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) req.destroy();
    });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

/**
 * Send a JSON response.
 * @param {http.ServerResponse} res response
 * @param {number} status HTTP status
 * @param {object} payload body
 */
function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

/**
 * Handle POST /api/advice.
 * @param {http.IncomingMessage} req request
 * @param {http.ServerResponse} res response
 */
async function handleAdvice(req, res) {
  if (!allowRequest(req.socket.remoteAddress || 'unknown')) {
    return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
  }
  let body;
  try { body = await readJson(req); } catch { return sendJson(res, 400, { error: 'Invalid request.' }); }
  const checked = validateInput(body);
  if (!checked.ok) return sendJson(res, 400, { error: checked.error });
  try {
    const air = await fetchAirQuality(checked.value.city);
    const advice = await askGemini(checked.value, air);
    return sendJson(res, 200, { air, advice });
  } catch (err) {
    console.error('advice failed:', err.message);
    return sendJson(res, 502, { error: 'Could not generate advice right now. Please try again.' });
  }
}

const STATIC_FILE = path.join(__dirname, 'public', 'index.html');

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/advice') return handleAdvice(req, res);
  if (req.method === 'GET' && req.url === '/healthz') return sendJson(res, 200, { ok: true });
  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return fs.createReadStream(STATIC_FILE).pipe(res);
  }
  return sendJson(res, 404, { error: 'Not found' });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Urban Air Quality Assistant on :${PORT}`));
}

module.exports = { server };
