// Draws the arena, the wooden rink surround, the pebbled ice sheet, houses, lines and brush trails.

import { VIEW, RINK, COLORS, SIM, FONTS } from './config.js';
import { createRng } from './rng.js';

const { width: W, height: H } = VIEW;

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// Deterministic pebble speckle and hairline scratches on the sheet.
const PEBBLES = (() => {
  const rng = createRng(20261228);
  const list = [];
  for (let i = 0; i < 620; i += 1) {
    list.push({
      x: rng.range(RINK.left + 4, RINK.right - 4),
      y: rng.range(RINK.top + 4, RINK.bottom - 4),
      r: rng.range(0.45, 1.35),
      a: rng.range(0.07, 0.2),
      dark: rng.chance(0.42),
    });
  }
  const scratches = [];
  for (let i = 0; i < 16; i += 1) {
    const x = rng.range(RINK.left + 20, RINK.right - 60);
    const y = rng.range(RINK.top + 40, RINK.bottom - 120);
    const len = rng.range(40, 130);
    scratches.push({ x, y, dx: rng.range(-14, 14), dy: len, a: rng.range(0.035, 0.08) });
  }
  return { list, scratches };
})();

export function drawArena(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c1b2b');
  bg.addColorStop(0.55, '#08131f');
  bg.addColorStop(1, '#040a12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft arena spotlights behind the sheet and the side panels.
  const glow = ctx.createRadialGradient(W * 0.5, 250, 20, W * 0.5, 300, 520);
  glow.addColorStop(0, 'rgba(120, 190, 235, 0.16)');
  glow.addColorStop(0.55, 'rgba(70, 130, 180, 0.05)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Faint arena seating bands along the left and right edges.
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 26; i += 1) {
    const y = 92 + i * 24;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(140, 180, 210, 0.03)' : 'rgba(0, 0, 0, 0.12)';
    ctx.fillRect(0, y, W, 12);
  }
  ctx.restore();

  // Vignette.
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.35, W * 0.5, H * 0.5, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

// Reusable house rings (used both on the big sheet and the HUD mini-house).
export function drawHouseRings(ctx, cx, cy, scale = 1, opts = {}) {
  const { rings } = RINK;
  const alpha = opts.alpha ?? 1;
  ctx.save();
  ctx.globalAlpha *= alpha;

  ctx.beginPath();
  ctx.arc(cx, cy, rings.twelve * scale, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.ringBlue;
  ctx.fill();
  ctx.lineWidth = Math.max(1, 1.6 * scale);
  ctx.strokeStyle = '#1a5c90';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, rings.eight * scale, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.ringWhite;
  ctx.fill();
  ctx.lineWidth = Math.max(1, 1.2 * scale);
  ctx.strokeStyle = '#b3cfe1';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, rings.four * scale, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.ringRed;
  ctx.fill();
  ctx.lineWidth = Math.max(1, 1.2 * scale);
  ctx.strokeStyle = '#9f2629';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, rings.button * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, 1.1 * scale);
  ctx.strokeStyle = '#c7d6e2';
  ctx.stroke();

  // Subtle top-left sheen on the paint.
  const sheen = ctx.createLinearGradient(cx - rings.twelve * scale, cy - rings.twelve * scale, cx + rings.twelve * scale, cy + rings.twelve * scale);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,20,40,0.08)');
  ctx.beginPath();
  ctx.arc(cx, cy, rings.twelve * scale, 0, Math.PI * 2);
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();
}

function drawWoodFrame(ctx) {
  const fx = RINK.left - 14;
  const fy = RINK.top - 4;
  const fw = RINK.right - RINK.left + 28;
  const fh = RINK.bottom - RINK.top + 8;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, fx, fy, fw, fh, 9);
  const wood = ctx.createLinearGradient(fx, 0, fx + fw, 0);
  wood.addColorStop(0, '#4d311d');
  wood.addColorStop(0.16, '#7b5030');
  wood.addColorStop(0.5, '#90613a');
  wood.addColorStop(0.84, '#754b2c');
  wood.addColorStop(1, '#472c19');
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.restore();

  // Grain highlights and seams.
  ctx.save();
  roundRectPath(ctx, fx, fy, fw, fh, 9);
  ctx.clip();
  for (let i = 0; i < 18; i += 1) {
    const gx = fx + 4 + i * 26;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 220, 170, 0.05)' : 'rgba(30, 14, 4, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gx, fy);
    ctx.bezierCurveTo(gx + 5, fy + fh * 0.35, gx - 4, fy + fh * 0.7, gx + 2, fy + fh);
    ctx.stroke();
  }
  // Top and bottom bevel light.
  const bevel = ctx.createLinearGradient(0, fy, 0, fy + fh);
  bevel.addColorStop(0, 'rgba(255, 232, 195, 0.24)');
  bevel.addColorStop(0.08, 'rgba(255, 255, 255, 0)');
  bevel.addColorStop(0.93, 'rgba(0, 0, 0, 0)');
  bevel.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  ctx.fillStyle = bevel;
  ctx.fillRect(fx, fy, fw, fh);
  ctx.restore();

  ctx.strokeStyle = 'rgba(238, 196, 130, 0.28)';
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, fx + 1, fy + 1, fw - 2, fh - 2, 8);
  ctx.stroke();

  // Brass corner plates.
  const corners = [
    [fx + 2, fy + 2],
    [fx + fw - 16, fy + 2],
    [fx + 2, fy + fh - 16],
    [fx + fw - 16, fy + fh - 16],
  ];
  for (const [cx, cy] of corners) {
    roundRectPath(ctx, cx, cy, 14, 14, 3);
    ctx.fillStyle = 'rgba(232, 189, 98, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 34, 14, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 7, cy + 7, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(50, 28, 10, 0.8)';
    ctx.fill();
  }
}

function drawIceBase(ctx) {
  const w = RINK.right - RINK.left;
  const h = RINK.bottom - RINK.top;
  const ice = ctx.createLinearGradient(0, RINK.top, 0, RINK.bottom);
  ice.addColorStop(0, '#c6e1f1');
  ice.addColorStop(0.35, '#d7ecf8');
  ice.addColorStop(0.72, '#e2f2fb');
  ice.addColorStop(1, '#eef8fe');
  ctx.fillStyle = ice;
  ctx.fillRect(RINK.left, RINK.top, w, h);

  // Broad sheen bands across the ice.
  const sheen = ctx.createLinearGradient(RINK.left, 0, RINK.right, 0);
  sheen.addColorStop(0, 'rgba(30, 80, 120, 0.1)');
  sheen.addColorStop(0.18, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(0.82, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(1, 'rgba(30, 80, 120, 0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(RINK.left, RINK.top, w, h);

  for (const scratch of PEBBLES.scratches) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${scratch.a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(scratch.x, scratch.y);
    ctx.lineTo(scratch.x + scratch.dx, scratch.y + scratch.dy);
    ctx.stroke();
  }
  for (const p of PEBBLES.list) {
    ctx.fillStyle = p.dark
      ? `rgba(36, 86, 124, ${p.a})`
      : `rgba(255, 255, 255, ${p.a * 2.1})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft edge shading inside the boards.
  const leftEdge = ctx.createLinearGradient(RINK.left, 0, RINK.left + 26, 0);
  leftEdge.addColorStop(0, 'rgba(20, 60, 95, 0.24)');
  leftEdge.addColorStop(1, 'rgba(20, 60, 95, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(RINK.left, RINK.top, 26, h);
  const rightEdge = ctx.createLinearGradient(RINK.right, 0, RINK.right - 26, 0);
  rightEdge.addColorStop(0, 'rgba(20, 60, 95, 0.24)');
  rightEdge.addColorStop(1, 'rgba(20, 60, 95, 0)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(RINK.right - 26, RINK.top, 26, h);
}

function drawMarkings(ctx) {
  const cx = RINK.centerX;
  const cy = RINK.houseY;

  // Centre line (runs from the back line down to the hog line).
  ctx.strokeStyle = 'rgba(43, 110, 166, 0.62)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - RINK.rings.twelve);
  ctx.lineTo(cx, RINK.hogY);
  ctx.stroke();

  // Back line, tangent to the 12-foot ring.
  ctx.strokeStyle = 'rgba(43, 110, 166, 0.7)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(RINK.left, cy - RINK.rings.twelve);
  ctx.lineTo(RINK.right, cy - RINK.rings.twelve);
  ctx.stroke();

  // House rings.
  ctx.save();
  ctx.shadowColor = 'rgba(15, 55, 90, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  drawHouseRings(ctx, cx, cy, 1);
  ctx.restore();

  // Tee line through the middle of the house.
  ctx.strokeStyle = 'rgba(196, 58, 60, 0.62)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(RINK.left, cy);
  ctx.lineTo(RINK.right, cy);
  ctx.stroke();

  // Hog line.
  ctx.save();
  ctx.shadowColor = 'rgba(140, 28, 32, 0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.strokeStyle = 'rgba(196, 58, 60, 0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(RINK.left, RINK.hogY);
  ctx.lineTo(RINK.right, RINK.hogY);
  ctx.stroke();
  ctx.restore();

  // Small ice-crew stencil on the lower sheet.
  ctx.save();
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = 'rgba(38, 100, 145, 0.32)';
  ctx.textAlign = 'center';
  ctx.fillText('NORTHSHORE ICE WORKS · SHEET A', cx, 610);
  ctx.restore();

  // Hack at the delivery end.
  const hackY = 691;
  ctx.save();
  ctx.fillStyle = '#1c2630';
  roundRectPath(ctx, cx - 30, hackY - 6, 60, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#3b4a58';
  roundRectPath(ctx, cx - 21, hackY - 9, 13, 16, 2);
  ctx.fill();
  roundRectPath(ctx, cx + 8, hackY - 9, 13, 16, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 220, 235, 0.25)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, cx - 30, hackY - 6, 60, 13, 3);
  ctx.stroke();
  ctx.restore();
}

// Draw the brushed sweep trail: a frosty washed lane with dense diagonal broom hatch,
// long scrape lines and ice-crystal glints so it reads unmistakably as swept ice.
export function drawBrushTrails(ctx, game) {
  const trails = [...(game.oldTrails || []), game.trail || []];
  for (const trail of trails) {
    if (!trail || trail.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const path = new Path2D();
    path.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i += 1) path.lineTo(trail[i].x, trail[i].y);

    const oldest = trail[trail.length - 1].age || 0;
    const fresh = trail[0].age || 0;
    const avgAge = (oldest + fresh) * 0.5;
    const fade = Math.max(0, 1 - avgAge / SIM.trailFadeSeconds);

    // Soft frosty wash: cool halo then bright white body.
    ctx.strokeStyle = `rgba(118, 190, 232, ${0.24 * fade})`;
    ctx.lineWidth = 38;
    ctx.stroke(path);
    ctx.strokeStyle = `rgba(206, 240, 255, ${0.42 * fade})`;
    ctx.lineWidth = 28;
    ctx.stroke(path);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * fade})`;
    ctx.lineWidth = 18;
    ctx.stroke(path);

    // Diagonal broom bristle hatch across the lane.
    for (let i = 0; i < trail.length; i += 1) {
      const p = trail[i];
      const ageAlpha = Math.max(0, 1 - (p.age || 0) / SIM.trailFadeSeconds);
      if (ageAlpha <= 0) continue;
      const prev = trail[Math.max(0, i - 2)];
      const next = trail[Math.min(trail.length - 1, i + 2)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const ux = tx / len;
      const uy = ty / len;
      const nx = -uy;
      const ny = ux;

      if (i % 2 === 0) {
        const flip = (i / 2) % 2 === 0 ? 1 : -1;
        const slant = flip * (0.42 + 0.14 * Math.sin(i * 0.31));
        const bx = nx * Math.cos(slant) + ux * Math.sin(slant);
        const by = ny * Math.cos(slant) + uy * Math.sin(slant);
        const half = 10.5 + 2.4 * Math.sin(i * 0.47 + (p.sway || 0) * 0.3);
        // Cool edge shadow so white bristles separate from the ice.
        ctx.strokeStyle = `rgba(52, 122, 168, ${0.34 * ageAlpha * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - bx * half + 1.1, p.y - by * half + 1.4);
        ctx.lineTo(p.x + bx * half + 1.1, p.y + by * half + 1.4);
        ctx.stroke();
        // Bright bristle stroke.
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.74 + 0.22 * Math.sin(i * 1.3)) * ageAlpha * fade})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x - bx * half, p.y - by * half);
        ctx.lineTo(p.x + bx * half, p.y + by * half);
        ctx.stroke();
      }

      // Long feathery scrape lines poking beyond the lane edges.
      if (i % 9 === 2) {
        const side = i % 18 === 2 ? 1 : -1;
        const startOff = side * 8;
        const endOff = side * (16 + 3 * Math.sin(i * 0.8));
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * ageAlpha * fade})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x + nx * startOff, p.y + ny * startOff);
        ctx.quadraticCurveTo(
          p.x + nx * (startOff + endOff) * 0.5 + ux * 3,
          p.y + ny * (startOff + endOff) * 0.5 + uy * 3,
          p.x + nx * endOff + ux * 7,
          p.y + ny * endOff + uy * 7,
        );
        ctx.stroke();
      }

      // Glints of scraped ice.
      if (i % 7 === 3) {
        const glintX = p.x + nx * (Math.sin(i * 1.9) * 11);
        const glintY = p.y + ny * (Math.sin(i * 1.9) * 11);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * ageAlpha * fade})`;
        ctx.beginPath();
        ctx.arc(glintX, glintY, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(120, 198, 240, ${0.7 * ageAlpha * fade})`;
        ctx.beginPath();
        ctx.arc(glintX + 3.5, glintY - 2.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bright central scratch left by the running stone.
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * fade})`;
    ctx.lineWidth = 2.2;
    ctx.stroke(path);
    ctx.restore();
  }
}

export function drawSheet(ctx, game) {
  drawWoodFrame(ctx);
  ctx.save();
  roundRectPath(ctx, RINK.left, RINK.top, RINK.right - RINK.left, RINK.bottom - RINK.top, 3);
  ctx.clip();
  drawIceBase(ctx);
  drawMarkings(ctx);
  drawBrushTrails(ctx, game);
  // Inner edge shadow cast by the boards.
  ctx.strokeStyle = 'rgba(18, 52, 82, 0.28)';
  ctx.lineWidth = 5;
  roundRectPath(ctx, RINK.left + 1.5, RINK.top + 1.5, RINK.right - RINK.left - 3, RINK.bottom - RINK.top - 3, 2);
  ctx.stroke();
  ctx.restore();

  // Crisp inner lip.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(RINK.left + 0.5, RINK.top + 0.5, RINK.right - RINK.left - 1, RINK.bottom - RINK.top - 1);
}
