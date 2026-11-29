'use strict';

/**
 * Create a sliding-window, per-key rate limiter. Stale keys are swept at most once per window,
 * so memory stays bounded without scanning every key on every request.
 * @param {{windowMs: number, max: number}} options window size and max requests per window
 * @param {() => number} [now] clock (injectable for tests)
 * @returns {(key: string) => boolean} function returning true when the request is allowed
 */
function createRateLimiter({ windowMs, max }, now = Date.now) {
  const hits = new Map();
  let lastSweep = now();

  /** Drop keys with no requests inside the current window. */
  function sweep(time) {
    lastSweep = time;
    for (const [key, stamps] of hits) {
      if (stamps.every((stamp) => time - stamp >= windowMs)) hits.delete(key);
    }
  }

  return (key) => {
    const time = now();
    if (time - lastSweep >= windowMs) sweep(time);
    const recent = (hits.get(key) || []).filter((stamp) => time - stamp < windowMs);
    recent.push(time);
    hits.set(key, recent);
    return recent.length <= max;
  };
}

module.exports = { createRateLimiter };
