// Deterministic curling physics: friction, lateral curl, sweeping, elastic stone collisions and settle.
// All lengths are logical sheet pixels and time runs at a fixed 1/120 s step.

import { SIM, RINK, PHYSICS } from './config.js';

export function weightToSpeed(weight) {
  const clamped = Math.max(0, Math.min(100, weight));
  return PHYSICS.minSpeed + PHYSICS.speedPerWeight * clamped;
}

export function speedToWeight(speed) {
  return (speed - PHYSICS.minSpeed) / PHYSICS.speedPerWeight;
}

export function createStone(id, team, x, y, extra = {}) {
  return {
    id,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    moving: false,
    out: false,
    outReason: null,
    age: 0,
    restTimer: 0,
    sweptNow: false,
    thrownIndex: 0,
    ...extra,
  };
}

export function launchStone(stone, { aimX, weight, spin, startX = RINK.centerX, startY = RINK.releaseY }) {
  const speed = weightToSpeed(weight);
  const dx = aimX - startX;
  const dy = RINK.houseY - startY;
  const len = Math.hypot(dx, dy) || 1;
  stone.x = startX;
  stone.y = startY;
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.out = false;
  stone.outReason = null;
  stone.age = 0;
  stone.restTimer = 0;
  stone.sweptNow = false;
  return stone;
}

// One physics step for a single stone. `swept` lowers both friction and curl drift.
export function integrateStone(stone, dt, swept) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 1e-4) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const frictionScale = swept ? PHYSICS.sweepFrictionScale : 1;
  const curlScale = swept ? PHYSICS.sweepCurlScale : 1;
  stone.sweptNow = Boolean(swept);

  if (stone.spin !== 0) {
    const curl = PHYSICS.curlAccel * stone.spin * Math.min(1.6, speed / PHYSICS.curlRefSpeed) * curlScale;
    const px = -stone.vy / speed;
    const py = stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
  }

  const v2 = Math.hypot(stone.vx, stone.vy);
  const decel = (PHYSICS.baseFriction + PHYSICS.drag * v2 * v2) * frictionScale;
  const nextV = Math.max(0, v2 - decel * dt);
  if (v2 > 0) {
    const scale = nextV / v2;
    stone.vx *= scale;
    stone.vy *= scale;
  }

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.age += dt;

  const nowSpeed = Math.hypot(stone.vx, stone.vy);
  if (nowSpeed < SIM.settleSpeed) {
    stone.restTimer += dt;
    if (stone.restTimer >= SIM.settleHold) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      stone.restTimer = 0;
    }
  } else {
    stone.restTimer = 0;
  }
}

export function isStoneOut(stone) {
  const r = RINK.stoneRadius;
  if (stone.x < RINK.left + r || stone.x > RINK.right - r) return 'side';
  if (stone.y < RINK.backY) return 'back';
  if (stone.y > RINK.bottom - r) return 'side';
  if (!stone.moving && stone.y > RINK.hogY) return 'hog';
  return null;
}

// Advance every moving stone, resolve equal-mass circle collisions, and return impact events for audio.
export function stepPhysics(stones, dt, activeId, sweeping) {
  const impacts = [];
  for (const stone of stones) {
    if (stone.out || !stone.moving) continue;
    integrateStone(stone, dt, sweeping && stone.id === activeId);
  }

  const live = stones.filter((s) => !s.out);
  const minDist = RINK.stoneRadius * 2;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < live.length; i += 1) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j += 1) {
        const b = live[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist >= minDist) continue;
        if (dist < 1e-6) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const closing = rvx * nx + rvy * ny;
        if (closing < 0) {
          const impulse = -(1 + PHYSICS.restitution) * closing * 0.5;
          a.vx -= nx * impulse;
          a.vy -= ny * impulse;
          b.vx += nx * impulse;
          b.vy += ny * impulse;

          const tx = -ny;
          const ty = nx;
          const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
          const jt = -vt * PHYSICS.stoneFriction * 0.5;
          a.vx -= tx * jt;
          a.vy -= ty * jt;
          b.vx += tx * jt;
          b.vy += ty * jt;

          const aSpeed = Math.hypot(a.vx, a.vy);
          const bSpeed = Math.hypot(b.vx, b.vy);
          if (aSpeed > 1.5) {
            a.moving = true;
            a.restTimer = 0;
          }
          if (bSpeed > 1.5) {
            b.moving = true;
            b.restTimer = 0;
          }
          if (pass === 0) {
            impacts.push({
              x: (a.x + b.x) * 0.5,
              y: (a.y + b.y) * 0.5,
              strength: Math.abs(closing),
              aId: a.id,
              bId: b.id,
            });
          }
        }
      }
    }
  }
  return impacts;
}

// Solo trajectory used for aiming guides, AI planning and screenshot trails. Ignores other stones.
export function simulateFree({
  aimX,
  weight,
  spin,
  sweep = false,
  sweepFrom = 0,
  startX = RINK.centerX,
  startY = RINK.releaseY,
  collect = true,
  stone: preset = null,
}) {
  const stone = preset || createStone('preview', 'crimson', startX, startY);
  launchStone(stone, { aimX, weight, spin, startX, startY });
  const dt = SIM.step;
  const points = collect ? [{ x: stone.x, y: stone.y }] : [];
  let time = 0;
  let outReason = null;
  while (time < PHYSICS.previewSeconds && stone.moving) {
    const swept = sweep && time >= sweepFrom;
    integrateStone(stone, dt, swept);
    time += dt;
    const reason = isStoneOut(stone);
    if (reason) {
      outReason = reason;
      break;
    }
    if (collect && points.length < 420) {
      const last = points[points.length - 1];
      if (Math.hypot(stone.x - last.x, stone.y - last.y) > 2.5) points.push({ x: stone.x, y: stone.y });
    }
  }
  points.push({ x: stone.x, y: stone.y });
  const distance = Math.hypot(stone.x - RINK.centerX, stone.y - RINK.houseY);
  return {
    points,
    x: stone.x,
    y: stone.y,
    distance,
    stopped: !stone.moving && !outReason,
    out: outReason,
    inHouse: !outReason && distance <= RINK.rings.twelve,
    time,
    stone,
  };
}

// Swept path where the stone stops at a chosen distance for previews/AI helpers.
export function offsetTarget(startX, aimX, distance) {
  const dx = aimX - startX;
  const dy = RINK.houseY - RINK.releaseY;
  const len = Math.hypot(dx, dy) || 1;
  return { x: startX + (dx / len) * distance, y: RINK.releaseY + (dy / len) * distance };
}
