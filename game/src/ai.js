// Fjord's skip: reads the house, picks a draw or take-out, solves weight and line, then adds human error.
// The plan uses the same physics module as the live game, so the stone lands where the model expects.

import { RINK, AI, PHYSICS, SHOT } from './config.js';
import { simulateFree, speedToWeight } from './physics.js';
import { distanceToButton, throwsRemaining, otherTeam } from './rules.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Alternate search for the aim point and weight that make a free draw rest on (tx, ty).
function solveDraw(tx, ty, spin) {
  let aimX = clamp(tx - spin * 16, RINK.centerX - 175, RINK.centerX + 175);
  let weight = SHOT.drawWeight;
  for (let outer = 0; outer < 5; outer += 1) {
    let lo = 14;
    let hi = 100;
    for (let i = 0; i < 9; i += 1) {
      const mid = (lo + hi) * 0.5;
      const sim = simulateFree({ aimX, weight: mid, spin, collect: false });
      const restY = sim.out ? -200 : sim.y;
      if (restY > ty) lo = mid;
      else hi = mid;
    }
    weight = (lo + hi) * 0.5;
    const sim = simulateFree({ aimX, weight, spin, collect: false });
    if (sim.out) {
      aimX += spin * 0;
      continue;
    }
    const dx = sim.x - tx;
    if (Math.abs(dx) < 1.5) break;
    aimX = clamp(aimX - dx * 0.85, RINK.centerX - 185, RINK.centerX + 185);
  }
  return { aimX, weight };
}

// Find the line that passes through a target stone and the weight that arrives with `residual` pace.
function solveHit(tx, ty, spin, residual = 155) {
  const dist = Math.hypot(tx - RINK.centerX, ty - RINK.releaseY);
  const mu = PHYSICS.baseFriction;
  const k = PHYSICS.drag;
  const v0 = Math.sqrt((residual * residual + mu / k) * Math.exp(2 * k * dist) - mu / k);
  let weight = clamp(speedToWeight(v0), 32, 99);
  let aimX = clamp(tx - spin * 22, RINK.centerX - 190, RINK.centerX + 190);
  for (let i = 0; i < 6; i += 1) {
    const sim = simulateFree({ aimX, weight, spin, collect: true });
    const pts = sim.points;
    let pathX = null;
    for (let j = 1; j < pts.length; j += 1) {
      if (pts[j].y <= ty && pts[j - 1].y >= ty) {
        const span = pts[j - 1].y - pts[j].y || 1;
        const f = (pts[j - 1].y - ty) / span;
        pathX = pts[j - 1].x + (pts[j].x - pts[j - 1].x) * f;
        break;
      }
    }
    if (pathX === null) {
      weight = Math.min(100, weight + 5);
      continue;
    }
    const err = pathX - tx;
    if (Math.abs(err) < 1.5) break;
    aimX = clamp(aimX - err * 0.85, RINK.centerX - 195, RINK.centerX + 195);
  }
  return { aimX, weight };
}

export function planAiShot(game, difficulty = 'normal', rng) {
  const preset = AI.presets[difficulty] || AI.presets.normal;
  const match = game.match;
  const team = 'fjord';
  const opponent = otherTeam(team);
  const live = match.stones.filter((s) => !s.out);
  const nearHouse = live.filter((s) => distanceToButton(s) <= 104);
  const opponents = nearHouse.filter((s) => s.team === opponent).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const own = nearHouse.filter((s) => s.team === team).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const spin = rng.chance(0.5) ? 1 : -1;
  const lastShot = throwsRemaining(match, team) <= 1;

  const wantTakeout = opponents.length > 0 && (rng.chance(preset.takeoutChance) || (lastShot && opponents.length > 0 && own.length === 0));
  let plan;
  if (wantTakeout) {
    const target = opponents[0];
    const solved = solveHit(target.x, target.y, spin, 150 + rng.range(-10, 14));
    plan = {
      type: 'takeout',
      label: 'TAKE-OUT',
      aimX: solved.aimX,
      weight: solved.weight,
      spin,
      targetX: target.x,
      targetY: target.y,
      sweep: false,
    };
  } else {
    let tx = RINK.centerX + rng.range(-34, 34);
    let ty = RINK.houseY + rng.range(-22, 28);
    if (opponents.length > 0 && distanceToButton(opponents[0]) < 78) {
      tx = RINK.centerX + (rng.chance(0.5) ? 1 : -1) * rng.range(22, 46);
      ty = RINK.houseY + rng.range(-26, 24);
    }
    for (let tries = 0; tries < 10; tries += 1) {
      const blocked = live.some((s) => Math.hypot(s.x - tx, s.y - ty) < 34);
      if (!blocked) break;
      tx = RINK.centerX + rng.range(-42, 42);
      ty = RINK.houseY + rng.range(-26, 32);
    }
    const solved = solveDraw(tx, ty, spin);
    plan = {
      type: 'draw',
      label: 'DRAW TO THE HOUSE',
      aimX: solved.aimX,
      weight: solved.weight,
      spin,
      targetX: tx,
      targetY: ty,
      sweep: false,
    };
  }

  // Human-like miss: a few pixels of line error and a few percent of weight.
  plan.aimX = clamp(plan.aimX + rng.signed() * preset.error * 170, RINK.centerX - 190, RINK.centerX + 190);
  plan.weight = clamp(plan.weight + rng.signed() * preset.weightError, 20, 100);
  plan.team = team;
  // Small chance to show the broom on a draw without changing the physics result much.
  plan.sweeping = false;
  return plan;
}

export function aiPreset(difficulty) {
  return AI.presets[difficulty] || AI.presets.normal;
}
