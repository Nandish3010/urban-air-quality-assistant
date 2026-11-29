'use strict';

const FIELD_IDS = ['city', 'homeType', 'commute', 'household', 'health', 'notes'];
const SECTIONS = [
  ['Low-emission daily routines', 'daily_routines'],
  ['Indoor air quality hacks', 'indoor_hacks'],
];

const form = document.getElementById('form');
const results = document.getElementById('results');
const button = document.getElementById('go');

/**
 * Create an element with text content. Never uses innerHTML, so model output cannot inject markup.
 * @param {string} tag element name
 * @param {string} [text] text content
 * @param {string} [className] CSS class
 * @param {string} [role] ARIA role
 * @returns {HTMLElement} element
 */
function el(tag, text, className, role) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  if (role) node.setAttribute('role', role);
  return node;
}

/**
 * Render a titled list of suggestion cards.
 * @param {string} title section heading
 * @param {{heading: string, detail: string, impact: string}[]} items cards
 * @returns {HTMLElement} section
 */
function renderList(title, items) {
  const section = el('section');
  section.append(el('h2', title));
  const list = el('ul', undefined, 'list');
  for (const item of items) {
    const entry = el('li');
    entry.append(el('strong', item.heading), el('div', item.detail), el('p', `Impact: ${item.impact}`, 'impact'));
    list.append(entry);
  }
  section.append(list);
  return section;
}

/**
 * Render the header card with live AQI and the risk summary.
 * @param {object|null} air live air data
 * @param {object} advice model advice
 * @returns {HTMLElement} card
 */
function renderHeader(air, advice) {
  const card = el('div', undefined, 'card');
  const aqi = el('div', undefined, 'aqi');
  if (air) aqi.append(el('strong', `AQI ${air.aqi}`), el('span', `${air.place} · PM2.5 ${air.pm25} µg/m³`));
  aqi.append(el('span', `Risk: ${advice.risk_level}`));
  card.append(aqi, el('p', advice.summary));
  if (!air) card.append(el('p', 'Live air data was unavailable, so this plan assumes typical winter smog.', 'note'));
  return card;
}

/**
 * Render the full API response.
 * @param {{air: object|null, advice: object}} data API response
 */
function renderResults({ air, advice }) {
  const asCards = (tips) => tips.map((tip) => ({ heading: tip.title, detail: tip.action, impact: tip.impact }));
  const swaps = advice.alternatives.map((swap) => ({
    heading: `Instead of ${swap.instead_of}`,
    detail: swap.switch_to,
    impact: swap.impact,
  }));
  results.replaceChildren(
    renderHeader(air, advice),
    ...SECTIONS.map(([title, key]) => renderList(title, asCards(advice[key]))),
    renderList('Sustainable alternatives', swaps),
    el('h2', 'Your overall impact'),
    el('div', advice.impact_summary, 'card'),
    el(
      'p',
      'Impact figures are estimates. This is general guidance, not medical advice; see a doctor for symptoms.',
      'note',
    ),
  );
  results.focus();
}

/** Submit the form to the API and render the outcome. */
async function handleSubmit(event) {
  event.preventDefault();
  button.disabled = true;
  results.setAttribute('aria-busy', 'true');
  results.replaceChildren(el('p', 'Checking live air quality and building your plan…', undefined, 'status'));
  const body = Object.fromEntries(FIELD_IDS.map((id) => [id, document.getElementById(id).value]));
  try {
    const response = await fetch('/api/advice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Something went wrong.');
    renderResults(data);
  } catch (err) {
    results.replaceChildren(el('p', err.message, 'error', 'alert'));
  } finally {
    button.disabled = false;
    results.setAttribute('aria-busy', 'false');
  }
}

form.addEventListener('submit', handleSubmit);
