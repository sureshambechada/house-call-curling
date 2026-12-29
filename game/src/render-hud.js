// Broadcast HUD: top scorebar, delivery panel, live scorecard, mini house, guides and end/win cards.

import { VIEW, RINK, TEAMS, SHOT, COLORS, FONTS, SIM, AI } from './config.js';
import { drawHouseRings } from './render-sheet.js';
import { drawStoneIcon } from './render-stones.js';
import { simulateFree } from './physics.js';
import { scoreHouse, throwsRemaining, endLabel, otherTeam } from './rules.js';
import { weightLabel } from './state.js';
import { aiPreset } from './ai.js';

const { width: W, height: H } = VIEW;

export const UI = {
  weightBar: { x: 38, y: 214, w: 346, h: 30 },
  curlIn: { x: 38, y: 348, w: 167, h: 52 },
  curlOut: { x: 217, y: 348, w: 167, h: 52 },
  muteButton: { x: 1166, y: 40, w: 98, h: 24 },
  endButton: { x: 490, y: 566, w: 300, h: 52 },
  finalButton: { x: 490, y: 500, w: 300, h: 54 },
};

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function spacedText(ctx, text, x, y, spacing = 1, align = 'left') {
  const chars = [...text];
  ctx.save();
  ctx.textAlign = 'left';
  const widths = chars.map((c) => ctx.measureText(c).width);
  let total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
  let cx = align === 'center' ? x - total * 0.5 : align === 'right' ? x - total : x;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cx, y);
    cx += widths[i] + spacing;
  }
  ctx.restore();
  return total;
}

function drawPanel(ctx, x, y, w, h, accent = COLORS.gold) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, 14);
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(13, 30, 48, 0.94)');
  bg.addColorStop(1, 'rgba(6, 15, 27, 0.94)');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.restore();

  roundRect(ctx, x, y, w, h, 14);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Gold accent tab on the panel's top edge.
  const accentGrad = ctx.createLinearGradient(x + 24, 0, x + w - 24, 0);
  accentGrad.addColorStop(0, 'rgba(232, 189, 98, 0)');
  accentGrad.addColorStop(0.5, accent);
  accentGrad.addColorStop(1, 'rgba(232, 189, 98, 0)');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(x + 24, y + 1, w - 48, 2);
}

function drawHammerIcon(ctx, x, y, size, color = COLORS.gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.62);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.4);
  ctx.lineTo(0, size * 0.55);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, -size * 0.52, -size * 0.62, size * 1.04, size * 0.5, size * 0.12);
  ctx.fill();
  ctx.restore();
}

function drawTopBar(ctx, game, time) {
  const match = game.match;
  const barGrad = ctx.createLinearGradient(0, 0, 0, 76);
  barGrad.addColorStop(0, '#10253a');
  barGrad.addColorStop(0.6, '#0a1a2c');
  barGrad.addColorStop(1, '#07121f');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, 0, W, 76);

  // Subtle diagonal sheen across the bar.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, 76);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = -2; i < 22; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 78, 0);
    ctx.lineTo(i * 78 + 26, 0);
    ctx.lineTo(i * 78 - 22, 76);
    ctx.lineTo(i * 78 - 48, 76);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const goldLine = ctx.createLinearGradient(0, 0, W, 0);
  goldLine.addColorStop(0, 'rgba(232, 189, 98, 0.15)');
  goldLine.addColorStop(0.5, 'rgba(232, 189, 98, 0.85)');
  goldLine.addColorStop(1, 'rgba(232, 189, 98, 0.15)');
  ctx.fillStyle = goldLine;
  ctx.fillRect(0, 74, W, 2);

  // Logo block.
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 22px ${FONTS.serif}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'HOUSE CALL', 22, 35, 1.2, 'left');
  ctx.font = `700 9px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  spacedText(ctx, 'A CURLING DUEL · SHEET A', 23, 53, 1.3, 'left');
  ctx.restore();

  // End pill.
  roundRect(ctx, 214, 12, 126, 52, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, match.endNumber > match.totalEnds ? 'EXTRA END' : 'END', 228, 31, 1.8, 'left');
  ctx.font = `700 ${match.endNumber > match.totalEnds ? 22 : 25}px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`${match.endNumber} / ${match.totalEnds}`, 227, 55);

  // Scoreboard panel.
  roundRect(ctx, 354, 8, 570, 60, 12);
  const sb = ctx.createLinearGradient(0, 8, 0, 68);
  sb.addColorStop(0, 'rgba(4, 12, 21, 0.86)');
  sb.addColorStop(1, 'rgba(10, 24, 40, 0.86)');
  ctx.fillStyle = sb;
  ctx.fill();
  ctx.strokeStyle = 'rgba(158, 203, 232, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const drawTeamBlock = (teamKey, side) => {
    const team = TEAMS[teamKey];
    const left = side === 'left';
    const iconX = left ? 382 : 896;
    drawStoneIcon(ctx, iconX, 38, teamKey, 11);
    ctx.font = `700 18px ${FONTS.sans}`;
    ctx.fillStyle = team.light;
    ctx.textAlign = left ? 'left' : 'right';
    spacedText(ctx, team.name, left ? 402 : 876, 45, 1.6, left ? 'left' : 'right');

    const boxX = left ? 540 : 680;
    roundRect(ctx, boxX, 15, 60, 46, 8);
    ctx.fillStyle = left ? 'rgba(214, 58, 63, 0.18)' : 'rgba(28, 139, 205, 0.18)';
    ctx.fill();
    ctx.strokeStyle = left ? 'rgba(230, 110, 110, 0.55)' : 'rgba(110, 195, 240, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.font = `700 33px ${FONTS.sans}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(String(match.scores[teamKey]), boxX + 30, 51);
    ctx.textAlign = 'left';
  };
  drawTeamBlock('crimson', 'left');
  drawTeamBlock('fjord', 'right');
  ctx.font = `700 26px ${FONTS.sans}`;
  ctx.fillStyle = 'rgba(200, 220, 236, 0.55)';
  ctx.textAlign = 'center';
  ctx.fillText('—', 640, 50);
  ctx.textAlign = 'left';

  // Hammer badge + last-stone indicator on the right of the bar.
  const hammerTeam = TEAMS[match.hammer];
  roundRect(ctx, 940, 12, 196, 28, 14);
  ctx.fillStyle = 'rgba(232, 189, 98, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  drawHammerIcon(ctx, 956, 26, 14, COLORS.gold);
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'HAMMER', 968, 30, 1.5, 'left');
  drawStoneIcon(ctx, 1052, 26, match.hammer, 8);
  ctx.font = `700 12px ${FONTS.sans}`;
  ctx.fillStyle = hammerTeam.light;
  spacedText(ctx, hammerTeam.name, 1064, 30, 1.2, 'left');

  // Small last-stone indicator.
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  spacedText(ctx, 'LAST STONE', 942, 56, 1.4, 'left');
  drawStoneIcon(ctx, 1040, 52, match.hammer, 7);
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = hammerTeam.light;
  spacedText(ctx, hammerTeam.name, 1051, 56, 1.1, 'left');

  // Sound / mute control.
  const mute = UI.muteButton;
  const soundOn = !game.muted;
  roundRect(ctx, mute.x, mute.y, mute.w, mute.h, 12);
  ctx.fillStyle = soundOn ? 'rgba(120, 200, 235, 0.12)' : 'rgba(255, 120, 120, 0.1)';
  ctx.fill();
  ctx.strokeStyle = soundOn ? 'rgba(140, 210, 240, 0.5)' : 'rgba(255, 150, 150, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = soundOn ? '#bfe8fb' : '#ffb3b3';
  spacedText(ctx, soundOn ? 'M · SOUND ON' : 'M · MUTED', mute.x + 12, mute.y + 16, 0.9, 'left');

  // Tiny live pulse dot in the corner of the bar.
  ctx.beginPath();
  ctx.arc(1244, 26, 3, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255, 110, 100, ${0.55 + 0.35 * Math.sin(time * 3.5)})`;
  ctx.fill();
}

function drawKeyHint(ctx, x, y, key, label, width) {
  ctx.font = `700 9.5px ${FONTS.sans}`;
  const keyW = Math.max(width || 0, ctx.measureText(key).width + 14);
  roundRect(ctx, x, y - 11, keyW, 17, 4);
  ctx.fillStyle = 'rgba(160, 200, 230, 0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 210, 238, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#dcecf8';
  ctx.textAlign = 'center';
  ctx.fillText(key, x + keyW * 0.5, y + 1.5);
  ctx.textAlign = 'left';
  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.fillText(label, x + keyW + 6, y + 1);
}

function drawLeftPanel(ctx, game, time) {
  drawPanel(ctx, 18, 92, 386, 612);

  const throwingTeam = game.teamToThrow;
  const team = TEAMS[throwingTeam];
  const match = game.match;
  const shotNumber = Math.min(match.stonesPerTeam * 2, match.throwsInEnd + (game.phase === 'sliding' ? 0 : 1));
  const headerTeam = game.phase === 'end-complete' || game.phase === 'match-complete' ? TEAMS.crimson : team;
  const headerName = game.phase === 'end-complete' || game.phase === 'match-complete' ? 'END COMPLETE' : `${team.name} DELIVERY`;

  // Delivery header pill.
  roundRect(ctx, 38, 104, 204, 28, 14);
  ctx.fillStyle = `${headerTeam.color}22`;
  ctx.fill();
  ctx.strokeStyle = `${headerTeam.color}99`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  drawStoneIcon(ctx, 55, 118, headerTeam.key, 9);
  ctx.font = `700 12px ${FONTS.sans}`;
  ctx.fillStyle = headerTeam.ink;
  spacedText(ctx, headerName, 71, 122.5, 1.2, 'left');

  // Shot / end sub-labels.
  ctx.font = `700 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  spacedText(ctx, `SHOT ${shotNumber} OF ${match.stonesPerTeam * 2}`, 384, 115, 1.1, 'right');
  ctx.fillStyle = COLORS.inkDim;
  spacedText(ctx, endLabel(match), 384, 130, 1.1, 'right');

  // Divider.
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(38, 146);
  ctx.lineTo(384, 146);
  ctx.stroke();

  // ---- Weight block ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'WEIGHT', 38, 174, 2, 'left');
  ctx.font = `700 42px ${FONTS.sans}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(game.weight)}%`, 384, 192);
  ctx.textAlign = 'left';
  const zone = game.weight < 45 ? SHOT.zones[0] : game.weight < 68 ? SHOT.zones[1] : SHOT.zones[2];
  ctx.font = `700 14px ${FONTS.sans}`;
  ctx.fillStyle = zone.color;
  spacedText(ctx, weightLabel(game.weight), 38, 196, 1.5, 'left');

  const bar = UI.weightBar;
  const weightSpan = SHOT.weightMax - SHOT.weightMin;
  const weightToX = (w) => bar.x + ((w - SHOT.weightMin) / weightSpan) * bar.w;
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 8);
  ctx.fillStyle = 'rgba(4, 12, 21, 0.9)';
  ctx.fill();
  ctx.save();
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 8);
  ctx.clip();
  for (const z of SHOT.zones) {
    const x0 = weightToX(z.from);
    const x1 = weightToX(z.to);
    ctx.fillStyle = z.color;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(x0, bar.y, Math.max(0, x1 - x0), bar.h);
    ctx.globalAlpha = 1;
    // Dark notch between zones.
    ctx.fillStyle = 'rgba(5, 14, 24, 0.9)';
    ctx.fillRect(x1 - 1, bar.y, 2.5, bar.h);
  }
  // Glossy highlight.
  const gloss = ctx.createLinearGradient(0, bar.y, 0, bar.y + bar.h);
  gloss.addColorStop(0, 'rgba(255,255,255,0.28)');
  gloss.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  gloss.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = gloss;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.restore();
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 8);
  ctx.strokeStyle = 'rgba(180, 215, 240, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Zone labels beneath the bar.
  ctx.font = `700 9.5px ${FONTS.sans}`;
  ctx.textAlign = 'center';
  for (const z of SHOT.zones) {
    const mid = weightToX((z.from + z.to) * 0.5);
    ctx.fillStyle = z.color;
    ctx.globalAlpha = 0.95;
    spacedText(ctx, z.name, mid, bar.y + bar.h + 17, 1.1, 'center');
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Marker needle.
  const markerX = weightToX(game.weight);
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.7)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(markerX, bar.y - 4);
  ctx.lineTo(markerX, bar.y + bar.h + 5);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(markerX, bar.y + bar.h + 6);
  ctx.lineTo(markerX - 6, bar.y + bar.h + 15);
  ctx.lineTo(markerX + 6, bar.y + bar.h + 15);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(markerX, bar.y - 5, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = team.color;
  ctx.stroke();

  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.fillText('Drag down / ↑↓ sets weight · click or SPACE throws', 38, 286);
  ctx.fillStyle = 'rgba(158, 188, 212, 0.72)';
  ctx.fillText('Draw ≈ 55%  ·  Take-out ≈ 80%+  ·  Guard < 45%', 38, 303);

  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(38, 318);
  ctx.lineTo(384, 318);
  ctx.stroke();

  // ---- Curl block ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'CURL', 38, 338, 2, 'left');
  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'right';
  ctx.fillText('A / D to switch turn', 384, 338);
  ctx.textAlign = 'left';

  const drawCurlButton = (rect, spin, name, sub) => {
    const active = game.spin === spin;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    if (active) {
      const g = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
      g.addColorStop(0, 'rgba(232, 189, 98, 0.24)');
      g.addColorStop(1, `${team.color}44`);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    }
    ctx.fill();
    ctx.strokeStyle = active ? COLORS.gold : 'rgba(150, 190, 220, 0.25)';
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.stroke();

    // Curved arrow icon.
    const ix = rect.x + 26;
    const iy = rect.y + rect.h * 0.5;
    ctx.save();
    ctx.translate(ix, iy);
    ctx.strokeStyle = active ? COLORS.gold : COLORS.inkDim;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (spin > 0) ctx.arc(0, 1, 11, Math.PI * 0.85, Math.PI * 2.15);
    else ctx.arc(0, 1, 11, Math.PI * 0.15, -Math.PI * 1.15);
    ctx.stroke();
    const angle = spin > 0 ? Math.PI * 2.15 : Math.PI * 0.15;
    const ax = Math.cos(angle) * 11;
    const ay = 1 + Math.sin(angle) * 11;
    const dir = spin > 0 ? 1 : -1;
    ctx.fillStyle = active ? COLORS.gold : COLORS.inkDim;
    ctx.beginPath();
    ctx.moveTo(ax + dir * 4, ay + 1);
    ctx.lineTo(ax - dir * 3, ay - 5);
    ctx.lineTo(ax - dir * 4, ay + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.font = `700 14px ${FONTS.sans}`;
    ctx.fillStyle = active ? '#ffffff' : '#b8ccdc';
    spacedText(ctx, name, rect.x + 50, rect.y + 24, 1.2, 'left');
    ctx.font = `400 10px ${FONTS.sans}`;
    ctx.fillStyle = active ? 'rgba(255,255,255,0.78)' : COLORS.inkDim;
    ctx.fillText(sub, rect.x + 50, rect.y + 40);
  };
  drawCurlButton(UI.curlIn, 1, 'IN-TURN', 'curls right');
  drawCurlButton(UI.curlOut, -1, 'OUT-TURN', 'curls left');

  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.fillText(game.spin > 0 ? 'Clockwise handle: the stone bends to the right.' : 'Counter-clockwise: the stone bends to the left.', 38, 422);

  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(38, 436);
  ctx.lineTo(384, 436);
  ctx.stroke();

  // ---- Sweep block ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'SWEEP', 38, 456, 2, 'left');
  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'right';
  ctx.fillText('broom on the ice', 384, 456);
  ctx.textAlign = 'left';

  const sweepingNow = game.sweeping || Boolean(game.shotMode === 'cover' && game.forceSweepVisual);
  const bannerX = 38;
  const bannerY = 468;
  const bannerW = 346;
  const bannerH = 64;
  roundRect(ctx, bannerX, bannerY, bannerW, bannerH, 12);
  if (sweepingNow) {
    const g = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY + bannerH);
    g.addColorStop(0, 'rgba(88, 200, 245, 0.42)');
    g.addColorStop(0.5, 'rgba(140, 225, 255, 0.26)');
    g.addColorStop(1, 'rgba(60, 160, 215, 0.4)');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  }
  ctx.fill();
  ctx.strokeStyle = sweepingNow ? '#9fe8ff' : 'rgba(150, 190, 220, 0.3)';
  ctx.lineWidth = sweepingNow ? 1.8 : 1.1;
  ctx.stroke();

  const sliding = game.phase === 'sliding';
  let sweepTitle = 'HOLD SPACE TO SWEEP';
  let sweepSub = 'while your stone is sliding';
  if (sweepingNow) {
    sweepTitle = 'SWEEPING!';
    sweepSub = 'SPACE or RIGHT MOUSE held';
  } else if (sliding && game.teamToThrow === 'crimson') {
    sweepTitle = 'SWEEP THE STONE';
    sweepSub = 'hold SPACE or right mouse now';
  } else if (game.teamToThrow === 'fjord' && !sliding && game.phase !== 'end-complete' && game.phase !== 'match-complete') {
    sweepTitle = 'FJORD AT THE HACK';
    sweepSub = game.aiPlan ? `AI skip calls ${game.aiPlan.label.toLowerCase()}` : 'AI skip is reading the ice';
  }
  ctx.font = `700 17px ${FONTS.sans}`;
  ctx.fillStyle = sweepingNow ? '#ffffff' : '#d6e8f5';
  spacedText(ctx, sweepTitle, bannerX + bannerW * 0.5, bannerY + 27, 1.7, 'center');
  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = sweepingNow ? 'rgba(255,255,255,0.9)' : COLORS.inkDim;
  ctx.textAlign = 'center';
  ctx.fillText(sweepSub, bannerX + bannerW * 0.5, bannerY + 44);
  ctx.textAlign = 'left';

  // Broom scrubbing strokes along the bottom of the banner.
  const strokes = 9;
  for (let i = 0; i < strokes; i += 1) {
    const sx = bannerX + 44 + i * 32 + (sweepingNow ? Math.sin(time * 16 + i * 0.9) * 6 : 0);
    const sy = bannerY + 55;
    ctx.strokeStyle = sweepingNow ? 'rgba(255,255,255,0.8)' : 'rgba(160, 200, 230, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (sweepingNow ? 14 : 8), sy - 4);
    ctx.stroke();
  }
  if (sweepingNow && game.sweepPower > 0.02) {
    roundRect(ctx, bannerX + 16, bannerY + bannerH + 7, bannerW - 32, 4, 2);
    ctx.fillStyle = 'rgba(120, 200, 240, 0.16)';
    ctx.fill();
    roundRect(ctx, bannerX + 16, bannerY + bannerH + 7, (bannerW - 32) * game.sweepPower, 4, 2);
    ctx.fillStyle = '#9fe8ff';
    ctx.fill();
  }

  ctx.font = `400 10.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.fillText('Sweeping stretches the weight and straightens the curl.', 38, 555);

  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(38, 568);
  ctx.lineTo(384, 568);
  ctx.stroke();

  // ---- Controls block ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'DELIVERY CONTROLS', 38, 588, 1.8, 'left');

  drawKeyHint(ctx, 38, 610, 'MOUSE', 'move to aim', 0);
  drawKeyHint(ctx, 214, 610, 'A / D', 'in / out turn', 38);
  drawKeyHint(ctx, 38, 634, 'DRAG ↓', 'pull back weight', 44);
  drawKeyHint(ctx, 214, 634, 'SPACE', 'throw the stone', 42);
  drawKeyHint(ctx, 38, 658, 'HOLD', 'Space / RMB sweeps', 38);
  drawKeyHint(ctx, 214, 658, 'M / R', 'mute / restart', 40);

  ctx.font = `italic 400 11.5px ${FONTS.serif}`;
  ctx.fillStyle = 'rgba(190, 214, 232, 0.75)';
  ctx.textAlign = 'center';
  ctx.fillText('Closest stone to the button takes the end.', 211, 686);
  ctx.textAlign = 'left';
}

function drawRightPanel(ctx, game, time) {
  drawPanel(ctx, 876, 92, 386, 612);
  const match = game.match;

  // ---- Scorecard ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'MATCH SCORECARD', 896, 116, 1.8, 'left');
  ctx.font = `400 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'right';
  ctx.fillText('6 ends · 4 stones each', 1242, 116);
  ctx.textAlign = 'left';

  const totalCols = Math.max(6, Math.min(7, match.endNumber));
  const labelX = 902;
  const tableX = 966;
  const totalX = 1242;
  const totalColW = 54;
  const endW = (totalX - totalColW - tableX) / totalCols;
  const headerY = 142;
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  for (let i = 0; i < totalCols; i += 1) {
    const cx = tableX + endW * (i + 0.5);
    const isExtra = i >= match.totalEnds;
    ctx.fillStyle = i + 1 === match.endNumber ? COLORS.gold : COLORS.inkDim;
    ctx.fillText(isExtra ? `X${i + 1 - match.totalEnds}` : `${i + 1}`, cx, headerY);
  }
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('T', totalX - totalColW * 0.5, headerY);
  ctx.textAlign = 'left';

  // Current-end column highlight.
  const curIdx = Math.min(totalCols - 1, match.endNumber - 1);
  roundRect(ctx, tableX + curIdx * endW + 2, 148, endW - 4, 58, 6);
  ctx.fillStyle = 'rgba(232, 189, 98, 0.11)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const rows = [
    { key: 'crimson', y: 168 },
    { key: 'fjord', y: 194 },
  ];
  for (const row of rows) {
    const team = TEAMS[row.key];
    drawStoneIcon(ctx, labelX + 5, row.y - 4, row.key, 6.5);
    ctx.font = `700 11px ${FONTS.sans}`;
    ctx.fillStyle = team.light;
    spacedText(ctx, team.name, labelX + 16, row.y, 0.8, 'left');
    ctx.textAlign = 'center';
    for (let i = 0; i < totalCols; i += 1) {
      const cx = tableX + endW * (i + 0.5);
      const end = match.ends[i];
      ctx.font = `700 14px ${FONTS.sans}`;
      if (end) {
        const v = end[row.key];
        ctx.fillStyle = v > 0 ? '#ffffff' : 'rgba(160, 185, 205, 0.5)';
        ctx.fillText(String(v), cx, row.y + 1);
      } else if (i + 1 === match.endNumber) {
        ctx.fillStyle = 'rgba(232, 189, 98, 0.8)';
        ctx.fillText('·', cx, row.y + 1);
      } else {
        ctx.fillStyle = 'rgba(140, 168, 190, 0.35)';
        ctx.fillText('–', cx, row.y + 1);
      }
    }
    ctx.font = `700 19px ${FONTS.sans}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(match.scores[row.key]), totalX - 8, row.y + 3);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(896, 222);
  ctx.lineTo(1242, 222);
  ctx.stroke();

  // ---- Live house map ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'LIVE HOUSE', 896, 244, 1.8, 'left');

  const liveStones = match.stones.filter((s) => !s.out);
  const scored = scoreHouse(match.stones);
  let statusText = 'OPEN HOUSE';
  let statusColor = COLORS.inkDim;
  if (scored.blank) {
    statusText = liveStones.some((s) => Math.hypot(s.x - RINK.centerX, s.y - RINK.houseY) < 150) ? 'NOTHING IN THE HOUSE' : 'OPEN HOUSE';
  } else {
    const n = scored[scored.winner];
    statusText = `${TEAMS[scored.winner].name} COUNTING ${n}`;
    statusColor = TEAMS[scored.winner].light;
  }
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = statusColor;
  spacedText(ctx, statusText, 1242, 244, 1.2, 'right');

  const miniCx = 1069;
  const miniCy = 342;
  const miniScale = 0.8;
  const halo = ctx.createRadialGradient(miniCx, miniCy, 8, miniCx, miniCy, 100);
  halo.addColorStop(0, 'rgba(120, 190, 230, 0.16)');
  halo.addColorStop(1, 'rgba(120, 190, 230, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(miniCx, miniCy, 100, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  drawHouseRings(ctx, miniCx, miniCy, miniScale);
  ctx.restore();
  // Crosshair lines on mini house.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(miniCx - RINK.rings.twelve * miniScale, miniCy);
  ctx.lineTo(miniCx + RINK.rings.twelve * miniScale, miniCy);
  ctx.moveTo(miniCx, miniCy - RINK.rings.twelve * miniScale);
  ctx.lineTo(miniCx, miniCy + RINK.rings.twelve * miniScale);
  ctx.stroke();

  // Mini trails from the active/current throw, clipped to the live-house map.
  ctx.save();
  ctx.beginPath();
  ctx.rect(miniCx - 168, miniCy - 150, 336, 208);
  ctx.clip();
  const miniTrails = [...(game.oldTrails || []), game.trail || []];
  for (const trail of miniTrails) {
    if (!trail || trail.length < 3) continue;
    ctx.strokeStyle = 'rgba(150, 220, 255, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < trail.length; i += 2) {
      const p = trail[i];
      const mx = miniCx + (p.x - RINK.centerX) * miniScale;
      const my = miniCy + (p.y - RINK.houseY) * miniScale;
      if (!started) {
        ctx.moveTo(mx, my);
        started = true;
      } else ctx.lineTo(mx, my);
    }
    ctx.stroke();
  }
  ctx.restore();

  for (const stone of liveStones) {
    const mx = miniCx + (stone.x - RINK.centerX) * miniScale;
    const my = miniCy + (stone.y - RINK.houseY) * miniScale;
    if (mx < 890 || mx > 1248 || my < 276 || my > 466) continue;
    const team = TEAMS[stone.team];
    const isActive = stone.id === game.activeStoneId;
    ctx.beginPath();
    ctx.arc(mx, my, isActive ? 7.5 : 6, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.lineWidth = isActive ? 2.2 : 1.4;
    ctx.strokeStyle = isActive ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.stroke();
    if (isActive) {
      ctx.beginPath();
      ctx.arc(mx, my, 11 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = team.glow;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Closest stone caption.
  const closest = scored.ranking[0];
  ctx.font = `400 11.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  if (closest) {
    const t = TEAMS[closest.team];
    ctx.fillStyle = t.light;
    ctx.font = `700 11.5px ${FONTS.sans}`;
    ctx.fillText(`${t.name} closest · ${Math.round(closest.distance)} px from the button`, miniCx, 450);
  } else {
    ctx.fillText('No stone in the house yet', miniCx, 450);
  }

  // Remaining stones in this end as pips.
  const crLeft = throwsRemaining(match, 'crimson');
  const fjLeft = throwsRemaining(match, 'fjord');
  const drawPips = (x, teamKey, remaining) => {
    const team = TEAMS[teamKey];
    ctx.font = `700 10px ${FONTS.sans}`;
    ctx.fillStyle = team.light;
    ctx.textAlign = 'left';
    spacedText(ctx, team.name, x, 474, 1.1, 'left');
    for (let i = 0; i < match.stonesPerTeam; i += 1) {
      const px = x + 68 + i * 15;
      ctx.beginPath();
      ctx.arc(px, 470.5, 4.6, 0, Math.PI * 2);
      if (i < remaining) {
        ctx.fillStyle = team.color;
        ctx.fill();
        ctx.strokeStyle = team.light;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(160, 195, 220, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  };
  drawPips(896, 'crimson', crLeft);
  drawPips(1074, 'fjord', fjLeft);

  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(896, 490);
  ctx.lineTo(1242, 490);
  ctx.stroke();

  // ---- Last stone block ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'LAST STONE', 896, 512, 1.8, 'left');
  ctx.font = `400 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'right';
  ctx.fillText('this end', 1242, 512);
  ctx.textAlign = 'left';

  const last = game.lastThrown;
  if (last) {
    const t = TEAMS[last.team];
    ctx.beginPath();
    ctx.arc(916, 534, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = `${t.color}cc`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawStoneIcon(ctx, 916, 534, last.team, 9.5);
    ctx.font = `700 13px ${FONTS.sans}`;
    ctx.fillStyle = t.light;
    spacedText(ctx, t.name, 940, 530, 1.3, 'left');
    ctx.font = `400 11px ${FONTS.sans}`;
    ctx.fillStyle = COLORS.inkDim;
    const curl = last.spin > 0 ? 'IN-TURN' : 'OUT-TURN';
    ctx.fillText(`${last.shotType === 'takeout' ? 'TAKE-OUT' : 'DRAW'} · ${Math.round(last.weight)}% · ${curl}`, 940, 546);
  } else {
    ctx.font = `400 11.5px ${FONTS.sans}`;
    ctx.fillStyle = COLORS.inkDim;
    ctx.fillText('No stone delivered yet — Crimson are ready at the hack.', 896, 540);
  }

  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(896, 560);
  ctx.lineTo(1242, 560);
  ctx.stroke();

  // ---- Ice notes ----
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'READ THE ICE', 896, 582, 1.8, 'left');

  const notes = [
    ['in-turn', 'curls toward the right'],
    ['out-turn', 'curls toward the left'],
    ['sweep', 'adds length, cuts the bend'],
    ['hammer', 'throws last; blank ends keep it'],
  ];
  notes.forEach(([key, text], i) => {
    const y = 604 + i * 20;
    ctx.beginPath();
    ctx.arc(902, y - 4, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.gold;
    ctx.fill();
    ctx.font = `700 11px ${FONTS.sans}`;
    ctx.fillStyle = '#dfeefb';
    ctx.fillText(key, 912, y);
    const kw = ctx.measureText(key).width;
    ctx.font = `400 11px ${FONTS.sans}`;
    ctx.fillStyle = COLORS.inkDim;
    ctx.fillText(` — ${text}`, 912 + kw, y);
  });

  const preset = aiPreset(game.difficulty);
  roundRect(ctx, 896, 676, 346, 20, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 190, 220, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `700 9.5px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  spacedText(ctx, `FJORD SKIP · ${game.difficulty.toUpperCase()}  ·  NORTHSHORE ICE WORKS`, 1069, 689.5, 1.1, 'center');
  ctx.textAlign = 'left';
}

function drawNotice(ctx, game) {
  if (!game.notice) return;
  const n = game.notice;
  const alpha = Math.min(1, n.timer / 0.35) * Math.min(1, (n.max - n.timer) / 0.15 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = `700 12.5px ${FONTS.sans}`;
  const spacing = 1.6;
  let total = 0;
  for (const ch of n.text) total += ctx.measureText(ch).width + spacing;
  total = Math.min(360, total);
  const w = total + 44;
  const x = 640 - w * 0.5;
  const y = 506;
  roundRect(ctx, x, y, w, 32, 16);
  ctx.fillStyle = 'rgba(7, 18, 31, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  spacedText(ctx, n.text, 640, y + 20.5, spacing, 'center');
  ctx.restore();
}

// Dashed prediction path, ghost stone and target marker while aiming.
export function drawShotGuides(ctx, game, time) {
  const aiming = game.phase === 'aiming' || game.phase === 'ai-aim';
  if (!aiming) return;
  const team = TEAMS[game.teamToThrow];
  const preview = simulateFree({
    aimX: game.aimX,
    weight: game.weight,
    spin: game.spin,
    collect: true,
  });

  // Straight aim line from hack to the aim point on the tee line.
  ctx.save();
  ctx.setLineDash([4, 7]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(RINK.centerX, RINK.releaseY);
  ctx.lineTo(game.aimX, RINK.houseY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Curved projected path with a soft dark underlay for contrast.
  const pts = preview.points;
  const strokePath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  strokePath();
  ctx.strokeStyle = 'rgba(10, 32, 52, 0.36)';
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -((time * 22) % 16);
  ctx.strokeStyle = team.light;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Aim broom marker on the tee line.
  const ax = game.aimX;
  const ay = RINK.houseY;
  ctx.beginPath();
  ctx.arc(ax, ay, 9, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.95)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ax, ay, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.gold;
  ctx.fill();

  // Projected resting spot.
  const ex = preview.x;
  const ey = preview.y;
  const out = Boolean(preview.out);
  const pulse = 1 + Math.sin(time * 5) * 0.06;
  ctx.save();
  ctx.shadowColor = team.glow;
  ctx.shadowBlur = 10;
  if (!out) {
    ctx.beginPath();
    ctx.arc(ex, ey, RINK.stoneRadius * pulse, 0, Math.PI * 2);
    ctx.fillStyle = `${team.color}33`;
    ctx.fill();
    ctx.strokeStyle = team.light;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, RINK.stoneRadius + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.beginPath();
    ctx.arc(ex, ey, 13, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff8f8f';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex - 8, ey - 8);
    ctx.lineTo(ex + 8, ey + 8);
    ctx.moveTo(ex + 8, ey - 8);
    ctx.lineTo(ex - 8, ey + 8);
    ctx.strokeStyle = '#ff8f8f';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();

  // Call-out chip next to the projected resting spot.
  let tag = 'GUARD';
  if (out) tag = preview.out === 'hog' ? 'HOGGED' : 'OUT OF PLAY';
  else if (preview.inHouse) tag = 'IN THE HOUSE';
  else if (ey < RINK.hogY) tag = 'GUARD';
  else tag = 'SHORT OF THE HOG';
  const chipText = `${weightLabel(game.weight)} · ${tag}`;
  ctx.font = `700 10px ${FONTS.sans}`;
  const chipW = ctx.measureText(chipText).width + 26;
  let chipX = ex - chipW * 0.5;
  chipX = Math.max(RINK.left + 8, Math.min(RINK.right - chipW - 8, chipX));
  let chipY = ey + 24;
  if (preview.inHouse) {
    // Keep the call-out clear of the rings and stones: pin it just under the house.
    chipY = RINK.houseY + RINK.rings.twelve + 16;
  } else {
    if (chipY > RINK.hogY - 34) chipY = ey - 44;
    if (chipY < RINK.top + 10) chipY = ey + 24;
  }
  roundRect(ctx, chipX, chipY, chipW, 22, 11);
  ctx.fillStyle = 'rgba(8, 20, 34, 0.86)';
  ctx.fill();
  ctx.strokeStyle = out ? 'rgba(255, 143, 143, 0.7)' : `${team.color}cc`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = out ? '#ffc1c1' : team.ink;
  ctx.textAlign = 'center';
  ctx.fillText(chipText, chipX + chipW * 0.5, chipY + 14.5);
  ctx.textAlign = 'left';

  // Release ghost and drag badge.
  ctx.beginPath();
  ctx.arc(RINK.centerX, RINK.releaseY, RINK.stoneRadius, 0, Math.PI * 2);
  ctx.fillStyle = `${team.color}22`;
  ctx.fill();
  ctx.strokeStyle = team.light;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (game.dragActive) {
    const dtxt = `DRAG DOWN  ▾  ${Math.round(game.weight)}% WEIGHT`;
    ctx.font = `700 10.5px ${FONTS.sans}`;
    const dw = ctx.measureText(dtxt).width + 28;
    roundRect(ctx, RINK.centerX - dw * 0.5, 618, dw, 26, 13);
    ctx.fillStyle = 'rgba(8, 20, 34, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 189, 98, 0.8)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.textAlign = 'center';
    ctx.fillText(dtxt, RINK.centerX, 635.5);
    ctx.textAlign = 'left';
    // Vertical pull arrow beside the release point.
    ctx.strokeStyle = 'rgba(232, 189, 98, 0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(RINK.centerX + 38, 650);
    ctx.lineTo(RINK.centerX + 38, 688);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(RINK.centerX + 32, 680);
    ctx.lineTo(RINK.centerX + 38, 692);
    ctx.lineTo(RINK.centerX + 44, 680);
    ctx.closePath();
    ctx.fillStyle = COLORS.gold;
    ctx.fill();
  }
  ctx.restore();
}

function drawGoldButton(ctx, rect, label, time) {
  ctx.save();
  ctx.shadowColor = 'rgba(232, 189, 98, 0.4)';
  ctx.shadowBlur = 14 + Math.sin(time * 3) * 3;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.h * 0.5);
  const g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  g.addColorStop(0, '#f7d992');
  g.addColorStop(0.5, '#e8bd62');
  g.addColorStop(1, '#c18f3b');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.h * 0.5);
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.font = `700 16px ${FONTS.sans}`;
  ctx.fillStyle = '#1c1408';
  ctx.textAlign = 'center';
  spacedText(ctx, label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 5.5, 1.7, 'center');
  ctx.textAlign = 'left';
}

function drawCardShell(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, x, y, w, h, 18);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#122a42');
  g.addColorStop(0.55, '#0b1d31');
  g.addColorStop(1, '#071423');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  roundRect(ctx, x, y, w, h, 18);
  const gold = ctx.createLinearGradient(x, y, x + w, y + h);
  gold.addColorStop(0, 'rgba(232, 189, 98, 0.95)');
  gold.addColorStop(0.5, 'rgba(255, 234, 184, 0.65)');
  gold.addColorStop(1, 'rgba(190, 140, 62, 0.9)');
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 12);
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Corner flourishes.
  for (const [cx, cy, sx, sy] of [
    [x + 22, y + 22, 1, 1],
    [x + w - 22, y + 22, -1, 1],
    [x + 22, y + h - 22, 1, -1],
    [x + w - 22, y + h - 22, -1, -1],
  ]) {
    ctx.strokeStyle = 'rgba(232, 189, 98, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + sx * 22, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * 22);
    ctx.stroke();
  }
}

function drawEndCard(ctx, game, time) {
  const res = game.endResult || game.match.endResult;
  if (!res) return;
  // Dim gently so the settled house above the card still reads clearly.
  ctx.fillStyle = 'rgba(3, 9, 17, 0.46)';
  ctx.fillRect(0, 0, W, H);

  const x = 290;
  const y = 300;
  const w = 700;
  const h = 392;
  drawCardShell(ctx, x, y, w, h);

  ctx.font = `700 14px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, `END ${res.endNumber} COMPLETE${res.extraEnd ? '  ·  EXTRA END' : ''}`, 640, 342, 4, 'center');

  // Divider with diamond.
  ctx.strokeStyle = 'rgba(232, 189, 98, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(390, 358);
  ctx.lineTo(616, 358);
  ctx.moveTo(664, 358);
  ctx.lineTo(890, 358);
  ctx.stroke();
  ctx.save();
  ctx.translate(640, 358);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();

  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  spacedText(ctx, 'END SCORE', 640, 378, 2.4, 'center');

  const cr = TEAMS.crimson;
  const fj = TEAMS.fjord;
  const crWin = res.crimson > res.fjord;
  const fjWin = res.fjord > res.crimson;

  // Winner glow behind the end score.
  const glowTeam = crWin ? cr : fjWin ? fj : null;
  if (glowTeam) {
    const gx = glowTeam.key === 'crimson' ? 442 : 838;
    const glow = ctx.createRadialGradient(gx, 436, 10, gx, 436, 150);
    glow.addColorStop(0, `${glowTeam.color}4d`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x + 24, 382, w - 48, 108);
  }

  ctx.font = `700 20px ${FONTS.sans}`;
  ctx.fillStyle = crWin ? '#ffffff' : cr.light;
  spacedText(ctx, 'CRIMSON', 442, 408, 2.6, 'center');
  ctx.fillStyle = fjWin ? '#ffffff' : fj.light;
  spacedText(ctx, 'FJORD', 838, 408, 2.6, 'center');

  ctx.font = `700 66px ${FONTS.sans}`;
  ctx.fillStyle = crWin ? '#ffffff' : '#d7e5f1';
  ctx.textAlign = 'center';
  ctx.fillText(String(res.crimson), 442, 470);
  ctx.fillStyle = fjWin ? '#ffffff' : '#d7e5f1';
  ctx.fillText(String(res.fjord), 838, 470);
  ctx.fillStyle = 'rgba(210, 228, 242, 0.6)';
  ctx.font = `700 40px ${FONTS.sans}`;
  ctx.fillText('—', 640, 458);
  ctx.textAlign = 'left';

  if (res.blank) {
    ctx.font = `italic 400 13px ${FONTS.serif}`;
    ctx.fillStyle = COLORS.inkDim;
    ctx.textAlign = 'center';
    ctx.fillText('Blank end — hammer stays put.', 640, 488);
    ctx.textAlign = 'left';
  }

  // Running match score.
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  spacedText(ctx, 'RUNNING MATCH SCORE', 640, 494, 1.8, 'center');
  ctx.font = `700 18px ${FONTS.sans}`;
  ctx.fillStyle = cr.light;
  ctx.textAlign = 'right';
  ctx.fillText('CRIMSON', 578, 512);
  ctx.fillStyle = fj.light;
  ctx.textAlign = 'left';
  ctx.fillText('FJORD', 702, 512);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = `700 20px ${FONTS.sans}`;
  ctx.fillText(String(res.scores.crimson), 610, 512);
  ctx.fillText(String(res.scores.fjord), 670, 512);
  ctx.fillStyle = 'rgba(210, 228, 242, 0.55)';
  ctx.font = `700 18px ${FONTS.sans}`;
  ctx.fillText('—', 640, 511);
  ctx.textAlign = 'left';

  // Hammer next pill.
  const nextTeam = TEAMS[res.hammerNext];
  const pillW = 286;
  const pillX = 640 - pillW * 0.5;
  roundRect(ctx, pillX, 524, pillW, 34, 17);
  ctx.fillStyle = 'rgba(232, 189, 98, 0.12)';
  ctx.fill();
  ctx.strokeStyle = res.matchComplete ? 'rgba(232, 189, 98, 0.8)' : `${nextTeam.color}cc`;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (res.matchComplete) {
    ctx.font = `700 12px ${FONTS.sans}`;
    ctx.fillStyle = COLORS.gold;
    spacedText(ctx, `MATCH COMPLETE · ${TEAMS[res.winner].name} WINS`, 640, 546, 1.8, 'center');
  } else {
    drawHammerIcon(ctx, pillX + 34, 541, 15, COLORS.gold);
    ctx.font = `700 12px ${FONTS.sans}`;
    ctx.fillStyle = COLORS.inkDim;
    spacedText(ctx, 'HAMMER NEXT', pillX + 52, 545.5, 1.5, 'left');
    drawStoneIcon(ctx, pillX + 192, 541, res.hammerNext, 8);
    ctx.fillStyle = nextTeam.light;
    spacedText(ctx, nextTeam.name, pillX + 205, 545.5, 1.2, 'left');
  }

  const label = res.matchComplete ? 'FINAL SCORE ▸' : 'NEXT END ▸';
  drawGoldButton(ctx, UI.endButton, label, time);
  ctx.font = `400 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  ctx.fillText('click or press SPACE', 640, 640);
  ctx.textAlign = 'left';
}

function drawFinalCard(ctx, game, time) {
  const match = game.match;
  ctx.fillStyle = 'rgba(3, 9, 17, 0.7)';
  ctx.fillRect(0, 0, W, H);

  const x = 250;
  const y = 100;
  const w = 780;
  const h = 540;
  drawCardShell(ctx, x, y, w, h);

  const winnerKey = match.winner || (match.scores.crimson >= match.scores.fjord ? 'crimson' : 'fjord');
  const winner = TEAMS[winnerKey];
  const cr = TEAMS.crimson;
  const fj = TEAMS.fjord;

  ctx.font = `700 13px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.gold;
  spacedText(ctx, 'MATCH COMPLETE  ·  HOUSE CALL', 640, 142, 3.4, 'center');

  // Soft glow behind the headline.
  const glow = ctx.createRadialGradient(640, 196, 20, 640, 196, 300);
  glow.addColorStop(0, `${winner.color}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x + 20, 150, w - 40, 110);

  ctx.save();
  ctx.shadowColor = `${winner.color}99`;
  ctx.shadowBlur = 22;
  ctx.font = `700 52px ${FONTS.serif}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${winner.name} WINS!`, 640, 208);
  ctx.restore();
  ctx.textAlign = 'left';

  ctx.font = `italic 400 15px ${FONTS.serif}`;
  ctx.fillStyle = 'rgba(205, 225, 242, 0.86)';
  ctx.textAlign = 'center';
  ctx.fillText(
    winnerKey === 'crimson'
      ? 'The home rink holds the house with last-stone nerve.'
      : 'The Fjord skip reads the ice and steals the house.',
    640,
    236,
  );
  ctx.textAlign = 'left';

  // Final score.
  ctx.font = `700 21px ${FONTS.sans}`;
  ctx.fillStyle = winnerKey === 'crimson' ? '#ffffff' : cr.light;
  spacedText(ctx, 'CRIMSON', 460, 282, 2.4, 'center');
  ctx.fillStyle = winnerKey === 'fjord' ? '#ffffff' : fj.light;
  spacedText(ctx, 'FJORD', 820, 282, 2.4, 'center');

  ctx.font = `700 64px ${FONTS.sans}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = winnerKey === 'crimson' ? '#ffffff' : '#d7e5f1';
  ctx.fillText(String(match.scores.crimson), 460, 342);
  ctx.fillStyle = winnerKey === 'fjord' ? '#ffffff' : '#d7e5f1';
  ctx.fillText(String(match.scores.fjord), 820, 342);
  ctx.font = `700 38px ${FONTS.sans}`;
  ctx.fillStyle = 'rgba(210, 228, 242, 0.55)';
  ctx.fillText('—', 640, 332);

  // Line score table.
  const ends = match.ends;
  const colCount = Math.max(1, ends.length);
  const tableW = 610;
  const labelW = 124;
  const totalW = 76;
  const endW = (tableW - labelW - totalW) / colCount;
  const tx = 640 - tableW * 0.5;
  const ty = 366;
  roundRect(ctx, tx, ty, tableW, 80, 10);
  ctx.fillStyle = 'rgba(4, 12, 21, 0.6)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 190, 220, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  for (let i = 0; i < colCount; i += 1) {
    const cx = tx + labelW + endW * (i + 0.5);
    ctx.fillText(ends[i].endNumber > match.totalEnds ? `X${ends[i].endNumber - match.totalEnds}` : `${i + 1}`, cx, ty + 20);
  }
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('TOTAL', tx + tableW - totalW * 0.5, ty + 20);
  ctx.textAlign = 'left';

  const drawLineRow = (teamKey, rowY) => {
    const team = TEAMS[teamKey];
    drawStoneIcon(ctx, tx + 20, rowY - 5, teamKey, 7);
    ctx.font = `700 12px ${FONTS.sans}`;
    ctx.fillStyle = team.light;
    spacedText(ctx, team.name, tx + 34, rowY, 1.2, 'left');
    ctx.textAlign = 'center';
    for (let i = 0; i < colCount; i += 1) {
      const v = ends[i][teamKey];
      ctx.font = `700 14px ${FONTS.sans}`;
      ctx.fillStyle = v > 0 ? '#ffffff' : 'rgba(160, 185, 205, 0.55)';
      ctx.fillText(String(v), tx + labelW + endW * (i + 0.5), rowY + 1);
    }
    ctx.font = `700 20px ${FONTS.sans}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(match.scores[teamKey]), tx + tableW - totalW * 0.5, rowY + 3);
    ctx.textAlign = 'left';
  };
  drawLineRow('crimson', ty + 41);
  drawLineRow('fjord', ty + 66);
  ctx.strokeStyle = 'rgba(150, 190, 220, 0.16)';
  ctx.beginPath();
  ctx.moveTo(tx + labelW, ty + 27);
  ctx.lineTo(tx + tableW - totalW + 6, ty + 27);
  ctx.moveTo(tx + labelW, ty + 53);
  ctx.lineTo(tx + tableW - 8, ty + 53);
  ctx.stroke();

  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  spacedText(ctx, 'NORTHSHORE ICE WORKS  ·  HOUSE CALL  ·  6 ENDS', 640, 478, 1.6, 'center');
  ctx.textAlign = 'left';

  drawGoldButton(ctx, UI.finalButton, 'PLAY AGAIN  ↻', time);
  ctx.font = `400 11px ${FONTS.sans}`;
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'center';
  ctx.fillText('click, press SPACE or R to run it back', 640, 578);
  ctx.textAlign = 'left';
}

export function drawHud(ctx, game, time = 0) {
  drawTopBar(ctx, game, time);
  drawLeftPanel(ctx, game, time);
  drawRightPanel(ctx, game, time);
  drawNotice(ctx, game);
  if (game.phase === 'end-complete') drawEndCard(ctx, game, time);
  else if (game.phase === 'match-complete') drawFinalCard(ctx, game, time);
}
