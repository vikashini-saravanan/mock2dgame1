import { COLORS } from './constants.js';

export function drawStall(ctx, stall) {
  const { x, y, width, height, roofColor, label } = stall;

  // Ground shadow
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height + 6, width * 0.52, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back frame & posts
  ctx.fillStyle = COLORS.stallWoodDark;
  ctx.fillRect(x + 8, y + 24, width - 16, height - 24);

  ctx.fillStyle = COLORS.stallWood;
  ctx.fillRect(x + 8, y + 24, 10, height - 24);
  ctx.fillRect(x + width - 18, y + 24, 10, height - 24);

  // Counter
  ctx.fillStyle = COLORS.stallWood;
  ctx.fillRect(x + 4, y + height - 22, width - 8, 20);
  ctx.fillStyle = '#684739';
  ctx.fillRect(x + 2, y + height - 24, width - 4, 5);

  // Striped awning roof
  const stripes = 6;
  const stripeW = width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? roofColor : '#242031';
    ctx.fillRect(x + i * stripeW, y, stripeW + 0.5, 30);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(x, y + 24, width, 6);

  // Hanging sign
  ctx.fillStyle = '#1b1d2e';
  ctx.fillRect(x + width / 2 - 34, y + 34, 68, 16);
  ctx.strokeStyle = '#6c5a49';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + width / 2 - 34, y + 34, 68, 16);
  ctx.fillStyle = COLORS.uiAccent;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width / 2, y + 42.5);
}

export function drawCustomer(ctx, customer, time, info = null) {
  const { x, y, cloakColor, hatColor, label, zoneLabel } = customer;
  const satisfied = info ? info.satisfied : false;
  const isLit = info ? info.isLit : true;
  const requiredLabel = info ? info.requiredLabel : customer.brightReq.label;
  const bob = Math.sin(time * 2.6 + x * 0.03) * 1.1;

  // Ground shadow
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(x, y + 15, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = cloakColor;
  ctx.fillRect(x - 10, y - 4 + bob, 20, 18);

  // Head / hood
  ctx.fillStyle = hatColor;
  ctx.beginPath();
  ctx.arc(x, y - 9 + bob, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Requirement bubble above customer (reflects current BRIGHT or DARK state)
  const changeTimer = info && info.changeTimer ? info.changeTimer : 0;
  const lightTag = isLit ? 'LIT' : 'DRK';
  const changedTag = changeTimer > 0 && !satisfied ? ' *NEW' : '';
  const badgeText = satisfied
    ? `${label}: OK`
    : `${label}[${lightTag}]: ${requiredLabel} -> ${zoneLabel}${changedTag}`;
  ctx.font = 'bold 9px monospace';
  const badgeW = Math.max(54, ctx.measureText(badgeText).width + 10);

  ctx.save();
  if (changeTimer > 0 && !satisfied) {
    ctx.shadowColor = isLit ? '#ffd27a' : '#a78bfa';
    ctx.shadowBlur = 10 + Math.sin(time * 16) * 4;
  }
  ctx.fillStyle = satisfied
    ? 'rgba(25, 62, 54, 0.92)'
    : isLit
      ? 'rgba(32, 28, 18, 0.9)'
      : 'rgba(14, 16, 36, 0.92)';
  ctx.fillRect(x - badgeW / 2, y - 34 + bob, badgeW, 15);
  ctx.strokeStyle = satisfied ? '#43c6a4' : isLit ? '#ffd27a' : '#a78bfa';
  ctx.lineWidth = changeTimer > 0 ? 2 : 1.2;
  ctx.strokeRect(x - badgeW / 2, y - 34 + bob, badgeW, 15);
  ctx.shadowBlur = 0;
  ctx.fillStyle = satisfied ? '#7fe3cb' : isLit ? '#ffe8b0' : '#ddd6fe';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, x, y - 26 + bob);
  ctx.restore();
}

export function drawDeliveryZone(ctx, zone, time, zoneState = null) {
  const pulse = 0.75 + Math.sin(time * 2.4 + zone.x * 0.01) * 0.25;
  const satisfied = zoneState ? zoneState.satisfied : false;
  const hasWrongItem = zoneState ? zoneState.hasWrongItem : false;
  const borderColor = satisfied ? '#43c6a4' : hasWrongItem ? '#e06377' : zone.color;
  const fillColor = satisfied
    ? `rgba(67, 198, 164, ${(0.22 * pulse).toFixed(3)})`
    : hasWrongItem
      ? `rgba(224, 99, 119, ${(0.18 * pulse).toFixed(3)})`
      : zone.color === '#43c6a4'
        ? `rgba(67, 198, 164, ${(0.09 * pulse).toFixed(3)})`
        : `rgba(229, 169, 60, ${(0.09 * pulse).toFixed(3)})`;

  ctx.save();

  ctx.fillStyle = fillColor;
  ctx.fillRect(zone.x, zone.y, zone.width, zone.height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = satisfied || hasWrongItem ? 2.5 : 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(zone.x + 1, zone.y + 1, zone.width - 2, zone.height - 2);
  ctx.setLineDash([]);

  // Corner brackets
  const c = 10;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(zone.x, zone.y + c);
  ctx.lineTo(zone.x, zone.y);
  ctx.lineTo(zone.x + c, zone.y);
  ctx.moveTo(zone.x + zone.width - c, zone.y);
  ctx.lineTo(zone.x + zone.width, zone.y);
  ctx.lineTo(zone.x + zone.width, zone.y + c);
  ctx.moveTo(zone.x, zone.y + zone.height - c);
  ctx.lineTo(zone.x, zone.y + zone.height);
  ctx.lineTo(zone.x + c, zone.y + zone.height);
  ctx.moveTo(zone.x + zone.width - c, zone.y + zone.height);
  ctx.lineTo(zone.x + zone.width, zone.y + zone.height);
  ctx.lineTo(zone.x + zone.width, zone.y + zone.height - c);
  ctx.stroke();

  const subText = satisfied
    ? 'MATCHED'
    : hasWrongItem
      ? 'WRONG ITEM'
      : zoneState && zoneState.requiredLabel
        ? `NEED: ${zoneState.requiredLabel}`
        : '';

  ctx.fillStyle = borderColor;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(zone.label, zone.x + zone.width / 2, zone.y + zone.height / 2 - (subText ? 7 : 0));

  if (subText) {
    ctx.font = 'bold 9px monospace';
    ctx.fillText(subText, zone.x + zone.width / 2, zone.y + zone.height / 2 + 10);
  }
  ctx.restore();
}

export function drawCrate(ctx, crate) {
  const { x, y, size } = crate;

  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size + 2, size * 0.55, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.crate;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = COLORS.crateBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);

  // Diagonal slat
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 3);
  ctx.lineTo(x + size - 3, y + size - 3);
  ctx.stroke();
}

export function drawMovableBox(ctx, box, time = 0) {
  const { x, y, size, tint, accent, type, state, deliveredTo } = box;

  // Ground shadow (skip when carried overhead)
  if (state !== 'carried') {
    ctx.fillStyle = COLORS.shadow;
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + size + 3, size * 0.58, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle glow for relic delivery items or delivered objects
  if (type === 'relic' || deliveredTo) {
    const pulse = 0.25 + Math.sin(time * 4 + x * 0.04) * 0.1;
    ctx.save();
    ctx.strokeStyle = deliveredTo ? '#43c6a4' : accent || '#7fe3cb';
    ctx.lineWidth = 3;
    ctx.globalAlpha = pulse;
    ctx.strokeRect(x - 2, y - 2, size + 4, size + 4);
    ctx.restore();
  }

  ctx.fillStyle = tint;
  ctx.fillRect(x, y, size, size);

  if (type === 'crate') {
    // Heavy wooden crate with corner planks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(x + 2, y + 2, size - 4, 6);
    ctx.strokeStyle = '#3b281c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + size - 4, y + size - 4);
    ctx.moveTo(x + size - 4, y + 4);
    ctx.lineTo(x + 4, y + size - 4);
    ctx.stroke();
  } else if (type === 'package') {
    // Wrapped parcel with cross ribbon
    ctx.fillStyle = accent || '#e0a9d1';
    ctx.fillRect(x + size / 2 - 3, y + 1, 6, size - 2);
    ctx.fillRect(x + 1, y + size / 2 - 3, size - 2, 6);
  } else {
    // Relic / delivery item with glowing diamond core
    ctx.fillStyle = accent || '#7fe3cb';
    ctx.beginPath();
    ctx.moveTo(x + size / 2, y + 5);
    ctx.lineTo(x + size - 5, y + size / 2);
    ctx.lineTo(x + size / 2, y + size - 5);
    ctx.lineTo(x + 5, y + size / 2);
    ctx.closePath();
    ctx.fill();
  }

  // Border highlights active state
  ctx.strokeStyle = state === 'pulled'
    ? '#e5a93c'
    : state === 'carried'
      ? '#ffd27a'
      : deliveredTo
        ? '#43c6a4'
        : accent || '#d9b589';
  ctx.lineWidth = state === 'pulled' || state === 'carried' ? 2.5 : 1.5;
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
}

export function drawShadowMimic(ctx, sc, time = 0) {
  const { x, y, size, type, waiting, dirX, dirY, speed } = sc;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const pulse = waiting
    ? 0.36 + Math.sin(time * 7) * 0.14
    : 0.62 + Math.sin(time * 4) * 0.08;

  ctx.save();

  // Outer glowing aura outline
  ctx.shadowColor = '#a78bfa';
  ctx.shadowBlur = waiting ? 14 : 20;
  ctx.strokeStyle = `rgba(167, 139, 250, ${(pulse + 0.25).toFixed(3)})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash(waiting ? [4, 4] : [8, 3]);
  ctx.strokeRect(x - 1, y - 1, size + 2, size + 2);
  ctx.setLineDash([]);

  // Translucent dark shadow body
  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(15, 10, 30, ${(pulse * 0.92).toFixed(3)})`;
  ctx.fillRect(x, y, size, size);

  // Subtle silhouette matching original object type
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.35)';
  ctx.lineWidth = 1.5;
  if (type === 'crate') {
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 5);
    ctx.lineTo(x + size - 5, y + size - 5);
    ctx.moveTo(x + size - 5, y + 5);
    ctx.lineTo(x + 5, y + size - 5);
    ctx.stroke();
  } else if (type === 'package') {
    ctx.fillStyle = 'rgba(167, 139, 250, 0.25)';
    ctx.fillRect(cx - 2.5, y + 2, 5, size - 4);
    ctx.fillRect(x + 2, cy - 2.5, size - 4, 5);
  } else {
    ctx.fillStyle = 'rgba(167, 139, 250, 0.3)';
    ctx.beginPath();
    ctx.moveTo(cx, y + 6);
    ctx.lineTo(x + size - 6, cy);
    ctx.lineTo(cx, y + size - 6);
    ctx.lineTo(x + 6, cy);
    ctx.closePath();
    ctx.fill();
  }

  // Direction indicator while moving
  if (!waiting && speed > 8) {
    ctx.strokeStyle = 'rgba(221, 214, 254, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dirX * 22, cy + dirY * 22);
    ctx.stroke();
  }

  // Clear MIMIC / WAIT badge above shadow copy
  const badge = waiting ? 'WAIT' : 'MIMIC';
  ctx.font = 'bold 9px monospace';
  const bw = 42;
  ctx.fillStyle = 'rgba(18, 12, 36, 0.88)';
  ctx.fillRect(cx - bw / 2, y - 18, bw, 13);
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - bw / 2, y - 18, bw, 13);
  ctx.fillStyle = '#ddd6fe';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, cx, y - 11.5);

  ctx.restore();
}

export function drawMovingBlocker(ctx, blk) {
  ctx.save();
  // Ground shadow
  ctx.fillStyle = COLORS.shadow;
  ctx.fillRect(blk.x + 2, blk.y + 4, blk.w, blk.h);

  // Metal/wood market cart gate
  ctx.fillStyle = '#3b3347';
  ctx.fillRect(blk.x, blk.y, blk.w, blk.h);
  ctx.strokeStyle = '#e5a93c';
  ctx.lineWidth = 2;
  ctx.strokeRect(blk.x + 1, blk.y + 1, blk.w - 2, blk.h - 2);

  // Hazard stripes
  ctx.fillStyle = 'rgba(229, 169, 60, 0.35)';
  for (let sx = blk.x + 6; sx < blk.x + blk.w - 8; sx += 14) {
    ctx.fillRect(sx, blk.y + 3, 6, blk.h - 6);
  }
  ctx.restore();
}

export function drawLantern(ctx, lantern, time) {
  const flicker = 1 + Math.sin(time * 5.2 + lantern.x * 0.05) * 0.05;
  const radius = (lantern.radius || 72) * flicker;

  // Warm radial glow
  const grad = ctx.createRadialGradient(
    lantern.x,
    lantern.y,
    4,
    lantern.x,
    lantern.y,
    radius
  );
  grad.addColorStop(0, COLORS.lanternGlow);
  grad.addColorStop(1, 'rgba(245, 185, 76, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Lantern post/housing
  ctx.fillStyle = '#2d2938';
  ctx.fillRect(lantern.x - 4, lantern.y - 6, 8, 12);
  ctx.fillStyle = COLORS.lanternCore;
  ctx.fillRect(lantern.x - 2.5, lantern.y - 3.5, 5, 7);
}

export function drawPlayer(ctx, player, time) {
  const bob = player.moving ? Math.sin(time * 14) * 2.2 : Math.sin(time * 3) * 0.8;
  const px = Math.round(player.x);
  const py = Math.round(player.y);

  // Ground shadow
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(px, py + player.height / 2 + 2, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak body
  ctx.fillStyle = COLORS.playerCloakDark;
  ctx.fillRect(px - 12, py - 4 + bob, 24, 22);
  ctx.fillStyle = COLORS.playerCloak;
  ctx.fillRect(px - 10, py - 6 + bob, 20, 20);

  // Hood / head
  ctx.fillStyle = COLORS.playerHood;
  ctx.beginPath();
  ctx.arc(px, py - 11 + bob, 10, 0, Math.PI * 2);
  ctx.fill();

  // Eyes facing last movement direction
  const eyeOffsetX = player.facingX * 3;
  const eyeOffsetY = player.facingY * 1.5;
  ctx.fillStyle = '#0e111a';
  ctx.fillRect(px - 5 + eyeOffsetX, py - 13 + bob + eyeOffsetY, 3, 4);
  ctx.fillRect(px + 2 + eyeOffsetX, py - 13 + bob + eyeOffsetY, 3, 4);

  // Small handheld lantern dot
  const lx = px + player.facingX * 14;
  const ly = py + 2 + bob;
  ctx.fillStyle = COLORS.lanternCore;
  ctx.beginPath();
  ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
  ctx.fill();
}
