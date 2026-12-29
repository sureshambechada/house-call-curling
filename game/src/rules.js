// Curling rules: throwing order, hammer, hog/back/side removal, end scoring and match completion.

import { RINK, MATCH } from './config.js';

export function otherTeam(team) {
  return team === 'crimson' ? 'fjord' : 'crimson';
}

export function createMatch(seed = 1) {
  return {
    seed,
    totalEnds: MATCH.totalEnds,
    stonesPerTeam: MATCH.stonesPerTeam,
    endNumber: 1,
    scores: { crimson: 0, fjord: 0 },
    ends: [],
    hammer: MATCH.firstHammer,
    pendingHammer: MATCH.firstHammer,
    throwsInEnd: 0,
    stones: [],
    activeStoneId: null,
    endResult: null,
    matchComplete: false,
    winner: null,
    nextStoneId: 1,
  };
}

export function throwOrderFor(hammer) {
  const order = [];
  for (let i = 0; i < MATCH.stonesPerTeam * 2; i += 1) {
    order.push(i % 2 === 0 ? otherTeam(hammer) : hammer);
  }
  return order;
}

export function currentThrowTeam(match) {
  const order = throwOrderFor(match.hammer);
  return order[Math.min(match.throwsInEnd, order.length - 1)];
}

export function throwsRemaining(match, team) {
  const order = throwOrderFor(match.hammer);
  return order.slice(match.throwsInEnd).filter((t) => t === team).length;
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - RINK.centerX, stone.y - RINK.houseY);
}

export function stoneInHouse(stone) {
  return !stone.out && distanceToButton(stone) <= RINK.rings.twelve;
}

// Mark stones removed by hog line, back line or side boards; returns what left the sheet.
export function applyOutOfPlay(stones) {
  const removed = [];
  for (const stone of stones) {
    if (stone.out) continue;
    const r = RINK.stoneRadius;
    let reason = null;
    if (stone.x < RINK.left + r || stone.x > RINK.right - r) reason = 'side';
    else if (stone.y < RINK.backY) reason = 'back';
    else if (!stone.moving && stone.y > RINK.hogY) reason = 'hog';
    if (reason) {
      stone.out = true;
      stone.outReason = reason;
      stone.moving = false;
      stone.vx = 0;
      stone.vy = 0;
      removed.push({ stone, reason });
    }
  }
  return removed;
}

export function scoreHouse(stones) {
  const live = stones
    .filter((s) => !s.out && stoneInHouse(s))
    .map((s) => ({ stone: s, distance: distanceToButton(s) }))
    .sort((a, b) => a.distance - b.distance);
  const result = {
    crimson: 0,
    fjord: 0,
    blank: live.length === 0,
    winner: null,
    countingIds: [],
    ranking: live.map((entry) => ({ id: entry.stone.id, team: entry.stone.team, distance: entry.distance })),
  };
  if (live.length === 0) return result;
  const lead = live[0].stone.team;
  result.winner = lead;
  for (const entry of live) {
    if (entry.stone.team !== lead) break;
    result[lead] += 1;
    result.countingIds.push(entry.stone.id);
  }
  return result;
}

export function completeEnd(match) {
  const scored = scoreHouse(match.stones);
  const endNumber = match.endNumber;
  match.ends.push({ crimson: scored.crimson, fjord: scored.fjord });
  match.scores.crimson += scored.crimson;
  match.scores.fjord += scored.fjord;
  const nextHammer = scored.blank ? match.hammer : otherTeam(scored.winner);
  const decided = endNumber >= match.totalEnds && match.scores.crimson !== match.scores.fjord;
  match.matchComplete = decided;
  if (decided) {
    match.winner = match.scores.crimson > match.scores.fjord ? 'crimson' : 'fjord';
  }
  match.pendingHammer = nextHammer;
  match.endResult = {
    ...scored,
    endNumber,
    hammerNext: nextHammer,
    hammerBefore: match.hammer,
    scores: { ...match.scores },
    extraEnd: endNumber > match.totalEnds,
    matchComplete: decided,
    winner: match.winner,
    stones: match.stones.map((s) => ({ ...s })),
  };
  return match.endResult;
}

export function advanceToNextEnd(match) {
  if (match.matchComplete) return false;
  match.endNumber += 1;
  match.hammer = match.pendingHammer;
  match.throwsInEnd = 0;
  match.stones = [];
  match.activeStoneId = null;
  match.endResult = null;
  return true;
}

export function endLabel(match) {
  if (match.endNumber > match.totalEnds) return `END ${match.endNumber} / ${match.totalEnds} · EXTRA`;
  return `END ${match.endNumber} / ${match.totalEnds}`;
}
