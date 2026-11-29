'use strict';

const { MAX_FIELD_LENGTH, HOME_TYPES, COMMUTE_MODES, DEFAULT_HOME_TYPE, DEFAULT_COMMUTE } = require('./config');

const CONTROL_CHARS = /\p{Cc}/gu;
const MIN_CITY_LENGTH = 2;

/**
 * Trim and cap a free-text field, replacing control characters.
 * @param {unknown} value raw user input
 * @returns {string} sanitised string
 */
function cleanText(value) {
  return String(value ?? '')
    .replace(CONTROL_CHARS, ' ')
    .trim()
    .slice(0, MAX_FIELD_LENGTH);
}

/**
 * Pick a value from an allow-list, falling back to a default.
 * @param {unknown} value candidate
 * @param {readonly string[]} allowed allow-list
 * @param {string} fallback default
 * @returns {string} an allowed value
 */
function pickAllowed(value, allowed, fallback) {
  return typeof value === 'string' && allowed.includes(value) ? value : fallback;
}

/**
 * Validate and normalise the request body.
 * @param {object} body parsed JSON body
 * @returns {{ok: true, value: object} | {ok: false, error: string}} validation result
 */
function validateInput(body) {
  const city = cleanText(body?.city);
  if (city.length < MIN_CITY_LENGTH) return { ok: false, error: 'Please enter your city or area.' };
  return {
    ok: true,
    value: {
      city,
      homeType: pickAllowed(body?.homeType, HOME_TYPES, DEFAULT_HOME_TYPE),
      commute: pickAllowed(body?.commute, COMMUTE_MODES, DEFAULT_COMMUTE),
      household: cleanText(body?.household),
      health: cleanText(body?.health),
      notes: cleanText(body?.notes),
    },
  };
}

module.exports = { cleanText, validateInput };
