'use strict';

/**
 * Get a printable message from anything that was thrown.
 * @param {unknown} err thrown value
 * @returns {string} message
 */
function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}

module.exports = { errorMessage };
