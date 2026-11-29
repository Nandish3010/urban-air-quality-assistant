'use strict';

const { GEOCODE_URL, AIR_URL, UPSTREAM_TIMEOUT_MS } = require('./config');
const logger = require('./logger');
const { errorMessage } = require('./errors');

/**
 * Fetch JSON with a timeout.
 * @param {string} url request URL
 * @param {typeof fetch} fetchImpl fetch implementation
 * @returns {Promise<object>} parsed JSON
 */
async function getJson(url, fetchImpl) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`upstream ${response.status}`);
  return response.json();
}

/**
 * Fetch live air quality for a place name (free Open-Meteo APIs, no key needed).
 * @param {string} city place name
 * @param {typeof fetch} [fetchImpl] fetch implementation (injectable for tests)
 * @returns {Promise<{place: string, aqi: number, pm25: number, pm10: number}|null>} air data, or null on any failure
 */
async function fetchAirQuality(city, fetchImpl = fetch) {
  try {
    const geo = await getJson(`${GEOCODE_URL}?name=${encodeURIComponent(city)}&count=1`, fetchImpl);
    const spot = geo.results?.[0];
    if (!spot) return null;
    const query = `latitude=${spot.latitude}&longitude=${spot.longitude}&current=us_aqi,pm2_5,pm10`;
    const { current } = await getJson(`${AIR_URL}?${query}`, fetchImpl);
    if (!current || typeof current.us_aqi !== 'number') return null;
    const place = [spot.name, spot.admin1, spot.country].filter(Boolean).join(', ');
    return { place, aqi: current.us_aqi, pm25: current.pm2_5, pm10: current.pm10 };
  } catch (err) {
    logger.warn('air quality lookup failed', { reason: errorMessage(err) });
    return null;
  }
}

module.exports = { fetchAirQuality };
