import {
  COLORS,
  CUSTOMERS,
  DELIVERY_ZONES,
  GAME_HEIGHT,
  GAME_WIDTH,
  LANTERNS,
  MARKET_CRATES,
  MARKET_STALLS,
  MOVABLE_OBJECTS,
  ROOM,
  SHADOW_ZONES,
} from './constants.js';
import {
  drawCrate,
  drawCustomer,
  drawDeliveryZone,
  drawLantern,
  drawMovableBox,
  drawPlayer,
  drawStall,
} from './sprites.js';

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

    this._drawRoomFloor(ctx);
    this._drawWalls(ctx);
    this._drawShadowZones(ctx);
    this._drawDeliveryZones(ctx, state.elapsedTime);
    this._drawMarketProps(ctx, state.elapsedTime);
    this._drawPingEffect(ctx, state);
    drawPlayer(ctx, state.player, state.elapsedTime);
    this._drawLanterns(ctx, state.elapsedTime);
    this._drawVignette(ctx);
    this._drawHud(ctx, state);

    if (state.showDebug) {
      this._drawDebugHud(ctx, state);
    }
  }

  _drawRoomFloor(ctx) {
    const left = ROOM.wallThickness;
    const top = ROOM.topWallHeight;
    const w = this.width - ROOM.wallThickness * 2;
    const h = this.height - ROOM.topWallHeight - ROOM.wallThickness;
    const tile = ROOM.tileSize;

    // Checkerboard stone floor
    for (let y = top; y < top + h; y += tile) {
      for (let x = left; x < left + w; x += tile) {
        const col = Math.floor((x - left) / tile);
        const row = Math.floor((y - top) / tile);
        ctx.fillStyle = (col + row) % 2 === 0 ? COLORS.groundBase : COLORS.groundTileAlt;
        ctx.fillRect(x, y, Math.min(tile, left + w - x), Math.min(tile, top + h - y));
      }
    }

    // Subtle puzzle-grid lines
    ctx.strokeStyle = COLORS.groundGrid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = left; x <= left + w; x += tile) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + h);
    }
    for (let y = top; y <= top + h; y += tile) {
      ctx.moveTo(left, y);
      ctx.lineTo(left + w, y);
    }
    ctx.stroke();

    // Central open lane guide for moving puzzle objects
    ctx.fillStyle = COLORS.laneHighlight;
    ctx.fillRect(204, 240, this.width - 408, 120);
  }

  _drawWalls(ctx) {
    const wt = ROOM.wallThickness;
    const topH = ROOM.topWallHeight;

    // Outer perimeter fill
    ctx.fillStyle = COLORS.wallOuter;
    ctx.fillRect(0, 0, this.width, topH);
    ctx.fillRect(0, 0, wt, this.height);
    ctx.fillRect(this.width - wt, 0, wt, this.height);
    ctx.fillRect(0, this.height - wt, this.width, wt);

    // Inner stone bevel wall on top
    ctx.fillStyle = COLORS.wallInner;
    ctx.fillRect(wt, topH - 22, this.width - wt * 2, 22);

    // Crisp wall trim border around the room
    ctx.strokeStyle = COLORS.wallTrim;
    ctx.lineWidth = 3;
    ctx.strokeRect(wt, topH, this.width - wt * 2, this.height - topH - wt);

    // Corner pillars
    const pillars = [
      [wt - 12, topH - 12],
      [this.width - wt - 12, topH - 12],
      [wt - 12, this.height - wt - 12],
      [this.width - wt - 12, this.height - wt - 12],
    ];
    for (const [px, py] of pillars) {
      ctx.fillStyle = COLORS.wallPillar;
      ctx.fillRect(px, py, 24, 24);
      ctx.strokeStyle = COLORS.wallTrim;
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, 24, 24);
    }

    // Bottom archway mat hint (market exit)
    ctx.fillStyle = '#2d3352';
    ctx.fillRect(this.width / 2 - 54, this.height - wt, 108, 10);
  }

  _drawShadowZones(ctx) {
    ctx.save();
    ctx.fillStyle = COLORS.shadowZone;
    for (const zone of SHADOW_ZONES) {
      ctx.fillRect(zone.x, zone.y, zone.width, zone.height);
    }
    ctx.restore();
  }

  _drawDeliveryZones(ctx, elapsedTime) {
    for (const zone of DELIVERY_ZONES) {
      drawDeliveryZone(ctx, zone, elapsedTime);
    }
  }

  _drawMarketProps(ctx, elapsedTime) {
    for (const stall of MARKET_STALLS) {
      drawStall(ctx, stall);
    }
    for (const customer of CUSTOMERS) {
      drawCustomer(ctx, customer, elapsedTime);
    }
    for (const crate of MARKET_CRATES) {
      drawCrate(ctx, crate);
    }
    for (const box of MOVABLE_OBJECTS) {
      drawMovableBox(ctx, box);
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
      this.width * 0.28,
      this.width / 2,
      this.height / 2,
      this.width * 0.65
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(5, 6, 12, 0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawHud(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 13, 20, 0.78)';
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
    ctx.fillStyle = 'rgba(10, 12, 20, 0.84)';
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
