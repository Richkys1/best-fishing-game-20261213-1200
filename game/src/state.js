// state.js — one plain object holds the whole game; every module reads and
// writes it, nothing hides in closures. That keeps the shot-staging code and
// the headless play-test honest: they drive the same state a player does.

import { makeRng, range, weightedPick } from './rng.js';
import { SPECIES, WEATHER, makeOrder, creelCapacity } from './species.js';

export const VIEW = { w: 1280, h: 720, waterY: 428, bedY: 692 };
export const DAY_START = 360;          // 06:00
export const DAY_END = 1200;           // 20:00, lantern pushes this later

export function createState(seed = 7) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    time: 0,                 // seconds since load (animation clock)
    phase: 'title',          // title|idle|charging|flying|waiting|fight|catch|shop|ending
    paused: false,
    helpOpen: false,
    logOpen: false,
    muted: false,
    day: 1,
    minute: DAY_START + 25,
    weather: WEATHER[0],
    forecast: WEATHER[1],
    coins: 40,
    lifetimeEarned: 0,
    gear: { rod: 0, line: 0, lure: 0, creel: 0, lantern: 0, boots: 0 },
    creel: [],               // today's catches, in order
    dayEarnings: 0,
    order: null,
    orderPaid: false,
    records: {},             // speciesId -> {bestKg, count}
    streak: 0,               // clean catches in a row
    bestStreak: 0,
    castsToday: 0,
    totalCatches: 0,
    dockBought: false,
    endless: false,
    message: '',
    messageUntil: 0,
    floaters: [],            // floating texts {x,y,text,colour,until}
    particles: [],
    shake: 0,
    fisher: { pose: 'idle', poseT: 0 },
    cast: null,              // see newCast()
    fight: null,             // see fight.js startFight()
    lastCatch: null,
    fish: [],                // ambient swimmers under the surface
    treasure: null,
    birds: [],
    rainDrops: [],
    shopCursor: 0,
    frozen: false,           // screenshot staging freezes the sim
  };
  state.order = makeOrder(rng, 1);
  seedLake(state);
  return state;
}

// The ambient school: a dozen-plus fish idling at their preferred depths.
// They are the same fish that come to inspect the lure, so what you see
// under the surface is honestly what you might hook.
export function seedLake(state) {
  const { rng } = state;
  state.fish = [];
  const entries = SPECIES.map((s) => ({ w: s.w, species: s }));
  for (let i = 0; i < 15; i++) {
    const { species } = weightedPick(rng, entries);
    state.fish.push(spawnFish(state, species));
  }
  // Guarantee a couple of showpieces are always somewhere in the lake.
  state.fish.push(spawnFish(state, SPECIES[7]));   // golden koi
  state.fish.push(spawnFish(state, SPECIES[8]));   // old sturgeon
  state.treasure = rng() < 0.6
    ? { x: range(rng, 760, 1150), y: VIEW.bedY - 14, found: false }
    : null;
}

export function spawnFish(state, species) {
  const { rng } = state;
  const depthY = VIEW.waterY + 26 + species.depth * (VIEW.bedY - VIEW.waterY - 60);
  return {
    species,
    x: range(rng, 420, 1220),
    y: depthY + range(rng, -16, 16),
    homeY: depthY,
    dir: rng() < 0.5 ? -1 : 1,
    speed: range(rng, 14, 34) * (species.temper > 1 ? 0.8 : 1),
    phase: range(rng, 0, Math.PI * 2),
    state: 'swim',           // swim|approach|nibble|hooked|flee
    interest: 0,
    scale: range(rng, 0.8, 1.25),
  };
}

export function dayEndMinute(state) {
  return DAY_END + [0, 60, 120][state.gear.lantern];
}

export function creelFull(state) {
  return state.creel.length >= creelCapacity(state.gear.creel);
}

// Start a fresh morning: new weather (tomorrow's forecast becomes today's),
// a new order from the buyer, an empty creel and a restocked lake.
export function startDay(state) {
  state.minute = DAY_START + 10;
  state.weather = state.forecast;
  state.forecast = WEATHER[Math.floor(state.rng() * WEATHER.length) % WEATHER.length];
  state.creel = [];
  state.dayEarnings = 0;
  state.castsToday = 0;
  state.streak = 0;
  state.order = makeOrder(state.rng, state.day);
  state.orderPaid = false;
  state.cast = null;
  state.fight = null;
  state.lastCatch = null;
  state.phase = 'idle';
  seedLake(state);
  say(state, `Day ${state.day} — ${state.weather.name}. ${state.weather.note}`, 4.5);
}

export function say(state, text, seconds = 3) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

export function floatText(state, x, y, text, colour = '#ffe9a8') {
  state.floaters.push({ x, y, text, colour, born: state.time, until: state.time + 1.6 });
}

export function burst(state, x, y, n, colours, speed = 90, gravity = 260) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = speed * (0.3 + state.rng() * 0.9);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.55,
      life: 0.5 + state.rng() * 0.7,
      born: state.time,
      colour: colours[Math.floor(state.rng() * colours.length) % colours.length],
      size: 2 + state.rng() * 3.5,
      gravity,
    });
  }
}

// Record a landed fish everywhere it counts: creel, coins, records, order.
export function bankCatch(state, caught) {
  state.creel.push(caught);
  state.coins += caught.value;
  state.dayEarnings += caught.value;
  state.lifetimeEarned += caught.value;
  state.totalCatches += 1;
  const rec = state.records[caught.speciesId] || { bestKg: 0, count: 0 };
  caught.isNew = rec.count === 0;
  caught.isRecord = caught.kg > rec.bestKg && rec.count > 0;
  rec.bestKg = Math.max(rec.bestKg, caught.kg);
  rec.count += 1;
  state.records[caught.speciesId] = rec;
  return caught;
}

export function speciesCaughtCount(state) {
  return Object.keys(state.records).length;
}
