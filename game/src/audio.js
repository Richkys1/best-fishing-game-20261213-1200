// audio.js — every sound is synthesised with WebAudio: no audio files.
// A soft lake bed (filtered noise), birdsong chirps, splashes, the reel's
// ratchet and a little catch fanfare. M toggles mute; the context only
// starts after the first user gesture, as browsers require.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.ambientOn = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  // Gentle water: looped brown-ish noise through a slow-breathing filter.
  startAmbient() {
    if (this.ambientOn || !this.ctx) return;
    this.ambientOn = true;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, { freq = 900, gain = 0.14, delay = 0, q = 0.8 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  castWhoosh() { this.noiseBurst(0.35, { freq: 1400, gain: 0.07 }); }
  splash(big = false) {
    this.noiseBurst(big ? 0.5 : 0.3, { freq: big ? 650 : 950, gain: big ? 0.2 : 0.12 });
    this.tone(big ? 220 : 330, 0.18, { type: 'sine', gain: 0.05, slideTo: 90 });
  }
  nibble() { this.tone(880, 0.07, { type: 'triangle', gain: 0.05 }); }
  bite() {
    this.tone(1180, 0.12, { type: 'triangle', gain: 0.1 });
    this.tone(1560, 0.16, { type: 'triangle', gain: 0.1, delay: 0.07 });
    this.splash(false);
  }
  reelClick() { this.noiseBurst(0.03, { freq: 2600, gain: 0.035, q: 4 }); }
  surge() { this.tone(180, 0.4, { type: 'sawtooth', gain: 0.045, slideTo: 320 }); }
  snap() {
    this.noiseBurst(0.12, { freq: 3200, gain: 0.16, q: 2 });
    this.tone(1400, 0.25, { type: 'square', gain: 0.04, slideTo: 300 });
  }
  escape() { this.tone(520, 0.35, { type: 'triangle', gain: 0.07, slideTo: 240 }); }
  coin() {
    this.tone(1320, 0.09, { type: 'square', gain: 0.035 });
    this.tone(1760, 0.14, { type: 'square', gain: 0.035, delay: 0.06 });
  }
  buy() { this.coin(); this.tone(990, 0.18, { type: 'triangle', gain: 0.07, delay: 0.12 }); }
  denied() { this.tone(196, 0.2, { type: 'square', gain: 0.05 }); }
  fanfare(rarity) {
    const base = rarity === 'legendary' ? 523 : rarity === 'epic' ? 494 : 440;
    const steps = [0, 4, 7, 12];
    steps.forEach((semi, i) => {
      this.tone(base * Math.pow(2, semi / 12), 0.34,
        { type: 'triangle', gain: 0.1, delay: i * 0.09 });
    });
    if (rarity === 'epic' || rarity === 'legendary') {
      this.tone(base * 2, 0.6, { type: 'sine', gain: 0.08, delay: 0.4 });
    }
  }
  bird() {
    const f = 2200 + Math.random() * 900;
    this.tone(f, 0.09, { type: 'sine', gain: 0.028, slideTo: f * 1.25 });
    this.tone(f * 1.1, 0.08, { type: 'sine', gain: 0.024, delay: 0.13, slideTo: f * 0.9 });
  }
  dayEnd() {
    [392, 330, 262].forEach((f, i) =>
      this.tone(f, 0.5, { type: 'triangle', gain: 0.08, delay: i * 0.22 }));
  }
}
