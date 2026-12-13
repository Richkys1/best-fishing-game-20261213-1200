// main.js — boot, the frame loop, input wiring and the day cycle.
// The Tide Ledger: five dawn-to-dusk days of fishing to buy back the
// family dock. All art is painted in code, all sound synthesised.

import { clamp } from './rng.js';
import {
  createState, startDay, say, dayEndMinute, creelFull, VIEW,
} from './state.js';
import {
  paintSky, paintRidges, paintWater, paintDockAndFisher,
  paintSchool, paintBirdsAndFireflies, DOCK,
} from './scene.js';
import {
  beginCharge, releaseCast, updateCast, tryHook, reelInEmpty,
  updateFight, updateSchool,
} from './fight.js';
import {
  paintTopBar, paintOrderCard, paintHint, paintPowerMeter,
  paintFightMeters, paintCatchCard, paintCreelStrip, paintDayEnd,
  paintTitle, paintHelp, paintLogbook, paintEnding, paintFx,
  paintLineAndLure,
} from './hud.js';
import { SHOP, DOCK_PRICE, SEASON_DAYS } from './species.js';
import { LakeAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const state = createState(seed);
const audio = new LakeAudio();
const input = {
  up: false, down: false, left: false, right: false,
  reel: false, mouseX: 900, mouseY: 200,
};

const shot = params.get('shot');
if (shot) stageShot(state, shot);

// --- day cycle ------------------------------------------------------------
function endDay() {
  state.cast = null;
  state.fight = null;
  state.phase = 'shop';
  state.fisher.pose = 'idle';
  audio.dayEnd();
  say(state, `Dusk. The ledger says ${state.dayEarnings} coins today.`, 4);
}

function nextDay() {
  if (state.day >= SEASON_DAYS && !state.endless) {
    state.dockBought = state.lifetimeEarned >= DOCK_PRICE;
    state.phase = 'ending';
    return;
  }
  state.day += 1;
  startDay(state);
}

function buyGear(index) {
  const item = SHOP[index];
  if (!item) return false;
  const tier = state.gear[item.id];
  const next = item.tiers[tier + 1];
  if (!next) { say(state, `${item.name} is already the best there is.`, 2.4); audio.denied(); return false; }
  if (state.coins < next.price) {
    say(state, `Not enough coins for the ${next.name} (${next.price}).`, 2.6);
    audio.denied();
    return false;
  }
  state.coins -= next.price;
  state.gear[item.id] = tier + 1;
  say(state, `Bought the ${next.name}.`, 2.6);
  audio.buy();
  return true;
}

// --- actions --------------------------------------------------------------
function pressAction() {
  audio.ensure();
  if (state.helpOpen) { state.helpOpen = false; return; }
  if (state.logOpen) { state.logOpen = false; return; }
  if (state.phase === 'title') {
    state.phase = 'idle';
    state.minute = 385;
    say(state, 'Day 1 — hold SPACE to charge your first cast.', 4);
    return;
  }
  if (state.phase === 'ending') {
    state.endless = true;
    state.day += 1;
    startDay(state);
    return;
  }
  if (state.phase === 'catch') {
    state.phase = 'idle';
    state.fisher.pose = 'idle';
    if (creelFull(state) || state.minute >= dayEndMinute(state)) endDay();
    return;
  }
  if (state.phase === 'idle') beginCharge(state);
  else if (state.phase === 'waiting') tryHook(state, audio);
}

function releaseAction() {
  if (state.phase === 'charging') releaseCast(state, audio);
}

// --- input ----------------------------------------------------------------
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  audio.ensure();
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    input.reel = true;
    pressAction();
  }
  if (e.code === 'KeyM') {
    state.muted = audio.toggleMute();
    say(state, state.muted ? 'Muted.' : 'Sound on.', 1.6);
  }
  if (e.code === 'KeyH') state.helpOpen = !state.helpOpen;
  if (e.code === 'KeyL') state.logOpen = !state.logOpen;
  if (e.code === 'KeyP') state.paused = !state.paused;
  if (e.code === 'KeyQ' && state.phase === 'waiting') {
    reelInEmpty(state);
    say(state, 'Reeled in empty.', 1.8);
  }
  if (e.code === 'KeyR') {
    if (state.phase === 'ending') location.search = `?seed=${seed + 1}`;
    else { startDay(state); say(state, `Day ${state.day} restarted.`, 2.4); }
  }
  if (state.phase === 'shop') {
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= 6) { state.shopCursor = n - 1; buyGear(n - 1); }
    }
    if (e.code === 'ArrowDown') state.shopCursor = Math.min(5, state.shopCursor + 1);
    if (e.code === 'ArrowUp') state.shopCursor = Math.max(0, state.shopCursor - 1);
    if (e.code === 'Enter') buyGear(state.shopCursor);
    if (e.code === 'KeyN') nextDay();
  }
  if (e.code === 'Enter' && state.phase === 'catch') pressAction();
});

window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  if (e.code === 'Space') {
    input.reel = false;
    releaseAction();
  }
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (VIEW.w / rect.width),
    y: (e.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x;
  input.mouseY = p.y;
  if (state.cast && state.cast.stage === 'charge') {
    const dx = p.x - DOCK.fisherX;
    const dy = p.y - (DOCK.y - 90);
    state.cast.angle = clamp(Math.atan2(dy, Math.max(60, dx)), -1.25, -0.18);
  }
});

canvas.addEventListener('mousedown', (e) => {
  audio.ensure();
  const p = canvasPos(e);
  if (state.phase === 'shop') {
    // Shop rows and the next-day button are clickable.
    if (p.x > 806 && p.x < 1046 && p.y > 606 && p.y < 654) { nextDay(); return; }
    for (let i = 0; i < 6; i++) {
      const sy = 196 + i * 64;
      if (p.x > 648 && p.x < 1204 && p.y > sy - 24 && p.y < sy + 32) {
        state.shopCursor = i;
        buyGear(i);
        return;
      }
    }
    return;
  }
  input.reel = true;
  pressAction();
});

window.addEventListener('mouseup', () => {
  input.reel = false;
  releaseAction();
});

// --- simulation -----------------------------------------------------------
let birdT = 4;
function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 22);
  // Particles and floaters age out.
  for (const p of state.particles) {
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => state.time - p.born < p.life);
  state.floaters = state.floaters.filter((f) => state.time < f.until);

  if (state.phase === 'title' || state.phase === 'shop' || state.phase === 'ending') {
    updateSchool(state, dt);
    return;
  }
  // The day clock: a game minute every 0.55 s of play.
  state.minute += dt / 0.55;
  if (state.minute >= dayEndMinute(state)
      && ['idle', 'waiting', 'charging'].includes(state.phase)) {
    endDay();
    return;
  }
  birdT -= dt;
  if (birdT <= 0) {
    birdT = 5 + state.rng() * 9;
    if (state.minute < 1080) audio.bird();
  }
  updateSchool(state, dt);
  if (state.phase === 'fight') updateFight(state, dt, input, audio);
  else updateCast(state, dt, input, audio);
  if (state.fisher.pose === 'cast' && state.phase === 'waiting') {
    state.fisher.pose = 'idle';
  }
}

function render() {
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((state.rng() - 0.5) * state.shake, (state.rng() - 0.5) * state.shake);
  }
  const pal = paintSky(ctx, state);
  paintRidges(ctx, state, pal);
  paintBirdsAndFireflies(ctx, state);
  paintWater(ctx, state, pal);
  paintSchool(ctx, state);
  paintDockAndFisher(ctx, state);
  paintLineAndLure(ctx, state);
  ctx.restore();

  if (state.phase !== 'title') {
    paintTopBar(ctx, state);
    if (state.phase !== 'shop') paintOrderCard(ctx, state);
  }
  paintPowerMeter(ctx, state);
  paintFightMeters(ctx, state);
  if (['idle', 'charging', 'waiting', 'fight'].includes(state.phase)) {
    paintCreelStrip(ctx, state);
  }
  paintCatchCard(ctx, state);
  paintDayEnd(ctx, state);
  paintTitle(ctx, state);
  paintEnding(ctx, state);
  paintLogbook(ctx, state);
  paintHelp(ctx, state);
  paintFx(ctx, state);
  paintHint(ctx, state);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.helpOpen && !state.logOpen && !state.frozen) {
    update(dt);
  } else if (state.frozen) {
    // Screenshot staging: one honest frame, no drift.
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the headless play-test (and curious players in the console).
// They call the same functions the keyboard does.
window.__tide = {
  state,
  press: pressAction,
  release: releaseAction,
  setReel(on) { input.reel = on; },
  setDepth(d) { if (state.cast) state.cast.depth = d; },
  buy: buyGear,
  nextDay,
  endDay,
  snapshot() {
    return {
      phase: state.phase,
      day: state.day,
      minute: Math.round(state.minute),
      coins: state.coins,
      creel: state.creel.length,
      dayEarnings: state.dayEarnings,
      castStage: state.cast ? state.cast.stage : null,
      fight: state.fight ? {
        tension: Math.round(state.fight.tension),
        distance: Math.round(state.fight.distance),
        species: state.fight.species.id,
      } : null,
      lastCatch: state.lastCatch ? state.lastCatch.name : null,
    };
  },
};
