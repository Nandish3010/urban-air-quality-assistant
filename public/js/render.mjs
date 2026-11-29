import { SECTIONS, tipsToCards, swapsToCards, describeAir } from './viewModel.mjs';

const DISCLAIMER =
  'Impact figures are estimates. This is general guidance, not medical advice; see a doctor for symptoms.';
const NO_AIR_NOTE = 'Live air data was unavailable, so this plan assumes typical winter smog.';

/**
 * Create an element. Text is set via textContent, never innerHTML, so model output cannot inject markup.
 * @param {string} tag element name
 * @param {{text?: string, className?: string, role?: string}} [options] text, CSS class and ARIA role
 * @returns {HTMLElement} element
 */
function el(tag, { text, className, role } = {}) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  if (role) node.setAttribute('role', role);
  return node;
}

/**
 * Build a titled section containing child nodes.
 * @param {string} title section heading
 * @param {HTMLElement} content section body
 * @returns {HTMLElement} section
 */
function section(title, content) {
  const node = el('section');
  node.append(el('h2', { text: title }), content);
  return node;
}

/**
 * Render a list of suggestion cards.
 * @param {{heading: string, detail: string, impact: string}[]} cards cards to show
 * @returns {HTMLElement} list
 */
function cardList(cards) {
  const list = el('ul', { className: 'list' });
  for (const card of cards) {
    const entry = el('li');
    entry.append(
      el('strong', { text: card.heading }),
      el('div', { text: card.detail }),
      el('p', { text: `Impact: ${card.impact}`, className: 'impact' }),
    );
    list.append(entry);
  }
  return list;
}

/**
 * Render the header card with live AQI and the risk summary.
 * @param {object|null} air live air data
 * @param {{risk_level: string, summary: string}} advice model advice
 * @returns {HTMLElement} card
 */
function renderHeader(air, advice) {
  const card = el('div', { className: 'card' });
  const row = el('div', { className: 'aqi' });
  const reading = describeAir(air);
  if (reading) row.append(el('strong', { text: reading.headline }), el('span', { text: reading.detail }));
  row.append(el('span', { text: `Risk level: ${advice.risk_level}` }));
  card.append(row, el('p', { text: advice.summary }));
  if (!reading) card.append(el('p', { text: NO_AIR_NOTE, className: 'note' }));
  return card;
}

/**
 * Render the full API response into a container and move focus to it.
 * @param {HTMLElement} container results region
 * @param {{air: object|null, advice: object}} data API response
 */
export function renderResults(container, { air, advice }) {
  const summary = el('div', { text: advice.impact_summary, className: 'card' });
  container.replaceChildren(
    renderHeader(air, advice),
    ...SECTIONS.map(([title, key]) => section(title, cardList(tipsToCards(advice[key])))),
    section('Sustainable alternatives', cardList(swapsToCards(advice.alternatives))),
    section('Your overall impact', summary),
    el('p', { text: DISCLAIMER, className: 'note' }),
  );
  container.focus();
}

/**
 * Show a progress message in the results region.
 * @param {HTMLElement} container results region
 * @param {string} message text to show
 */
export function renderStatus(container, message) {
  container.replaceChildren(el('p', { text: message, role: 'status' }));
}

/**
 * Show an error message in the results region.
 * @param {HTMLElement} container results region
 * @param {string} message text to show
 */
export function renderError(container, message) {
  container.replaceChildren(el('p', { text: message, className: 'error', role: 'alert' }));
}
