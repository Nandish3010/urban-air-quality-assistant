import { el, renderResults } from './render.mjs';

const FIELD_IDS = ['city', 'homeType', 'commute', 'household', 'health', 'notes'];
const API_PATH = '/api/advice';

const form = document.getElementById('form');
const results = document.getElementById('results');
const button = document.getElementById('go');

/**
 * Read the current form values.
 * @returns {Record<string, string>} field values by id
 */
function readForm() {
  return Object.fromEntries(FIELD_IDS.map((id) => [id, document.getElementById(id).value]));
}

/**
 * POST the form values to the API.
 * @returns {Promise<object>} API response body
 */
async function requestAdvice() {
  const response = await fetch(API_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(readForm()),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

/**
 * Toggle the busy state of the form and results region.
 * @param {boolean} busy whether a request is in flight
 */
function setBusy(busy) {
  button.disabled = busy;
  results.setAttribute('aria-busy', String(busy));
}

/**
 * Submit handler: request advice and render the outcome.
 * @param {SubmitEvent} event submit event
 */
async function handleSubmit(event) {
  event.preventDefault();
  setBusy(true);
  results.replaceChildren(el('p', 'Checking live air quality and building your plan…', undefined, 'status'));
  try {
    renderResults(results, await requestAdvice());
  } catch (err) {
    results.replaceChildren(el('p', err.message, 'error', 'alert'));
  } finally {
    setBusy(false);
  }
}

form.addEventListener('submit', handleSubmit);
