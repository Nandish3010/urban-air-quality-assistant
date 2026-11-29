'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { MAX_BODY_BYTES } = require('./config');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
};
const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
};
const STATIC_ROUTES = {
  '/': 'index.html',
  '/styles.css': 'styles.css',
  '/js/main.mjs': 'js/main.mjs',
  '/js/render.mjs': 'js/render.mjs',
  '/js/viewModel.mjs': 'js/viewModel.mjs',
  '/js/options.mjs': 'js/options.mjs',
  '/js/dom.mjs': 'js/dom.mjs',
};

/** Error thrown when a request body exceeds the size limit. */
class BodyTooLargeError extends Error {}

/**
 * Write a response head and body with the shared security headers.
 * @param {import('node:http').ServerResponse} res response
 * @param {number} status HTTP status
 * @param {Record<string, string>} headers extra headers
 * @param {string} [body] response body
 */
function send(res, status, headers, body) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}

/**
 * Send a JSON response.
 * @param {import('node:http').ServerResponse} res response
 * @param {number} status HTTP status
 * @param {object} payload body
 */
function sendJson(res, status, payload) {
  send(res, status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, JSON.stringify(payload));
}

/**
 * Read and parse a size-limited JSON request body.
 * @param {import('node:http').IncomingMessage} req request
 * @returns {Promise<object>} parsed body
 * @throws {BodyTooLargeError} when the body exceeds MAX_BODY_BYTES
 */
function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += Buffer.byteLength(chunk);
      if (size > MAX_BODY_BYTES) tooLarge = true;
      else chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(new BodyTooLargeError('body too large'));
      try {
        return resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (err) {
        return reject(err);
      }
    });
    req.on('error', reject);
  });
}

/**
 * Serve one of the whitelisted static files (no path traversal possible).
 * @param {string} urlPath request path without query
 * @param {import('node:http').ServerResponse} res response
 * @returns {boolean} true if the path was a static route and was handled
 */
function serveStatic(urlPath, res) {
  const file = STATIC_ROUTES[urlPath];
  if (!file) return false;
  const headers = {
    ...SECURITY_HEADERS,
    'Content-Type': CONTENT_TYPES[path.extname(file)],
    'Cache-Control': 'public, max-age=300',
  };
  const stream = fs.createReadStream(path.join(PUBLIC_DIR, file));
  stream.on('error', () => sendJson(res, 500, { error: 'Could not read file.' }));
  stream.on('open', () => res.writeHead(200, headers));
  stream.pipe(res);
  return true;
}

module.exports = { sendJson, readJson, serveStatic, BodyTooLargeError };
