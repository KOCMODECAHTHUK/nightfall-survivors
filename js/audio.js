/* Процедурный звук на WebAudio: без файлов и ассетов. */
"use strict";

class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = localStorage.getItem("nightfall_sound") !== "0";
    this._last = Object.create(null);
  }

  /** AudioContext можно создавать только после жеста пользователя. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    localStorage.setItem("nightfall_sound", on ? "1" : "0");
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  _gate(name, ms) {
    const now = performance.now();
    if (this._last[name] && now - this._last[name] < ms) return false;
    this._last[name] = now;
    return true;
  }

  _tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  shoot() { if (this._gate("shoot", 55)) this._tone(620, 0.07, "triangle", 0.18, 380); }

  hit() { if (this._gate("hit", 40)) this._tone(180, 0.05, "square", 0.1, 120); }

  pickup() {
    if (!this._gate("pickup", 55)) return;
    this._tone(880, 0.05, "sine", 0.12, 1180);
    this._tone(1320, 0.06, "sine", 0.07, 1500, 0.02);
  }

  levelup() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => this._tone(f, 0.16, "triangle", 0.16, null, i * 0.07));
  }

  hurt() {
    if (!this._gate("hurt", 120)) return;
    this._tone(160, 0.18, "sawtooth", 0.16, 70);
  }

  nova() { this._tone(220, 0.3, "sine", 0.14, 60); }

  storm() {
    if (!this._gate("storm", 120)) return;
    this._tone(1400, 0.08, "square", 0.06, 500);
  }

  boss() {
    this._tone(90, 0.6, "sawtooth", 0.2, 45);
    this._tone(180, 0.5, "triangle", 0.1, 90, 0.05);
  }

  death() {
    this._tone(300, 0.9, "sawtooth", 0.22, 40);
    this._tone(150, 1.1, "triangle", 0.16, 30, 0.08);
  }

  victory() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => this._tone(f, 0.3, "triangle", 0.14, null, i * 0.11));
  }

  click() { this._tone(440, 0.04, "sine", 0.1, 560); }
}
