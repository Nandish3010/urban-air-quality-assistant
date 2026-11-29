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

/**
 * Send a JSON response with security headers.
 * @param {import('node:http').ServerResponse} res response
 * @param {number} status HTTP status
 * @param {object} payload body
 */
function sendJson(res, status, payload) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

/**
 * Read and parse a size-limited JSON request body.
 * @param {import('node:http').IncomingMessage} req request
 * @returns {Promise<object>} parsed body
 */
function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const STATIC_ROUTES = {
  '/': 'index.html',
  '/styles.css': 'styles.css',
  '/js/main.mjs': 'js/main.mjs',
  '/js/render.mjs': 'js/render.mjs',
  '/js/viewModel.mjs': 'js/viewModel.mjs',
};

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
  res.writeHead(200, headers);
  fs.createReadStream(path.join(PUBLIC_DIR, file)).pipe(res);
  return true;
}

module.exports = { sendJson, readJson, serveStatic };
