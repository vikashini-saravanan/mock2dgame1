export class MimicSystem {
  constructor() {
    this.recording = false;
    this.targetId = null;
    this.history = []; // Full movement history frames: { t, dt, prevX, prevY, x, y, dirX, dirY, speed, size, type, label }
    this.lastPos = null;
    this.recordElapsed = 0;
    this.sampleTimer = 0;
    this.sampleInterval = 0.025; // ~40 Hz for accurate reproduction
    this.maxDuration = 15; // seconds

    this.shadowCopy = null;
    this.minDelay = 0.2;
    this.maxDelay = 5.0;
    this.delayDuration = 1.2; // configurable delay before shadow repeats
  }

  setDelay(seconds) {
    const clamped = Math.max(this.minDelay, Math.min(this.maxDelay, Number(seconds) || 0));
    this.delayDuration = Math.round(clamped * 10) / 10;
    if (this.shadowCopy && this.shadowCopy.waiting) {
      this.shadowCopy.delayTimer = Math.min(this.shadowCopy.delayTimer, this.delayDuration);
    }
    return this.delayDuration;
  }

  adjustDelay(delta) {
    return this.setDelay(this.delayDuration + delta);
  }

  get samples() {
    return this.history;
  }

  toggleRecording(obj) {
    if (this.recording) {
      return this.stopRecording();
    }
    if (!obj) {
      return { action: 'none' };
    }
    this.recording = true;
    this.targetId = obj.id;
    this.lastPos = { x: obj.x, y: obj.y };
    this.recordElapsed = 0;
    this.sampleTimer = 0;
    this.history = [
      {
        t: 0,
        dt: 0,
        prevX: obj.x,
        prevY: obj.y,
        x: obj.x,
        y: obj.y,
        dirX: 0,
        dirY: 0,
        speed: 0,
        size: obj.size,
        type: obj.type,
        label: obj.label,
      },
    ];
    this.shadowCopy = null;
    return { action: 'started', label: obj.label };
  }

  stopRecording() {
    this.recording = false;
    if (this.history.length < 2) {
      this.history = [];
      this.targetId = null;
      this.lastPos = null;
      return { action: 'cancelled' };
    }

    const first = this.history[0];
    this.shadowCopy = {
      sourceId: this.targetId,
      type: first.type,
      label: first.label,
      size: first.size,
      x: first.x,
      y: first.y,
      dirX: 0,
      dirY: 0,
      speed: 0,
      history: [...this.history],
      duration: this.recordElapsed,
      delayTimer: this.delayDuration,
      playbackTime: 0,
      frameIndex: 0,
      waiting: true,
    };
    this.targetId = null;
    this.lastPos = null;
    return { action: 'spawned', label: first.label, frames: this.history.length };
  }

  clear() {
    this.recording = false;
    this.targetId = null;
    this.lastPos = null;
    this.history = [];
    this.shadowCopy = null;
  }

  _recordFrame(obj, dt) {
    const prevX = this.lastPos ? this.lastPos.x : obj.x;
    const prevY = this.lastPos ? this.lastPos.y : obj.y;
    const dx = obj.x - prevX;
    const dy = obj.y - prevY;
    const dist = Math.hypot(dx, dy);
    const speed = dt > 0 ? dist / dt : 0;
    const dirX = dist > 0.001 ? dx / dist : 0;
    const dirY = dist > 0.001 ? dy / dist : 0;

    this.history.push({
      t: this.recordElapsed,
      dt,
      prevX,
      prevY,
      x: obj.x,
      y: obj.y,
      dirX,
      dirY,
      speed,
      size: obj.size,
      type: obj.type,
      label: obj.label,
    });

    this.lastPos = { x: obj.x, y: obj.y };
  }

  update(dt, objectSystem, blockers = []) {
    if (this.recording && this.targetId) {
      const obj = objectSystem.getById(this.targetId);
      if (!obj) {
        this.stopRecording();
      } else {
        this.recordElapsed += dt;
        this.sampleTimer += dt;
        if (this.sampleTimer >= this.sampleInterval) {
          this._recordFrame(obj, this.sampleTimer);
          this.sampleTimer = 0;
        }
        if (this.recordElapsed >= this.maxDuration) {
          this.stopRecording();
        }
      }
    }

    if (this.shadowCopy) {
      const sc = this.shadowCopy;
      if (sc.waiting) {
        sc.delayTimer -= dt;
        sc.x = sc.history[0].x;
        sc.y = sc.history[0].y;
        sc.dirX = 0;
        sc.dirY = 0;
        sc.speed = 0;
        if (sc.delayTimer <= 0) {
          sc.waiting = false;
          sc.playbackTime = 0;
          sc.frameIndex = 0;
        }
        return;
      }

      sc.playbackTime += dt;
      if (sc.playbackTime >= sc.duration) {
        sc.waiting = true;
        sc.delayTimer = this.delayDuration;
        sc.playbackTime = 0;
        sc.frameIndex = 0;
        const last = sc.history[sc.history.length - 1];
        sc.x = last.x;
        sc.y = last.y;
        sc.dirX = 0;
        sc.dirY = 0;
        sc.speed = 0;
        return;
      }

      // Advance frame index using recorded timing
      const history = sc.history;
      let i = sc.frameIndex;
      while (i < history.length - 2 && history[i + 1].t < sc.playbackTime) {
        i += 1;
      }
      sc.frameIndex = i;

      const a = history[i];
      const b = history[i + 1] || a;
      const span = b.t - a.t || 1;
      const alpha = Math.max(0, Math.min(1, (sc.playbackTime - a.t) / span));

      sc.x = a.x + (b.x - a.x) * alpha;
      sc.y = a.y + (b.y - a.y) * alpha;
      sc.dirX = a.dirX + (b.dirX - a.dirX) * alpha;
      sc.dirY = a.dirY + (b.dirY - a.dirY) * alpha;
      sc.speed = a.speed + (b.speed - a.speed) * alpha;
    }
  }
}
