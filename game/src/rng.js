// rng.js — deterministic seeded randomness, so ?seed= replays a day exactly
// and screenshot staging renders the same lake every time.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + next() * (b - a),
    int: (a, b) => Math.floor(a + next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    // Weighted choice over [{w, ...}] entries.
    weighted(items) {
      let total = 0;
      for (const it of items) total += Math.max(0, it.w);
      let roll = next() * total;
      for (const it of items) {
        roll -= Math.max(0, it.w);
        if (roll <= 0) return it;
      }
      return items[items.length - 1];
    },
  };
}

// Small stateless hash noise for scenery placement (reeds, stars, ripples):
// same input, same output, no state to advance.
export function hashNoise(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
