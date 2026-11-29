/**
 * Look up an element that must exist.
 * @param {string} id element id
 * @param {Document} [doc] document to search
 * @returns {HTMLElement} the element
 * @throws {Error} when the element is missing
 */
export function byId(id, doc = document) {
  const node = doc.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node;
}
