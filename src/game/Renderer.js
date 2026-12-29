import {
  COLORS,
  CUSTOMERS,
  DELIVERY_ZONES,
  GAME_HEIGHT,
  GAME_WIDTH,
  LANTERNS,
  MARKET_CRATES,
  MARKET_STALLS,
  ROOM,
  SHADOW_ZONES,
} from './constants.js';
import {
  drawCrate,
  drawCustomer,
  drawDeliveryZone,
  drawLantern,
  drawMovableBox,
  drawMovingBlocker,
  drawPlayer,
  drawShadowMimic,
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
    this._drawDeliveryZones(ctx, state);
    this._drawMimicLayer(ctx, state);
    this._drawMarketProps(ctx, state);
    this._drawPingEffect(ctx, state);
    drawPlayer(ctx, state.player, state.elapsedTime);
    this._drawCarriedBox(ctx, state);
    this._drawInteractionPrompt(ctx, state);
    this._drawLanterns(ctx, state);
    this._drawLightingOverlay(ctx, state);
    this._drawAmbientMotes(ctx, state);
    this._drawParticles(ctx, state);
    this._drawVignette(ctx);
    this._drawHud(ctx, state);

    if (state.gameState === 'menu') {
      this._drawMainMenu(ctx);
    } else if (state.gameState === 'victory') {
      this._drawSolvedBanner(ctx, state);
    } else if (state.gameState === 'defeat') {
      this._drawDefeatBanner(ctx, state);
    } else if (state.showTutorial) {
      this._drawTutorialCard(ctx);
    }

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

  _drawDeliveryZones(ctx, state) {
    const activeCustomers = state.customers || CUSTOMERS;
    const activeZoneIds = new Set(activeCustomers.map((c) => c.zoneId));
    for (const zone of DELIVERY_ZONES) {
      if (!activeZoneIds.has(zone.id)) continue;
      const zs = state.zoneStates ? state.zoneStates[zone.id] : null;
      drawDeliveryZone(ctx, zone, state.elapsedTime, zs);
    }
  }

  _drawMimicLayer(ctx, state) {
    const mimic = state.mimic;
    if (!mimic) return;

    // Draw recorded path trail
    const trail = mimic.recording
      ? mimic.samples
      : mimic.shadowCopy
        ? mimic.shadowCopy.samples
        : null;

    if (trail && trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = mimic.recording
        ? 'rgba(255, 92, 122, 0.55)'
        : 'rgba(155, 130, 245, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const px = trail[i].x + trail[i].size / 2;
        const py = trail[i].y + trail[i].size / 2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw the shadow mimic copy with distinct glowing translucent visuals
    if (mimic.shadowCopy) {
      drawShadowMimic(ctx, mimic.shadowCopy, state.elapsedTime);
    }
  }

  _drawMarketProps(ctx, state) {
    for (const stall of MARKET_STALLS) {
      drawStall(ctx, stall);
    }
    const customers = state.customers || CUSTOMERS;
    for (const customer of customers) {
      const info = state.customerStatus ? state.customerStatus[customer.id] : null;
      drawCustomer(ctx, customer, state.elapsedTime, info);
    }
    for (const crate of MARKET_CRATES) {
      drawCrate(ctx, crate);
    }
    if (state.blockers) {
      for (const blk of state.blockers) {
        drawMovingBlocker(ctx, blk);
      }
    }
    for (const box of state.boxes) {
      if (box.id === state.player.carryingBoxId) continue;
      drawMovableBox(ctx, box, state.elapsedTime);
      if (state.selectedObjectId === box.id) {
        ctx.save();
        ctx.strokeStyle = '#ffd27a';
        ctx.lineWidth = 2;
        ctx.strokeRect(box.x - 4, box.y - 4, box.size + 8, box.size + 8);
        ctx.restore();
      }
    }

    // Subtle mouse move-to waypoint marker
    if (state.moveTarget) {
      ctx.save();
      ctx.strokeStyle = 'rgba(229, 169, 60, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.moveTarget.x, state.moveTarget.y, 7 + Math.sin(state.elapsedTime * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawCarriedBox(ctx, state) {
    if (!state.player.carryingBoxId) return;
    const box = state.boxes.find((b) => b.id === state.player.carryingBoxId);
    if (!box) return;
    drawMovableBox(ctx, box, state.elapsedTime);
  }

  _drawInteractionPrompt(ctx, state) {
    const label = state.player.carryingBoxId
      ? 'E: Drop'
      : state.player.pullingBoxId
        ? 'Pulling...'
        : state.nearbyTarget
          ? state.nearbyTarget.label
          : null;
    if (!label) return;

    const x = state.player.carryingBoxId ? state.player.x : state.nearbyTarget.x;
    const y = state.player.carryingBoxId ? state.player.y - 64 : state.nearbyTarget.y - 12;

    ctx.save();
    ctx.font = 'bold 11px monospace';
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(12, 14, 24, 0.88)';
    ctx.fillRect(x - w / 2, y - 11, w, 22);
    ctx.strokeStyle = COLORS.uiAccent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - w / 2, y - 11, w, 22);
    ctx.fillStyle = COLORS.uiText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
    ctx.restore();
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

  _drawLanterns(ctx, state) {
    const disabled = state.lightingMode ? state.lightingMode.disabledLanterns : [];
    for (let i = 0; i < LANTERNS.length; i++) {
      if (disabled.includes(i)) continue;
      drawLantern(ctx, LANTERNS[i], state.elapsedTime);
    }
  }

  _drawLightingOverlay(ctx, state) {
    const alpha = state.lightingMode ? state.lightingMode.ambientAlpha : 0.08;
    ctx.save();
    ctx.fillStyle = `rgba(6, 8, 18, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // Handheld lantern pool around the player
    const grad = ctx.createRadialGradient(
      state.player.x,
      state.player.y,
      10,
      state.player.x,
      state.player.y,
      105
    );
    grad.addColorStop(0, 'rgba(255, 214, 128, 0.2)');
    grad.addColorStop(1, 'rgba(255, 214, 128, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, 105, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawAmbientMotes(ctx, state) {
    if (!state.motes) return;
    ctx.save();
    for (const m of state.motes) {
      const twinkle = 0.25 + Math.sin(state.elapsedTime * 1.8 + m.phase) * 0.18;
      ctx.fillStyle = `rgba(255, 224, 150, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawParticles(ctx, state) {
    if (!state.particles || state.particles.length === 0) return;
    ctx.save();
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
    // Top compact HUD bar
    ctx.fillStyle = 'rgba(10, 12, 20, 0.84)';
    ctx.fillRect(14, 10, this.width - 28, 44);
    ctx.strokeStyle = '#32385a';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 10, this.width - 28, 44);

    // Title & Level
    ctx.fillStyle = COLORS.uiAccent;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MIMIC SHADOW MARKETS', 24, 24);
    ctx.fillStyle = COLORS.uiMuted;
    ctx.font = '11px monospace';
    ctx.fillText(`LVL ${state.level || 1}  |  ${state.lightingMode ? state.lightingMode.label : 'FULL LIGHT'}`, 24, 41);

    // Compact delivery progress bar
    const progX = 246;
    const progY = 27;
    const progW = 128;
    const ratio = state.totalOrders > 0 ? state.ordersCompleted / state.totalOrders : 0;
    ctx.fillStyle = COLORS.uiText;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`PROGRESS ${state.ordersCompleted}/${state.totalOrders}`, progX, 20);
    ctx.fillStyle = '#1f243b';
    ctx.fillRect(progX, progY + 4, progW, 9);
    ctx.fillStyle = ratio >= 1 ? '#43c6a4' : '#e5a93c';
    ctx.fillRect(progX, progY + 4, progW * ratio, 9);
    ctx.strokeStyle = '#3b4269';
    ctx.strokeRect(progX, progY + 4, progW, 9);

    // Compact customer orders summary
    ctx.font = 'bold 10px monospace';
    let ox = 400;
    const hudCustomers = state.customers || CUSTOMERS;
    for (const cust of hudCustomers) {
      const info = state.customerStatus ? state.customerStatus[cust.id] : null;
      const done = info && info.satisfied;
      const req = info ? info.requiredLabel : cust.brightReq.label;
      ctx.fillStyle = done ? '#43c6a4' : info && !info.isLit ? '#c4b5fd' : '#ffe8b0';
      const txt = done ? `${cust.label}:OK` : `${cust.label}:${req}->${cust.zoneLabel.replace('DROP ', '')}`;
      ctx.fillText(txt, ox, 24);
      ox += 82;
    }

    // Available goods chips
    ctx.font = '10px monospace';
    let gx = 400;
    for (const box of state.boxes) {
      const color = box.state === 'delivered' ? '#43c6a4' : box.accent || '#e6e8f2';
      ctx.fillStyle = color;
      ctx.fillRect(gx, 37, 7, 7);
      ctx.fillStyle = COLORS.uiMuted;
      ctx.fillText(box.label, gx + 10, 41);
      gx += 56;
    }

    // Right-aligned live status message + resource limits
    ctx.fillStyle = COLORS.uiText;
    ctx.font = '11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(state.statusText, this.width - 24, 24);
    if (state.lightSwitchesLeft !== null || state.mimicUsesLeft !== null) {
      const lTxt = state.lightSwitchesLeft !== null ? `L:${state.lightSwitchesLeft}` : '';
      const mTxt = state.mimicUsesLeft !== null ? `M:${state.mimicUsesLeft}` : '';
      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`LIMITS  ${lTxt}  ${mTxt}`.trim(), this.width - 24, 41);
    }

    // Compact bottom control hint bar inside canvas
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(14, this.height - 28, this.width - 28, 20);
    ctx.fillStyle = COLORS.uiMuted;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      'WASD/Arrows or Click: Move  |  E/Space: Pick/Drop  |  Shift: Pull  |  L: Light  |  R / Right-Click: Record Mimic  |  [/]: Delay  |  X: Reset',
      this.width / 2,
      this.height - 18
    );
    ctx.restore();
  }

  _drawTutorialCard(ctx) {
    const w = 368;
    const h = 132;
    const x = this.width - w - 20;
    const y = 62;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 15, 28, 0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COLORS.uiAccent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = COLORS.uiAccent;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('LEVEL 1 GUIDE  (Press H to Hide/Show)', x + 12, y + 10);

    const lines = [
      '1. Move: WASD / Arrows or Click floor',
      '2. Objects: Push, Shift-Pull, or E to Pick/Drop',
      '3. Mimic: R (or Right-Click) to record & replay',
      '4. Delay: [ / ] adjusts shadow replay delay',
      '5. Lights & Orders: L flips LIT/DRK customer needs',
      '6. Deliver: Match goods into the right DROP zone',
    ];
    ctx.fillStyle = COLORS.uiText;
    ctx.font = '10.5px monospace';
    lines.forEach((line, i) => {
      ctx.fillText(line, x + 12, y + 32 + i * 16);
    });
    ctx.restore();
  }

  _drawMainMenu(ctx) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 18, 0.76)';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = 'rgba(14, 17, 30, 0.94)';
    ctx.fillRect(cx - 240, cy - 110, 480, 210);
    ctx.strokeStyle = COLORS.uiAccent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 240, cy - 110, 480, 210);

    ctx.fillStyle = COLORS.uiAccent;
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MIMIC SHADOW MARKETS', cx, cy - 62);

    ctx.fillStyle = COLORS.uiText;
    ctx.font = '12px monospace';
    ctx.fillText('A 2D Light, Shadow & Delayed-Mimic Delivery Puzzle', cx, cy - 28);

    ctx.fillStyle = COLORS.uiMuted;
    ctx.font = '11px monospace';
    ctx.fillText('2 Levels  •  WASD/Click Move  •  R Mimic  •  L Light  •  M Mute', cx, cy - 2);

    const btnX = cx - 96;
    const btnY = cy + 26;
    const btnW = 192;
    const btnH = 38;
    ctx.fillStyle = '#2f6b5e';
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = '#7fe3cb';
    ctx.lineWidth = 2;
    ctx.strokeRect(btnX, btnY, btnW, btnH);
    ctx.fillStyle = '#f2fff9';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('PLAY  [Enter]', cx, btnY + btnH / 2);
    ctx.restore();
  }

  _drawDefeatBanner(ctx, state) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 10, 16, 0.88)';
    ctx.fillRect(cx - 210, cy - 72, 420, 144);
    ctx.strokeStyle = '#e06377';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 210, cy - 72, 420, 144);

    ctx.fillStyle = '#ff94a4';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OUT OF RESOURCES', cx, cy - 34);

    ctx.fillStyle = COLORS.uiText;
    ctx.font = '12px monospace';
    ctx.fillText(state.defeatReason || 'Unable to complete deliveries.', cx, cy - 6);

    const btnX = cx - 86;
    const btnY = cy + 20;
    const btnW = 172;
    const btnH = 34;
    ctx.fillStyle = '#6b2a38';
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = '#ff94a4';
    ctx.lineWidth = 2;
    ctx.strokeRect(btnX, btnY, btnW, btnH);
    ctx.fillStyle = '#fff5f7';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('RESTART  [Enter]', cx, btnY + btnH / 2);
    ctx.restore();
  }

  _drawSolvedBanner(ctx, state) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const lvl = state ? state.level || 1 : 1;
    const total = state ? state.totalLevels || 2 : 2;
    const hasNext = lvl < total;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 22, 0.86)';
    ctx.fillRect(cx - 210, cy - 72, 420, 144);
    ctx.strokeStyle = '#43c6a4';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 210, cy - 72, 420, 144);

    ctx.fillStyle = '#7fe3cb';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hasNext ? `LEVEL ${lvl} COMPLETE!` : 'ALL LEVELS COMPLETE!', cx, cy - 34);

    ctx.fillStyle = COLORS.uiText;
    ctx.font = '12px monospace';
    ctx.fillText(
      hasNext
        ? 'All required customer deliveries fulfilled.'
        : 'You mastered Mimic Shadow Markets!',
      cx,
      cy - 6
    );

    // Continue / Play Again button
    const btnX = cx - 96;
    const btnY = cy + 20;
    const btnW = 192;
    const btnH = 34;
    ctx.fillStyle = '#2f6b5e';
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = '#7fe3cb';
    ctx.lineWidth = 2;
    ctx.strokeRect(btnX, btnY, btnW, btnH);
    ctx.fillStyle = '#f2fff9';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(hasNext ? 'NEXT LEVEL  [Enter]' : 'PLAY AGAIN  [Enter]', cx, btnY + btnH / 2);
    ctx.restore();
  }

  _drawDebugHud(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.84)';
    ctx.fillRect(16, 58, 240, 126);
    ctx.strokeStyle = '#3f4770';
    ctx.strokeRect(16, 58, 240, 126);

    ctx.fillStyle = COLORS.uiText;
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`FPS: ${state.fps}`, 26, 68);
    ctx.fillText(`POS: ${Math.round(state.player.x)}, ${Math.round(state.player.y)}`, 26, 86);
    ctx.fillText(`TIME: ${state.elapsedTime.toFixed(1)}s`, 26, 104);
    const histLen = state.mimic ? state.mimic.history.length : 0;
    const scSpeed = state.mimic && state.mimic.shadowCopy ? Math.round(state.mimic.shadowCopy.speed) : 0;
    const delayVal = state.mimic ? state.mimic.delayDuration.toFixed(1) : '0.0';
    ctx.fillText(`REC FRAMES: ${histLen}`, 26, 122);
    ctx.fillText(`SHDW SPEED: ${scSpeed} px/s`, 26, 140);
    ctx.fillText(`MIMIC DELAY: ${delayVal}s`, 26, 158);
    ctx.restore();
  }
}
