// main.js: boot the yard. In a browser it runs the live game; with
// ?shot=<name> it stages one screenshot scene instead, so the shot is a
// real frame of the real game, stepped forward by its own rules.

import { VIEW } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { attachInput } from './input.js';
import { drawWorld, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

const world = createWorld(seed);
let screen = SCREEN_TITLE;

if (shotName) {
  // A staged shot: build the scene, draw it once, and stop. The frame the
  // screenshot takes is exactly this draw.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  drawWorld(ctx, world, screen);
} else {
  attachInput(canvas, world, {
    onAction: () => {
      if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
    },
  });
  let last = performance.now();
  let accumulator = 0;
  const STEP_MS = 1000 / 60;
  function frame(now) {
    accumulator += Math.min(100, now - last);
    last = now;
    while (accumulator >= STEP_MS) {
      stepWorld(world, STEP_MS / 1000);
      accumulator -= STEP_MS;
    }
    drawWorld(ctx, world, screen);
    status.textContent = `Score ${world.score}. ${world.partsBuilt} parts built, ${world.beamsBroken} beams broken. Gravity ${world.gravityMode}.`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
