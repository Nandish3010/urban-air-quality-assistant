'use strict';

/** Central configuration and constants (no magic values elsewhere). */
const constants = Object.freeze({
  PORT: Number(process.env.PORT) || 8080,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  VERTEX_LOCATION: process.env.VERTEX_LOCATION || 'us-central1',
  METADATA_URL: 'http://metadata.google.internal/computeMetadata/v1',
  GEOCODE_URL: 'https://geocoding-api.open-meteo.com/v1/search',
  AIR_URL: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  TEMPERATURE: 0.4,
  THINKING_BUDGET: 0,
  MAX_FIELD_LENGTH: 300,
  MAX_BODY_BYTES: 10_000,
  UPSTREAM_TIMEOUT_MS: 25_000,
  RATE_LIMIT: Object.freeze({ windowMs: 60_000, max: 12 }),
  HOME_TYPES: Object.freeze(['apartment', 'independent house', 'shared room / PG', 'other']),
  COMMUTE_MODES: Object.freeze(['car', 'two-wheeler', 'public transport', 'cycle / walk', 'work from home']),
  DEFAULT_HOME_TYPE: 'apartment',
  DEFAULT_COMMUTE: 'public transport',
});

/**
 * Local-development access token override (read at call time so tests can change it).
 * @returns {string|undefined} token
 */
const accessTokenOverride = () => process.env.VERTEX_ACCESS_TOKEN;

/**
 * Explicit Google Cloud project id, if configured (otherwise read from the metadata server).
 * @returns {string|undefined} project id
 */
const projectId = () => process.env.GOOGLE_CLOUD_PROJECT;

module.exports = { ...constants, accessTokenOverride, projectId };
