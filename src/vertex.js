'use strict';

const config = require('./config');
const { SYSTEM_INSTRUCTION, RESPONSE_SCHEMA, buildPrompt } = require('./prompt');
const { isValidAdvice } = require('./advice');

const TOKEN_EXPIRY_MARGIN_S = 60;
let cachedToken = { value: '', expiresAt: 0 };

/**
 * Read a value from the Cloud Run metadata server.
 * @param {string} route metadata path
 * @param {typeof fetch} fetchImpl fetch implementation
 * @returns {Promise<object|string>} JSON for token routes, text otherwise
 */
async function readMetadata(route, fetchImpl) {
  const response = await fetchImpl(`${config.METADATA_URL}/${route}`, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(config.UPSTREAM_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`metadata ${response.status}`);
  return route.endsWith('/token') ? response.json() : response.text();
}

/**
 * Get a bearer token: the Cloud Run service account in production, or VERTEX_ACCESS_TOKEN locally.
 * @param {typeof fetch} fetchImpl fetch implementation
 * @returns {Promise<string>} access token
 */
async function getAccessToken(fetchImpl) {
  if (process.env.VERTEX_ACCESS_TOKEN) return process.env.VERTEX_ACCESS_TOKEN;
  if (Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const token = await readMetadata('instance/service-accounts/default/token', fetchImpl);
  cachedToken = {
    value: token.access_token,
    expiresAt: Date.now() + (token.expires_in - TOKEN_EXPIRY_MARGIN_S) * 1000,
  };
  return cachedToken.value;
}

/**
 * Resolve the Vertex AI generateContent URL for the current project.
 * @param {typeof fetch} fetchImpl fetch implementation
 * @returns {Promise<string>} endpoint URL
 */
async function getVertexUrl(fetchImpl) {
  const project = process.env.GOOGLE_CLOUD_PROJECT || (await readMetadata('project/project-id', fetchImpl));
  const { VERTEX_LOCATION: location, GEMINI_MODEL: model } = config;
  return `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;
}

/**
 * Ask Gemini (via Vertex AI) for structured, personalised advice.
 * @param {object} input validated user input
 * @param {object|null} air live air data
 * @param {typeof fetch} [fetchImpl] fetch implementation (injectable for tests)
 * @returns {Promise<object>} validated advice JSON
 */
async function askGemini(input, air, fetchImpl = fetch) {
  const response = await fetchImpl(await getVertexUrl(fetchImpl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getAccessToken(fetchImpl)}` },
    signal: AbortSignal.timeout(config.UPSTREAM_TIMEOUT_MS),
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
  const advice = JSON.parse(data.candidates[0].content.parts[0].text);
  if (!isValidAdvice(advice)) throw new Error('Gemini returned an unexpected shape');
  return advice;
}

module.exports = { askGemini, getVertexUrl };
