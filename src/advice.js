'use strict';

const { RESPONSE_SCHEMA } = require('./prompt');

const { properties } = RESPONSE_SCHEMA;
const ARRAY_KEYS = Object.keys(properties).filter((key) => properties[key].type === 'ARRAY');
const TEXT_KEYS = Object.keys(properties).filter((key) => properties[key].type === 'STRING');

/**
 * Check a value is a non-empty string.
 * @param {unknown} value candidate
 * @returns {boolean} true when it is a non-empty string
 */
const isText = (value) => typeof value === 'string' && value.length > 0;

/**
 * Check that a model response has the exact shape the UI expects (derived from the response schema).
 * @param {unknown} value parsed model output
 * @returns {boolean} true when every required field is present and well typed
 */
function isValidAdvice(value) {
  if (!value || typeof value !== 'object') return false;
  const advice = /** @type {Record<string, any>} */ (value);
  if (!TEXT_KEYS.every((key) => isText(advice[key]))) return false;
  const riskLevels = properties.risk_level.enum;
  if (!riskLevels.includes(advice.risk_level)) return false;
  return ARRAY_KEYS.every((key) => {
    const fields = Object.keys(properties[key].items.properties);
    const list = advice[key];
    return (
      Array.isArray(list) && list.length > 0 && list.every((item) => fields.every((field) => isText(item?.[field])))
    );
  });
}

module.exports = { isValidAdvice };
