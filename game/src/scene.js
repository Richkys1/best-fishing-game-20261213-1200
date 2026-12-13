// scene.js — the painted lake. Everything is drawn in code on one canvas:
// a day-graded sky, layered ridges, a pine shore, the old dock, and a cut-
// away underwater band so the player can watch fish circle the lure.

import { clamp, lerp, hex, rgba, shade, dayColour, hashJitter, TAU } from './rng.js';
import { VIEW } from './state.js';

export const DOCK = { x: 118, y: VIEW.waterY - 16, fisherX: 252 };

// Sky keyframes across the fishing day (minutes since midnight).
const SKY_TOP = [[340, [38, 44, 92]], [420, [96, 120, 190]], [600, [84, 160, 226]],
  [900, [78, 156, 222]], [1080, [110, 118, 196]], [1170, [66, 58, 120]], [1320, [24, 28, 66]]];
const SKY_LOW = [[340, [240, 150, 110]], [420, [252, 196, 140]], [600, [196, 230, 244]],
  [900, [190, 228, 240]], [1080, [250, 176, 118]], [1170, [226, 116, 96]], [1320, [52, 52, 96]]];
const WATER_TOP = [[340, [64, 96, 140]], [480, [52, 128, 168]], [720, [38, 140, 182]],
  [1080, [52, 116, 164]], [1200, [44, 74, 128]], [1320, [26, 44, 86]]];
const WATER_DEEP = [[340, [22, 44, 84]], [720, [14, 74, 110]], [1080, [20, 58, 100]], [1320, [10, 22, 52]]];

export function skyPalette(minute) {
  return {
    top: dayColour(SKY_TOP, minute),
    low: dayColour(SKY_LOW, minute),
    waterTop: dayColour(WATER_TOP, minute),
    waterDeep: dayColour(WATER_DEEP, minute),
  };
}

function bandedGradient(ctx, x, y, w, h, top, bottom, bands = 14) {
  // Stepped bands read as deliberate poster paint (and keep screenshots lean).
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    ctx.fillStyle = hex([
      lerp(top[0], bottom[0], t), lerp(top[1], bottom[1], t), lerp(top[2], bottom[2], t),
    ]);
    ctx.fillRect(x, y + (h * i) / bands, w, h / bands + 1);
  }
}

export function paintSky(ctx, state) {
  const pal = skyPalette(state.minute);
  bandedGradient(ctx, 0, 0, VIEW.w, VIEW.waterY + 2, pal.top, pal.low, 16);
  paintStars(ctx, state);
  paintSunMoon(ctx, state);
  paintClouds(ctx, state, pal);
  return pal;
}

function paintStars(ctx, state) {
  const dark = clamp((state.minute - 1140) / 120, 0, 1) + clamp((400 - state.minute) / 60, 0, 1);
  if (dark <= 0.02) return;
  ctx.fillStyle = `rgba(255,250,230,${0.75 * Math.min(1, dark)})`;
  for (let i = 0; i < 90; i++) {
    const x = hashJitter(state.seed, i * 3 + 1) * VIEW.w;
    const y = hashJitter(state.seed, i * 3 + 2) * 300;
    const r = 0.8 + hashJitter(state.seed, i * 3 + 3) * 1.6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function paintSunMoon(ctx, state) {
  const t = clamp((state.minute - 350) / (1210 - 350), 0, 1);
  const x = lerp(150, 1130, t);
  const y = VIEW.waterY - 40 - Math.sin(t * Math.PI) * 300;
  const dusk = clamp((state.minute - 1050) / 150, 0, 1);
  // Halo then disc.
  const halo = ctx.createRadialGradient(x, y, 8, x, y, 130);
  halo.addColorStop(0, `rgba(255,214,140,${0.55 - dusk * 0.2})`);
  halo.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 140, y - 140, 280, 280);
  ctx.fillStyle = dusk > 0.75 ? '#f4ecd8' : '#ffdf8e';
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, TAU);
  ctx.fill();
  ctx.fillStyle = dusk > 0.75 ? '#e2d6ba' : '#ffd166';
  ctx.beginPath();
  ctx.arc(x, y, 28, 0, TAU);
  ctx.fill();
  if (dusk > 0.75) { // moon craters
    ctx.fillStyle = 'rgba(180,168,140,0.7)';
    for (const [dx, dy, r] of [[-9, -6, 6], [8, 4, 8], [2, -13, 4]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, TAU); ctx.fill();
    }
  }
  state._sun = { x, y };
}

function paintClouds(ctx, state, pal) {
  const tint = mixToward(pal.low, [255, 252, 248], 0.55);
  ctx.fillStyle = rgba(tint, 0.8);
  for (let i = 0; i < 7; i++) {
    const baseX = hashJitter(state.seed, 500 + i) * 1400 - 100;
    const x = ((baseX + state.time * (4 + i)) % 1500) - 110;
    const y = 46 + hashJitter(state.seed, 520 + i) * 150;
    const s = 0.7 + hashJitter(state.seed, 540 + i) * 0.9;
    cloudPuff(ctx, x, y, s);
  }
}

function cloudPuff(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 62 * s, 20 * s, 0, 0, TAU);
  ctx.ellipse(x - 38 * s, y + 6 * s, 40 * s, 15 * s, 0, 0, TAU);
  ctx.ellipse(x + 42 * s, y + 5 * s, 44 * s, 16 * s, 0, 0, TAU);
  ctx.ellipse(x + 4 * s, y - 13 * s, 38 * s, 17 * s, 0, 0, TAU);
  ctx.fill();
}

// Layered ridges + pine shore. Ridge silhouettes are seeded sine stacks so
// the horizon is craggy but stable frame to frame.
export function paintRidges(ctx, state, pal) {
  ridge(ctx, state, 300, 74, shade(pal.top, 0.82), 11);
  ridge(ctx, state, 356, 58, mixToward(pal.top, [46, 84, 88], 0.55), 23);
  // Snow caps on the far ridge at dawn catch the light.
  ctx.fillStyle = 'rgba(255,244,224,0.85)';
  for (let i = 0; i < 5; i++) {
    const x = 180 + i * 250 + hashJitter(state.seed, 700 + i) * 90;
    const y = 238 + hashJitter(state.seed, 720 + i) * 26;
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 22);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 34, y + 22);
    ctx.lineTo(x + 12, y + 14);
    ctx.lineTo(x, y + 20);
    ctx.lineTo(x - 14, y + 13);
    ctx.closePath();
    ctx.fill();
  }
  paintPineShore(ctx, state, pal);
}

function mixToward(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function ridge(ctx, state, baseY, amp, colour, salt) {
  ctx.fillStyle = hex(colour);
  ctx.beginPath();
  ctx.moveTo(-10, VIEW.waterY + 2);
  for (let x = -10; x <= VIEW.w + 10; x += 16) {
    const n = Math.sin(x * 0.006 + salt) * 0.55
      + Math.sin(x * 0.017 + salt * 2.7) * 0.3
      + Math.sin(x * 0.043 + salt * 5.1) * 0.15;
    ctx.lineTo(x, baseY - (n * 0.5 + 0.5) * amp);
  }
  ctx.lineTo(VIEW.w + 10, VIEW.waterY + 2);
  ctx.closePath();
  ctx.fill();
}

function paintPineShore(ctx, state, pal) {
  const shore = mixToward(pal.top, [30, 66, 58], 0.72);
  ctx.fillStyle = hex(shore);
  ctx.fillRect(0, VIEW.waterY - 26, VIEW.w, 28);
  for (let i = 0; i < 46; i++) {
    const x = (i / 45) * VIEW.w + hashJitter(state.seed, 800 + i) * 22 - 8;
    if (x > 60 && x < 330) continue; // keep the dock clearing open
    const h = 34 + hashJitter(state.seed, 850 + i) * 46;
    pineTree(ctx, x, VIEW.waterY - 22, h, shade(shore, 0.82 + hashJitter(state.seed, 880 + i) * 0.3));
  }
  // The buyer's hut on the far shore, chimney smoking.
  hut(ctx, 1086, VIEW.waterY - 24, state);
}

function pineTree(ctx, x, baseY, h, colour) {
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(x - 2.5, baseY - h * 0.18, 5, h * 0.18);
  ctx.fillStyle = hex(colour);
  for (let tier = 0; tier < 3; tier++) {
    const w = h * (0.52 - tier * 0.13);
    const y = baseY - h * 0.14 - tier * h * 0.27;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x, y - h * 0.42);
    ctx.lineTo(x + w / 2, y);
    ctx.closePath();
    ctx.fill();
  }
}

function hut(ctx, x, baseY, state) {
  ctx.fillStyle = '#7a5a3e';
  ctx.fillRect(x, baseY - 44, 74, 44);
  ctx.fillStyle = '#8a4a38';
  ctx.beginPath();
  ctx.moveTo(x - 8, baseY - 44);
  ctx.lineTo(x + 37, baseY - 74);
  ctx.lineTo(x + 82, baseY - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x + 12, baseY - 32, 14, 14);
  ctx.fillRect(x + 46, baseY - 32, 14, 14);
  ctx.fillStyle = '#4c3826';
  ctx.fillRect(x + 30, baseY - 28, 14, 28);
  // Chimney smoke puffs drifting up.
  ctx.fillStyle = 'rgba(240,240,245,0.55)';
  for (let i = 0; i < 4; i++) {
    const t = (state.time * 0.14 + i * 0.25) % 1;
    ctx.beginPath();
    ctx.arc(x + 62 + t * 26, baseY - 72 - t * 44, 5 + t * 9, 0, TAU);
    ctx.fill();
  }
}

// The water itself: surface band with sun glitter and ripples, then the
// cut-away depths — light rays, weeds, rocks, the lake bed.
export function paintWater(ctx, state, pal) {
  bandedGradient(ctx, 0, VIEW.waterY, VIEW.w, VIEW.h - VIEW.waterY,
    pal.waterTop, pal.waterDeep, 12);
  // Sun glitter path.
  if (state._sun) {
    ctx.fillStyle = 'rgba(255,224,150,0.35)';
    for (let i = 0; i < 26; i++) {
      const y = VIEW.waterY + 6 + i * 7;
      const spread = 26 + i * 7;
      const x = state._sun.x + Math.sin(state.time * 1.7 + i * 2.3) * spread * 0.5;
      ctx.fillRect(x - spread / 2, y, spread, 2.4);
    }
  }
  // Surface ripple lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 22; i++) {
    const x = (hashJitter(state.seed, 900 + i) * VIEW.w
      + state.time * (6 + (i % 5) * 3)) % (VIEW.w + 80) - 40;
    const y = VIEW.waterY + 4 + (i % 4) * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 16, y - 2.5, x + 34, y);
    ctx.stroke();
  }
  paintLightRays(ctx, state);
  paintLakeBed(ctx, state);
  paintWeedsAndRocks(ctx, state);
  if (state.treasure && !state.treasure.found) paintTreasure(ctx, state);
}

function paintLightRays(ctx, state) {
  const dayness = clamp(Math.sin(clamp((state.minute - 360) / 840, 0, 1) * Math.PI), 0, 1);
  if (dayness < 0.08) return;
  ctx.fillStyle = `rgba(190,235,255,${0.07 * dayness})`;
  for (let i = 0; i < 6; i++) {
    const x = 380 + i * 150 + Math.sin(state.time * 0.3 + i * 1.7) * 24;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.waterY);
    ctx.lineTo(x + 54, VIEW.waterY);
    ctx.lineTo(x + 130, VIEW.bedY);
    ctx.lineTo(x + 40, VIEW.bedY);
    ctx.closePath();
    ctx.fill();
  }
}

function paintLakeBed(ctx, state) {
  ctx.fillStyle = '#3d4a3a';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.h);
  for (let x = 0; x <= VIEW.w; x += 32) {
    const y = VIEW.bedY + Math.sin(x * 0.008 + 2) * 10 + hashJitter(state.seed, x) * 5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.w, VIEW.h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(214,196,150,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = hashJitter(state.seed, 1000 + i) * VIEW.w;
    const y = VIEW.bedY + 8 + hashJitter(state.seed, 1050 + i) * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, 7 + hashJitter(state.seed, 1100 + i) * 12, 3, 0, 0, TAU);
    ctx.fill();
  }
}

function paintWeedsAndRocks(ctx, state) {
  // Rocks.
  for (let i = 0; i < 9; i++) {
    const x = 360 + hashJitter(state.seed, 1200 + i) * 880;
    const w = 34 + hashJitter(state.seed, 1250 + i) * 60;
    ctx.fillStyle = i % 2 ? '#55606c' : '#48525e';
    ctx.beginPath();
    ctx.ellipse(x, VIEW.bedY + 6, w / 2, w / 4.4, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(x - w / 6, VIEW.bedY - w / 9, w / 5, w / 11, -0.4, 0, TAU);
    ctx.fill();
  }
  // Swaying weed fronds.
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = 330 + hashJitter(state.seed, 1300 + i) * 920;
    const h = 46 + hashJitter(state.seed, 1350 + i) * 84;
    const sway = Math.sin(state.time * 0.9 + i * 1.3) * 9;
    ctx.strokeStyle = i % 3 ? 'rgba(64,150,96,0.85)' : 'rgba(96,178,110,0.85)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.bedY + 8);
    ctx.quadraticCurveTo(x + sway * 0.4, VIEW.bedY - h * 0.55, x + sway, VIEW.bedY - h);
    ctx.stroke();
  }
  // A sunken rowboat silhouette for depth.
  ctx.fillStyle = 'rgba(30,42,52,0.75)';
  ctx.beginPath();
  ctx.moveTo(560, VIEW.bedY - 4);
  ctx.lineTo(700, VIEW.bedY - 4);
  ctx.lineTo(676, VIEW.bedY + 16);
  ctx.lineTo(584, VIEW.bedY + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(622, VIEW.bedY - 34, 5, 32);
}

function paintTreasure(ctx, state) {
  const { x, y } = state.treasure;
  const glow = 0.5 + Math.sin(state.time * 2.4) * 0.3;
  ctx.fillStyle = `rgba(255,214,110,${0.25 * glow})`;
  ctx.beginPath();
  ctx.arc(x, y - 8, 34, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(x - 22, y - 16, 44, 20);
  ctx.fillStyle = '#8a5f36';
  ctx.beginPath();
  ctx.ellipse(x, y - 16, 22, 9, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x - 4, y - 20, 8, 12);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦', x + 16, y - 26 + Math.sin(state.time * 3) * 3);
}

// The dock, its posts and lantern, the creel basket and the fisher.
// Poses: idle (rod up, waiting), charge (rod drawn back), cast (follow
// through), reel (leaning into the fight), celebrate (fish held high).
export function paintDockAndFisher(ctx, state) {
  const y = DOCK.y;
  // Posts down into the water.
  ctx.fillStyle = '#4c3826';
  for (const px of [70, 160, 250, 322]) ctx.fillRect(px, y + 6, 13, 120);
  // Planks with grain lines and nail dots.
  for (let i = 0; i < 12; i++) {
    const x = 34 + i * 27;
    ctx.fillStyle = i % 2 ? '#8a6844' : '#7d5f3e';
    ctx.fillRect(x, y, 25, 13);
    ctx.strokeStyle = 'rgba(60,40,22,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 6.5);
    ctx.lineTo(x + 22, y + 6.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#5f4630';
  ctx.fillRect(30, y + 13, 330, 7);
  // Reflection shimmer under the dock.
  ctx.fillStyle = 'rgba(40,30,20,0.28)';
  for (let i = 0; i < 8; i++) {
    const w = 300 - i * 22;
    ctx.fillRect(40 + Math.sin(state.time * 1.4 + i) * 5, VIEW.waterY + 8 + i * 9, w, 3);
  }
  paintCreelBasket(ctx, state, 150, y);
  paintLanternPost(ctx, state, 330, y);
  paintFisher(ctx, state);
}

function paintCreelBasket(ctx, state, x, dockY) {
  ctx.fillStyle = '#a87c4c';
  ctx.beginPath();
  ctx.moveTo(x - 24, dockY - 30);
  ctx.lineTo(x + 24, dockY - 30);
  ctx.lineTo(x + 18, dockY);
  ctx.lineTo(x - 18, dockY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 23 + i * 2, dockY - 22 + i * 8);
    ctx.lineTo(x + 23 - i * 2, dockY - 22 + i * 8);
    ctx.stroke();
  }
  ctx.strokeStyle = '#7d5a34';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(x, dockY - 30, 20, Math.PI, TAU);
  ctx.stroke();
  // Tails poking out once the creel has fish in it.
  const n = Math.min(4, state.creel.length);
  for (let i = 0; i < n; i++) {
    const tx = x - 14 + i * 9;
    ctx.fillStyle = hex(state.creel[i].speciesBody || [150, 180, 190]);
    ctx.beginPath();
    ctx.moveTo(tx, dockY - 30);
    ctx.lineTo(tx - 6, dockY - 46);
    ctx.lineTo(tx + 7, dockY - 44);
    ctx.closePath();
    ctx.fill();
  }
}

function paintLanternPost(ctx, state, x, dockY) {
  ctx.fillStyle = '#4c3826';
  ctx.fillRect(x - 3, dockY - 92, 7, 92);
  ctx.fillRect(x - 3, dockY - 92, 30, 6);
  const lit = state.gear.lantern > 0 && (state.minute > 1050 || state.minute < 430);
  if (lit) {
    const glow = ctx.createRadialGradient(x + 24, dockY - 68, 4, x + 24, dockY - 68, 92);
    glow.addColorStop(0, 'rgba(255,196,96,0.55)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, dockY - 160, 190, 190);
  }
  ctx.fillStyle = '#33302c';
  ctx.fillRect(x + 15, dockY - 86, 18, 24);
  ctx.fillStyle = lit ? '#ffd98a' : '#9aa4a8';
  ctx.fillRect(x + 18, dockY - 82, 12, 16);
}

export function rodTip(state) {
  const f = state.fisher;
  const baseX = DOCK.fisherX + 16;
  const baseY = DOCK.y - 74;
  const lean = f.pose === 'charge' ? -0.55 : f.pose === 'cast' ? 0.5
    : f.pose === 'reel' ? 0.18 + Math.sin(state.time * 9) * 0.03 : 0.34;
  const bend = state.phase === 'fight' && state.fight
    ? clamp(state.fight.tension / 100, 0, 1) * 0.5 : 0;
  const ang = -0.9 + lean + bend * 0.7;
  const len = 168;
  return {
    handX: baseX, handY: baseY,
    tipX: baseX + Math.cos(ang) * len,
    tipY: baseY + Math.sin(ang) * len + bend * 34,
    ang,
  };
}

function paintFisher(ctx, state) {
  const x = DOCK.fisherX;
  const y = DOCK.y;
  const bob = Math.sin(state.time * 1.8) * 1.6;
  const celebrate = state.fisher.pose === 'celebrate';
  // Legs + boots.
  ctx.fillStyle = '#3e5a6e';
  ctx.fillRect(x - 13, y - 44 + bob * 0.3, 11, 40);
  ctx.fillRect(x + 4, y - 44 + bob * 0.3, 11, 40);
  ctx.fillStyle = state.gear.boots > 0 ? '#6e4a2a' : '#33302c';
  ctx.fillRect(x - 15, y - 8, 16, 8);
  ctx.fillRect(x + 3, y - 8, 16, 8);
  // Coat with a warm scarf.
  ctx.fillStyle = '#b5522f';
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 44);
  ctx.lineTo(x - 13, y - 92 + bob);
  ctx.lineTo(x + 15, y - 92 + bob);
  ctx.lineTo(x + 18, y - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#96401f';
  ctx.fillRect(x - 17, y - 52, 35, 7);
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(x - 11, y - 96 + bob, 24, 9);
  ctx.fillRect(x + 8, y - 90 + bob, 7, 22 + Math.sin(state.time * 2.2) * 2);
  // Head + hat.
  ctx.fillStyle = '#eebd93';
  ctx.beginPath();
  ctx.arc(x + 1, y - 108 + bob, 13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.ellipse(x + 1, y - 116 + bob, 21, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - 11, y - 132 + bob, 24, 17);
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(x - 11, y - 120 + bob, 24, 5);
  // Eye + smile.
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(x + 8, y - 109 + bob, 1.9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x + 6, y - 103 + bob, 4.5, 0.15, Math.PI * 0.75);
  ctx.stroke();
  // Arms to the rod grip (or raised in celebration).
  const rod = rodTip(state);
  ctx.strokeStyle = '#b5522f';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 84 + bob);
  if (celebrate) ctx.lineTo(x + 34, y - 128 + bob);
  else ctx.lineTo(rod.handX, rod.handY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 84 + bob);
  if (celebrate) ctx.lineTo(x - 32, y - 124 + bob);
  else ctx.lineTo(rod.handX - 12, rod.handY + 14);
  ctx.stroke();
  // The rod itself, with a cork handle and reel.
  if (!celebrate) {
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(rod.handX - 26, rod.handY + 22);
    ctx.quadraticCurveTo(
      (rod.handX + rod.tipX) / 2, (rod.handY + rod.tipY) / 2 - 6,
      rod.tipX, rod.tipY);
    ctx.stroke();
    ctx.fillStyle = '#c8a06a';
    ctx.beginPath();
    ctx.arc(rod.handX - 4, rod.handY + 12, 7, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#8a8f96';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rod.handX - 4, rod.handY + 12, 4.5, 0, TAU);
    ctx.stroke();
  }
}

// A fish, drawn from its species card: body, tail, fins, pattern, eye.
// dir = 1 faces right. wiggle drives the tail beat.
export function paintFish(ctx, species, x, y, scale, dir, wiggle, alpha = 1) {
  const L = species.len * scale;
  const H = L * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const tailSwing = Math.sin(wiggle) * H * 0.34;
  // Tail fin.
  ctx.fillStyle = hex(species.fin);
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.lineTo(-L * 0.68, -H * 0.62 + tailSwing);
  ctx.lineTo(-L * 0.6, tailSwing * 0.6);
  ctx.lineTo(-L * 0.68, H * 0.62 + tailSwing);
  ctx.closePath();
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, hex(shade(species.body, 0.82)));
  grad.addColorStop(0.55, hex(species.body));
  grad.addColorStop(1, hex(species.belly));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.46, 0);
  ctx.quadraticCurveTo(-L * 0.1, -H * 0.62, L * 0.3, -H * 0.34);
  ctx.quadraticCurveTo(L * 0.52, -H * 0.08, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.52, H * 0.14, L * 0.3, H * 0.36);
  ctx.quadraticCurveTo(-L * 0.1, H * 0.6, -L * 0.46, 0);
  ctx.fill();
  paintFishPattern(ctx, species, L, H);
  // Dorsal + pectoral fins.
  ctx.fillStyle = rgba(species.fin, 0.9);
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, -H * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -H * 0.86, L * 0.2, -H * 0.4);
  ctx.quadraticCurveTo(0, -H * 0.3, -L * 0.18, -H * 0.42);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.16, H * 0.18);
  ctx.quadraticCurveTo(L * 0.02, H * 0.62, -L * 0.12, H * 0.5);
  ctx.quadraticCurveTo(L * 0.02, H * 0.3, L * 0.16, H * 0.18);
  ctx.fill();
  // Gill curve, eye, mouth.
  ctx.strokeStyle = 'rgba(30,40,50,0.35)';
  ctx.lineWidth = Math.max(1.2, L * 0.02);
  ctx.beginPath();
  ctx.arc(L * 0.26, 0, H * 0.34, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.12, Math.max(2.4, L * 0.045), 0, TAU); ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.arc(L * 0.375, -H * 0.12, Math.max(1.4, L * 0.026), 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.55)';
  ctx.beginPath();
  ctx.arc(L * 0.47, H * 0.06, L * 0.045, 0.4, 2.2);
  ctx.stroke();
  if (species.id === 'catfish') { // whiskers
    ctx.strokeStyle = 'rgba(230,230,240,0.8)';
    ctx.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.48, H * 0.1);
      ctx.quadraticCurveTo(L * 0.66, H * (0.1 + 0.22 * s), L * 0.8, H * (0.05 + 0.34 * s));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintFishPattern(ctx, species, L, H) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-L * 0.46, 0);
  ctx.quadraticCurveTo(-L * 0.1, -H * 0.62, L * 0.3, -H * 0.34);
  ctx.quadraticCurveTo(L * 0.52, 0, L * 0.3, H * 0.36);
  ctx.quadraticCurveTo(-L * 0.1, H * 0.6, -L * 0.46, 0);
  ctx.clip();
  if (species.pattern === 'bars') {
    ctx.fillStyle = 'rgba(40,50,40,0.34)';
    for (let i = 0; i < 5; i++) {
      const x = -L * 0.34 + i * L * 0.17;
      ctx.fillRect(x, -H * 0.6, L * 0.07, H * 1.2);
    }
  } else if (species.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(34,54,36,0.5)';
    ctx.fillRect(-L * 0.5, -H * 0.1, L, H * 0.2);
  } else if (species.pattern === 'speckle') {
    ctx.fillStyle = 'rgba(40,52,48,0.45)';
    for (let i = 0; i < 16; i++) {
      const x = -L * 0.4 + (i % 8) * L * 0.11;
      const y = -H * 0.34 + Math.floor(i / 8) * H * 0.4 + (i % 3) * 2;
      ctx.beginPath(); ctx.arc(x, y, L * 0.022, 0, TAU); ctx.fill();
    }
    if (species.id === 'trout') {
      ctx.fillStyle = 'rgba(232,110,140,0.55)';
      ctx.fillRect(-L * 0.5, -H * 0.07, L, H * 0.14);
    }
  } else if (species.pattern === 'patch') {
    ctx.fillStyle = 'rgba(255,248,230,0.75)';
    for (const [px, py, r] of [[-0.2, -0.15, 0.16], [0.12, 0.12, 0.13], [0.3, -0.2, 0.1]]) {
      ctx.beginPath();
      ctx.ellipse(px * L, py * H * 2, r * L, r * L * 0.6, 0.4, 0, TAU);
      ctx.fill();
    }
  } else if (species.pattern === 'ridge') {
    ctx.fillStyle = 'rgba(240,244,248,0.8)';
    for (let i = 0; i < 6; i++) {
      const x = -L * 0.36 + i * L * 0.14;
      ctx.beginPath();
      ctx.moveTo(x - 5, -H * 0.28);
      ctx.lineTo(x, -H * 0.52);
      ctx.lineTo(x + 5, -H * 0.28);
      ctx.closePath();
      ctx.fill();
    }
  } else if (species.pattern === 'glow') {
    ctx.fillStyle = 'rgba(210,230,255,0.9)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-L * 0.36 + i * L * 0.13, Math.sin(i * 1.4) * H * 0.14, L * 0.028, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Ambient swimmers, dimmer with depth, plus rising bubble trails.
export function paintSchool(ctx, state) {
  for (const f of state.fish) {
    if (f.state === 'hooked') {
      // The fish on the line: full colour, thrashing, ringed with splash.
      paintFish(ctx, f.species, f.x, f.y, f.scale * 1.18, f.dir,
        state.time * 13 + f.phase * 4, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        const r = 16 + ((state.time * 34 + i * 15) % 44);
        ctx.beginPath();
        ctx.ellipse(f.x, VIEW.waterY + 4, r * 1.7, r * 0.34, 0, 0, TAU);
        ctx.stroke();
      }
      continue;
    }
    const depthFade = clamp(1 - (f.y - VIEW.waterY) / 420, 0.45, 1);
    paintFish(ctx, f.species, f.x, f.y, f.scale * 0.92, f.dir,
      state.time * 6 + f.phase * 4, depthFade);
    if (f.state === 'approach' || f.state === 'nibble') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        const bx = f.x + f.dir * f.species.len * 0.5 + Math.sin(state.time * 3 + i * 2) * 4;
        const by = f.y - 12 - ((state.time * 26 + i * 13) % 40);
        ctx.beginPath();
        ctx.arc(bx, by, 2 + i * 0.7, 0, TAU);
        ctx.fill();
      }
    }
  }
}

// Birds crossing at dawn/dusk and fireflies once the light goes.
export function paintBirdsAndFireflies(ctx, state) {
  ctx.strokeStyle = 'rgba(40,44,66,0.8)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const x = ((state.time * (14 + i * 3) + i * 290) % 1500) - 110;
    const y = 92 + i * 26 + Math.sin(state.time * 1.3 + i * 2) * 9;
    const flap = Math.sin(state.time * 7 + i * 1.8) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + flap);
    ctx.quadraticCurveTo(x - 4, y - 4, x, y);
    ctx.quadraticCurveTo(x + 4, y - 4, x + 13, y + flap);
    ctx.stroke();
  }
  if (state.minute > 1060) {
    for (let i = 0; i < 26; i++) {
      const x = 60 + hashJitter(state.seed, 1500 + i) * 1160
        + Math.sin(state.time * 0.7 + i * 2.4) * 18;
      const y = VIEW.waterY - 24 - hashJitter(state.seed, 1550 + i) * 110
        + Math.cos(state.time * 0.9 + i) * 10;
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.6 + i * 1.7));
      ctx.fillStyle = `rgba(255,230,140,${0.8 * glow})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, TAU);
      ctx.fill();
    }
  }
  if (state.weather.id === 'rain') paintRain(ctx, state);
}

function paintRain(ctx, state) {
  ctx.strokeStyle = 'rgba(200,226,245,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = (hashJitter(state.seed, 1600 + i) * 1400 + state.time * 190) % 1400 - 60;
    const y = (hashJitter(state.seed, 1700 + i) * 760 + state.time * 620) % 760;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 15);
  }
  ctx.stroke();
  // Rain rings on the surface.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  for (let i = 0; i < 16; i++) {
    const x = hashJitter(state.seed, 1800 + i) * VIEW.w;
    const r = ((state.time * 22 + i * 7) % 16) + 2;
    ctx.beginPath();
    ctx.ellipse(x, VIEW.waterY + 5 + (i % 3) * 6, r, r * 0.28, 0, 0, TAU);
    ctx.stroke();
  }
}
