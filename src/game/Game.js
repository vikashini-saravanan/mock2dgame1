import {
  CUSTOMERS,
  LANTERNS,
  LIGHTING_MODES,
  MARKET_CRATES,
  MARKET_STALLS,
  MAX_DELTA,
  MOVABLE_OBJECTS,
  MOVING_BLOCKERS,
  PLAYER_DEFAULTS,
  WORLD_BOUNDS,
} from './constants.js';
import { AudioManager } from './AudioManager.js';
import { Input } from './Input.js';
import { LEVELS } from './levels.js';
import { MimicSystem } from './MimicSystem.js';
import { clamp, ObjectSystem, rectsOverlap } from './ObjectSystem.js';
import { Renderer } from './Renderer.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.renderer = new Renderer(canvas);
    this.audio = new AudioManager();

    this.rafId = null;
    this.running = false;
    this.lastTimestamp = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    // Static solid obstacles derived from environment constants + active level customers
    this.currentLevel = LEVELS[0];
    this._rebuildObstacles();
    this.blockers = (this.currentLevel.blockers || []).map((b) => ({ ...b }));
    this.objectSystem = new ObjectSystem(this.currentLevel.objects || MOVABLE_OBJECTS, this.obstacles, this.blockers);
    this.mimicSystem = new MimicSystem();

    this.state = {
      level: this.currentLevel.id,
      levelName: this.currentLevel.name,
      totalLevels: LEVELS.length,
      lightSwitchesLeft: this.currentLevel.lightSwitchLimit ?? null,
      mimicUsesLeft: this.currentLevel.mimicUseLimit ?? null,
      elapsedTime: 0,
      fps: 60,
      showDebug: false,
      showTutorial: this.currentLevel.id === 1,
      statusText: this.currentLevel.description,
      deliveredCount: 0,
      ordersCompleted: 0,
      totalOrders: (this.currentLevel.customers || CUSTOMERS).length,
      gameState: 'menu', // 'menu' | 'playing' | 'victory' | 'defeat'
      puzzleSolved: false,
      defeatReason: null,
      zoneStates: {},
      particles: [],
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
        pullingBoxId: null,
      },
      boxes: this.objectSystem.objects,
      customers: this.currentLevel.customers || CUSTOMERS,
      blockers: this.blockers,
      mimic: this.mimicSystem,
      selectedObjectId: null,
      moveTarget: null,
      lightingIndex: 0,
      lightingMode: LIGHTING_MODES[0],
      customerStatus: {},
      motes: Array.from({ length: 22 }, (_, i) => ({
        x: 60 + ((i * 89) % 840),
        y: 96 + ((i * 67) % 380),
        r: 1.2 + (i % 3) * 0.5,
        vy: -8 - (i % 4) * 3,
        phase: i * 0.9,
      })),
      nearbyTarget: null,
      ping: null,
    };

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

  _tryMovePlayerAxis(axis, delta) {
    const p = this.state.player;
    const nextX = axis === 'x' ? p.x + delta : p.x;
    const nextY = axis === 'y' ? p.y + delta : p.y;

    const halfW = p.width / 2;
    const halfH = p.height / 2;
    const clampedX = clamp(nextX, WORLD_BOUNDS.left + halfW, WORLD_BOUNDS.right - halfW);
    const clampedY = clamp(nextY, WORLD_BOUNDS.top + halfH, WORLD_BOUNDS.bottom - halfH);
    const pRect = this._getPlayerRect(clampedX, clampedY);

    for (const obs of this.obstacles) {
      if (rectsOverlap(pRect, obs)) {
        if (axis === 'x') p.vx = 0;
        else p.vy = 0;
        return;
      }
    }

    for (const blk of this.blockers) {
      if (rectsOverlap(pRect, blk)) {
        if (axis === 'x') p.vx = 0;
        else p.vy = 0;
        return;
      }
    }

    for (const box of this.state.boxes) {
      if (box.id === p.carryingBoxId || box.id === p.pullingBoxId) continue;
      const bRect = { x: box.x, y: box.y, w: box.size, h: box.size };
      if (rectsOverlap(pRect, bRect)) {
        const curRect = this._getPlayerRect(p.x, p.y);
        // If already overlapping, allow moving away freely without getting stuck
        if (rectsOverlap(curRect, bRect)) {
          const bCx = box.x + box.size / 2;
          const bCy = box.y + box.size / 2;
          const movingAway =
            (axis === 'x' && Math.sign(delta) !== Math.sign(bCx - p.x)) ||
            (axis === 'y' && Math.sign(delta) !== Math.sign(bCy - p.y));
          if (movingAway) {
            p.x = clampedX;
            p.y = clampedY;
            return;
          }
        }
        const pushDelta = delta * (0.85 / box.mass);
        const moved = this.objectSystem.moveAxis(box, axis, pushDelta, [p.carryingBoxId].filter(Boolean));
        if (moved) {
          box.vx = 0;
          box.vy = 0;
          box.state = 'pushed';
          p.x = axis === 'x' ? clampedX - (delta - pushDelta) : clampedX;
          p.y = axis === 'y' ? clampedY - (delta - pushDelta) : clampedY;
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
    const interactDist = 58;
    let best = null;
    let bestDist = interactDist;

    if (!p.carryingBoxId) {
      for (const box of this.state.boxes) {
        const cx = box.x + box.size / 2;
        const cy = box.y + box.size / 2;
        const d = Math.hypot(cx - p.x, cy - p.y);
        if (d < bestDist) {
          bestDist = d;
          best = {
            type: 'box',
            id: box.id,
            x: cx,
            y: box.y - 10,
            label: `E: Pick ${box.label} | Shift: Pull`,
          };
        }
      }
    }

    for (const cust of CUSTOMERS) {
      const d = Math.hypot(cust.x - p.x, cust.y - p.y);
      if (d < bestDist + 6) {
        bestDist = d;
        best = { type: 'customer', id: cust.id, x: cust.x, y: cust.y - 36, label: `E: Talk (${cust.label})` };
      }
    }

    return best;
  }

  _handleInteraction() {
    const p = this.state.player;
    p.pullingBoxId = null;

    if (p.carryingBoxId) {
      const box = this.objectSystem.getById(p.carryingBoxId);
      if (box) {
        const fx = p.facingX || 0;
        const fy = p.facingY || (fx === 0 ? 1 : 0);
        const dirs = [
          [fx, fy],
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ];
        const gap = 6;
        let placed = false;
        for (const [dx, dy] of dirs) {
          if (dx === 0 && dy === 0) continue;
          const offX = dx !== 0 ? dx * (p.width / 2 + box.size / 2 + gap) : 0;
          const offY = dy !== 0 ? dy * (p.height / 2 + box.size / 2 + gap) : 0;
          const dropX = clamp(p.x + offX - box.size / 2, WORLD_BOUNDS.left, WORLD_BOUNDS.right - box.size);
          const dropY = clamp(p.y + offY - box.size / 2, WORLD_BOUNDS.top, WORLD_BOUNDS.bottom - box.size);
          const dRect = { x: dropX, y: dropY, w: box.size, h: box.size };
          if (
            !this.objectSystem.isBlocked(box.id, dropX, dropY, box.size) &&
            !rectsOverlap(this._getPlayerRect(p.x, p.y), dRect)
          ) {
            box.x = dropX;
            box.y = dropY;
            box.vx = 0;
            box.vy = 0;
            box.state = 'idle';
            p.carryingBoxId = null;
            this.state.statusText = `${box.label} placed`;
            placed = true;
            break;
          }
        }
        if (!placed) {
          this.state.statusText = 'No space to drop';
        }
      }
      return;
    }

    const target = this.state.nearbyTarget;
    if (target && target.type === 'box') {
      const box = this.objectSystem.getById(target.id);
      if (box) {
        p.carryingBoxId = box.id;
        box.state = 'carried';
        this.state.statusText = `Carrying ${box.label}`;
      }
      return;
    }

    if (target && target.type === 'customer') {
      const cust = CUSTOMERS.find((c) => c.id === target.id);
      if (cust) {
        const info = this.state.customerStatus[cust.id];
        if (info && info.satisfied) {
          this.state.statusText = `Customer ${cust.label}: Order complete!`;
        } else if (info) {
          const lightWord = info.isLit ? 'bright' : 'dark';
          this.state.statusText = `Customer ${cust.label} (${lightWord}): Need ${info.requiredLabel} at ${cust.zoneLabel}`;
        }
      }
      this.state.ping = { x: target.x, y: target.y + 36, radius: 10, alpha: 0.75 };
      return;
    }

    this.state.ping = { x: p.x, y: p.y, radius: 10, alpha: 0.9 };
    this.state.statusText = 'Inspecting shadows...';
  }

  _updatePulling(dt) {
    const p = this.state.player;
    const shiftHeld = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');

    if (!shiftHeld || p.carryingBoxId) {
      if (p.pullingBoxId) {
        const box = this.objectSystem.getById(p.pullingBoxId);
        if (box && box.state === 'pulled') box.state = 'idle';
        p.pullingBoxId = null;
      }
      return;
    }

    if (!p.pullingBoxId && this.state.nearbyTarget && this.state.nearbyTarget.type === 'box') {
      p.pullingBoxId = this.state.nearbyTarget.id;
      this.state.statusText = 'Pulling object...';
    }

    if (p.pullingBoxId) {
      const box = this.objectSystem.getById(p.pullingBoxId);
      if (!box) {
        p.pullingBoxId = null;
        return;
      }
      const targetX = p.x - p.facingX * 34 - box.size / 2;
      const targetY = p.y - p.facingY * 34 - box.size / 2;
      const dx = targetX - box.x;
      const dy = targetY - box.y;
      const pullForce = 6.5 / box.mass;
      this.objectSystem.moveAxis(box, 'x', dx * pullForce * dt * 2.2, [p.id]);
      this.objectSystem.moveAxis(box, 'y', dy * pullForce * dt * 2.2, [p.id]);
      box.state = 'pulled';
    }
  }

  _spawnParticles(x, y, color = '#ffd27a', count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 40 + Math.random() * 90;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 2,
        color,
      });
    }
  }

  _rebuildObstacles() {
    const activeCustomers = this.currentLevel.customers || CUSTOMERS;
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
      ...activeCustomers.map((c) => ({
        id: c.id,
        x: c.x - 10,
        y: c.y - 6,
        w: 20,
        h: 22,
      })),
    ];
  }

  _resetPuzzle() {
    const p = this.state.player;
    const start = this.currentLevel.playerStart || PLAYER_DEFAULTS;
    p.x = start.x;
    p.y = start.y;
    p.vx = 0;
    p.vy = 0;
    p.facingX = 0;
    p.facingY = 1;
    p.carryingBoxId = null;
    p.pullingBoxId = null;

    this._rebuildObstacles();
    this.blockers = (this.currentLevel.blockers || []).map((b) => ({ ...b }));
    this.objectSystem = new ObjectSystem(
      this.currentLevel.objects || MOVABLE_OBJECTS,
      this.obstacles,
      this.blockers
    );
    this.state.boxes = this.objectSystem.objects;
    this.state.customers = this.currentLevel.customers || CUSTOMERS;
    this.state.blockers = this.blockers;
    this.state.selectedObjectId = null;
    this.state.moveTarget = null;
    this.state.particles = [];
    this.state.zoneStates = {};
    this.state.customerStatus = {};
    this.mimicSystem.clear();
    this.state.level = this.currentLevel.id;
    this.state.levelName = this.currentLevel.name;
    this.state.lightSwitchesLeft = this.currentLevel.lightSwitchLimit ?? null;
    this.state.mimicUsesLeft = this.currentLevel.mimicUseLimit ?? null;
    this.state.lightingIndex = this.currentLevel.defaultLightingIndex || 0;
    this.state.lightingMode = LIGHTING_MODES[this.state.lightingIndex];
    this.state.ordersCompleted = 0;
    this.state.totalOrders = (this.currentLevel.customers || CUSTOMERS).length;
    this.state.gameState = 'playing';
    this.state.puzzleSolved = false;
    this.state.defeatReason = null;
    this.state.showTutorial = this.currentLevel.id === 1;
    this.state.statusText = this.currentLevel.description || 'Puzzle Reset';
  }

  _update(dt) {
    const { state } = this;
    const p = state.player;
    state.elapsedTime += dt;

    if (this.input.wasPressed('F3')) {
      state.showDebug = !state.showDebug;
    }

    if (this.input.wasPressed('KeyH') || this.input.wasPressed('KeyT')) {
      state.showTutorial = !state.showTutorial;
    }

    if (this.input.wasPressed('KeyM')) {
      const muted = this.audio.toggleMute();
      state.statusText = muted ? 'Audio Muted (M)' : 'Audio Enabled (M)';
    }

    // Main menu handling
    if (state.gameState === 'menu') {
      const enterPressed = this.input.wasPressed('Enter') || this.input.wasPressed('Space');
      const clickedPlay =
        this.input.mouse.justClicked &&
        this.input.mouse.x >= this.renderer.width / 2 - 96 &&
        this.input.mouse.x <= this.renderer.width / 2 + 96 &&
        this.input.mouse.y >= this.renderer.height / 2 + 26 &&
        this.input.mouse.y <= this.renderer.height / 2 + 64;
      if (enterPressed || clickedPlay) {
        this.currentLevel = LEVELS[0];
        this._resetPuzzle();
        this.audio.playLightSwitch();
      }
      return;
    }

    if (this.input.wasPressed('KeyL')) {
      if (state.lightSwitchesLeft !== null && state.lightSwitchesLeft <= 0) {
        state.statusText = 'No light switches left! (X to reset)';
        this.audio.playWrongItem();
      } else {
        if (state.lightSwitchesLeft !== null) state.lightSwitchesLeft -= 1;
        state.lightingIndex = (state.lightingIndex + 1) % LIGHTING_MODES.length;
        state.lightingMode = LIGHTING_MODES[state.lightingIndex];
        state.statusText = `Light: ${state.lightingMode.label}`;
        this.audio.playLightSwitch();
        this._spawnParticles(p.x, p.y, '#ffd27a', 8);
      }
    }

    if (this.input.wasPressed('KeyR')) {
      const targetBox = p.carryingBoxId
        ? this.objectSystem.getById(p.carryingBoxId)
        : p.pullingBoxId
          ? this.objectSystem.getById(p.pullingBoxId)
          : state.selectedObjectId
            ? this.objectSystem.getById(state.selectedObjectId)
            : state.nearbyTarget && state.nearbyTarget.type === 'box'
              ? this.objectSystem.getById(state.nearbyTarget.id)
              : null;
      const res = this.mimicSystem.toggleRecording(targetBox);
      if (res.action === 'started') {
        if (state.mimicUsesLeft !== null && state.mimicUsesLeft <= 0) {
          this.mimicSystem.clear();
          state.statusText = 'No mimic charges left! (X to reset)';
          this.audio.playWrongItem();
        } else {
          if (state.mimicUsesLeft !== null) state.mimicUsesLeft -= 1;
          state.statusText = `Recording ${res.label}... (R to spawn mimic)`;
          this.audio.playMimicStart();
        }
      } else if (res.action === 'spawned') {
        state.statusText = `Shadow Mimic of ${res.label} active!`;
        this.audio.playMimicSpawn();
        if (this.mimicSystem.shadowCopy) {
          this._spawnParticles(this.mimicSystem.shadowCopy.x + 18, this.mimicSystem.shadowCopy.y + 18, '#a78bfa', 14);
        }
      } else if (res.action === 'cancelled') {
        state.statusText = 'Recording cancelled';
      } else {
        state.statusText = 'Select or stand near an object to record (R)';
      }
    }

    if (this.input.wasPressed('KeyC')) {
      this.mimicSystem.clear();
      state.statusText = 'Shadow Mimic cleared';
    }

    if (this.input.wasPressed('BracketLeft')) {
      const d = this.mimicSystem.adjustDelay(-0.2);
      state.statusText = `Mimic Delay: ${d.toFixed(1)}s`;
    }

    if (this.input.wasPressed('BracketRight')) {
      const d = this.mimicSystem.adjustDelay(0.2);
      state.statusText = `Mimic Delay: ${d.toFixed(1)}s`;
    }

    if (this.input.wasPressed('KeyX') || this.input.wasPressed('Backspace')) {
      this._resetPuzzle();
      return;
    }

    // Handle victory Continue / defeat Restart button clicks or Enter key
    if (state.gameState === 'victory' || state.gameState === 'defeat') {
      const enterPressed = this.input.wasPressed('Enter');
      const clickedBtn =
        this.input.mouse.justClicked &&
        this.input.mouse.x >= this.renderer.width / 2 - 86 &&
        this.input.mouse.x <= this.renderer.width / 2 + 86 &&
        this.input.mouse.y >= this.renderer.height / 2 + 20 &&
        this.input.mouse.y <= this.renderer.height / 2 + 54;
      if (enterPressed || clickedBtn) {
        if (state.gameState === 'victory') {
          const nextIdx = (LEVELS.indexOf(this.currentLevel) + 1) % LEVELS.length;
          this.currentLevel = LEVELS[nextIdx];
        }
        this._resetPuzzle();
        state.statusText = `LVL ${this.currentLevel.id}: ${this.currentLevel.name}`;
        return;
      }
    }

    // Update moving blockers (horizontal & vertical predictable patrol patterns)
    for (const blk of this.blockers) {
      const moveX = (blk.vx || 0) * dt;
      const moveY = (blk.vy || 0) * dt;
      if (moveX !== 0) {
        blk.x += moveX;
        if (blk.x <= blk.minX) {
          blk.x = blk.minX;
          blk.vx = Math.abs(blk.vx);
        } else if (blk.x >= blk.maxX) {
          blk.x = blk.maxX;
          blk.vx = -Math.abs(blk.vx);
        }
      }
      if (moveY !== 0) {
        blk.y += moveY;
        if (blk.y <= blk.minY) {
          blk.y = blk.minY;
          blk.vy = Math.abs(blk.vy);
        } else if (blk.y >= blk.maxY) {
          blk.y = blk.maxY;
          blk.vy = -Math.abs(blk.vy);
        }
      }

      const pRect = this._getPlayerRect(p.x, p.y);
      if (rectsOverlap(pRect, blk)) {
        if (moveX !== 0) {
          p.x = blk.vx > 0 ? blk.x + blk.w + p.width / 2 + 1 : blk.x - p.width / 2 - 1;
        } else if (moveY !== 0) {
          p.y = blk.vy > 0 ? blk.y + blk.h + p.height / 2 + 1 : blk.y - p.height / 2 - 1;
        }
      }
      for (const box of state.boxes) {
        if (box.state === 'carried') continue;
        if (rectsOverlap({ x: box.x, y: box.y, w: box.size, h: box.size }, blk)) {
          if (moveX !== 0) {
            this.objectSystem.moveAxis(box, 'x', Math.sign(blk.vx) * (Math.abs(moveX) + 2), []);
          } else if (moveY !== 0) {
            this.objectSystem.moveAxis(box, 'y', Math.sign(blk.vy) * (Math.abs(moveY) + 2), []);
          }
        }
      }
    }

    // Mouse clicks: select object, talk to customer, record mimic (right-click), or move-to floor
    if (this.input.mouse.justClicked || this.input.mouse.rightClicked) {
      const mx = this.input.mouse.x;
      const my = this.input.mouse.y;
      const clickedBox = state.boxes.find(
        (b) => mx >= b.x && mx <= b.x + b.size && my >= b.y && my <= b.y + b.size
      );

      if (clickedBox) {
        state.selectedObjectId = clickedBox.id;
        if (this.input.mouse.rightClicked) {
          const res = this.mimicSystem.toggleRecording(clickedBox);
          state.statusText = res.action === 'started'
            ? `Recording ${clickedBox.label}...`
            : res.action === 'spawned'
              ? `Shadow Mimic of ${clickedBox.label} active!`
              : 'Recording cancelled';
        } else {
          const dist = Math.hypot(clickedBox.x + clickedBox.size / 2 - p.x, clickedBox.y + clickedBox.size / 2 - p.y);
          if (dist < 64 && !p.carryingBoxId) {
            p.carryingBoxId = clickedBox.id;
            clickedBox.state = 'carried';
            state.statusText = `Carrying ${clickedBox.label}`;
          } else {
            state.statusText = `Selected ${clickedBox.label} (R / Right-Click: Mimic)`;
          }
        }
      } else if (this.input.mouse.justClicked) {
        const clickedCust = CUSTOMERS.find((c) => Math.hypot(mx - c.x, my - c.y) < 26);
        if (clickedCust) {
          const info = state.customerStatus[clickedCust.id];
          state.statusText = info && info.satisfied
            ? `Customer ${clickedCust.label}: Order complete!`
            : `Customer ${clickedCust.label}: Need ${info ? info.requiredLabel : clickedCust.brightReq.label} at ${clickedCust.zoneLabel}`;
          state.ping = { x: clickedCust.x, y: clickedCust.y, radius: 10, alpha: 0.85 };
        } else if (my > WORLD_BOUNDS.top && my < WORLD_BOUNDS.bottom && mx > WORLD_BOUNDS.left && mx < WORLD_BOUNDS.right) {
          state.moveTarget = { x: mx, y: my };
        }
      }
    }

    // Smooth acceleration & friction movement (keyboard overrides mouse move-to)
    let move = this.input.getMovementVector();
    if (move.x !== 0 || move.y !== 0) {
      state.moveTarget = null;
    } else if (state.moveTarget) {
      const dx = state.moveTarget.x - p.x;
      const dy = state.moveTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        move = { x: dx / d, y: dy / d };
      } else {
        state.moveTarget = null;
      }
    }
    const speedScale = p.pullingBoxId ? 0.65 : p.carryingBoxId ? 0.85 : 1;
    const targetVx = move.x * p.speed * speedScale;
    const targetVy = move.y * p.speed * speedScale;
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

    if (p.carryingBoxId) {
      const box = this.objectSystem.getById(p.carryingBoxId);
      if (box) {
        box.x = p.x - box.size / 2;
        box.y = p.y - box.size - 16;
      }
    }

    state.nearbyTarget = this._findNearbyTarget();
    this._updatePulling(dt);

    if (this.input.wasPressed('Space') || this.input.wasPressed('KeyE')) {
      this._handleInteraction();
    }

    state.deliveredCount = this.objectSystem.update(dt, p.carryingBoxId, p.pullingBoxId);
    this.mimicSystem.update(dt, this.objectSystem, this.blockers);

    // Evaluate lighting state, zone validity, & dynamic customer requirements
    const activeCustomers = this.currentLevel.customers || CUSTOMERS;
    const disabled = state.lightingMode.disabledLanterns;
    let satisfiedCount = 0;
    const prevStatus = { ...state.customerStatus };

    for (const cust of activeCustomers) {
      let isLit = Math.hypot(cust.x - p.x, cust.y - p.y) <= 95; // Player handheld lantern
      if (!isLit) {
        for (let i = 0; i < LANTERNS.length; i++) {
          if (disabled.includes(i)) continue;
          const lantern = LANTERNS[i];
          if (Math.hypot(cust.x - lantern.x, cust.y - lantern.y) <= (lantern.radius || 92)) {
            isLit = true;
            break;
          }
        }
      }

      const req = isLit ? cust.brightReq : cust.darkReq;
      const itemsInZone = state.boxes.filter((b) => b.deliveredTo === cust.zoneId);
      const realMatched = itemsInZone.some((b) => b.type === req.type);

      // Shadow Mimic can also satisfy a delivery zone while replaying its recorded path
      let mimicMatched = false;
      const sc = this.mimicSystem.shadowCopy;
      if (sc && !sc.waiting && sc.type === req.type) {
        const scx = sc.x + sc.size / 2;
        const scy = sc.y + sc.size / 2;
        const zone = this.objectSystem.getZoneById
          ? this.objectSystem.getZoneById(cust.zoneId)
          : null;
        if (zone && scx >= zone.x && scx <= zone.x + zone.width && scy >= zone.y && scy <= zone.y + zone.height) {
          mimicMatched = true;
        }
      }

      const matched = realMatched || mimicMatched;
      const hasWrongItem = !matched && itemsInZone.length > 0;

      const prevInfo = prevStatus[cust.id];
      const lightChanged = prevInfo && prevInfo.isLit !== isLit;
      let changeTimer = prevInfo && prevInfo.changeTimer ? Math.max(0, prevInfo.changeTimer - dt) : 0;
      if (lightChanged) {
        changeTimer = 1.6;
        state.statusText = `Customer ${cust.label} (${isLit ? 'LIT' : 'DARK'}) now needs ${req.label}!`;
        state.ping = { x: cust.x, y: cust.y - 10, radius: 10, alpha: 0.9 };
      }

      state.customerStatus[cust.id] = {
        isLit,
        requiredType: req.type,
        requiredLabel: req.label,
        satisfied: matched,
        hasWrongItem,
        changeTimer,
      };

      state.zoneStates[cust.zoneId] = {
        requiredLabel: req.label,
        satisfied: matched,
        hasWrongItem,
      };

      if (matched) {
        satisfiedCount += 1;
        const wasSatisfied = prevStatus[cust.id] && prevStatus[cust.id].satisfied;
        if (!wasSatisfied) {
          state.statusText = `Order ${cust.label} delivered!`;
          state.ping = { x: cust.x, y: cust.y, radius: 12, alpha: 0.95 };
          this.audio.playDelivery();
          this._spawnParticles(cust.x, cust.y, '#7fe3cb', 14);
        }
      } else if (hasWrongItem) {
        const wasWrong = prevStatus[cust.id] && prevStatus[cust.id].hasWrongItem;
        if (!wasWrong) {
          state.statusText = `Wrong item in ${cust.zoneLabel} (need ${req.label})`;
          this.audio.playWrongItem();
          this._spawnParticles(cust.x, cust.y, '#ff94a4', 8);
        }
      }
    }

    const prevGameState = state.gameState;
    state.ordersCompleted = satisfiedCount;
    state.puzzleSolved = satisfiedCount === activeCustomers.length;

    if (state.puzzleSolved) {
      state.gameState = 'victory';
      state.defeatReason = null;
      if (prevGameState !== 'victory') {
        this.audio.playWin();
        this._spawnParticles(this.renderer.width / 2, this.renderer.height / 2, '#7fe3cb', 24);
      }
    } else if (
      state.lightSwitchesLeft === 0 &&
      state.mimicUsesLeft === 0 &&
      !this.mimicSystem.recording &&
      !this.mimicSystem.shadowCopy
    ) {
      state.gameState = 'defeat';
      state.defeatReason = 'All light & mimic resources exhausted.';
      if (prevGameState !== 'defeat') {
        this.audio.playLose();
      }
    } else if (state.gameState !== 'victory') {
      state.gameState = 'playing';
    }

    // Update particle bursts
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    // Drift ambient dust motes slowly upward
    for (const m of state.motes) {
      m.y += m.vy * dt;
      m.x += Math.sin(state.elapsedTime * 0.8 + m.phase) * 6 * dt;
      if (m.y < 84) {
        m.y = 486;
      }
    }

    if (satisfiedCount === activeCustomers.length && !p.carryingBoxId && !p.pullingBoxId) {
      state.statusText = 'All orders fulfilled!';
    }

    if (state.ping) {
      state.ping.radius += 160 * dt;
      state.ping.alpha -= 1.4 * dt;
      if (state.ping.alpha <= 0) {
        state.ping = null;
        if (!p.carryingBoxId && !p.pullingBoxId) {
          state.statusText = state.deliveredCount > 0
            ? `Delivered: ${state.deliveredCount}/${state.boxes.length}`
            : 'Night Market Open';
        }
      }
    }
  }
}
