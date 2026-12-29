// Match state and phase machine: aiming -> ai-aim -> sliding -> end-complete -> match-complete.
// Owns the shared trail buffer, timers and the sound-event queue; physics and rules stay in their modules.

import { RINK, SHOT, SIM, AI } from './config.js';
import { createRng, hashSeed } from './rng.js';
import { createStone, launchStone, stepPhysics } from './physics.js';
import {
  createMatch,
  currentThrowTeam,
  completeEnd,
  advanceToNextEnd,
  applyOutOfPlay,
  throwsRemaining,
} from './rules.js';
import { planAiShot, aiPreset } from './ai.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createGame(seed = 1, options = {}) {
  const numericSeed = Number.isFinite(Number(seed)) ? Number(seed) : hashSeed(seed);
  const game = {
    seed: numericSeed,
    rng: createRng(hashSeed(numericSeed, 'match')),
    match: createMatch(numericSeed),
    phase: 'aiming',
    teamToThrow: 'crimson',
    aimX: RINK.centerX,
    weight: SHOT.startWeight,
    spin: SHOT.curlSpin.inTurn,
    curlName: 'inTurn',
    dragActive: false,
    sweepHeld: false,
    sweeping: false,
    sweepPower: 0,
    aiTimer: 0,
    aiPlan: null,
    activeStoneId: null,
    trail: [],
    oldTrails: [],
    lastThrown: null,
    notice: null,
    shotMode: options.shotMode || null,
    difficulty: options.difficulty || AI.difficulty,
    muted: false,
    elapsed: 0,
    throwQueued: false,
    advanceQueued: false,
    restartQueued: false,
    events: [],
    test: options.test || null,
  };
  setTurn(game);
  return game;
}

export function setTurn(game) {
  game.teamToThrow = currentThrowTeam(game.match);
  game.sweeping = false;
  game.sweepPower = 0;
  game.throwQueued = false;
  game.activeStoneId = null;
  if (game.teamToThrow === 'fjord' && game.phase !== 'match-complete') {
    game.phase = 'ai-aim';
    game.aiTimer = aiPreset(game.difficulty).thinkSeconds;
    game.aiPlan = planAiShot(game, game.difficulty, game.rng);
    game.aimX = game.aiPlan.aimX;
    game.weight = game.aiPlan.weight;
    game.spin = game.aiPlan.spin;
    game.curlName = game.spin > 0 ? 'inTurn' : 'outTurn';
    showNotice(game, `FJORD SKIP CALLS ${game.aiPlan.label}`, 1.7);
  } else if (game.phase !== 'match-complete') {
    game.phase = 'aiming';
    game.aiPlan = null;
  }
}

export function showNotice(game, text, seconds = 2) {
  game.notice = { text, timer: seconds, max: seconds };
}

export function setAim(game, x) {
  if (game.phase !== 'aiming') return;
  game.aimX = clamp(x, RINK.centerX - SHOT.aimRange, RINK.centerX + SHOT.aimRange);
}

export function nudgeAim(game, dx) {
  if (game.phase !== 'aiming') return;
  setAim(game, game.aimX + dx);
}

export function setWeight(game, weight) {
  game.weight = clamp(weight, SHOT.weightMin, SHOT.weightMax);
}

export function nudgeWeight(game, delta) {
  if (game.phase !== 'aiming') return;
  setWeight(game, game.weight + delta);
}

export function setSpin(game, spin) {
  game.spin = spin >= 0 ? 1 : -1;
  game.curlName = game.spin > 0 ? 'inTurn' : 'outTurn';
}

export function toggleCurl(game) {
  if (game.phase !== 'aiming') return;
  setSpin(game, -game.spin);
}

export function requestThrow(game) {
  if (game.phase === 'aiming') game.throwQueued = true;
}

export function setSweep(game, held) {
  game.sweepHeld = held;
}

export function requestAdvance(game) {
  game.advanceQueued = true;
}

export function requestRestart(game) {
  game.restartQueued = true;
}

export function weightLabel(weight) {
  if (weight < 45) return 'GUARD WEIGHT';
  if (weight < 68) return 'DRAW WEIGHT';
  return 'TAKE-OUT WEIGHT';
}

function beginThrow(game, params) {
  const team = game.teamToThrow;
  const match = game.match;
  const stone = createStone(match.nextStoneId, team, RINK.centerX, RINK.releaseY, {
    thrownIndex: match.throwsInEnd,
  });
  match.nextStoneId += 1;
  launchStone(stone, params);
  match.stones.push(stone);
  match.activeStoneId = stone.id;
  match.throwsInEnd += 1;
  game.activeStoneId = stone.id;
  game.phase = 'sliding';
  game.sweeping = false;
  game.sweepPower = 0;
  if (game.trail.length > 2) game.oldTrails.push(game.trail);
  game.trail = [];
  game.lastThrown = {
    team,
    weight: params.weight,
    spin: params.spin,
    aimX: params.aimX,
    stoneId: stone.id,
    time: game.elapsed,
    swept: false,
    shotType: params.shotType || 'draw',
  };
  game.events.push({ type: 'release', team });
  return stone;
}

function launchAiThrow(game) {
  const plan = game.aiPlan;
  if (!plan) return null;
  setSpin(game, plan.spin);
  return beginThrow(game, {
    aimX: plan.aimX,
    weight: plan.weight,
    spin: plan.spin,
    shotType: plan.type,
  });
}

function recordTrailPoint(game, stone) {
  const last = game.trail[game.trail.length - 1];
  if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 1.4) {
    const sway = Math.sin(game.trail.length * 0.35) * 2.2;
    game.trail.push({ x: stone.x, y: stone.y, age: 0, sway });
    game.lastThrown.swept = true;
  }
}

function pruneTrails(trails) {
  for (let i = trails.length - 1; i >= 0; i -= 1) {
    const list = trails[i];
    for (const p of list) p.age += SIM.step;
    if (list.length === 0 || list[list.length - 1].age > SIM.trailFadeSeconds) trails.splice(i, 1);
  }
}

function finalizeThrow(game) {
  const match = game.match;
  const active = match.stones.find((s) => s.id === game.activeStoneId);
  if (active && active.out) {
    const reason = active.outReason;
    if (reason === 'hog') showNotice(game, 'HOGGED — STONE REMOVED', 1.8);
    else if (reason === 'back') showNotice(game, 'THROUGH THE BACK — OUT', 1.8);
    else showNotice(game, 'OFF THE SIDE — OUT', 1.8);
    game.events.push({ type: 'out', reason });
  }
  game.sweeping = false;
  game.sweepPower = 0;
  match.activeStoneId = null;
  game.activeStoneId = null;
  if (match.throwsInEnd >= match.stonesPerTeam * 2) {
    const result = completeEnd(match);
    game.phase = match.matchComplete ? 'end-complete' : 'end-complete';
    game.endResult = result;
    game.events.push({ type: 'end', matchComplete: match.matchComplete });
    return;
  }
  setTurn(game);
}

export function advanceGame(game) {
  if (game.phase === 'end-complete') {
    if (game.match.matchComplete) {
      game.phase = 'match-complete';
      game.events.push({ type: 'win', winner: game.match.winner });
      return;
    }
    advanceToNextEnd(game.match);
    setTurn(game);
  } else if (game.phase === 'match-complete') {
    game.restartQueued = true;
  }
}

// One fixed simulation step (1/120 s). Input modules set flags and aim values before this runs.
export function updateGame(game, dt = SIM.step) {
  game.elapsed += dt;
  if (game.notice) {
    game.notice.timer -= dt;
    if (game.notice.timer <= 0) game.notice = null;
  }
  if (game.advanceQueued) {
    game.advanceQueued = false;
    advanceGame(game);
    return;
  }
  if (game.phase === 'aiming') {
    game.sweeping = false;
    game.sweepPower = 0;
    if (game.throwQueued) {
      game.throwQueued = false;
      beginThrow(game, {
        aimX: game.aimX,
        weight: game.weight,
        spin: game.spin,
        shotType: weightLabel(game.weight).includes('TAKE') ? 'takeout' : 'draw',
      });
    }
    return;
  }
  if (game.phase === 'ai-aim') {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) launchAiThrow(game);
    return;
  }
  if (game.phase !== 'sliding') return;

  const match = game.match;
  const active = match.stones.find((s) => s.id === game.activeStoneId);
  const playerStone = game.teamToThrow === 'crimson';
  const sweeping = Boolean(
    playerStone && game.sweepHeld && active && active.moving && !active.out,
  );
  game.sweeping = sweeping;
  if (sweeping) {
    game.sweepPower = Math.min(1, game.sweepPower + dt * 5);
    recordTrailPoint(game, active);
  } else {
    game.sweepPower = Math.max(0, game.sweepPower - dt * 4);
  }

  const impacts = stepPhysics(match.stones, dt, game.activeStoneId, sweeping);
  for (const hit of impacts) {
    game.events.push({ type: 'clack', strength: hit.strength, x: hit.x, y: hit.y });
  }
  const removed = applyOutOfPlay(match.stones);
  for (const entry of removed) {
    if (entry.stone.id === game.activeStoneId) {
      // handled at settle so the notice waits for all collisions to finish
    } else {
      game.events.push({ type: 'out', reason: entry.reason });
    }
  }

  for (const p of game.trail) p.age += dt;
  while (game.trail.length > 0 && game.trail[0].age > SIM.trailFadeSeconds) game.trail.shift();
  pruneTrails(game.oldTrails);

  if (active && active.age > SIM.maxSlideSeconds && active.moving) {
    active.moving = false;
    active.vx = 0;
    active.vy = 0;
  }
  const anyMoving = match.stones.some((s) => !s.out && s.moving);
  if (!anyMoving) finalizeThrow(game);
}

// Convenience used by screenshot modes and tests: run a queued AI throw or slide to completion.
export function simulateUntilSettled(game, maxSteps = 2400) {
  let steps = 0;
  while (game.phase === 'sliding' && steps < maxSteps) {
    updateGame(game, SIM.step);
    steps += 1;
  }
  return steps;
}

export function remainingThrowsText(game) {
  const cr = throwsRemaining(game.match, 'crimson');
  const fj = throwsRemaining(game.match, 'fjord');
  return { crimson: cr, fjord: fj };
}
