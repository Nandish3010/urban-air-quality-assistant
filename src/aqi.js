'use strict';

/** @type {[number, string][]} upper bound and label of each AQI band */
const AQI_BANDS = [
  [50, 'Good'],
  [100, 'Moderate'],
  [150, 'Unhealthy for sensitive groups'],
  [200, 'Unhealthy'],
  [300, 'Very unhealthy'],
];

/**
 * Map a US AQI number to its category label.
 * @param {number} aqi US AQI value
 * @returns {string} category
 */
function aqiCategory(aqi) {
  const band = AQI_BANDS.find(([max]) => aqi <= max);
  return band ? band[1] : 'Hazardous';
}

module.exports = { aqiCategory };
