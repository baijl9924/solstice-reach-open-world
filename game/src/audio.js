// Procedural WebAudio synthesizer: sunlit pentatonic wind-harp ambience, rover engine, sail wind, and beacon chimes.

import { clamp } from './math.js';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.nextHarpTime = 0;
    this.stepAccum = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.24;
      this.master.connect(this.ctx.destination);

      // Soft warm Rover engine oscillator (muted when on foot)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 210;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();

      // Gentle filtered ocean & coastal wind rush buffer
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 1.4;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.04;
      noise.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      noise.start();
    } catch {
      this.ctx = null;
    }
  }

  playTone(freq, duration = 0.7, gainVal = 0.14, type = 'triangle', delay = 0) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  playRelicPing() {
    this.playTone(659.25, 0.35, 0.16, 'sine', 0);
    this.playTone(987.77, 0.55, 0.14, 'triangle', 0.07);
    this.playTone(1318.5, 0.65, 0.11, 'sine', 0.14);
  }

  playDiscoveryChord() {
    const notes = [293.66, 440.0, 554.37, 659.25];
    notes.forEach((f, i) => this.playTone(f, 1.3, 0.09, 'triangle', i * 0.08));
  }

  playThermalChime(combo = 1) {
    const mult = Math.pow(1.09, Math.min(combo - 1, 7));
    this.playTone(523.25 * mult, 0.45, 0.14, 'sine', 0);
    this.playTone(783.99 * mult, 0.6, 0.13, 'triangle', 0.05);
    this.playTone(1046.5 * mult, 0.72, 0.11, 'sine', 0.1);
  }

  playBuoyGateChime(combo = 1) {
    const mult = Math.pow(1.07, Math.min(combo - 1, 6));
    this.playTone(440 * mult, 0.35, 0.13, 'triangle', 0);
    this.playTone(659.25 * mult, 0.5, 0.12, 'sine', 0.06);
  }

  playBeaconChime(count) {
    const base = 261.63 * Math.pow(1.06, count);
    const chord = [base, base * 1.25, base * 1.5, base * 2.0, base * 2.5];
    chord.forEach((f, i) => this.playTone(f, 1.8, 0.14, i % 2 === 0 ? 'triangle' : 'sine', i * 0.1));
  }

  update(actors, region, dt) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Gentle sunlit pentatonic wind-harp plucks
    if (now >= this.nextHarpTime) {
      const scale = region === 'Amber Canyon'
        ? [293.66, 329.63, 440.0, 493.88, 587.33]
        : region === 'Frostpine Ridge'
          ? [329.63, 392.0, 493.88, 587.33, 739.99]
          : [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const f = scale[Math.floor(Math.random() * scale.length)];
      this.playTone(f, 1.6, 0.045, 'sine', 0);
      this.nextHarpTime = now + 2.2 + Math.random() * 2.8;
    }

    // Engine hum & wind response
    const speed = actors.player.speed;
    if (actors.mode === 'rover') {
      const rpm = 54 + clamp(speed * 2.4, 0, 125) + (actors.rover.boosting ? 35 : 0);
      this.engineOsc.frequency.setTargetAtTime(rpm, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.08 + clamp(speed / 50, 0, 0.1), now, 0.08);
    } else {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.12);
    }

    const windVol = actors.mode === 'skiff' || actors.player.gliding
      ? 0.06 + clamp(speed / 40, 0, 0.14)
      : 0.03 + clamp(speed / 90, 0, 0.06);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.15);

    // Subtle soft footsteps while walking/sprinting
    if (actors.mode === 'foot' && actors.player.grounded && speed > 2.2) {
      this.stepAccum += speed * dt;
      if (this.stepAccum > 4.2) {
        this.stepAccum = 0;
        this.playTone(105 + Math.random() * 28, 0.06, 0.04, 'triangle', 0);
      }
    }
  }
}
