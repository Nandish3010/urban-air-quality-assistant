'use strict';

/**
 * Write one structured JSON log line (Cloud Logging parses `severity` and `message`).
 * @param {'INFO'|'WARNING'|'ERROR'} severity log level
 * @param {string} message human-readable message
 * @param {object} [fields] extra structured fields
 */
function log(severity, message, fields = {}) {
  const line = JSON.stringify({ severity, message, ...fields });
  (severity === 'ERROR' ? console.error : console.log)(line);
}

const withLevel =
  (severity) =>
  /**
   * Log at a fixed severity.
   * @param {string} message human-readable message
   * @param {object} [fields] extra structured fields
   */
  (message, fields) =>
    log(severity, message, fields);

module.exports = { info: withLevel('INFO'), warn: withLevel('WARNING'), error: withLevel('ERROR') };
