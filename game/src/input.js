// input.js: mouse and keyboard, translated into yard actions. The canvas
// scales to the window, so every pointer position is mapped back into the
// yard's own 1280x720 coordinates before anything uses it.

import { TOOL_KEY, VIEW } from './config.js';
import { clearPlayerParts, cycleGravity, eraseAt, nearestPin, placeBeam, rollCart, spawnBall } from './world.js';
import { toolbarHit } from './render.js';

/** Map a pointer event on the canvas back into yard coordinates. */
export function pointerToYard(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

function rollButtonHit(x, y) {
  return x >= 1080 && x <= 1180 && y >= 648 && y <= 704;
}

/** Wire the canvas and the keyboard up to a world. Returns nothing. */
export function attachInput(canvas, world, hooks = {}) {
  const onPointerDown = (event) => {
    const { x, y } = pointerToYard(canvas, event);
    const tool = toolbarHit(x, y);
    if (tool) {
      world.tool = tool;
      return;
    }
    if (rollButtonHit(x, y)) {
      rollCart(world);
      return;
    }
    if (world.tool === 'ball') spawnBall(world, x, y, false);
    else if (world.tool === 'heavy') spawnBall(world, x, y, true);
    else if (world.tool === 'erase') eraseAt(world, x, y);
    else if (world.tool === 'grab') {
      const pin = nearestPin(world, x, y, 60);
      if (pin && !pin.fixed) world.grabbed = pin;
    } else {
      // Beam, rod and rope all start from a drag.
      world.dragStart = { x, y };
      world.dragCurrent = { x, y };
    }
    if (hooks.onAction) hooks.onAction();
  };

  const onPointerMove = (event) => {
    const { x, y } = pointerToYard(canvas, event);
    if (world.dragStart) world.dragCurrent = { x, y };
    if (world.grabbed) {
      world.grabbed.x = x;
      world.grabbed.y = y;
      world.grabbed.px = x;
      world.grabbed.py = y;
    }
  };

  const onPointerUp = (event) => {
    const { x, y } = pointerToYard(canvas, event);
    if (world.dragStart) {
      const kind = world.tool === 'rod' ? 'rod' : world.tool === 'rope' ? 'rope' : 'beam';
      placeBeam(world, world.dragStart.x, world.dragStart.y, x, y, kind);
      world.dragStart = null;
      world.dragCurrent = null;
    }
    world.grabbed = null;
  };

  const onKeyDown = (event) => {
    if (event.key === ' ') {
      event.preventDefault();
      rollCart(world);
      return;
    }
    if (event.key === 'g' || event.key === 'G') cycleGravity(world);
    if (event.key === 'p' || event.key === 'P') world.paused = !world.paused;
    if (event.key === 'c' || event.key === 'C') clearPlayerParts(world);
    for (const [tool, key] of Object.entries(TOOL_KEY)) {
      if (event.key === key) world.tool = tool;
    }
    if (hooks.onAction) hooks.onAction();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
}
