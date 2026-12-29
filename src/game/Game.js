import { MAX_DELTA, PLAYER_DEFAULTS, WORLD_BOUNDS } from './constants.js';
import { Input } from './Input.js';
import { Renderer } from './Renderer.js';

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
      player: {
        x: PLAYER_DEFAULTS.x,
        y: PLAYER_DEFAULTS.y,
        width: PLAYER_DEFAULTS.width,
        height: PLAYER_DEFAULTS.height,
        speed: PLAYER_DEFAULTS.speed,
        facingX: 0,
        facingY: 1,
        moving: false,
      },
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

  _update(dt) {
    const { state } = this;
    state.elapsedTime += dt;

    if (this.input.wasPressed('F3')) {
      state.showDebug = !state.showDebug;
    }

    // Player movement
    const move = this.input.getMovementVector();
    const player = state.player;
    player.moving = move.x !== 0 || move.y !== 0;

    if (player.moving) {
      player.x += move.x * player.speed * dt;
      player.y += move.y * player.speed * dt;
      player.facingX = Math.sign(move.x) || 0;
      player.facingY = Math.sign(move.y) || 0;
    }

    // Keep player inside single-screen market bounds
    const halfW = player.width / 2;
    const halfH = player.height / 2;
    player.x = Math.max(WORLD_BOUNDS.left + halfW, Math.min(WORLD_BOUNDS.right - halfW, player.x));
    player.y = Math.max(WORLD_BOUNDS.top + halfH, Math.min(WORLD_BOUNDS.bottom - halfH, player.y));

    // Action ping (placeholder for future inspect/shadow detection)
    if (this.input.wasPressed('Space') || this.input.wasPressed('KeyE')) {
      state.ping = { x: player.x, y: player.y, radius: 10, alpha: 0.9 };
      state.statusText = 'Inspecting shadows...';
    }

    if (state.ping) {
      state.ping.radius += 160 * dt;
      state.ping.alpha -= 1.4 * dt;
      if (state.ping.alpha <= 0) {
        state.ping = null;
        state.statusText = 'Night Market Open';
      }
    }
  }
}
