'use strict';

/**
 * Create a sliding-window, per-key rate limiter. Stale keys are pruned so memory stays bounded.
 * @param {{windowMs: number, max: number}} options window size and max requests per window
 * @param {() => number} [now] clock (injectable for tests)
 * @returns {(key: string) => boolean} function returning true when the request is allowed
 */
function createRateLimiter({ windowMs, max }, now = Date.now) {
  const hits = new Map();
  return (key) => {
    const time = now();
    for (const [storedKey, stamps] of hits) {
      if (stamps.every((stamp) => time - stamp >= windowMs)) hits.delete(storedKey);
    }
    const recent = (hits.get(key) || []).filter((stamp) => time - stamp < windowMs);
    recent.push(time);
    hits.set(key, recent);
    return recent.length <= max;
  };
}

module.exports = { createRateLimiter };
