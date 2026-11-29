'use strict';

const http = require('node:http');
const config = require('./config');
const { validateInput } = require('./validation');
const { fetchAirQuality } = require('./airQuality');
const { askGemini } = require('./vertex');
const { createRateLimiter } = require('./rateLimiter');
const { sendJson, readJson, serveStatic, BodyTooLargeError } = require('./http');
const logger = require('./logger');
const { errorMessage } = require('./errors');

/**
 * @typedef {object} AppDeps
 * @property {(city: string) => Promise<object|null>} getAir live air lookup
 * @property {(input: object, air: object|null) => Promise<object>} getAdvice advice generator
 * @property {(key: string) => boolean} limiter returns true when a request is allowed
 */

/**
 * Form option lists and limits shared with the browser (single source of truth).
 * @returns {{homeTypes: readonly string[], commuteModes: readonly string[], defaultCommute: string, maxFieldLength: number}} options
 */
function formOptions() {
  return {
    homeTypes: config.HOME_TYPES,
    commuteModes: config.COMMUTE_MODES,
    defaultCommute: config.DEFAULT_COMMUTE,
    maxFieldLength: config.MAX_FIELD_LENGTH,
  };
}

/**
 * Identify the client for rate limiting. Behind Cloud Run the rightmost X-Forwarded-For entry is the
 * address the Google front end saw, which a client cannot forge.
 * @param {import('node:http').IncomingMessage} req request
 * @returns {string} client key
 */
function clientKey(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',');
  return forwarded[forwarded.length - 1].trim() || req.socket.remoteAddress || 'unknown';
}

/**
 * Parse and validate the request body, replying with an error when it is unusable.
 * @param {import('node:http').IncomingMessage} req request
 * @param {import('node:http').ServerResponse} res response
 * @returns {Promise<object|null>} validated input, or null if a response was already sent
 */
async function parseAdviceRequest(req, res) {
  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    const tooLarge = err instanceof BodyTooLargeError;
    sendJson(res, tooLarge ? 413 : 400, { error: tooLarge ? 'Request too large.' : 'Invalid request.' });
    return null;
  }
  const checked = validateInput(body);
  if (!checked.ok) {
    sendJson(res, 400, { error: checked.error });
    return null;
  }
  return checked.value;
}

/**
 * Create the POST /api/advice handler.
 * @param {AppDeps} deps injected dependencies
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>} handler
 */
function createAdviceHandler({ getAir, getAdvice, limiter }) {
  return async (req, res) => {
    if (!limiter(clientKey(req))) return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
    const input = await parseAdviceRequest(req, res);
    if (!input) return undefined;
    try {
      const air = await getAir(input.city);
      return sendJson(res, 200, { air, advice: await getAdvice(input, air) });
    } catch (err) {
      logger.error('advice failed', { reason: errorMessage(err) });
      return sendJson(res, 502, { error: 'Could not generate advice right now. Please try again.' });
    }
  };
}

/**
 * Build the HTTP server. Dependencies are injectable so routes can be tested without the network.
 * @param {Partial<AppDeps>} [overrides] dependency overrides
 * @returns {import('node:http').Server} server
 */
function createApp(overrides = {}) {
  const deps = {
    getAir: fetchAirQuality,
    getAdvice: askGemini,
    limiter: createRateLimiter(config.RATE_LIMIT),
    ...overrides,
  };
  const handleAdvice = createAdviceHandler(deps);
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (req.method === 'POST' && urlPath === '/api/advice') return handleAdvice(req, res);
    if (req.method === 'GET' && urlPath === '/api/options') return sendJson(res, 200, formOptions());
    if (req.method === 'GET' && urlPath === '/api/health') return sendJson(res, 200, { ok: true });
    if (req.method === 'GET' && serveStatic(urlPath, res)) return undefined;
    return sendJson(res, 404, { error: 'Not found' });
  });
  server.requestTimeout = config.UPSTREAM_TIMEOUT_MS * 2;
  return server;
}

module.exports = { createApp, clientKey };
