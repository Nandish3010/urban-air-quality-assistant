'use strict';

const http = require('node:http');
const config = require('./config');
const { validateInput } = require('./validation');
const { fetchAirQuality } = require('./airQuality');
const { askGemini } = require('./vertex');
const { createRateLimiter } = require('./rateLimiter');
const { sendJson, readJson, serveStatic } = require('./http');
const logger = require('./logger');

/**
 * Build the HTTP server. Dependencies are injectable so routes can be tested without the network.
 * @param {{getAir?: Function, getAdvice?: Function, limiter?: Function}} [deps] overrides
 * @returns {import('node:http').Server} server
 */
function createApp({
  getAir = fetchAirQuality,
  getAdvice = askGemini,
  limiter = createRateLimiter(config.RATE_LIMIT),
} = {}) {
  /** Handle POST /api/advice. */
  async function handleAdvice(req, res) {
    if (!limiter(req.socket.remoteAddress || 'unknown')) {
      return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
    }
    let body;
    try {
      body = await readJson(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid request.' });
    }
    const checked = validateInput(body);
    if (!checked.ok) return sendJson(res, 400, { error: checked.error });
    try {
      const air = await getAir(checked.value.city);
      const advice = await getAdvice(checked.value, air);
      return sendJson(res, 200, { air, advice });
    } catch (err) {
      logger.error('advice failed', { reason: err.message });
      return sendJson(res, 502, { error: 'Could not generate advice right now. Please try again.' });
    }
  }

  return http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (req.method === 'POST' && urlPath === '/api/advice') return handleAdvice(req, res);
    if (req.method === 'GET' && urlPath === '/api/health') return sendJson(res, 200, { ok: true });
    if (req.method === 'GET' && serveStatic(urlPath, res)) return undefined;
    return sendJson(res, 404, { error: 'Not found' });
  });
}

module.exports = { createApp };
