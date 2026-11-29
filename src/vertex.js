'use strict';

const config = require('./config');
const { SYSTEM_INSTRUCTION, RESPONSE_SCHEMA, buildPrompt } = require('./prompt');
const { isValidAdvice } = require('./advice');

const TOKEN_EXPIRY_MARGIN_S = 60;
let cachedToken = { value: '', expiresAt: 0 };

/** Forget the cached token (used by tests). */
function resetTokenCache() {
  cachedToken = { value: '', expiresAt: 0 };
}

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
 * Get a bearer token: the Cloud Run service account in production, or an env override locally.
 * @param {typeof fetch} fetchImpl fetch implementation
 * @returns {Promise<string>} access token
 */
async function getAccessToken(fetchImpl) {
  const override = config.accessTokenOverride();
  if (override) return override;
  if (Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const token = await readMetadata('instance/service-accounts/default/token', fetchImpl);
  if (!token?.access_token) throw new Error('metadata returned no access token');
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
  const project = config.projectId() || (await readMetadata('project/project-id', fetchImpl));
  const { VERTEX_LOCATION: location, GEMINI_MODEL: model } = config;
  return `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;
}

/**
 * Build the generateContent request body.
 * @param {object} input validated user input
 * @param {object|null} air live air data
 * @returns {object} request body
 */
function buildRequestBody(input, air) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [{ role: 'user', parts: [{ text: buildPrompt(input, air) }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: config.TEMPERATURE,
      thinkingConfig: { thinkingBudget: config.THINKING_BUDGET },
    },
  };
}

/**
 * Pull the generated JSON text out of a generateContent response.
 * @param {object} data parsed API response
 * @returns {string} generated text
 * @throws {Error} when the model returned no content (e.g. blocked)
 */
function extractAdviceText(data) {
  const candidate = (data && data.candidates && data.candidates[0]) || {};
  const part = (candidate.content && candidate.content.parts && candidate.content.parts[0]) || {};
  if (!part.text) throw new Error(`Gemini returned no content (finish: ${candidate.finishReason || 'unknown'})`);
  return part.text;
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
    body: JSON.stringify(buildRequestBody(input, air)),
  });
  if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
  const advice = JSON.parse(extractAdviceText(await response.json()));
  if (!isValidAdvice(advice)) throw new Error('Gemini returned an unexpected shape');
  return advice;
}

module.exports = { askGemini, getVertexUrl, resetTokenCache };
