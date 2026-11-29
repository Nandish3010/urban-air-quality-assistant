import { SECTIONS, tipsToCards, swapsToCards, describeAir } from './viewModel.mjs';

const DISCLAIMER =
  'Impact figures are estimates. This is general guidance, not medical advice; see a doctor for symptoms.';
const NO_AIR_NOTE = 'Live air data was unavailable, so this plan assumes typical winter smog.';

/**
 * Create an element with text content. Never uses innerHTML, so model output cannot inject markup.
 * @param {string} tag element name
 * @param {string} [text] text content
 * @param {string} [className] CSS class
 * @param {string} [role] ARIA role
 * @returns {HTMLElement} element
 */
export function el(tag, text, className, role) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  if (role) node.setAttribute('role', role);
  return node;
}

/**
 * Render a titled list of suggestion cards.
 * @param {string} title section heading
 * @param {{heading: string, detail: string, impact: string}[]} cards cards to show
 * @returns {HTMLElement} section
 */
function renderList(title, cards) {
  const list = el('ul', undefined, 'list');
  for (const card of cards) {
    const entry = el('li');
    entry.append(el('strong', card.heading), el('div', card.detail), el('p', `Impact: ${card.impact}`, 'impact'));
    list.append(entry);
  }
  const section = el('section');
  section.append(el('h2', title), list);
  return section;
}

/**
 * Render the header card with live AQI and the risk summary.
 * @param {object|null} air live air data
 * @param {{risk_level: string, summary: string}} advice model advice
 * @returns {HTMLElement} card
 */
function renderHeader(air, advice) {
  const card = el('div', undefined, 'card');
  const row = el('div', undefined, 'aqi');
  const reading = describeAir(air);
  if (reading) row.append(el('strong', reading.headline), el('span', reading.detail));
  row.append(el('span', `Risk: ${advice.risk_level}`));
  card.append(row, el('p', advice.summary));
  if (!reading) card.append(el('p', NO_AIR_NOTE, 'note'));
  return card;
}

/**
 * Render the full API response into a container.
 * @param {HTMLElement} container results region
 * @param {{air: object|null, advice: object}} data API response
 */
export function renderResults(container, { air, advice }) {
  container.replaceChildren(
    renderHeader(air, advice),
    ...SECTIONS.map(([title, key]) => renderList(title, tipsToCards(advice[key]))),
    renderList('Sustainable alternatives', swapsToCards(advice.alternatives)),
    el('h2', 'Your overall impact'),
    el('div', advice.impact_summary, 'card'),
    el('p', DISCLAIMER, 'note'),
  );
  container.focus();
}
