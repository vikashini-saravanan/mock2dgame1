export class MimicSystem {
  constructor() {
    this.recording = false;
    this.targetId = null;
    this.samples = [];
    this.recordElapsed = 0;
    this.sampleTimer = 0;
    this.sampleInterval = 0.03; // ~33 samples/sec
    this.maxDuration = 12; // seconds

    this.shadowCopy = null;
    this.delayDuration = 1.2; // short delay before shadow repeats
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
    this.samples = [{ t: 0, x: obj.x, y: obj.y, size: obj.size, type: obj.type, label: obj.label }];
    this.recordElapsed = 0;
    this.sampleTimer = 0;
    this.shadowCopy = null;
    return { action: 'started', label: obj.label };
  }

  stopRecording() {
    this.recording = false;
    if (this.samples.length < 2) {
      this.samples = [];
      this.targetId = null;
      return { action: 'cancelled' };
    }

    const first = this.samples[0];
    this.shadowCopy = {
      sourceId: this.targetId,
      type: first.type,
      label: first.label,
      size: first.size,
      x: first.x,
      y: first.y,
      samples: [...this.samples],
      duration: this.recordElapsed,
      delayTimer: this.delayDuration,
      playbackTime: 0,
      waiting: true,
    };
    this.targetId = null;
    return { action: 'spawned', label: first.label };
  }

  clear() {
    this.recording = false;
    this.targetId = null;
    this.samples = [];
    this.shadowCopy = null;
  }

  update(dt, objectSystem) {
    // Record movement of the selected object
    if (this.recording && this.targetId) {
      const obj = objectSystem.getById(this.targetId);
      if (!obj) {
        this.stopRecording();
      } else {
        this.recordElapsed += dt;
        this.sampleTimer += dt;
        if (this.sampleTimer >= this.sampleInterval) {
          this.sampleTimer = 0;
          this.samples.push({
            t: this.recordElapsed,
            x: obj.x,
            y: obj.y,
            size: obj.size,
            type: obj.type,
            label: obj.label,
          });
        }
        if (this.recordElapsed >= this.maxDuration) {
          this.stopRecording();
        }
      }
    }

    // Play back the shadow copy after the short delay
    if (this.shadowCopy) {
      const sc = this.shadowCopy;
      if (sc.waiting) {
        sc.delayTimer -= dt;
        sc.x = sc.samples[0].x;
        sc.y = sc.samples[0].y;
        if (sc.delayTimer <= 0) {
          sc.waiting = false;
          sc.playbackTime = 0;
        }
        return;
      }

      sc.playbackTime += dt;
      if (sc.playbackTime >= sc.duration) {
        // Loop replay after another short delay
        sc.waiting = true;
        sc.delayTimer = this.delayDuration;
        sc.playbackTime = 0;
        const last = sc.samples[sc.samples.length - 1];
        sc.x = last.x;
        sc.y = last.y;
        return;
      }

      // Linearly interpolate between recorded samples
      const samples = sc.samples;
      let i = 0;
      while (i < samples.length - 2 && samples[i + 1].t < sc.playbackTime) {
        i += 1;
      }
      const a = samples[i];
      const b = samples[i + 1] || a;
      const span = b.t - a.t || 1;
      const alpha = Math.max(0, Math.min(1, (sc.playbackTime - a.t) / span));
      sc.x = a.x + (b.x - a.x) * alpha;
      sc.y = a.y + (b.y - a.y) * alpha;
    }
  }
}
