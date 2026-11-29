import { renderResults, renderStatus, renderError } from './render.mjs';

const FIELD_IDS = ['city', 'homeType', 'commute', 'household', 'health', 'notes'];
const API_PATH = '/api/advice';
const LOADING_MESSAGE = 'Checking live air quality and building your plan…';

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
 * @throws {Error} with a user-facing message when the API rejects the request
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
 * Wire the form to the API and the renderer.
 * @param {{form: HTMLFormElement, results: HTMLElement, button: HTMLButtonElement}} elements page elements
 */
function init({ form, results, button }) {
  /** Toggle the busy state of the form and results region. */
  const setBusy = (busy) => {
    button.disabled = busy;
    results.setAttribute('aria-busy', String(busy));
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setBusy(true);
    renderStatus(results, LOADING_MESSAGE);
    try {
      renderResults(results, await requestAdvice());
    } catch (err) {
      renderError(results, err.message);
      document.getElementById('city').focus();
    } finally {
      setBusy(false);
    }
  });
}

init({
  form: document.getElementById('form'),
  results: document.getElementById('results'),
  button: document.getElementById('go'),
});
