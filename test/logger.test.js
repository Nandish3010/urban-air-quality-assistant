'use strict';
const test = require('node:test');
const assert = require('node:assert');
const logger = require('../src/logger');

test('logger writes one structured JSON line per call', (t) => {
  const lines = [];
  t.mock.method(console, 'log', (line) => lines.push(line));
  t.mock.method(console, 'error', (line) => lines.push(line));
  logger.info('hello', { a: 1 });
  logger.warn('careful');
  logger.error('boom', { reason: 'x' });
  assert.deepStrictEqual(
    lines.map((line) => JSON.parse(line)),
    [
      { severity: 'INFO', message: 'hello', a: 1 },
      { severity: 'WARNING', message: 'careful' },
      { severity: 'ERROR', message: 'boom', reason: 'x' },
    ],
  );
});
