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

module.exports = {
  info: (message, fields) => log('INFO', message, fields),
  warn: (message, fields) => log('WARNING', message, fields),
  error: (message, fields) => log('ERROR', message, fields),
};
