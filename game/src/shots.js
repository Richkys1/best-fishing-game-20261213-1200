// shots.js — deterministic staging for the four hand-in screenshots.
// Each ?shot= mode puts the real game into a rich, honest moment (dawn
// cast, the fight, the counted catch, the ledger + shop) and freezes the
// clock so the render is identical every time. Nothing here fakes UI:
// every pixel is drawn by the same painters a player sees.

import { VIEW, startDay, bankCatch } from './state.js';
import { newCast, startFight } from './fight.js';
import { speciesById, fishValue, fishLengthCm } from './species.js';

function seedCreel(state, rows) {
  for (const [id, kg, minute] of rows) {
    const sp = speciesById(id);
    bankCatch(state, {
      speciesId: id, name: sp.name, rarity: sp.rarity, kg,
      cm: fishLengthCm(sp, kg), value: fishValue(sp, kg),
      streakMult: 1, speciesBody: sp.body, minute,
      isNew: false, isRecord: false,
    });
  }
}

function richMorning(state) {
  state.day = 3;
  state.coins = 486;
  state.lifetimeEarned = 912;
  state.gear = { rod: 1, line: 1, lure: 2, creel: 1, lantern: 1, boots: 1 };
  state.streak = 3;
  state.bestStreak = 4;
  state.order = {
    kind: 'species', speciesId: 'perch', need: 3, have: 2, bonus: 76,
    text: 'Catch 3 Ember Perch',
  };
  state.orderPaid = false;
}

export function stageShot(state, shot) {
  state.frozen = true;
  state.time = 12.4;
  if (shot === 'dawn') {
    richMorning(state);
    state.minute = 392; // 06:32, first light
    state.weather = { id: 'breeze', name: 'Soft breeze', bite: 1.15, note: '' };
    seedCreel(state, [['perch', 0.84, 371], ['bluegill', 0.52, 379], ['perch', 1.02, 386]]);
    state.phase = 'charging';
    state.fisher.pose = 'charge';
    state.cast = newCast(state);
    state.cast.stage = 'charge';
    state.cast.power = 68;
    state.cast.angle = -0.66;
    state.message = 'Day 3 — Soft breeze. Ripples hide your line.';
    state.messageUntil = 999;
    return true;
  }
  if (shot === 'fight') {
    richMorning(state);
    state.minute = 668; // late morning
    seedCreel(state, [['perch', 0.84, 401], ['trout', 1.7, 512], ['bass', 2.3, 601]]);
    state.phase = 'waiting';
    state.cast = newCast(state);
    state.cast.stage = 'wait';
    state.cast.lureX = 880;
    state.cast.lureY = VIEW.waterY + 120;
    state.cast.bobberY = VIEW.waterY;
    const pike = state.fish.find((f) => f.species.id === 'pike')
      || state.fish[0];
    pike.species = speciesById('pike');
    pike.x = 880;
    pike.y = VIEW.waterY + 122;
    pike.scale = 1.35;
    startFight(state, pike, silentAudio);
    state.fight.kg = 5.4;
    state.fight.tension = 58;
    state.fight.distance = 46;
    state.fight.stamina = state.fight.maxStamina * 0.62;
    state.fight.surgeState = 'warn';
    state.fight.surgeAt = 9999;
    state.cast.lureX = pike.x - 70;
    state.cast.lureY = pike.y;
    state.message = '';
    return true;
  }
  if (shot === 'catch') {
    richMorning(state);
    state.minute = 1096; // golden dusk
    state.weather = { id: 'golden', name: 'Golden hour', bite: 1.25, note: '' };
    seedCreel(state, [
      ['perch', 0.84, 401], ['trout', 1.7, 512], ['bass', 2.3, 601],
      ['perch', 1.02, 733], ['bluegill', 0.61, 842],
    ]);
    const sp = speciesById('koi');
    const caught = {
      speciesId: 'koi', name: sp.name, rarity: sp.rarity, kg: 3.86,
      cm: fishLengthCm(sp, 3.86), value: Math.round(fishValue(sp, 3.86) * 1.3),
      streakMult: 1.3, speciesBody: sp.body, minute: 1096,
      isNew: true, isRecord: false, orderBonus: 76,
    };
    bankCatch(state, caught);
    caught.isNew = true;
    state.lastCatch = caught;
    state.orderPaid = true;
    state.order.have = 3;
    state.phase = 'catch';
    state.fisher.pose = 'celebrate';
    state.fisher.poseT = state.time - 1;
    state.message = '';
    return true;
  }
  if (shot === 'shop') {
    richMorning(state);
    state.minute = 1188; // dusk, lantern lit
    state.weather = { id: 'rain', name: 'Warm rain', bite: 1.35, note: '' };
    state.forecast = { id: 'golden', name: 'Golden hour', bite: 1.25,
      note: 'Long light, hungry fish.' };
    seedCreel(state, [
      ['perch', 0.84, 401], ['bluegill', 0.52, 447], ['trout', 1.7, 512],
      ['bass', 2.3, 601], ['perch', 1.02, 733], ['pike', 4.4, 821],
      ['catfish', 5.6, 940], ['koi', 2.9, 1055],
    ]);
    state.castsToday = 14;
    state.orderPaid = true;
    state.order.have = 3;
    state.dayEarnings += 76;
    state.phase = 'shop';
    state.shopCursor = 1;
    state.message = '';
    return true;
  }
  return false;
}

const silentAudio = new Proxy({}, { get: () => () => {} });
