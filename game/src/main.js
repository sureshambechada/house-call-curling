// Boot, fixed-step loop, view scaling and mode switch between live play and the deterministic screenshot states.

import { VIEW, SIM, AI } from './config.js';
import { createGame, updateGame } from './state.js';
import { createInput } from './input.js';
import { drawArena, drawSheet } from './render-sheet.js';
import { drawStones } from './render-stones.js';
import { drawHud, drawShotGuides } from './render-hud.js';
import { createAudio } from './audio.js';
import { createShotMode } from './screenshot-modes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = params.get('seed');
const SHOT_NAMES = ['cover', 'aim', 'end', 'final'];
const isShotMode = Boolean(shotParam && SHOT_NAMES.includes(shotParam));

const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
canvas.width = Math.round(VIEW.width * dpr);
canvas.height = Math.round(VIEW.height * dpr);

const audio = createAudio();
let muted = false;
let difficulty = params.get('difficulty') || AI.difficulty;
if (!AI.presets[difficulty]) difficulty = AI.difficulty;
let game = null;
let accumulator = 0;
let lastFrame = performance.now();
const loopStart = lastFrame;
const SHOT_MODE_TIME = 1.25;

function nextSeed(base) {
  return ((Number(base) || 0) + 1) % 1000000;
}

function soundEvents() {
  if (!game || game.events.length === 0) return;
  const events = game.events.splice(0, game.events.length);
  for (const event of events) {
    if (event.type === 'release') audio.release(event.team);
    else if (event.type === 'clack') audio.clack(event.strength);
    else if (event.type === 'out') audio.out();
    else if (event.type === 'end') audio.endBell(event.matchComplete);
    else if (event.type === 'win') audio.win();
  }
}

function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  if (game) {
    game.muted = muted;
    updateStatus(`Sound ${muted ? 'muted' : 'on'}`);
  }
}

const input = createInput(canvas, { toggleMute });

function updateStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startNewGame(seed, options = {}) {
  game = createGame(seed, { difficulty, ...options });
  game.muted = muted;
  input.bindGame(game);
  accumulator = 0;
  updateStatus(
    'House Call curling. You are Crimson. Move the mouse to aim, drag down for weight, A or D for curl, Space to throw, hold Space to sweep.',
  );
}

if (isShotMode) {
  game = createShotMode(shotParam, seedParam);
  game.muted = false;
  input.bindGame(game);
  updateStatus(`House Call showcase mode: ${shotParam}.`);
} else {
  const initialSeed = seedParam !== null && Number.isFinite(Number(seedParam))
    ? Number(seedParam)
    : (Math.floor(Date.now() / 1000) % 1000000);
  startNewGame(initialSeed);
  audio.setMuted(muted);
}

window.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
window.addEventListener('keydown', () => audio.unlock(), { capture: true });

function render(time) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawArena(ctx);
  drawSheet(ctx, game);
  if (game.phase === 'aiming' || game.phase === 'ai-aim') {
    drawShotGuides(ctx, game, time);
  }
  drawStones(ctx, game, time);
  drawHud(ctx, game, time);
}

let hasRendered = false;

function frame(now) {
  const rawDt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  const elapsed = (now - loopStart) / 1000;

  if (isShotMode) {
    render(SHOT_MODE_TIME);
  } else {
    if (game.restartQueued) {
      startNewGame(nextSeed(game.seed));
    }
    input.update(rawDt, game);
    accumulator += rawDt;
    let steps = 0;
    while (accumulator >= SIM.step && steps < 10) {
      updateGame(game, SIM.step);
      soundEvents();
      accumulator -= SIM.step;
      steps += 1;
      if (game.restartQueued) break;
    }
    if (game.restartQueued) {
      startNewGame(nextSeed(game.seed));
    }
    audio.sweep(game.sweeping && game.sweepPower > 0.04, game.sweepPower);
    render(elapsed);
  }

  if (!hasRendered) {
    hasRendered = true;
    document.documentElement.dataset.ready = '1';
    window.__houseCall.ready = true;
  }
  window.requestAnimationFrame(frame);
}

window.__houseCall = {
  ready: false,
  version: '1.0.0',
  shot: isShotMode ? shotParam : null,
  getGame: () => game,
  restart: () => {
    if (isShotMode) return false;
    startNewGame(nextSeed(game.seed));
    return true;
  },
};

window.requestAnimationFrame(frame);
