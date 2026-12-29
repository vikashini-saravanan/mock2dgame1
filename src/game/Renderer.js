import {
  COLORS,
  GAME_HEIGHT,
  GAME_WIDTH,
  LANTERNS,
  MARKET_CRATES,
  MARKET_STALLS,
} from './constants.js';
import { drawCrate, drawLantern, drawPlayer, drawStall } from './sprites.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = GAME_WIDTH;
    this.height = GAME_HEIGHT;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx.imageSmoothingEnabled = false;
  }

  render(state) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this._drawBackground(ctx);
    this._drawMarketProps(ctx, state);
    this._drawPingEffect(ctx, state);
    drawPlayer(ctx, state.player, state.elapsedTime);
    this._drawLanterns(ctx, state.elapsedTime);
    this._drawVignette(ctx);
    this._drawHud(ctx, state);

    if (state.showDebug) {
      this._drawDebugHud(ctx, state);
    }
  }

  _drawBackground(ctx) {
    // Upper night skyline
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(0, 0, this.width, 130);

    // Cobblestone market floor
    const tile = 48;
    for (let y = 120; y < this.height; y += tile) {
      for (let x = 0; x < this.width; x += tile) {
        const alt = ((x / tile) + (y / tile)) % 2 === 0;
        ctx.fillStyle = alt ? COLORS.groundBase : COLORS.groundTileAlt;
        ctx.fillRect(x, y, tile, tile);
      }
    }

    // Subtle alley border lines
    ctx.strokeStyle = COLORS.alleyLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 120, this.width - 48, this.height - 144);
  }

  _drawMarketProps(ctx) {
    for (const stall of MARKET_STALLS) {
      drawStall(ctx, stall);
    }
    for (const crate of MARKET_CRATES) {
      drawCrate(ctx, crate);
    }
  }

  _drawPingEffect(ctx, state) {
    if (!state.ping || state.ping.alpha <= 0) return;
    ctx.save();
    ctx.strokeStyle = `rgba(229, 169, 60, ${state.ping.alpha.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.ping.x, state.ping.y, state.ping.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawLanterns(ctx, elapsedTime) {
    for (const lantern of LANTERNS) {
      drawLantern(ctx, lantern, elapsedTime);
    }
  }

  _drawVignette(ctx) {
    const grad = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.width * 0.25,
      this.width / 2,
      this.height / 2,
      this.width * 0.62
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(5, 6, 12, 0.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawHud(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 13, 20, 0.72)';
    ctx.fillRect(16, 14, 290, 34);
    ctx.strokeStyle = '#2d3352';
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 14, 290, 34);

    ctx.fillStyle = COLORS.uiAccent;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MIMIC SHADOW MARKETS', 28, 31);

    ctx.fillStyle = COLORS.uiMuted;
    ctx.font = '12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(state.statusText, this.width - 20, 31);
    ctx.restore();
  }

  _drawDebugHud(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.8)';
    ctx.fillRect(16, 58, 220, 74);
    ctx.strokeStyle = '#3f4770';
    ctx.strokeRect(16, 58, 220, 74);

    ctx.fillStyle = COLORS.uiText;
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`FPS: ${state.fps}`, 26, 68);
    ctx.fillText(`POS: ${Math.round(state.player.x)}, ${Math.round(state.player.y)}`, 26, 86);
    ctx.fillText(`TIME: ${state.elapsedTime.toFixed(1)}s`, 26, 104);
    ctx.restore();
  }
}
