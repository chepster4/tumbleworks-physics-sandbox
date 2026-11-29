// random.js: one small seeded generator, so a screenshot scene staged
// from a seed always plays out the same way, run after run.

/** A mulberry32 generator: tiny, fast, and fully determined by its seed. */
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number between `low` and `high` from the given generator. */
export function randomBetween(random, low, high) {
  return low + random() * (high - low);
}

/** Pick one entry of `items` at random from the given generator. */
export function pickRandom(random, items) {
  return items[Math.floor(random() * items.length)];
}
