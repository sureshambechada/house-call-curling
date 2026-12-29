// Mouse and keyboard controls: move to aim, drag down for weight, A/D for curl, Space/click to throw,
// hold Space or right mouse to sweep, plus HUD button hit-testing and restart/mute shortcuts.

import { VIEW, SHOT, RINK } from './config.js';
import {
  setAim,
  nudgeAim,
  setWeight,
  nudgeWeight,
  setSpin,
  requestThrow,
  requestAdvance,
  requestRestart,
  setSweep,
} from './state.js';
import { UI } from './render-hud.js';

function insideRect(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// Pointer aim only applies over the ice sheet, never across the HUD panels.
function overSheet(p) {
  return p.x >= RINK.left - 12 && p.x <= RINK.right + 12 && p.y >= RINK.top - 6 && p.y <= RINK.bottom + 2;
}

export function createInput(canvas, actions = {}) {
  const keys = new Set();
  let game = null;
  let leftDown = false;
  let rightDown = false;
  let dragStartY = 0;
  let dragStartWeight = SHOT.startWeight;
  let dragMoved = 0;
  const pointer = { x: 640, y: 360, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: pointer.x, y: pointer.y };
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  function updatePointer(event) {
    const p = toLogical(event);
    pointer.x = p.x;
    pointer.y = p.y;
  }

  function onPointerMove(event) {
    updatePointer(event);
    if (!game) return;
    if (leftDown && game.phase === 'aiming') {
      dragMoved = Math.max(dragMoved, Math.abs(pointer.y - dragStartY));
      const span = SHOT.weightMax - SHOT.weightMin;
      setWeight(game, dragStartWeight + ((pointer.y - dragStartY) / SHOT.dragPixelsForFull) * span);
      setAim(game, pointer.x);
    } else if (game.phase === 'aiming' && pointer.inside && overSheet(pointer)) {
      setAim(game, pointer.x);
    }
  }

  function onPointerDown(event) {
    updatePointer(event);
    if (!game) return;
    if (event.button === 2) {
      rightDown = true;
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;
    event.preventDefault();

    if (insideRect(UI.muteButton, pointer.x, pointer.y)) {
      actions.toggleMute?.();
      return;
    }

    if (game.phase === 'aiming') {
      if (insideRect(UI.weightBar, pointer.x, pointer.y)) {
        const t = (pointer.x - UI.weightBar.x) / UI.weightBar.w;
        setWeight(game, SHOT.weightMin + t * (SHOT.weightMax - SHOT.weightMin));
        return;
      }
      if (insideRect(UI.curlIn, pointer.x, pointer.y)) {
        setSpin(game, 1);
        return;
      }
      if (insideRect(UI.curlOut, pointer.x, pointer.y)) {
        setSpin(game, -1);
        return;
      }
      if (!overSheet(pointer)) return;
      leftDown = true;
      dragStartY = pointer.y;
      dragStartWeight = game.weight;
      dragMoved = 0;
      game.dragActive = true;
      setAim(game, pointer.x);
      return;
    }

    if (game.phase === 'end-complete') {
      requestAdvance(game);
      return;
    }
    if (game.phase === 'match-complete') {
      if (insideRect(UI.finalButton, pointer.x, pointer.y)) requestAdvance(game);
      else requestAdvance(game);
      return;
    }
    if (game.phase === 'sliding' && game.teamToThrow === 'crimson') {
      leftDown = true;
    }
  }

  function onPointerUp(event) {
    if (event.button === 2) {
      rightDown = false;
      return;
    }
    if (event.button !== 0) return;
    const wasDown = leftDown;
    leftDown = false;
    if (!game) return;
    if (game.dragActive) game.dragActive = false;
    if (wasDown && game.phase === 'aiming' && dragMoved < 7) {
      requestThrow(game);
    }
  }

  function onPointerEnter() {
    pointer.inside = true;
  }

  function onPointerLeave() {
    pointer.inside = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onKeyDown(event) {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
      event.preventDefault();
    }
    keys.add(event.code);
    if (!game || event.repeat) return;

    if (event.code === 'KeyM') {
      actions.toggleMute?.();
      return;
    }
    if (event.code === 'KeyR') {
      requestRestart(game);
      return;
    }
    if (game.phase === 'aiming') {
      if (event.code === 'Space' || event.code === 'Enter') requestThrow(game);
      else if (event.code === 'KeyD') setSpin(game, 1);
      else if (event.code === 'KeyA') setSpin(game, -1);
      return;
    }
    if (game.phase === 'end-complete' || game.phase === 'match-complete') {
      if (event.code === 'Space' || event.code === 'Enter') requestAdvance(game);
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onBlur() {
    keys.clear();
    leftDown = false;
    rightDown = false;
    if (game) {
      game.dragActive = false;
      setSweep(game, false);
    }
  }

  canvas.addEventListener('pointerenter', onPointerEnter);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    bindGame(nextGame) {
      game = nextGame;
      leftDown = false;
      rightDown = false;
      keys.clear();
      if (game && !game.shotMode) {
        game.dragActive = false;
        game.sweepHeld = false;
      }
    },
    update(dt, currentGame) {
      if (!currentGame) return;
      if (currentGame.phase === 'aiming') {
        if (keys.has('ArrowLeft')) nudgeAim(currentGame, -SHOT.aimSpeed * dt);
        if (keys.has('ArrowRight')) nudgeAim(currentGame, SHOT.aimSpeed * dt);
        if (keys.has('ArrowUp')) nudgeWeight(currentGame, SHOT.weightKeySpeed * dt);
        if (keys.has('ArrowDown')) nudgeWeight(currentGame, -SHOT.weightKeySpeed * dt);
      }
      const sweeping = keys.has('Space') || rightDown;
      setSweep(currentGame, sweeping);
    },
    reset() {
      keys.clear();
      leftDown = false;
      rightDown = false;
      pointer.inside = false;
    },
    getPointer() {
      return pointer;
    },
  };
}
