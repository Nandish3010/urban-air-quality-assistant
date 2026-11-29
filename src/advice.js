'use strict';

const LIST_FIELDS = {
  daily_routines: ['title', 'action', 'impact'],
  indoor_hacks: ['title', 'action', 'impact'],
  alternatives: ['instead_of', 'switch_to', 'impact'],
};
const TEXT_FIELDS = ['summary', 'risk_level', 'impact_summary'];

const isText = (value) => typeof value === 'string' && value.length > 0;

/**
 * Check that a model response has the exact shape the UI expects.
 * @param {unknown} advice parsed model output
 * @returns {boolean} true when every required field is present and well typed
 */
function isValidAdvice(advice) {
  if (!advice || typeof advice !== 'object') return false;
  if (!TEXT_FIELDS.every((field) => isText(advice[field]))) return false;
  return Object.entries(LIST_FIELDS).every(([key, fields]) => {
    const list = advice[key];
    return Array.isArray(list) && list.length > 0 && list.every((item) => fields.every((f) => isText(item?.[f])));
  });
}

module.exports = { isValidAdvice };
