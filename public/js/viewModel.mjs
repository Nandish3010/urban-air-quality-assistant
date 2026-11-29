/** Pure view-model helpers: map API advice into card data (no DOM, unit-testable). */

export const SECTIONS = [
  ['Low-emission daily routines', 'daily_routines'],
  ['Indoor air quality hacks', 'indoor_hacks'],
];

/**
 * Convert routine/hack tips into display cards.
 * @param {{title: string, action: string, impact: string}[]} tips advice tips
 * @returns {{heading: string, detail: string, impact: string}[]} cards
 */
export function tipsToCards(tips) {
  return tips.map((tip) => ({ heading: tip.title, detail: tip.action, impact: tip.impact }));
}

/**
 * Convert sustainable-alternative swaps into display cards.
 * @param {{instead_of: string, switch_to: string, impact: string}[]} swaps advice swaps
 * @returns {{heading: string, detail: string, impact: string}[]} cards
 */
export function swapsToCards(swaps) {
  return swaps.map((swap) => ({
    heading: `Instead of ${swap.instead_of}`,
    detail: swap.switch_to,
    impact: swap.impact,
  }));
}

/**
 * Describe the live air reading line shown in the header card.
 * @param {{place: string, aqi: number, pm25: number}|null} air live air data
 * @returns {{headline: string, detail: string}|null} text parts, or null when unavailable
 */
export function describeAir(air) {
  if (!air) return null;
  return { headline: `AQI ${air.aqi}`, detail: `${air.place} · PM2.5 ${air.pm25} µg/m³` };
}
