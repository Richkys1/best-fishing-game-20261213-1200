// hud.js — everything the player reads: the day clock and purse, the
// buyer's order, power and tension meters, the catch card, the end-of-day
// ledger with the tackle shop, the logbook and the title/ending screens.

import { clamp, hex, rgba, fmtClock, fmtCoins, easeOutCubic } from './rng.js';
import { VIEW, dayEndMinute, speciesCaughtCount } from './state.js';
import { paintFish, DOCK } from './scene.js';
import { linePoints } from './fight.js';
import {
  SPECIES, SHOP, RARITY_COLOUR, DOCK_PRICE, SEASON_DAYS, creelCapacity,
} from './species.js';

const INK = '#f7efdc';
const PANEL = 'rgba(24,32,44,0.88)';
const PANEL_EDGE = 'rgba(255,217,138,0.55)';
const GOLD = '#ffd98a';

export function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, colour = INK, align = 'left',
  font = 'Georgia, serif', weight = '' } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function paintLineAndLure(ctx, state) {
  const pts = linePoints(state);
  if (!pts) return;
  ctx.strokeStyle = 'rgba(245,248,250,0.92)';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(pts.x0, pts.y0);
  ctx.quadraticCurveTo((pts.x0 + pts.x1) / 2, Math.max(pts.y0, pts.y1) + pts.sag,
    pts.x1, pts.y1);
  ctx.stroke();
  const c = state.cast;
  if (c.stage === 'fly') {
    drawLure(ctx, c.lureX, c.lureY, state);
    return;
  }
  if (state.phase === 'fight') return; // lure is in the fish's mouth
  // Bobber on the surface, lure below, faint leader between them.
  ctx.strokeStyle = 'rgba(245,248,250,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(c.lureX, c.bobberY + 4);
  ctx.lineTo(c.lureX + Math.sin(state.time * 2.4) * 3, c.lureY);
  ctx.stroke();
  ctx.fillStyle = '#e2483d';
  ctx.beginPath();
  ctx.arc(c.lureX, c.bobberY, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f7efdc';
  ctx.beginPath();
  ctx.arc(c.lureX, c.bobberY, 7, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#33302c';
  ctx.fillRect(c.lureX - 1, c.bobberY - 15, 2, 9);
  drawLure(ctx, c.lureX + Math.sin(state.time * 2.4) * 3, c.lureY, state);
  // Depth readout beside the lure.
  text(ctx, `${(0.4 + c.depth * 4.6).toFixed(1)} m`, c.lureX + 16, c.lureY,
    { size: 13, colour: 'rgba(230,245,255,0.9)', font: 'Verdana, sans-serif' });
}

function drawLure(ctx, x, y, state) {
  const tier = state.gear.lure;
  if (tier === 0) { // worm
    ctx.strokeStyle = '#c96a7a';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.quadraticCurveTo(x, y + 6 + Math.sin(state.time * 6) * 2, x + 7, y - 2);
    ctx.stroke();
  } else if (tier === 1) { // spoon
    ctx.fillStyle = '#e8edf2';
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 4.5, Math.sin(state.time * 5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x - 3, y - 1, 2.4, 0, Math.PI * 2); ctx.fill();
  } else { // fly
    ctx.strokeStyle = '#f2e6c8';
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + s * 9, y - 8, x + s * 13, y - 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a2a';
    ctx.beginPath(); ctx.ellipse(x, y, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// Top bar: day, clock with a sun-arc, weather, purse, creel, dock fund.
export function paintTopBar(ctx, state) {
  panel(ctx, 14, 12, 1252, 58, 14);
  text(ctx, 'THE TIDE LEDGER', 30, 34, { size: 19, colour: GOLD, weight: 'bold' });
  text(ctx, `Day ${state.day} of ${SEASON_DAYS}${state.endless ? ' · endless' : ''}`,
    30, 56, { size: 13, colour: '#bcd2e2' });

  // Clock + day arc.
  const frac = clamp((state.minute - 360) / (dayEndMinute(state) - 360), 0, 1);
  text(ctx, fmtClock(state.minute), 300, 34,
    { size: 24, weight: 'bold', font: 'Verdana, sans-serif' });
  ctx.strokeStyle = 'rgba(255,217,138,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(392, 52, 26, Math.PI, 0);
  ctx.stroke();
  const ax = 392 + Math.cos(Math.PI * (1 - frac)) * 26;
  const ay = 52 - Math.sin(Math.PI * frac) * 26;
  ctx.fillStyle = state.minute > 1080 ? '#e8e2cc' : '#ffd166';
  ctx.beginPath(); ctx.arc(ax, ay, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, state.weather.name, 436, 34, { size: 15, colour: '#bcd2e2' });
  text(ctx, `bite ×${state.weather.bite.toFixed(2)}`, 436, 56,
    { size: 12, colour: '#8fb0c4', font: 'Verdana, sans-serif' });

  // Purse + creel.
  coinIcon(ctx, 640, 34);
  text(ctx, fmtCoins(state.coins), 658, 34,
    { size: 22, weight: 'bold', font: 'Verdana, sans-serif' });
  text(ctx, `today +${fmtCoins(state.dayEarnings)}`, 640, 57,
    { size: 12, colour: '#a8e6c8', font: 'Verdana, sans-serif' });
  creelIcon(ctx, 768, 36);
  text(ctx, `${state.creel.length} / ${creelCapacity(state.gear.creel)} fish`,
    792, 34, { size: 17, font: 'Verdana, sans-serif' });
  const creelKg = state.creel.reduce((s, c) => s + c.kg, 0);
  text(ctx, `${creelKg.toFixed(1)} kg in the creel`, 792, 57,
    { size: 12, colour: '#8fb0c4', font: 'Verdana, sans-serif' });

  // Dock fund progress — the story goal, always visible.
  text(ctx, state.dockBought ? 'The dock is yours again!' : 'Buy back the family dock',
    1062, 28, { size: 14, colour: GOLD, align: 'center' });
  const fund = clamp(state.lifetimeEarned / DOCK_PRICE, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(1062 - 104, 42, 208, 13, 6); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  if (fund > 0) {
    ctx.beginPath(); ctx.roundRect(1062 - 104, 42, 208 * fund, 13, 6); ctx.fill();
  }
  text(ctx, `${fmtCoins(state.lifetimeEarned)} / ${fmtCoins(DOCK_PRICE)} coins earned`,
    1062, 63, { size: 11.5, colour: '#bcd2e2', align: 'center', font: 'Verdana, sans-serif' });

  if (state.streak >= 2 && state.phase !== 'shop') {
    panel(ctx, 14, 154, 318, 32, 10);
    text(ctx, `★ clean streak ×${state.streak}  (+${Math.min(5, state.streak) * 10}% value)`,
      173, 171, { size: 14.5, colour: '#ffe066', align: 'center', weight: 'bold' });
  }
}

function coinIcon(ctx, x, y) {
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI * 2); ctx.stroke();
  text(ctx, '¢', x, y + 1, { size: 12, colour: '#7a5a10', align: 'center', weight: 'bold' });
}

function creelIcon(ctx, x, y) {
  ctx.fillStyle = '#a87c4c';
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 8);
  ctx.lineTo(x + 13, y - 8);
  ctx.lineTo(x + 9, y + 11);
  ctx.lineTo(x - 9, y + 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.stroke();
}

// The buyer's daily order, pinned under the top bar on the left.
export function paintOrderCard(ctx, state) {
  if (!state.order) return;
  panel(ctx, 14, 80, 318, 66, 12);
  text(ctx, '☰  BUYER’S ORDER', 28, 98, { size: 12.5, colour: GOLD, weight: 'bold' });
  text(ctx, state.order.text, 28, 118, { size: 16 });
  const done = state.orderPaid;
  const prog = state.order.kind === 'weight'
    ? `${Math.min(state.order.have, state.order.need).toFixed(1)} / ${state.order.need} kg`
    : `${Math.floor(state.order.have)} / ${state.order.need}`;
  text(ctx, done ? `done — +${state.order.bonus} coins paid` : `${prog}   ·   bonus ${state.order.bonus} coins`,
    28, 137, { size: 13, colour: done ? '#a8e6c8' : '#bcd2e2', font: 'Verdana, sans-serif' });
  if (done) text(ctx, '✓', 306, 112, { size: 26, colour: '#a8e6c8', align: 'center', weight: 'bold' });
}

// Context hint along the bottom edge.
export function paintHint(ctx, state) {
  const hints = {
    idle: 'Hold SPACE / mouse to charge a cast · mouse aims · L logbook · H help',
    charging: 'Release to cast — farther reaches deeper, rarer fish',
    flying: '…',
    waiting: 'W/S depth · A/D wiggle the lure · SPACE the instant it bites · Q reel in',
    fight: 'HOLD to reel · RELEASE when it surges · keep tension out of the red',
    catch: 'SPACE / click to cast again',
    shop: 'Keys 1–6 buy tackle · N starts the next day',
    title: 'SPACE / click to begin Day 1',
    ending: 'SPACE to keep fishing, endless',
  };
  const hint = hints[state.phase] || '';
  if (!hint || hint === '…') return;
  ctx.fillStyle = 'rgba(16,24,36,0.72)';
  const w = ctx.measureText(hint).width;
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - 340, VIEW.h - 40, 680, 30, 15);
  ctx.fill();
  text(ctx, hint, VIEW.w / 2, VIEW.h - 25,
    { size: 14.5, colour: '#d8e8f2', align: 'center', font: 'Verdana, sans-serif' });
  void w;
}

// Cast power meter beside the fisher, with a predicted landing marker.
export function paintPowerMeter(ctx, state) {
  const c = state.cast;
  if (!c || c.stage !== 'charge') return;
  const x = 356;
  const y = 196;
  panel(ctx, x - 16, y - 30, 64, 196, 12);
  text(ctx, 'POWER', x + 16, y - 14,
    { size: 11, colour: GOLD, align: 'center', weight: 'bold', font: 'Verdana, sans-serif' });
  const grad = ctx.createLinearGradient(0, y + 150, 0, y);
  grad.addColorStop(0, '#7ac74f');
  grad.addColorStop(0.6, '#ffd166');
  grad.addColorStop(1, '#e2483d');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, 32, 150);
  ctx.fillStyle = grad;
  const fillH = (c.power / 100) * 150;
  ctx.fillRect(x, y + 150 - fillH, 32, fillH);
  text(ctx, `${Math.round(c.power)}%`, x + 16, y + 162,
    { size: 14, align: 'center', font: 'Verdana, sans-serif', weight: 'bold' });
  // Predicted splash point: simulate the arc quickly.
  const speed = 300 + c.power * 4.6;
  let px = DOCK.fisherX + 120;
  let py = DOCK.y - 150;
  let vx = Math.cos(c.angle) * speed;
  let vy = Math.sin(c.angle) * speed;
  for (let i = 0; i < 90; i++) {
    vy += 780 * 0.03;
    px += vx * 0.03;
    py += vy * 0.03;
    if (py >= VIEW.waterY) break;
    if (i % 3 === 0) {
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = 'rgba(60,44,16,0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(px, VIEW.waterY + 4, 20, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// Fight meters: tension (the skill), fish stamina, distance to the dock.
export function paintFightMeters(ctx, state) {
  const f = state.fight;
  if (!f || state.phase !== 'fight') return;
  const x = 390;
  const y = 92;
  panel(ctx, x, y, 500, 116, 14);
  text(ctx, `${f.species.name} — ${f.kg.toFixed(1)} kg`, x + 250, y + 20,
    { size: 19, align: 'center', weight: 'bold', colour: hex(RARITY_COLOUR[f.species.rarity]) });
  // Tension bar with slack / sweet / snap zones.
  const bx = x + 24;
  const bw = 452;
  const by = y + 38;
  ctx.fillStyle = '#5a7a9e'; ctx.fillRect(bx, by, bw * 0.09, 17);
  ctx.fillStyle = '#7ac74f'; ctx.fillRect(bx + bw * 0.09, by, bw * 0.63, 17);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(bx + bw * 0.72, by, bw * 0.16, 17);
  ctx.fillStyle = '#e2483d'; ctx.fillRect(bx + bw * 0.88, by, bw * 0.12, 17);
  const tx = bx + clamp(f.tension / 112, 0, 1) * bw;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(tx - 7, by - 5);
  ctx.lineTo(tx + 7, by - 5);
  ctx.lineTo(tx, by + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(tx - 1.6, by, 3.2, 17);
  text(ctx, 'slack', bx + bw * 0.045, by + 27,
    { size: 10.5, align: 'center', colour: '#9fc4e0', font: 'Verdana, sans-serif' });
  text(ctx, 'TENSION — sweet spot', bx + bw * 0.4, by + 27,
    { size: 10.5, align: 'center', colour: '#bfe8a8', font: 'Verdana, sans-serif' });
  text(ctx, 'SNAP!', bx + bw * 0.94, by + 27,
    { size: 10.5, align: 'center', colour: '#ffb3a0', font: 'Verdana, sans-serif', weight: 'bold' });
  // Stamina + distance.
  const sy = y + 92;
  text(ctx, 'fish stamina', bx, sy, { size: 11.5, colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(bx + 92, sy - 6, 150, 11);
  ctx.fillStyle = '#e88ab0';
  ctx.fillRect(bx + 92, sy - 6, 150 * clamp(f.stamina / f.maxStamina, 0, 1), 11);
  text(ctx, 'to the dock', bx + 262, sy, { size: 11.5, colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(bx + 338, sy - 6, 114, 11);
  ctx.fillStyle = '#7ac7e8';
  ctx.fillRect(bx + 338, sy - 6, 114 * (1 - clamp(f.distance / 100, 0, 1)), 11);
  if (f.surgeState === 'warn') {
    text(ctx, '⚠ IT IS ABOUT TO SURGE — EASE OFF!', x + 250, y + 138,
      { size: 17, align: 'center', colour: '#ffb3a0', weight: 'bold', font: 'Verdana, sans-serif' });
  } else if (f.surgeState === 'surge') {
    text(ctx, 'SURGE!', x + 250, y + 138,
      { size: 19, align: 'center', colour: '#ff8a70', weight: 'bold', font: 'Verdana, sans-serif' });
  }
}

// The catch card: the fish, its measure, what it was worth, and the running
// creel log strip beneath so the catch visibly counts.
export function paintCatchCard(ctx, state) {
  const c = state.lastCatch;
  if (!c || state.phase !== 'catch') return;
  const pop = easeOutCubic(clamp((state.time - state.fisher.poseT) / 0.35, 0, 1));
  const w = 560;
  const h = 300;
  const x = (VIEW.w - w) / 2;
  const y = 150 - (1 - pop) * 26;
  ctx.save();
  ctx.globalAlpha = pop;
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'CAUGHT!', x + w / 2, y + 34,
    { size: 30, align: 'center', weight: 'bold', colour: GOLD });
  const species = SPECIES.find((s) => s.id === c.speciesId);
  // Trophy backdrop ring in the rarity colour.
  ctx.strokeStyle = rgba(RARITY_COLOUR[c.rarity], 0.8);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 118, 168, 62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90,160,200,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 118, 168, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  if (species) {
    paintFish(ctx, species, x + w / 2, y + 118, 2.5, 1,
      state.time * 7, 1);
  }
  text(ctx, c.name, x + w / 2, y + 206, { size: 27, align: 'center', weight: 'bold' });
  text(ctx, c.rarity.toUpperCase(), x + w / 2, y + 230,
    { size: 13, align: 'center', colour: hex(RARITY_COLOUR[c.rarity]),
      font: 'Verdana, sans-serif', weight: 'bold' });
  const tags = [];
  if (c.isNew) tags.push('★ NEW SPECIES');
  if (c.isRecord) tags.push('★ PERSONAL RECORD');
  if (tags.length) {
    text(ctx, tags.join('   '), x + w / 2, y + 252,
      { size: 15, align: 'center', colour: '#ffe066', weight: 'bold', font: 'Verdana, sans-serif' });
  }
  text(ctx, `${c.kg.toFixed(2)} kg   ·   ${c.cm} cm`, x + 130, y + 278,
    { size: 18, align: 'center', font: 'Verdana, sans-serif' });
  coinIcon(ctx, x + w - 262, y + 278);
  text(ctx, `+${c.value} coins${c.streakMult > 1 ? ` (streak ×${c.streakMult.toFixed(1)})` : ''}`,
    x + w - 244, y + 278, { size: 17, colour: '#a8e6c8', font: 'Verdana, sans-serif', weight: 'bold' });
  if (c.orderBonus) {
    text(ctx, `Buyer’s order complete: +${c.orderBonus} bonus!`, x + w / 2, y + h + 24,
      { size: 17, align: 'center', colour: '#a8e6c8', weight: 'bold' });
  }
  if (c.treasure) {
    text(ctx, `The sunken chest! +${c.treasure} coins of old gold.`, x + w / 2, y + h + 24,
      { size: 17, align: 'center', colour: '#ffe066', weight: 'bold' });
  }
  ctx.restore();
  paintCreelStrip(ctx, state);
}

// A one-line ledger of today's creel along the bottom: species, weight,
// value, and the day's running total — what the day was worth so far.
export function paintCreelStrip(ctx, state) {
  if (!state.creel.length) return;
  const y = VIEW.h - 86;
  panel(ctx, 190, y, 900, 40, 12);
  text(ctx, 'CREEL', 208, y + 20, { size: 12, colour: GOLD, weight: 'bold', font: 'Verdana, sans-serif' });
  const recent = state.creel.slice(-5);
  let x = 268;
  for (const c of recent) {
    text(ctx, `${c.name} ${c.kg.toFixed(1)}kg · ${c.value}¢`, x, y + 20,
      { size: 13.5, font: 'Verdana, sans-serif',
        colour: hex(RARITY_COLOUR[c.rarity]) });
    x += ctx.measureText(`${c.name} ${c.kg.toFixed(1)}kg · ${c.value}¢`).width + 26;
    if (x > 920) break;
  }
  text(ctx, `day total ${fmtCoins(state.dayEarnings)}¢`, 1072, y + 20,
    { size: 15, align: 'right', colour: '#a8e6c8', weight: 'bold', font: 'Verdana, sans-serif' });
}

// End of day: the ledger (every fish, the order, the total) beside the
// tackle shop, with tomorrow's forecast — the day's worth at a glance.
export function paintDayEnd(ctx, state) {
  if (state.phase !== 'shop') return;
  ctx.fillStyle = 'rgba(10,16,28,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Ledger (left).
  panel(ctx, 52, 96, 540, 528, 18);
  text(ctx, `DAY ${state.day} LEDGER`, 322, 130,
    { size: 27, align: 'center', weight: 'bold', colour: GOLD });
  text(ctx, `${state.weather.name} · ${state.castsToday} casts · best streak ×${state.bestStreak}`,
    322, 158, { size: 14, align: 'center', colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath(); ctx.moveTo(84, 178); ctx.lineTo(560, 178); ctx.stroke();
  let y = 200;
  if (!state.creel.length) {
    text(ctx, 'An empty creel. The lake keeps its secrets today.', 322, y + 20,
      { size: 16, align: 'center', colour: '#bcd2e2' });
    y += 56;
  }
  for (const c of state.creel.slice(0, 11)) {
    text(ctx, fmtClock(c.minute), 92, y, { size: 13, colour: '#8fb0c4', font: 'Verdana, sans-serif' });
    text(ctx, c.name, 152, y, { size: 15.5, colour: hex(RARITY_COLOUR[c.rarity]) });
    text(ctx, `${c.kg.toFixed(2)} kg`, 372, y, { size: 14, font: 'Verdana, sans-serif' });
    text(ctx, `${c.cm} cm`, 452, y, { size: 14, colour: '#bcd2e2', font: 'Verdana, sans-serif' });
    text(ctx, `${c.value}¢`, 552, y,
      { size: 15, align: 'right', colour: '#a8e6c8', font: 'Verdana, sans-serif', weight: 'bold' });
    y += 27;
  }
  if (state.creel.length > 11) {
    text(ctx, `…and ${state.creel.length - 11} more`, 152, y, { size: 13, colour: '#8fb0c4' });
    y += 27;
  }
  if (state.creel.length) {
    const heaviest = state.creel.reduce((a, c) => (c.kg > a.kg ? c : a));
    const richest = state.creel.reduce((a, c) => (c.value > a.value ? c : a));
    const totalKg = state.creel.reduce((s, c) => s + c.kg, 0);
    const kinds = new Set(state.creel.map((c) => c.speciesId)).size;
    y += 10;
    text(ctx, `Heaviest: ${heaviest.name} ${heaviest.kg.toFixed(2)} kg`, 92, y,
      { size: 14.5, colour: '#ffe0ae' });
    text(ctx, `Best sale: ${richest.name} ${richest.value}¢`, 552, y,
      { size: 14.5, align: 'right', colour: '#ffe0ae' });
    y += 26;
    text(ctx, `${state.creel.length} fish · ${totalKg.toFixed(1)} kg · ${kinds} species today`,
      92, y, { size: 14.5, colour: '#bcd2e2', font: 'Verdana, sans-serif' });
    text(ctx, `logbook ${speciesCaughtCount(state)}/${SPECIES.length} species`,
      552, y, { size: 14.5, align: 'right', colour: '#bcd2e2', font: 'Verdana, sans-serif' });
    y += 16;
  }
  y = Math.max(y + 6, 500);
  ctx.beginPath(); ctx.moveTo(84, y - 16); ctx.lineTo(560, y - 16); ctx.stroke();
  if (state.order) {
    text(ctx, `Buyer’s order: ${state.order.text}`,
      92, y + 4, { size: 14.5 });
    text(ctx, state.orderPaid ? `+${state.order.bonus}¢ paid` : 'not completed',
      552, y + 4, { size: 14.5, align: 'right',
        colour: state.orderPaid ? '#a8e6c8' : '#e8a0a0', font: 'Verdana, sans-serif' });
  }
  text(ctx, 'DAY TOTAL', 92, y + 36, { size: 18, weight: 'bold', colour: GOLD });
  text(ctx, `${fmtCoins(state.dayEarnings)} coins`, 552, y + 36,
    { size: 20, align: 'right', weight: 'bold', colour: '#a8e6c8', font: 'Verdana, sans-serif' });
  text(ctx, `Purse: ${fmtCoins(state.coins)} coins · dock fund ${fmtCoins(state.lifetimeEarned)} / ${fmtCoins(DOCK_PRICE)}`,
    322, y + 66, { size: 13.5, align: 'center', colour: '#bcd2e2', font: 'Verdana, sans-serif' });

  // Shop (right).
  panel(ctx, 624, 96, 604, 528, 18);
  text(ctx, 'TACKLE SHOP', 926, 130,
    { size: 27, align: 'center', weight: 'bold', colour: GOLD });
  text(ctx, 'Keys 1–6 or click to buy · better gear, bigger fish',
    926, 158, { size: 14, align: 'center', colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  let sy = 196;
  SHOP.forEach((item, i) => {
    const tier = state.gear[item.id];
    const next = item.tiers[tier + 1];
    const afford = next && state.coins >= next.price;
    ctx.fillStyle = i === state.shopCursor ? 'rgba(255,217,138,0.13)' : 'rgba(255,255,255,0.045)';
    ctx.beginPath(); ctx.roundRect(648, sy - 24, 556, 56, 10); ctx.fill();
    shopIcon(ctx, item.icon, 684, sy + 4);
    text(ctx, `${i + 1}. ${item.name}`, 716, sy - 8, { size: 17, weight: 'bold' });
    text(ctx, `${item.tiers[tier].name} — ${item.blurb}`, 716, sy + 14,
      { size: 13, colour: '#bcd2e2', font: 'Verdana, sans-serif' });
    // Tier pips.
    for (let p = 0; p < item.tiers.length; p++) {
      ctx.fillStyle = p <= tier ? '#e8b64c' : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.arc(1024 + p * 18, sy - 8, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    if (next) {
      text(ctx, `→ ${next.name} · ${fmtCoins(next.price)}¢`, 1180, sy + 13,
        { size: 14.5, align: 'right', colour: afford ? '#a8e6c8' : '#e8a0a0',
          font: 'Verdana, sans-serif', weight: 'bold' });
    } else {
      text(ctx, 'BEST IN CLASS', 1180, sy + 12,
        { size: 13, align: 'right', colour: GOLD, font: 'Verdana, sans-serif', weight: 'bold' });
    }
    sy += 64;
  });
  text(ctx, `Tomorrow: ${state.forecast.name} — ${state.forecast.note}`,
    926, sy + 8, { size: 15, align: 'center', colour: '#bcd2e2' });
  ctx.fillStyle = '#2e6e4e';
  ctx.beginPath(); ctx.roundRect(806, sy + 26, 240, 44, 12); ctx.fill();
  ctx.strokeStyle = '#a8e6c8';
  ctx.stroke();
  text(ctx, state.day >= SEASON_DAYS && !state.endless
    ? 'Face the reckoning →' : `Start Day ${state.day + 1} →`,
    926, sy + 49, { size: 18, align: 'center', weight: 'bold' });
}

function shopIcon(ctx, icon, x, y) {
  ctx.strokeStyle = GOLD;
  ctx.fillStyle = GOLD;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (icon === 'rod') {
    ctx.beginPath(); ctx.moveTo(x - 12, y + 14); ctx.lineTo(x + 14, y - 16); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - 4, y + 8, 5, 0, Math.PI * 2); ctx.stroke();
  } else if (icon === 'line') {
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
  } else if (icon === 'lure') {
    ctx.beginPath(); ctx.ellipse(x, y, 13, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b5522f';
    ctx.beginPath(); ctx.arc(x - 5, y - 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'creel') {
    creelIcon(ctx, x, y);
  } else if (icon === 'lantern') {
    ctx.strokeRect(x - 8, y - 12, 16, 24);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x - 4, y - 7, 8, 14);
  } else if (icon === 'boots') {
    ctx.fillRect(x - 10, y - 14, 9, 22);
    ctx.fillRect(x - 10, y + 4, 20, 8);
  }
}

// Title screen over the dawn lake.
export function paintTitle(ctx, state) {
  if (state.phase !== 'title') return;
  ctx.fillStyle = 'rgba(12,18,34,0.38)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'THE TIDE LEDGER', VIEW.w / 2, 168,
    { size: 76, align: 'center', weight: 'bold', colour: '#fff3d6' });
  text(ctx, 'five days to buy back the family dock', VIEW.w / 2, 222,
    { size: 24, align: 'center', colour: '#ffe0ae' });
  panel(ctx, VIEW.w / 2 - 330, 262, 660, 196, 18);
  const lines = [
    'Cast at dawn, sell by dusk. Every fish is written in the ledger,',
    'and every coin goes toward the 1,500 the bank wants for the dock.',
    '',
    'Hold to charge a cast · steer the lure with W/S and A/D',
    'Strike the instant it bites · hold to reel, ease off on surges',
    'Fill the buyer’s order, upgrade your tackle, mind the weather',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.w / 2, 300 + i * 27,
      { size: i < 2 ? 17 : 15.5, align: 'center',
        colour: i < 2 ? INK : '#bcd2e2', font: i < 2 ? 'Georgia, serif' : 'Verdana, sans-serif' });
  });
  const pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '— press SPACE or click to begin Day 1 —', VIEW.w / 2, 512,
    { size: 21, align: 'center', weight: 'bold', colour: GOLD });
  ctx.globalAlpha = 1;
  text(ctx, 'keyboard + mouse · M mute · H help · L logbook', VIEW.w / 2, 548,
    { size: 14, align: 'center', colour: '#bcd2e2', font: 'Verdana, sans-serif' });
}

// Help overlay.
export function paintHelp(ctx, state) {
  if (!state.helpOpen) return;
  ctx.fillStyle = 'rgba(10,16,28,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 340, 110, 600, 500, 18);
  text(ctx, 'HOW TO FISH', VIEW.w / 2, 152,
    { size: 30, align: 'center', weight: 'bold', colour: GOLD });
  const rows = [
    ['Aim', 'Mouse moves the cast angle'],
    ['Cast', 'Hold SPACE / mouse, release to throw'],
    ['Depth', 'W / S sink or raise the lure'],
    ['Wiggle', 'A / D — a moving lure draws eyes'],
    ['Hook', 'SPACE the instant “BITE!” flashes'],
    ['Fight', 'HOLD to reel · RELEASE on surges'],
    ['Tension', 'Red snaps the line, slack shakes it free'],
    ['Reel in', 'Q brings an empty lure back'],
    ['Logbook', 'L — species, records, lifetime'],
    ['Pause / mute', 'P pauses · M mutes · R restarts the day'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 198 + i * 36;
    text(ctx, k, 410, y, { size: 17, weight: 'bold', colour: GOLD });
    text(ctx, v, 560, y, { size: 16.5 });
  });
  text(ctx, 'Deep water hides bigger, rarer fish — match lure to taste,',
    VIEW.w / 2, 566, { size: 15, align: 'center', colour: '#bcd2e2' });
  text(ctx, 'and a clean fight builds a value streak. H or click to close.',
    VIEW.w / 2, 590, { size: 15, align: 'center', colour: '#bcd2e2' });
}

// Logbook: the species collection with best weights and lifetime totals.
export function paintLogbook(ctx, state) {
  if (!state.logOpen) return;
  ctx.fillStyle = 'rgba(10,16,28,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 190, 84, 900, 552, 18);
  text(ctx, 'THE LOGBOOK', VIEW.w / 2, 124,
    { size: 30, align: 'center', weight: 'bold', colour: GOLD });
  text(ctx, `${speciesCaughtCount(state)} of ${SPECIES.length} species · ${state.totalCatches} fish landed · ${fmtCoins(state.lifetimeEarned)} coins earned all told`,
    VIEW.w / 2, 156, { size: 15, align: 'center', colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  SPECIES.forEach((sp, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 240 + col * 440;
    const y = 206 + row * 82;
    const rec = state.records[sp.id];
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(x - 16, y - 34, 420, 72, 10); ctx.fill();
    paintFish(ctx, sp, x + 62, y + 2, 0.95, 1, state.time * 5 + i, rec ? 1 : 0.22);
    text(ctx, rec ? sp.name : '???', x + 140, y - 12,
      { size: 18, weight: 'bold', colour: rec ? hex(RARITY_COLOUR[sp.rarity]) : '#7a8894' });
    text(ctx, rec
      ? `${sp.rarity} · best ${rec.bestKg.toFixed(2)} kg · caught ×${rec.count}`
      : `${sp.rarity} · not yet caught — try ${sp.lure === 'any' ? 'any lure' : `${sp.lure} lures`}, ${sp.depth < 0.4 ? 'shallow' : sp.depth < 0.7 ? 'mid-depth' : 'deep'}`,
      x + 140, y + 14, { size: 13.5, colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  });
  text(ctx, 'L or click to close', VIEW.w / 2, 612,
    { size: 14, align: 'center', colour: '#8fb0c4', font: 'Verdana, sans-serif' });
}

// Season ending, win or lose, then endless play.
export function paintEnding(ctx, state) {
  if (state.phase !== 'ending') return;
  ctx.fillStyle = 'rgba(12,18,34,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 140, 700, 420, 20);
  if (state.dockBought) {
    text(ctx, 'THE DOCK IS YOURS', VIEW.w / 2, 210,
      { size: 44, align: 'center', weight: 'bold', colour: GOLD });
    text(ctx, 'Five dawns of ledger ink, and the bank’s letter', VIEW.w / 2, 262, { size: 19, align: 'center' });
    text(ctx, 'is answered in full. The old boards are family again —', VIEW.w / 2, 290, { size: 19, align: 'center' });
    text(ctx, 'and the lake, as ever, is waiting.', VIEW.w / 2, 318, { size: 19, align: 'center' });
  } else {
    text(ctx, 'THE BANK TAKES THE DOCK', VIEW.w / 2, 210,
      { size: 40, align: 'center', weight: 'bold', colour: '#e8a0a0' });
    text(ctx, `You earned ${fmtCoins(state.lifetimeEarned)} of the ${fmtCoins(DOCK_PRICE)} coins.`,
      VIEW.w / 2, 262, { size: 19, align: 'center' });
    text(ctx, 'The buyer still needs fish, though — and nobody', VIEW.w / 2, 290, { size: 19, align: 'center' });
    text(ctx, 'can stop you casting from the shore.', VIEW.w / 2, 318, { size: 19, align: 'center' });
  }
  text(ctx, `${state.totalCatches} fish · ${speciesCaughtCount(state)}/${SPECIES.length} species · best streak ×${state.bestStreak} · ${fmtCoins(state.coins)} coins in purse`,
    VIEW.w / 2, 376, { size: 16, align: 'center', colour: '#bcd2e2', font: 'Verdana, sans-serif' });
  text(ctx, 'SPACE — keep fishing (endless)      R — a new season',
    VIEW.w / 2, 448, { size: 18, align: 'center', weight: 'bold', colour: GOLD });
}

// Toasts, floating texts and particles on top of everything.
export function paintFx(ctx, state) {
  for (const p of state.particles) {
    const age = state.time - p.born;
    const t = age / p.life;
    if (t >= 1) continue;
    if (p.ring) {
      ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 8 + t * 46, 2.5 + t * 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const fl of state.floaters) {
    const age = state.time - fl.born;
    ctx.globalAlpha = clamp(1 - age / 1.6, 0, 1);
    text(ctx, fl.text, fl.x, fl.y - age * 34,
      { size: 19, align: 'center', weight: 'bold', colour: fl.colour, font: 'Verdana, sans-serif' });
    ctx.globalAlpha = 1;
  }
  if (state.message && state.time < state.messageUntil) {
    ctx.font = '16px Verdana, sans-serif';
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(16,24,36,0.82)';
    ctx.beginPath();
    ctx.roundRect(VIEW.w / 2 - w / 2, VIEW.h - 132, w, 34, 17);
    ctx.fill();
    text(ctx, state.message, VIEW.w / 2, VIEW.h - 114,
      { size: 16, align: 'center', font: 'Verdana, sans-serif' });
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,16,28,0.45)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'PAUSED', VIEW.w / 2, VIEW.h / 2 - 14,
      { size: 44, align: 'center', weight: 'bold', colour: GOLD });
    text(ctx, 'P to resume', VIEW.w / 2, VIEW.h / 2 + 28,
      { size: 17, align: 'center', colour: '#bcd2e2' });
  }
}
