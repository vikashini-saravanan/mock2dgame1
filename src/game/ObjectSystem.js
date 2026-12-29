import { DELIVERY_ZONES, WORLD_BOUNDS } from './constants.js';

export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function createObject(def) {
  return {
    id: def.id,
    type: def.type, // 'crate' | 'package' | 'relic'
    label: def.label,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    size: def.size,
    mass: def.mass ?? 1,
    friction: def.friction ?? 560,
    tint: def.tint,
    accent: def.accent,
    state: 'idle', // 'idle' | 'pushed' | 'pulled' | 'carried' | 'delivered'
    deliveredTo: null,
  };
}

export class ObjectSystem {
  constructor(initialDefs, obstacles, blockers = []) {
    this.objects = initialDefs.map(createObject);
    this.obstacles = obstacles;
    this.blockers = blockers;
  }

  getById(id) {
    return this.objects.find((o) => o.id === id) || null;
  }

  getZoneById(zoneId) {
    return DELIVERY_ZONES.find((z) => z.id === zoneId) || null;
  }

  isBlocked(id, x, y, size, ignoreIds = []) {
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
    for (const blk of this.blockers) {
      if (rectsOverlap(rect, blk)) return true;
    }
    for (const other of this.objects) {
      if (other.id === id || ignoreIds.includes(other.id)) continue;
      if (other.state === 'carried') continue;
      if (rectsOverlap(rect, { x: other.x, y: other.y, w: other.size, h: other.size })) {
        return true;
      }
    }
    return false;
  }

  applyPush(obj, dirX, dirY, strength) {
    const factor = 1 / obj.mass;
    obj.vx += dirX * strength * factor;
    obj.vy += dirY * strength * factor;
    obj.state = 'pushed';
  }

  moveAxis(obj, axis, delta, ignoreIds = []) {
    const nextX = axis === 'x' ? obj.x + delta : obj.x;
    const nextY = axis === 'y' ? obj.y + delta : obj.y;
    const rect = { x: nextX, y: nextY, w: obj.size, h: obj.size };

    // Wall bounds
    if (
      rect.x < WORLD_BOUNDS.left ||
      rect.x + rect.w > WORLD_BOUNDS.right ||
      rect.y < WORLD_BOUNDS.top ||
      rect.y + rect.h > WORLD_BOUNDS.bottom
    ) {
      if (axis === 'x') obj.vx = 0;
      else obj.vy = 0;
      return false;
    }

    // Static obstacles & moving blockers
    for (const obs of this.obstacles) {
      if (rectsOverlap(rect, obs)) {
        if (axis === 'x') obj.vx = 0;
        else obj.vy = 0;
        return false;
      }
    }
    for (const blk of this.blockers) {
      if (rectsOverlap(rect, blk)) {
        if (axis === 'x') obj.vx = blk.vx * 0.6;
        else obj.vy = 0;
        return false;
      }
    }

    // Other movable objects (simple momentum bump)
    for (const other of this.objects) {
      if (other.id === obj.id || ignoreIds.includes(other.id) || other.state === 'carried') continue;
      if (rectsOverlap(rect, { x: other.x, y: other.y, w: other.size, h: other.size })) {
        const pushSpeed = Math.min(Math.abs(delta) * 18, 90);
        if (pushSpeed > 1) {
          this.applyPush(other, axis === 'x' ? Math.sign(delta) : 0, axis === 'y' ? Math.sign(delta) : 0, pushSpeed);
        }
        if (axis === 'x') obj.vx *= 0.25;
        else obj.vy *= 0.25;
        return false;
      }
    }

    obj.x = nextX;
    obj.y = nextY;
    return true;
  }

  update(dt, carryingId, pullingId) {
    let deliveredCount = 0;

    for (const obj of this.objects) {
      if (obj.id === carryingId) {
        obj.state = 'carried';
        obj.vx = 0;
        obj.vy = 0;
        obj.deliveredTo = null;
        continue;
      }

      if (obj.id === pullingId) {
        obj.state = 'pulled';
      }

      // Integrate velocity
      if (Math.abs(obj.vx) > 0.5) {
        this.moveAxis(obj, 'x', obj.vx * dt, [carryingId, pullingId].filter(Boolean));
      }
      if (Math.abs(obj.vy) > 0.5) {
        this.moveAxis(obj, 'y', obj.vy * dt, [carryingId, pullingId].filter(Boolean));
      }

      // Apply per-object friction
      const speed = Math.hypot(obj.vx, obj.vy);
      if (speed > 0) {
        const drop = obj.friction * dt;
        const newSpeed = Math.max(0, speed - drop);
        if (newSpeed === 0) {
          obj.vx = 0;
          obj.vy = 0;
        } else {
          const ratio = newSpeed / speed;
          obj.vx *= ratio;
          obj.vy *= ratio;
        }
      }

      // Delivery zone check
      const cx = obj.x + obj.size / 2;
      const cy = obj.y + obj.size / 2;
      let matchedZone = null;
      for (const zone of DELIVERY_ZONES) {
        if (cx >= zone.x && cx <= zone.x + zone.width && cy >= zone.y && cy <= zone.y + zone.height) {
          matchedZone = zone.id;
          break;
        }
      }
      obj.deliveredTo = matchedZone;

      if (matchedZone && speed < 4) {
        obj.state = 'delivered';
        deliveredCount += 1;
      } else if (obj.id !== pullingId && speed < 4) {
        obj.state = 'idle';
      }
    }

    return deliveredCount;
  }
}
