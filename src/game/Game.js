import {
  CUSTOMERS,
  DELIVERY_ZONES,
  MARKET_CRATES,
  MARKET_STALLS,
  MAX_DELTA,
  MOVABLE_OBJECTS,
  PLAYER_DEFAULTS,
  WORLD_BOUNDS,
} from './constants.js';
import { Input } from './Input.js';
import { Renderer } from './Renderer.js';

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.renderer = new Renderer(canvas);

    this.rafId = null;
    this.running = false;
    this.lastTimestamp = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.state = {
      elapsedTime: 0,
      fps: 60,
      showDebug: false,
      statusText: 'Night Market Open',
      deliveredCount: 0,
      player: {
        x: PLAYER_DEFAULTS.x,
        y: PLAYER_DEFAULTS.y,
        vx: 0,
        vy: 0,
        width: PLAYER_DEFAULTS.width,
        height: PLAYER_DEFAULTS.height,
        speed: PLAYER_DEFAULTS.speed,
        accel: 1400,
        friction: 1100,
        facingX: 0,
        facingY: 1,
        moving: false,
        carryingBoxId: null,
      },
      boxes: MOVABLE_OBJECTS.map((b) => ({
        ...b,
        deliveredTo: null,
      })),
      nearbyTarget: null,
      ping: null,
    };

    // Static solid obstacles derived from environment constants
    this.obstacles = [
      ...MARKET_STALLS.map((s) => ({
        id: s.id,
        x: s.x + 4,
        y: s.y + 20,
        w: s.width - 8,
        h: s.height - 20,
      })),
      ...MARKET_CRATES.map((c, i) => ({
        id: `crate-${i}`,
        x: c.x,
        y: c.y,
        w: c.size,
        h: c.size,
      })),
      ...CUSTOMERS.map((c) => ({
        id: c.id,
        x: c.x - 10,
        y: c.y - 6,
        w: 20,
        h: 22,
      })),
    ];

    this._loop = this._loop.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
  }

  _loop(timestamp) {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA);
    this.lastTimestamp = timestamp;

    this._trackFps(rawDt);
    this._update(dt);
    this.renderer.render(this.state);
    this.input.endFrame();

    this.rafId = requestAnimationFrame(this._loop);
  }

  _trackFps(rawDt) {
    this.frameCount += 1;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.state.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
    }
  }

  _getPlayerRect(x, y) {
    const p = this.state.player;
    return {
      x: x - p.width / 2,
      y: y - p.height / 2 + 4,
      w: p.width,
      h: p.height - 6,
    };
  }

  _isBoxBlocked(boxId, x, y, size) {
    const rect = { x, y, w: size, h: size };
    if (
      rect.x < WORLD_BOUNDS.left ||
      rect.x + rect.w > WORLD_BOUNDS.right ||
      rect.y < WORLD_BOUNDS.top ||
      rect.y + rect.h > WORLD_BOUNDS.bottom
    ) {
      return true;
    }
    for (const obs of this.obstacles) {
      if (rectsOverlap(rect, obs)) return true;
    }
    for (const other of this.state.boxes) {
      if (other.id === boxId || other.id === this.state.player.carryingBoxId) continue;
      if (rectsOverlap(rect, { x: other.x, y: other.y, w: other.size, h: other.size })) {
        return true;
      }
    }
    return false;
  }

  _tryMovePlayerAxis(axis, delta) {
    const p = this.state.player;
    const nextX = axis === 'x' ? p.x + delta : p.x;
    const nextY = axis === 'y' ? p.y + delta : p.y;

    // Room boundaries
    const halfW = p.width / 2;
    const halfH = p.height / 2;
    const clampedX = clamp(nextX, WORLD_BOUNDS.left + halfW, WORLD_BOUNDS.right - halfW);
    const clampedY = clamp(nextY, WORLD_BOUNDS.top + halfH, WORLD_BOUNDS.bottom - halfH);
    const pRect = this._getPlayerRect(clampedX, clampedY);

    // Check static obstacles
    for (const obs of this.obstacles) {
      if (rectsOverlap(pRect, obs)) {
        if (axis === 'x') p.vx = 0;
        else p.vy = 0;
        return;
      }
    }

    // Check movable boxes (allow pushing when not carrying)
    for (const box of this.state.boxes) {
      if (box.id === p.carryingBoxId) continue;
      const bRect = { x: box.x, y: box.y, w: box.size, h: box.size };
      if (rectsOverlap(pRect, bRect)) {
        const pushX = axis === 'x' ? delta * 0.72 : 0;
        const pushY = axis === 'y' ? delta * 0.72 : 0;
        if (!this._isBoxBlocked(box.id, box.x + pushX, box.y + pushY, box.size)) {
          box.x += pushX;
          box.y += pushY;
          p.x = axis === 'x' ? clampedX - (delta - pushX) : clampedX;
          p.y = axis === 'y' ? clampedY - (delta - pushY) : clampedY;
          return;
        }
        if (axis === 'x') p.vx = 0;
        else p.vy = 0;
        return;
      }
    }

    p.x = clampedX;
    p.y = clampedY;
  }

  _findNearbyTarget() {
    const p = this.state.player;
    const interactDist = 56;
    let best = null;
    let bestDist = interactDist;

    if (!p.carryingBoxId) {
      for (const box of this.state.boxes) {
        const cx = box.x + box.size / 2;
        const cy = box.y + box.size / 2;
        const d = Math.hypot(cx - p.x, cy - p.y);
        if (d < bestDist) {
          bestDist = d;
          best = { type: 'box', id: box.id, x: cx, y: box.y - 10, label: 'E: Pick Up' };
        }
      }
    }

    for (const cust of CUSTOMERS) {
      const d = Math.hypot(cust.x - p.x, cust.y - p.y);
      if (d < bestDist + 8) {
        bestDist = d;
        best = { type: 'customer', id: cust.id, x: cust.x, y: cust.y - 36, label: `E: Talk (${cust.label})` };
      }
    }

    return best;
  }

  _handleInteraction() {
    const p = this.state.player;

    // If carrying a box, drop it in front of the player
    if (p.carryingBoxId) {
      const box = this.state.boxes.find((b) => b.id === p.carryingBoxId);
      if (box) {
        const dropX = clamp(
          p.x + p.facingX * 28 - box.size / 2,
          WORLD_BOUNDS.left,
          WORLD_BOUNDS.right - box.size
        );
        const dropY = clamp(
          p.y + p.facingY * 28 - box.size / 2,
          WORLD_BOUNDS.top,
          WORLD_BOUNDS.bottom - box.size
        );
        if (!this._isBoxBlocked(box.id, dropX, dropY, box.size)) {
          box.x = dropX;
          box.y = dropY;
          p.carryingBoxId = null;
          this.state.statusText = 'Parcel placed';
        } else {
          this.state.statusText = 'No space to drop';
        }
      }
      return;
    }

    const target = this.state.nearbyTarget;
    if (target && target.type === 'box') {
      p.carryingBoxId = target.id;
      this.state.statusText = 'Carrying parcel';
      return;
    }

    if (target && target.type === 'customer') {
      const cust = CUSTOMERS.find((c) => c.id === target.id);
      this.state.statusText = cust ? `Customer ${cust.label}: Waiting for delivery` : 'Hello!';
      this.state.ping = { x: target.x, y: target.y + 36, radius: 10, alpha: 0.75 };
      return;
    }

    // Default inspect ping
    this.state.ping = { x: p.x, y: p.y, radius: 10, alpha: 0.9 };
    this.state.statusText = 'Inspecting shadows...';
  }

  _updateDeliveries() {
    let delivered = 0;
    for (const box of this.state.boxes) {
      if (box.id === this.state.player.carryingBoxId) {
        box.deliveredTo = null;
        continue;
      }
      const cx = box.x + box.size / 2;
      const cy = box.y + box.size / 2;
      let matchedZone = null;
      for (const zone of DELIVERY_ZONES) {
        if (cx >= zone.x && cx <= zone.x + zone.width && cy >= zone.y && cy <= zone.y + zone.height) {
          matchedZone = zone.id;
          break;
        }
      }
      box.deliveredTo = matchedZone;
      if (matchedZone) delivered += 1;
    }
    this.state.deliveredCount = delivered;
  }

  _update(dt) {
    const { state } = this;
    const p = state.player;
    state.elapsedTime += dt;

    if (this.input.wasPressed('F3')) {
      state.showDebug = !state.showDebug;
    }

    // Smooth acceleration & friction movement
    const move = this.input.getMovementVector();
    const targetVx = move.x * p.speed;
    const targetVy = move.y * p.speed;
    const rate = move.x !== 0 || move.y !== 0 ? p.accel : p.friction;

    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + rate * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - rate * dt);

    if (p.vy < targetVy) p.vy = Math.min(targetVy, p.vy + rate * dt);
    else if (p.vy > targetVy) p.vy = Math.max(targetVy, p.vy - rate * dt);

    p.moving = Math.hypot(p.vx, p.vy) > 10;
    if (move.x !== 0 || move.y !== 0) {
      p.facingX = Math.sign(move.x) || 0;
      p.facingY = Math.sign(move.y) || 0;
    }

    this._tryMovePlayerAxis('x', p.vx * dt);
    this._tryMovePlayerAxis('y', p.vy * dt);

    // Keep carried box attached to player
    if (p.carryingBoxId) {
      const box = state.boxes.find((b) => b.id === p.carryingBoxId);
      if (box) {
        box.x = p.x - box.size / 2;
        box.y = p.y - box.size - 16;
      }
    }

    state.nearbyTarget = this._findNearbyTarget();

    if (this.input.wasPressed('Space') || this.input.wasPressed('KeyE')) {
      this._handleInteraction();
    }

    this._updateDeliveries();

    if (state.ping) {
      state.ping.radius += 160 * dt;
      state.ping.alpha -= 1.4 * dt;
      if (state.ping.alpha <= 0) {
        state.ping = null;
        if (!p.carryingBoxId) {
          state.statusText = state.deliveredCount > 0
            ? `Delivered: ${state.deliveredCount}/${state.boxes.length}`
            : 'Night Market Open';
        }
      }
    }
  }
}
