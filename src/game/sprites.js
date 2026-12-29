import { COLORS } from './constants.js';

export function drawStall(ctx, stall) {
  const { x, y, width, height, roofColor, label } = stall;

  // Ground shadow
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height + 8, width * 0.52, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back frame & posts
  ctx.fillStyle = COLORS.stallWoodDark;
  ctx.fillRect(x + 8, y + 26, width - 16, height - 26);

  ctx.fillStyle = COLORS.stallWood;
  ctx.fillRect(x + 8, y + 26, 10, height - 26);
  ctx.fillRect(x + width - 18, y + 26, 10, height - 26);

  // Counter
  ctx.fillStyle = COLORS.stallWood;
  ctx.fillRect(x + 4, y + height - 24, width - 8, 22);
  ctx.fillStyle = '#5f4134';
  ctx.fillRect(x + 2, y + height - 26, width - 4, 6);

  // Striped awning roof
  const stripes = 6;
  const stripeW = width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? roofColor : '#242031';
    ctx.fillRect(x + i * stripeW, y, stripeW + 0.5, 32);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(x, y + 26, width, 6);

  // Small hanging sign
  ctx.fillStyle = '#1b1d2e';
  ctx.fillRect(x + width / 2 - 34, y + 36, 68, 16);
  ctx.strokeStyle = '#6c5a49';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + width / 2 - 34, y + 36, 68, 16);
  ctx.fillStyle = COLORS.uiAccent;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width / 2, y + 44.5);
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

export function drawLantern(ctx, lantern, time) {
  const flicker = 1 + Math.sin(time * 5.2 + lantern.x * 0.05) * 0.06;
  const radius = 58 * flicker;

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
  ctx.fillRect(lantern.x - 5, lantern.y - 7, 10, 14);
  ctx.fillStyle = COLORS.lanternCore;
  ctx.fillRect(lantern.x - 3, lantern.y - 4, 6, 8);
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
