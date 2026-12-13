// rng.js — deterministic randomness and small math/colour helpers.
// Everything visual in The Tide Ledger is seeded so a ?seed= link (and every
// screenshot) renders the same lake twice.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smooth = (t) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;

export function range(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
export function chance(rng, p) { return rng() < p; }

// Weighted pick over [{w, ...}] entries.
export function weightedPick(rng, entries) {
  let total = 0;
  for (const e of entries) total += e.w;
  let roll = rng() * total;
  for (const e of entries) {
    roll -= e.w;
    if (roll <= 0) return e;
  }
  return entries[entries.length - 1];
}

// --- colours -------------------------------------------------------------
// Colours are [r,g,b] triples while blending, strings while painting.
export function hex(rgb) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`;
}
export function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
export function rgba(rgb, alpha) {
  return `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
}
export function shade(rgb, f) {
  return [clamp(rgb[0] * f, 0, 255), clamp(rgb[1] * f, 0, 255), clamp(rgb[2] * f, 0, 255)];
}

// A keyframed gradient over the day: stops are [minuteOfDay, rgb] pairs.
export function dayColour(stops, minute) {
  if (minute <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (minute <= stops[i][0]) {
      const [m0, c0] = stops[i - 1];
      const [m1, c1] = stops[i];
      return mixRgb(c0, c1, smooth(invLerp(m0, m1, minute)));
    }
  }
  return stops[stops.length - 1][1];
}

export function fmtClock(minute) {
  const m = Math.floor(minute);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function fmtCoins(n) {
  return n.toLocaleString('en-US');
}

// Ease used for the cast arc and the catch-card pop-in.
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// Distance in the lake's flat coordinate space.
export function dist(x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  return Math.sqrt(dx * dx + dy * dy);
}

// Deterministic per-index jitter for scenery (pines, reeds, stars) so the
// shore line is identical on every load without storing a table.
export function hashJitter(seed, index) {
  let h = (seed * 374761393 + index * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
