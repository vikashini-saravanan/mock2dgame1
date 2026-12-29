// Lightweight zero-dependency Web Audio synthesizer for Mimic Shadow Markets
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStepAt = 0;
    this.lastCollisionAt = 0;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, duration, type = 'sine', gainPeak = 0.08, endFreq = null, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playStep() {
    const now = performance.now();
    if (now - this.lastStepAt < 240) return;
    this.lastStepAt = now;
    this._tone(120 + Math.random() * 25, 0.06, 'triangle', 0.025, 70);
  }

  playCollision() {
    const now = performance.now();
    if (now - this.lastCollisionAt < 180) return;
    this.lastCollisionAt = now;
    this._tone(95, 0.09, 'sawtooth', 0.035, 48);
  }

  playLightSwitch() {
    this._tone(520, 0.09, 'triangle', 0.06, 780);
    this._tone(260, 0.12, 'sine', 0.03, 180, 0.03);
  }

  playMimicStart() {
    this._tone(300, 0.16, 'sine', 0.06, 540);
    this._tone(450, 0.12, 'triangle', 0.04, 620, 0.06);
  }

  playMimicSpawn() {
    this._tone(440, 0.18, 'sine', 0.07, 660);
    this._tone(660, 0.24, 'triangle', 0.05, 880, 0.08);
  }

  playDelivery() {
    this._tone(523.25, 0.14, 'triangle', 0.07, null, 0);
    this._tone(659.25, 0.18, 'triangle', 0.07, null, 0.09);
    this._tone(783.99, 0.24, 'sine', 0.07, null, 0.18);
  }

  playWrongItem() {
    this._tone(190, 0.18, 'sawtooth', 0.05, 130);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this._tone(n, 0.28, 'triangle', 0.08, null, i * 0.1));
  }

  playLose() {
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, i) => this._tone(n, 0.26, 'sawtooth', 0.055, n * 0.9, i * 0.11));
  }
}
