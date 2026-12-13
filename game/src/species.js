// species.js — the lake's inhabitants, the tackle shop, daily orders and
// weather. Pure data plus the small rules that read it, so balancing the
// game never means touching the painter or the fight code.

// depth: 0 = just under the surface, 1 = on the lake bed.
// temper: how hard the fish fights (tension rate + surge appetite).
// lure: which lure family it cannot resist ('any' takes everything).
export const SPECIES = [
  { id: 'minnow',   name: 'Silver Minnow',  rarity: 'common',    w: 26, depth: 0.12, temper: 0.25, kg: [0.05, 0.3],  base: 3,   lure: 'any',   body: [196, 214, 224], fin: [140, 170, 190], belly: [240, 246, 248], pattern: 'plain',   len: 34 },
  { id: 'perch',    name: 'Ember Perch',    rarity: 'common',    w: 22, depth: 0.30, temper: 0.45, kg: [0.3, 1.1],   base: 9,   lure: 'worm',  body: [232, 148, 62],  fin: [196, 84, 44],   belly: [250, 222, 168], pattern: 'bars',    len: 52 },
  { id: 'bluegill', name: 'Bluegill',       rarity: 'common',    w: 18, depth: 0.22, temper: 0.4,  kg: [0.2, 0.8],   base: 8,   lure: 'worm',  body: [92, 140, 168],  fin: [52, 92, 128],   belly: [214, 196, 140], pattern: 'bars',    len: 46 },
  { id: 'trout',    name: 'Rainbow Trout',  rarity: 'uncommon',  w: 13, depth: 0.42, temper: 0.7,  kg: [0.6, 2.4],   base: 22,  lure: 'fly',   body: [150, 178, 168], fin: [214, 120, 130], belly: [246, 214, 200], pattern: 'speckle', len: 68 },
  { id: 'bass',     name: 'Largemouth Bass', rarity: 'uncommon', w: 11, depth: 0.5,  temper: 0.85, kg: [0.8, 3.6],   base: 30,  lure: 'spoon', body: [96, 138, 84],   fin: [60, 96, 58],    belly: [226, 232, 196], pattern: 'stripe',  len: 76 },
  { id: 'pike',     name: 'Northern Pike',  rarity: 'rare',      w: 6,  depth: 0.62, temper: 1.05, kg: [1.5, 6.5],   base: 55,  lure: 'spoon', body: [110, 146, 96],  fin: [70, 104, 64],   belly: [232, 236, 204], pattern: 'speckle', len: 104 },
  { id: 'catfish',  name: 'Mud Catfish',    rarity: 'rare',      w: 5,  depth: 0.92, temper: 0.95, kg: [2.0, 9.0],   base: 62,  lure: 'worm',  body: [96, 96, 118],   fin: [64, 64, 88],    belly: [196, 194, 206], pattern: 'plain',   len: 96 },
  { id: 'koi',      name: 'Golden Koi',     rarity: 'rare',      w: 3,  depth: 0.35, temper: 0.8,  kg: [1.0, 4.2],   base: 120, lure: 'fly',   body: [244, 178, 64],  fin: [232, 120, 52],  belly: [252, 236, 196], pattern: 'patch',   len: 72 },
  { id: 'sturgeon', name: 'Old Sturgeon',   rarity: 'epic',      w: 2,  depth: 0.85, temper: 1.35, kg: [6.0, 18.0],  base: 180, lure: 'spoon', body: [120, 128, 140], fin: [80, 88, 104],   belly: [214, 218, 224], pattern: 'ridge',   len: 132 },
  { id: 'moonfish', name: 'Moonlit Eel',    rarity: 'legendary', w: 1,  depth: 0.7,  temper: 1.2,  kg: [2.5, 7.5],   base: 320, lure: 'fly',   body: [168, 190, 236], fin: [120, 140, 220], belly: [238, 244, 255], pattern: 'glow',    len: 118 },
];

export const RARITY_COLOUR = {
  common: [168, 196, 178],
  uncommon: [110, 200, 220],
  rare: [150, 150, 255],
  epic: [220, 130, 255],
  legendary: [255, 205, 80],
};

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// A fish's coin value: base scaled by where its weight falls in the range,
// so a heavy specimen of a humble species still feels like a prize.
export function fishValue(species, kg) {
  const t = (kg - species.kg[0]) / Math.max(0.01, species.kg[1] - species.kg[0]);
  return Math.max(1, Math.round(species.base * (0.55 + 1.15 * t)));
}

export function fishLengthCm(species, kg) {
  const t = (kg - species.kg[0]) / Math.max(0.01, species.kg[1] - species.kg[0]);
  return Math.round(species.len * 0.55 + species.len * 0.75 * t);
}

// --- tackle shop ----------------------------------------------------------
// Each track has tiers; buying moves one tier up. Effects are read through
// the helpers below so the numbers live in exactly one place.
export const SHOP = [
  { id: 'rod',     name: 'Rod',     icon: 'rod',     tiers: [
    { name: 'Bamboo Rod', price: 0 }, { name: 'Cedar Rod', price: 90 },
    { name: 'Carbon Rod', price: 240 }, { name: 'Masterwork Rod', price: 520 } ],
    blurb: 'Reel fish in faster' },
  { id: 'line',    name: 'Line',    icon: 'line',    tiers: [
    { name: 'Twine Line', price: 0 }, { name: 'Braided Line', price: 80 },
    { name: 'Silksteel Line', price: 220 }, { name: 'Dragonscale Line', price: 480 } ],
    blurb: 'Survive harder surges' },
  { id: 'lure',    name: 'Lures',   icon: 'lure',    tiers: [
    { name: 'Garden Worms', price: 0 }, { name: 'Shiny Spoons', price: 70 },
    { name: 'Hand-tied Flies', price: 180 }, { name: 'Full Lure Box', price: 380 } ],
    blurb: 'Match a species’ taste' },
  { id: 'creel',   name: 'Creel',   icon: 'creel',   tiers: [
    { name: 'Small Creel', price: 0 }, { name: 'Wicker Creel', price: 60 },
    { name: 'Iced Creel', price: 160 }, { name: 'Bottomless Creel', price: 340 } ],
    blurb: 'Hold more fish per day' },
  { id: 'lantern', name: 'Lantern', icon: 'lantern', tiers: [
    { name: 'No Lantern', price: 0 }, { name: 'Oil Lantern', price: 110 },
    { name: 'Storm Lantern', price: 260 } ],
    blurb: 'Fish deeper into dusk' },
  { id: 'boots',   name: 'Boots',   icon: 'boots',   tiers: [
    { name: 'Old Boots', price: 0 }, { name: 'Waders', price: 75 },
    { name: 'Captain’s Boots', price: 200 } ],
    blurb: 'Cast farther, steadier aim' },
];

export const LURE_BY_TIER = ['worm', 'spoon', 'fly', 'all'];
export const creelCapacity = (tier) => [8, 12, 16, 24][tier];
export const reelPower = (tier) => [1, 1.3, 1.65, 2.1][tier];
export const lineStrength = (tier) => [1, 1.35, 1.8, 2.5][tier];
export const castReach = (tier) => [1, 1.18, 1.38][tier];
export const duskExtension = (tier) => [0, 60, 120][tier]; // extra minutes

// --- weather --------------------------------------------------------------
export const WEATHER = [
  { id: 'calm',   name: 'Calm & clear', bite: 1.0,  note: 'Glass water. Fish are curious.' },
  { id: 'breeze', name: 'Soft breeze',  bite: 1.15, note: 'Ripples hide your line.' },
  { id: 'rain',   name: 'Warm rain',    bite: 1.35, note: 'Rain rings — the lake is feeding.' },
  { id: 'golden', name: 'Golden hour',  bite: 1.25, note: 'Long light, hungry fish.' },
];

// --- daily orders ---------------------------------------------------------
// One order a day from the dockside buyer. Completing it pays a bonus and
// is the fastest honest route to buying the dock back.
export function makeOrder(rng, day) {
  const kinds = ['species', 'weight', 'count', 'rare'];
  const kind = kinds[Math.floor(rng() * kinds.length) % kinds.length];
  if (kind === 'species') {
    const pool = SPECIES.filter((s) => s.rarity === 'common' || s.rarity === 'uncommon');
    const sp = pool[Math.floor(rng() * pool.length) % pool.length];
    const n = 2 + Math.floor(rng() * 3);
    return { kind, speciesId: sp.id, need: n, have: 0, bonus: 25 + n * 12 + day * 5,
             text: `Catch ${n} ${sp.name}` };
  }
  if (kind === 'weight') {
    const kg = 4 + day * 2 + Math.floor(rng() * 4);
    return { kind, need: kg, have: 0, bonus: 30 + kg * 6,
             text: `Land ${kg} kg of fish today` };
  }
  if (kind === 'rare') {
    return { kind, need: 1, have: 0, bonus: 90 + day * 15,
             text: 'Catch a rare-or-better fish' };
  }
  const n = 5 + Math.floor(rng() * 4);
  return { kind: 'count', need: n, have: 0, bonus: 20 + n * 7,
           text: `Fill the creel with ${n} fish` };
}

export function orderProgress(order, caught) {
  if (order.kind === 'species') return caught.speciesId === order.speciesId ? 1 : 0;
  if (order.kind === 'weight') return caught.kg;
  if (order.kind === 'rare') {
    return ['rare', 'epic', 'legendary'].includes(caught.rarity) ? 1 : 0;
  }
  return 1;
}

// The story goal: five days to earn the dock back.
export const DOCK_PRICE = 1500;
export const SEASON_DAYS = 5;
