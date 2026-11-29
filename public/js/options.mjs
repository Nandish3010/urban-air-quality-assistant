import { byId } from './dom.mjs';

/**
 * Fill a <select> with options, marking one as selected.
 * @param {HTMLSelectElement} select target element
 * @param {readonly string[]} values option values
 * @param {string} [selected] value to preselect
 */
export function fillSelect(select, values, selected) {
  const options = values.map((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    option.selected = value === selected;
    return option;
  });
  select.replaceChildren(...options);
}

/**
 * Apply server-provided option lists and length limits to the form.
 * @param {Document} doc document containing the form
 * @param {{homeTypes: readonly string[], commuteModes: readonly string[], defaultCommute: string, maxFieldLength: number}} options server options
 */
export function applyOptions(doc, options) {
  fillSelect(/** @type {HTMLSelectElement} */ (byId('homeType', doc)), options.homeTypes, options.homeTypes[0]);
  fillSelect(/** @type {HTMLSelectElement} */ (byId('commute', doc)), options.commuteModes, options.defaultCommute);
  for (const input of doc.querySelectorAll('input[maxlength], textarea[maxlength]')) {
    /** @type {HTMLInputElement} */ (input).maxLength = options.maxFieldLength;
  }
}
