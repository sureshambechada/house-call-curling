// Top-down curling stones: granite rim, team-coloured cap, handle arc, soft shadow and sweep energy.

import { RINK, TEAMS } from './config.js';

function stoneShadow(ctx, x, y, r, moving) {
  ctx.save();
  const spread = moving ? r + 4 : r + 2.5;
  const grad = ctx.createRadialGradient(x + 2.5, y + 3.5, r * 0.25, x + 2.5, y + 3.5, spread + 5);
  grad.addColorStop(0, 'rgba(10, 28, 44, 0.42)');
  grad.addColorStop(0.65, 'rgba(10, 28, 44, 0.18)');
  grad.addColorStop(1, 'rgba(10, 28, 44, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x + 2.5, y + 3.5, spread + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStone(ctx, stone, opts = {}) {
  const r = opts.radius ?? RINK.stoneRadius;
  const team = TEAMS[stone.team] || TEAMS.crimson;
  const x = stone.x;
  const y = stone.y;
  const moving = Boolean(opts.moving ?? stone.moving);
  const sweeping = Boolean(opts.sweeping);
  const rotation = opts.rotation ?? 0;

  stoneShadow(ctx, x, y, r, moving);

  if (sweeping) {
    ctx.save();
    const pulse = 0.55 + 0.25 * Math.sin((opts.time || 0) * 14);
    ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    // Alternating broom strokes beside the running stone.
    for (let i = 0; i < 6; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const along = -14 - i * 5.5;
      const flick = Math.sin((opts.time || 0) * 22 + i) * 4;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 - i * 0.055})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + x * 0 + side * (r + 5), y + along + flick);
      ctx.lineTo(x + side * (r + 16), y + along - 6 + flick);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Granite body.
  ctx.save();
  const granite = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.12, x, y, r);
  granite.addColorStop(0, '#f7fafc');
  granite.addColorStop(0.34, '#cdd8e2');
  granite.addColorStop(0.72, '#8b9aa8');
  granite.addColorStop(1, '#55636f');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#26333f';
  ctx.stroke();

  // Inner bevel of the granite.
  ctx.beginPath();
  ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20, 35, 50, 0.28)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Team-coloured cap.
  const capR = r * 0.72;
  const cap = ctx.createRadialGradient(x - capR * 0.4, y - capR * 0.45, capR * 0.1, x, y, capR);
  cap.addColorStop(0, team.light);
  cap.addColorStop(0.45, team.color);
  cap.addColorStop(1, team.dark);
  ctx.beginPath();
  ctx.arc(x, y, capR, 0, Math.PI * 2);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(16, 28, 38, 0.75)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, capR * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Handle: a short white arc and pivot that turns with stone spin.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = Math.max(1.8, r * 0.17);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, capR * 0.42, -Math.PI * 0.72, Math.PI * 0.22);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.11), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glassy highlight on the cap and rim.
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.36, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fill();

  if (moving) {
    ctx.beginPath();
    ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStoneIcon(ctx, x, y, teamKey, radius = 9) {
  const team = TEAMS[teamKey] || TEAMS.crimson;
  ctx.save();
  const rim = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 1, x, y, radius);
  rim.addColorStop(0, '#f4f8fb');
  rim.addColorStop(0.65, '#9aa9b7');
  rim.addColorStop(1, '#5b6975');
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.strokeStyle = '#26333f';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const capR = radius * 0.72;
  const cap = ctx.createRadialGradient(x - capR * 0.35, y - capR * 0.35, 0.5, x, y, capR);
  cap.addColorStop(0, team.light);
  cap.addColorStop(0.45, team.color);
  cap.addColorStop(1, team.dark);
  ctx.beginPath();
  ctx.arc(x, y, capR, 0, Math.PI * 2);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 22, 34, 0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, capR * 0.42, -Math.PI * 0.7, Math.PI * 0.25);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = Math.max(1.4, radius * 0.16);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

export function drawStones(ctx, game, time = 0) {
  const live = game.match.stones.filter((s) => !s.out);
  const activeId = game.activeStoneId;
  const sorted = [...live].sort((a, b) => (a.id === activeId ? 1 : 0) - (b.id === activeId ? 1 : 0));
  for (const stone of sorted) {
    const isActive = stone.id === activeId && stone.moving;
    const rotation = stone.moving ? stone.age * 3.4 * (stone.spin || 1) : (stone.id * 0.9) % (Math.PI * 2);
    drawStone(ctx, stone, {
      moving: stone.moving,
      sweeping: isActive && game.sweeping,
      rotation,
      time,
    });
  }
}
