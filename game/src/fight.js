// fight.js — casting, the waiting game, and the fight itself.
// The loop a player feels: aim → charge → lure arcs and splashes → sink to
// a depth → a shadow circles, nibbles, bites → hook inside the window →
// manage tension against surges until the fish is at the dock.

import { clamp, lerp, range, dist } from './rng.js';
import { VIEW, say, floatText, burst, bankCatch, creelFull } from './state.js';
import { rodTip, DOCK } from './scene.js';
import {
  LURE_BY_TIER, reelPower, lineStrength, castReach,
  fishValue, fishLengthCm, orderProgress,
} from './species.js';

export function newCast(state) {
  return {
    stage: 'aim',            // aim|charge|fly|sink|wait|nibble|bite
    angle: -0.72,            // radians, up-right
    power: 0,
    powerDir: 1,
    lureX: 0, lureY: 0,
    vx: 0, vy: 0,
    bobberY: VIEW.waterY,
    depth: 0.25,             // 0 surface .. 1 bed
    waitT: 0,
    visitor: null,           // fish inspecting the lure
    nibbles: 0,
    biteAt: 0,
    biteWindow: 0.95,
    wiggle: 0,
  };
}

export function beginCharge(state) {
  if (state.phase !== 'idle') return false;
  state.cast = newCast(state);
  state.cast.stage = 'charge';
  state.phase = 'charging';
  state.fisher.pose = 'charge';
  return true;
}

export function releaseCast(state, audio) {
  const c = state.cast;
  if (!c || c.stage !== 'charge') return false;
  const rod = rodTip(state);
  const speed = (300 + c.power * 4.6) * castReach(state.gear.boots);
  c.stage = 'fly';
  c.lureX = rod.tipX;
  c.lureY = rod.tipY;
  c.vx = Math.cos(c.angle) * speed;
  c.vy = Math.sin(c.angle) * speed;
  state.phase = 'flying';
  state.fisher.pose = 'cast';
  state.castsToday += 1;
  state.minute += 6; // a cast costs a few minutes of daylight
  audio.castWhoosh();
  return true;
}

export function updateCast(state, dt, input, audio) {
  const c = state.cast;
  if (!c) return;
  if (c.stage === 'charge') {
    c.power += c.powerDir * dt * 95;
    if (c.power >= 100) { c.power = 100; c.powerDir = -1; }
    if (c.power <= 0) { c.power = 0; c.powerDir = 1; }
    return;
  }
  if (c.stage === 'fly') {
    c.vy += 780 * dt;
    c.lureX += c.vx * dt;
    c.lureY += c.vy * dt;
    if (c.lureY >= VIEW.waterY) {
      c.lureY = VIEW.waterY + 4;
      c.stage = 'sink';
      state.phase = 'waiting';
      state.fisher.pose = 'idle';
      burst(state, c.lureX, VIEW.waterY, 16, ['#dff2ff', '#a8d4f0', '#ffffff'], 80);
      ripple(state, c.lureX);
      audio.splash(false);
      if (state.treasure && !state.treasure.found
          && Math.abs(c.lureX - state.treasure.x) < 46) {
        say(state, 'Something glints under the lure…', 2.5);
      }
    }
    return;
  }
  if (c.stage === 'sink' || c.stage === 'wait' || c.stage === 'nibble' || c.stage === 'bite') {
    updateWaiting(state, dt, input, audio);
  }
}

export function ripple(state, x) {
  state.particles.push({
    ring: true, x, y: VIEW.waterY + 3, life: 1.1, born: state.time,
    colour: 'rgba(255,255,255,0.7)', size: 6, vx: 0, vy: 0, gravity: 0,
  });
}

function lureDepthY(c) {
  return VIEW.waterY + 18 + c.depth * (VIEW.bedY - VIEW.waterY - 44);
}

// While the lure is down: depth control, wiggling to attract, and the
// visitor fish that circles, nibbles twice, then truly bites.
function updateWaiting(state, dt, input, audio) {
  const c = state.cast;
  c.waitT += dt;
  if (input.down) c.depth = clamp(c.depth + dt * 0.45, 0.04, 1);
  if (input.up) c.depth = clamp(c.depth - dt * 0.45, 0.04, 1);
  if (input.left || input.right) {
    c.wiggle = Math.min(1, c.wiggle + dt * 2.4);
    c.lureX += (input.right ? 26 : -26) * dt;
  } else {
    c.wiggle = Math.max(0, c.wiggle - dt * 0.7);
  }
  const targetY = lureDepthY(c);
  c.lureY += (targetY - c.lureY) * Math.min(1, dt * 2.2);
  c.bobberY = VIEW.waterY + Math.sin(state.time * 2.1) * 2.2
    + (c.stage === 'nibble' ? 5 : 0) + (c.stage === 'bite' ? 13 : 0);
  if (c.stage === 'sink' && c.waitT > 0.8) c.stage = 'wait';

  if (!c.visitor && c.stage === 'wait') {
    c.visitor = chooseVisitor(state);
    if (c.visitor) {
      c.visitor.state = 'approach';
      c.nibbles = 0;
      c.biteAt = state.time + range(state.rng, 1.6, 3.4) / state.weather.bite;
    }
  }
  const v = c.visitor;
  if (v) {
    const tx = c.lureX - v.dir * 30;
    const ty = c.lureY + Math.sin(state.time * 2.4) * 5;
    const d = dist(v.x, v.y, tx, ty);
    if (d > 8) {
      const sp = 120 * dt;
      v.x += ((tx - v.x) / d) * Math.min(sp, d);
      v.y += ((ty - v.y) / d) * Math.min(sp, d);
      v.dir = tx >= v.x ? 1 : -1;
    }
    if (state.time >= c.biteAt && c.stage === 'wait') {
      if (c.nibbles < 2 && state.rng() < 0.75) {
        c.nibbles += 1;
        c.stage = 'nibble';
        c.biteAt = state.time + range(state.rng, 0.9, 1.9) / state.weather.bite;
        ripple(state, c.lureX);
        audio.nibble();
        floatText(state, c.lureX, VIEW.waterY - 34, 'nibble…', '#cfe8ff');
      } else {
        c.stage = 'bite';
        c.biteAt = state.time + c.biteWindow;
        v.state = 'nibble';
        burst(state, c.lureX, VIEW.waterY, 12, ['#dff2ff', '#ffffff'], 70);
        audio.bite();
        floatText(state, c.lureX, VIEW.waterY - 44, 'BITE!', '#ffe066');
      }
    } else if (c.stage === 'nibble' && state.time >= c.biteAt - 0.55) {
      c.stage = 'wait';
    } else if (c.stage === 'bite' && state.time > c.biteAt) {
      // Too slow: the fish spits the lure and bolts.
      v.state = 'flee';
      c.visitor = null;
      c.stage = 'wait';
      state.streak = 0;
      say(state, 'Too slow — it spat the lure out.', 2.4);
      audio.escape();
    }
  }
}

// Which fish notices the lure: depth match and lure taste matter most,
// wiggling widens the audience, rare fish stay picky.
function chooseVisitor(state) {
  const c = state.cast;
  const myLure = LURE_BY_TIER[state.gear.lure];
  let best = null;
  let bestScore = 0.34 - c.wiggle * 0.16;
  for (const f of state.fish) {
    if (f.state !== 'swim') continue;
    const depthGap = Math.abs(f.species.depth - c.depth);
    const taste = myLure === 'all' || f.species.lure === 'any' || f.species.lure === myLure
      ? 1 : 0.35;
    const near = clamp(1 - Math.abs(f.x - c.lureX) / 620, 0, 1);
    const score = (1 - depthGap * 1.5) * taste * (0.4 + near * 0.6)
      * state.weather.bite * (0.55 + state.rng() * 0.7);
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return best;
}

// Pressing hook: only inside the bite window does it set. Early presses
// spook the visitor; that is the timing skill the game teaches.
export function tryHook(state, audio) {
  const c = state.cast;
  if (!c || state.phase !== 'waiting') return 'none';
  if (c.stage === 'bite' && c.visitor) {
    startFight(state, c.visitor, audio);
    return 'hooked';
  }
  if (c.visitor) {
    c.visitor.state = 'flee';
    c.visitor = null;
    c.stage = 'wait';
    state.streak = 0;
    say(state, 'Too eager — you spooked it.', 2.2);
    audio.escape();
    return 'spooked';
  }
  return 'none';
}

export function reelInEmpty(state) {
  if (state.cast && state.cast.visitor) state.cast.visitor.state = 'swim';
  state.cast = null;
  state.phase = 'idle';
  state.fisher.pose = 'idle';
}

export function startFight(state, fish, audio) {
  const sp = fish.species;
  const kg = range(state.rng, sp.kg[0], sp.kg[1]);
  fish.state = 'hooked';
  state.phase = 'fight';
  state.fisher.pose = 'reel';
  state.fight = {
    fish,
    species: sp,
    kg,
    distance: clamp(Math.abs(fish.x - DOCK.fisherX) / 9, 42, 100),
    stamina: 55 + sp.temper * 55 + kg * 4,
    maxStamina: 55 + sp.temper * 55 + kg * 4,
    tension: 34,
    surgeState: 'calm',      // calm|warn|surge
    surgeAt: state.time + range(state.rng, 1.6, 3.2),
    snapT: 0,
    slackT: 0,
    clean: true,             // no red-zone time → streak survives
    reelClickT: 0,
  };
  burst(state, fish.x, VIEW.waterY, 20, ['#dff2ff', '#ffffff', '#a8d4f0'], 110);
  audio.splash(true);
  say(state, `Hooked: ${sp.name}! Hold to reel, ease off on surges.`, 3);
}

// The fight: holding reels the fish closer but loads the line; the fish
// surges on a telegraph. Red tension snaps, slack lets it shake free.
export function updateFight(state, dt, input, audio) {
  const f = state.fight;
  if (!f) return;
  const sp = f.species;
  const strength = lineStrength(state.gear.line);
  const power = reelPower(state.gear.rod);

  // Surge cycle with a readable warning flash.
  if (f.surgeState === 'calm' && state.time >= f.surgeAt) {
    f.surgeState = 'warn';
    f.surgeAt = state.time + 0.65;
    floatText(state, f.fish.x, f.fish.y - 54, 'surge coming…', '#ffb3a0');
  } else if (f.surgeState === 'warn' && state.time >= f.surgeAt) {
    f.surgeState = 'surge';
    f.surgeAt = state.time + range(state.rng, 0.7, 1.15);
    state.shake = Math.max(state.shake, 5);
    audio.surge();
    burst(state, f.fish.x, VIEW.waterY, 14, ['#dff2ff', '#ffffff'], 90);
  } else if (f.surgeState === 'surge' && state.time >= f.surgeAt) {
    f.surgeState = 'calm';
    f.surgeAt = state.time + range(state.rng, 1.8, 3.6) / sp.temper;
  }
  const surging = f.surgeState === 'surge';

  if (input.reel) {
    const load = (13 + sp.temper * 15 + (surging ? 30 : 0)) / strength;
    f.tension += load * dt;
    const gain = (7.5 * power) * (f.tension > 82 ? 0.45 : 1);
    f.distance -= gain * dt;
    f.stamina -= (6.5 + power * 2.4) * dt;
    f.reelClickT -= dt;
    if (f.reelClickT <= 0) { audio.reelClick(); f.reelClickT = 0.09; }
  } else {
    f.tension -= 34 * dt;
    f.distance += (surging ? 7.5 : 2.2) * sp.temper * dt;
    f.stamina -= 1.1 * dt;
  }
  if (surging && !input.reel) f.tension += 7 * dt;
  f.tension = clamp(f.tension, 0, 112);
  f.distance = clamp(f.distance, 0, 112);
  f.stamina = Math.max(0, f.stamina);

  // Fish position follows distance: closer to the dock as you win line.
  const targetX = DOCK.fisherX + 120 + f.distance * 7.6;
  f.fish.x += (targetX - f.fish.x) * Math.min(1, dt * 3.2);
  f.fish.y += ((VIEW.waterY + 44 + sp.depth * 150
    + Math.sin(state.time * 3.1) * 12) - f.fish.y) * Math.min(1, dt * 2.4);
  f.fish.dir = -1;
  if (state.cast) {
    state.cast.lureX = f.fish.x - sp.len * f.fish.scale * 0.5;
    state.cast.lureY = f.fish.y;
    state.cast.bobberY = VIEW.waterY + Math.sin(state.time * 6) * 3;
  }

  if (f.tension >= 100) {
    f.snapT += dt;
    f.clean = false;
    if (f.snapT > 0.38) return loseFish(state, audio, 'snap');
  } else {
    f.snapT = Math.max(0, f.snapT - dt * 2);
  }
  if (f.tension < 9 && f.stamina > 12) {
    f.slackT += dt;
    if (f.slackT > 1.25) return loseFish(state, audio, 'slack');
  } else {
    f.slackT = Math.max(0, f.slackT - dt * 2);
  }
  if (f.distance <= 1 || (f.stamina <= 0 && f.distance < 26)) {
    landFish(state, audio);
  }
}

function loseFish(state, audio, how) {
  const f = state.fight;
  f.fish.state = 'flee';
  state.fight = null;
  state.cast = null;
  state.phase = 'idle';
  state.fisher.pose = 'idle';
  state.streak = 0;
  if (how === 'snap') {
    say(state, `The line snapped! The ${f.species.name} is gone.`, 3);
    audio.snap();
    state.shake = 7;
  } else {
    say(state, `Slack line — the ${f.species.name} shook free.`, 3);
    audio.escape();
  }
  burst(state, f.fish.x, VIEW.waterY, 18, ['#dff2ff', '#ffffff'], 100);
}

// Landing a fish: value with streak multiplier, order progress, records,
// and the catch card the player reads before casting again.
export function landFish(state, audio) {
  const f = state.fight;
  const sp = f.species;
  if (f.clean) {
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
  } else {
    state.streak = 0;
  }
  const streakMult = 1 + Math.min(5, state.streak) * 0.1;
  const value = Math.round(fishValue(sp, f.kg) * streakMult);
  const caught = {
    speciesId: sp.id,
    name: sp.name,
    rarity: sp.rarity,
    kg: Math.round(f.kg * 100) / 100,
    cm: fishLengthCm(sp, f.kg),
    value,
    streakMult,
    speciesBody: sp.body,
    minute: Math.floor(state.minute),
    isNew: false,
    isRecord: false,
  };
  bankCatch(state, caught);

  // Daily order bookkeeping.
  if (state.order && !state.orderPaid) {
    state.order.have = Math.min(state.order.need,
      state.order.have + orderProgress(state.order, caught));
    if (state.order.have >= state.order.need) {
      state.orderPaid = true;
      state.coins += state.order.bonus;
      state.dayEarnings += state.order.bonus;
      state.lifetimeEarned += state.order.bonus;
      caught.orderBonus = state.order.bonus;
    }
  }

  // Treasure chest, if the lure was worked over it.
  if (state.treasure && !state.treasure.found && state.cast
      && Math.abs(state.cast.lureX - state.treasure.x) < 90) {
    state.treasure.found = true;
    caught.treasure = 150;
    state.coins += 150;
    state.dayEarnings += 150;
    state.lifetimeEarned += 150;
  }

  state.lastCatch = caught;
  f.fish.state = 'flee';
  f.fish.x = 1240;
  state.fight = null;
  state.cast = null;
  state.phase = 'catch';
  state.fisher.pose = 'celebrate';
  state.fisher.poseT = state.time;
  burst(state, DOCK.fisherX + 60, VIEW.waterY - 60, 34,
    ['#ffe066', '#fff3c4', '#a8e6c8', '#ffffff'], 130, 200);
  audio.fanfare(sp.rarity);
  audio.coin();
  if (creelFull(state)) {
    say(state, 'Creel is full — that is the day’s last fish.', 3.5);
  }
  return caught;
}

// Ambient school behaviour between casts: cruise, turn at the edges,
// flee briefly after a lost fight, then settle back to swimming.
export function updateSchool(state, dt) {
  for (const f of state.fish) {
    if (f.state === 'hooked') continue;
    if (f.state === 'flee') {
      f.x += f.dir * 210 * dt;
      f.y += (f.homeY - f.y) * dt * 1.5;
      if (f.x < 330 || f.x > 1260) {
        f.x = clamp(f.x, 360, 1220);
        f.dir *= -1;
        f.state = 'swim';
      }
      continue;
    }
    if (f.state === 'approach' || f.state === 'nibble') continue; // fight.js steers
    f.x += f.dir * f.speed * dt;
    f.y = f.homeY + Math.sin(state.time * 0.8 + f.phase) * 13;
    if (f.x > 1230) f.dir = -1;
    if (f.x < 370) f.dir = 1;
  }
}

// Line + bobber + lure rendering data shared by painter and HUD hints.
export function linePoints(state) {
  const rod = rodTip(state);
  const c = state.cast;
  if (!c || c.stage === 'aim' || c.stage === 'charge') return null;
  if (c.stage === 'fly') {
    return { x0: rod.tipX, y0: rod.tipY, x1: c.lureX, y1: c.lureY, sag: 26 };
  }
  if (state.phase === 'fight' && state.fight) {
    return { x0: rod.tipX, y0: rod.tipY, x1: c.lureX, y1: c.lureY, sag: 4 };
  }
  return { x0: rod.tipX, y0: rod.tipY, x1: c.lureX, y1: c.bobberY, sag: 34 };
}

export const lerpMinute = lerp;
