// Deterministic pre-built match states for the four showcase screenshots:
// ?shot=cover | aim | end | final, with an optional &seed=N. Also usable for testing.

import { RINK, SIM } from './config.js';
import { createGame } from './state.js';
import { createStone, launchStone, integrateStone } from './physics.js';
import { scoreHouse } from './rules.js';

function settledStone(id, team, x, y, thrownIndex = 0) {
  return createStone(id, team, x, y, { thrownIndex, moving: false, spin: 0 });
}

function movingThrow(id, team, { aimX, weight, spin, steps, sweepFrom = 0 }) {
  const stone = createStone(id, team, RINK.centerX, RINK.releaseY);
  launchStone(stone, { aimX, weight, spin });
  const trail = [];
  for (let i = 0; i < steps; i += 1) {
    const swept = i >= sweepFrom;
    integrateStone(stone, SIM.step, swept);
    if (swept) {
      trail.push({
        x: stone.x,
        y: stone.y,
        age: 0,
        sway: Math.sin(trail.length * 0.35) * 2.2,
      });
    }
  }
  stone.moving = true;
  return { stone, trail };
}

function finishRanking(match) {
  const scored = scoreHouse(match.stones);
  return scored;
}

function buildCover(seed) {
  const game = createGame(seed, { shotMode: 'cover' });
  const match = game.match;
  match.endNumber = 3;
  match.totalEnds = 6;
  match.ends = [
    { crimson: 3, fjord: 0 },
    { crimson: 0, fjord: 2 },
  ];
  match.scores = { crimson: 3, fjord: 2 };
  match.hammer = 'crimson';
  match.pendingHammer = 'crimson';
  match.throwsInEnd = 6;
  match.endResult = null;
  match.matchComplete = false;
  match.winner = null;

  const settled = [
    settledStone(1, 'fjord', 686, 300, 0),
    settledStone(2, 'crimson', 648, 172, 1),
    settledStone(3, 'fjord', 606, 196, 2),
    settledStone(4, 'crimson', 628, 236, 3),
    settledStone(5, 'fjord', 676, 222, 4),
  ];
  const aimX = 576;
  const weight = 58;
  const spin = 1;
  const { stone: active, trail } = movingThrow(6, 'crimson', {
    aimX,
    weight,
    spin,
    steps: 170,
    sweepFrom: 0,
  });
  match.stones = [...settled, active];
  match.activeStoneId = active.id;
  match.nextStoneId = 7;
  game.phase = 'sliding';
  game.teamToThrow = 'crimson';
  game.activeStoneId = active.id;
  game.aimX = aimX;
  game.weight = weight;
  game.spin = spin;
  game.curlName = 'inTurn';
  game.sweeping = true;
  game.sweepPower = 1;
  game.dragActive = false;
  game.trail = trail;
  game.oldTrails = [];
  game.notice = null;
  game.aiPlan = null;
  game.lastThrown = {
    team: 'crimson',
    weight,
    spin,
    aimX,
    stoneId: active.id,
    shotType: 'draw',
    swept: true,
  };
  return game;
}

function buildAim(seed) {
  const game = createGame(seed, { shotMode: 'aim' });
  const match = game.match;
  match.endNumber = 1;
  match.ends = [];
  match.scores = { crimson: 0, fjord: 0 };
  match.hammer = 'fjord';
  match.pendingHammer = 'fjord';
  match.throwsInEnd = 4;
  match.endResult = null;
  match.matchComplete = false;
  match.stones = [
    settledStone(1, 'crimson', 620, 212, 0),
    settledStone(2, 'fjord', 646, 190, 1),
    settledStone(3, 'crimson', 612, 242, 2),
    settledStone(4, 'fjord', 664, 294, 3),
  ];
  match.nextStoneId = 5;
  match.activeStoneId = null;

  game.phase = 'aiming';
  game.teamToThrow = 'crimson';
  game.activeStoneId = null;
  game.aimX = 620;
  game.weight = 50;
  game.spin = 1;
  game.curlName = 'inTurn';
  game.dragActive = true;
  game.sweeping = false;
  game.sweepPower = 0;
  game.trail = [];
  game.oldTrails = [];
  game.notice = null;
  game.aiPlan = null;
  game.lastThrown = {
    team: 'fjord',
    weight: 54,
    spin: -1,
    aimX: 668,
    stoneId: 4,
    shotType: 'draw',
    swept: false,
  };
  return game;
}

function buildEnd(seed) {
  const game = createGame(seed, { shotMode: 'end' });
  const match = game.match;
  match.endNumber = 3;
  match.ends = [
    { crimson: 2, fjord: 0 },
    { crimson: 0, fjord: 2 },
  ];
  match.scores = { crimson: 4, fjord: 2 };
  match.hammer = 'crimson';
  match.pendingHammer = 'fjord';
  match.throwsInEnd = 8;
  match.matchComplete = false;
  match.winner = null;
  match.stones = [
    settledStone(1, 'crimson', 642, 190, 0),
    settledStone(2, 'fjord', 604, 184, 1),
    settledStone(3, 'crimson', 666, 209, 2),
    settledStone(4, 'fjord', 684, 174, 3),
    settledStone(5, 'crimson', 596, 230, 4),
    settledStone(6, 'fjord', 700, 246, 5),
    settledStone(7, 'crimson', 562, 312, 6),
    settledStone(8, 'fjord', 724, 316, 7),
  ];
  match.nextStoneId = 9;
  const scored = finishRanking(match);
  const result = {
    ...scored,
    endNumber: 3,
    hammerNext: 'fjord',
    hammerBefore: 'crimson',
    scores: { crimson: 4, fjord: 2 },
    extraEnd: false,
    matchComplete: false,
    winner: null,
  };
  match.ends.push({ crimson: 2, fjord: 0 });
  match.endResult = result;

  game.phase = 'end-complete';
  game.teamToThrow = 'crimson';
  game.endResult = result;
  game.weight = 57;
  game.spin = 1;
  game.curlName = 'inTurn';
  game.aimX = 600;
  game.dragActive = false;
  game.sweeping = false;
  game.sweepPower = 0;
  game.trail = [];
  game.oldTrails = [];
  game.notice = null;
  game.aiPlan = null;
  game.lastThrown = {
    team: 'crimson',
    weight: 57,
    spin: 1,
    aimX: 600,
    stoneId: 7,
    shotType: 'draw',
    swept: false,
  };
  return game;
}

function buildFinal(seed) {
  const game = createGame(seed, { shotMode: 'final' });
  const match = game.match;
  match.endNumber = 6;
  match.ends = [
    { crimson: 2, fjord: 0 },
    { crimson: 0, fjord: 2 },
    { crimson: 2, fjord: 0 },
    { crimson: 0, fjord: 1 },
    { crimson: 1, fjord: 0 },
  ];
  match.scores = { crimson: 5, fjord: 3 };
  match.hammer = 'fjord';
  match.pendingHammer = 'crimson';
  match.throwsInEnd = 8;
  // End 6: Crimson steals one with the hammer against them.
  match.stones = [
    settledStone(1, 'crimson', 644, 192, 0),
    settledStone(2, 'fjord', 608, 180, 1),
    settledStone(3, 'crimson', 658, 250, 2),
    settledStone(4, 'fjord', 682, 224, 3),
    settledStone(5, 'crimson', 594, 232, 4),
    settledStone(6, 'fjord', 704, 180, 5),
    settledStone(7, 'crimson', 560, 308, 6),
    settledStone(8, 'fjord', 722, 318, 7),
  ];
  match.nextStoneId = 9;
  const scored = finishRanking(match);
  const result = {
    ...scored,
    endNumber: 6,
    hammerNext: 'crimson',
    hammerBefore: 'fjord',
    scores: { crimson: 6, fjord: 3 },
    extraEnd: false,
    matchComplete: true,
    winner: 'crimson',
  };
  match.ends.push({ crimson: 1, fjord: 0 });
  match.scores = { crimson: 6, fjord: 3 };
  match.matchComplete = true;
  match.winner = 'crimson';
  match.endResult = result;

  game.phase = 'match-complete';
  game.teamToThrow = 'crimson';
  game.endResult = result;
  game.weight = 56;
  game.spin = -1;
  game.curlName = 'outTurn';
  game.aimX = 620;
  game.dragActive = false;
  game.sweeping = false;
  game.sweepPower = 0;
  game.trail = [];
  game.oldTrails = [];
  game.notice = null;
  game.aiPlan = null;
  game.lastThrown = {
    team: 'crimson',
    weight: 56,
    spin: -1,
    aimX: 620,
    stoneId: 7,
    shotType: 'draw',
    swept: true,
  };
  return game;
}

export const SHOT_MODES = {
  cover: { builder: buildCover, defaultSeed: 7 },
  aim: { builder: buildAim, defaultSeed: 11 },
  end: { builder: buildEnd, defaultSeed: 3 },
  final: { builder: buildFinal, defaultSeed: 5 },
};

export function createShotMode(name, seed) {
  const entry = SHOT_MODES[name];
  if (!entry) return null;
  const numericSeed = Number.isFinite(Number(seed)) && seed !== undefined && seed !== null && seed !== ''
    ? Number(seed)
    : entry.defaultSeed;
  return entry.builder(numericSeed);
}
