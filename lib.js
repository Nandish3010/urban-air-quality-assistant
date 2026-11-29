'use strict';

const MAX_FIELD_LENGTH = 300;
const HOME_TYPES = ['apartment', 'independent house', 'shared room / PG', 'other'];
const COMMUTE_MODES = ['car', 'two-wheeler', 'public transport', 'cycle / walk', 'work from home'];

/**
 * Trim and cap a free-text field, removing control characters.
 * @param {unknown} value raw user input
 * @returns {string} sanitised string
 */
function cleanText(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, MAX_FIELD_LENGTH);
}

/**
 * Validate and normalise the request body.
 * @param {object} body parsed JSON body
 * @returns {{ok: true, value: object} | {ok: false, error: string}} result
 */
function validateInput(body) {
  const city = cleanText(body?.city);
  if (city.length < 2) return { ok: false, error: 'Please enter your city or area.' };
  const homeType = HOME_TYPES.includes(body?.homeType) ? body.homeType : 'apartment';
  const commute = COMMUTE_MODES.includes(body?.commute) ? body.commute : 'public transport';
  const household = cleanText(body?.household);
  const health = cleanText(body?.health);
  const notes = cleanText(body?.notes);
  return { ok: true, value: { city, homeType, commute, household, health, notes } };
}

/**
 * Map a US AQI number to a category label.
 * @param {number} aqi US AQI value
 * @returns {string} category
 */
function aqiCategory(aqi) {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Unhealthy for sensitive groups';
  if (aqi <= 200) return 'Unhealthy';
  if (aqi <= 300) return 'Very unhealthy';
  return 'Hazardous';
}

/**
 * Build the Gemini prompt from the user's context and live air data.
 * @param {object} input validated user input
 * @param {object|null} air live air quality data or null when unavailable
 * @returns {string} prompt text
 */
function buildPrompt(input, air) {
  const airLine = air
    ? `Live air data for ${air.place}: US AQI ${air.aqi} (${aqiCategory(air.aqi)}), PM2.5 ${air.pm25} ug/m3, PM10 ${air.pm10} ug/m3.`
    : 'Live air data is unavailable; reason from typical winter smog conditions for the location and say so.';
  return [
    airLine,
    `Location: ${input.city}`,
    `Home: ${input.homeType}`,
    `Main commute: ${input.commute}`,
    `Household: ${input.household || 'not specified'}`,
    `Health considerations: ${input.health || 'none stated'}`,
    `Lifestyle notes: ${input.notes || 'none'}`,
  ].join('\n');
}

const SYSTEM_INSTRUCTION = `You are an urban air quality assistant helping families and communities during severe winter smog.
Return ONLY JSON matching the schema. Be specific to the user's location, home type, commute and household.
Rules:
- Suggest low-emission daily routines, indoor air quality hacks that work with low budgets, and sustainable alternatives.
- For EVERY suggestion, explain the direct impact of the choice in plain numbers or clear terms (e.g. approx kg CO2 or PM2.5 exposure reduction). Mark figures as estimates.
- Adapt advice to the AQI level and to vulnerable members (children, elderly, asthma).
- Never give medical diagnosis; for symptoms advise seeing a doctor.
- Keep each text field under 45 words.`;

const STRING = { type: 'STRING' };
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: STRING,
    risk_level: STRING,
    daily_routines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { title: STRING, action: STRING, impact: STRING },
        required: ['title', 'action', 'impact'],
      },
    },
    indoor_hacks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { title: STRING, action: STRING, impact: STRING },
        required: ['title', 'action', 'impact'],
      },
    },
    alternatives: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { instead_of: STRING, switch_to: STRING, impact: STRING },
        required: ['instead_of', 'switch_to', 'impact'],
      },
    },
    impact_summary: STRING,
  },
  required: ['summary', 'risk_level', 'daily_routines', 'indoor_hacks', 'alternatives', 'impact_summary'],
};

module.exports = { validateInput, aqiCategory, buildPrompt, SYSTEM_INSTRUCTION, RESPONSE_SCHEMA, HOME_TYPES, COMMUTE_MODES };
