// shots.js: the staged scenes behind ?shot=cover|build|goal|chaos. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps — a scripted player builds, drops and rolls — so the frame is what
// a short game really looks like, and the same seed always gives the same
// frame. Nothing here is drawn by hand: every pixel comes from the game.

import { GOAL, GROUND, SIM } from './config.js';
import { nearestPin, placeBeam, rollCart, rootPin, spawnBall, stepWorld } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Step the world forward `seconds` of game time, in fixed slices. */
function playForward(world, seconds) {
  const steps = Math.round(seconds / SIM.step);
  for (let i = 0; i < steps; i += 1) stepWorld(world, SIM.step);
}

/**
 * Root a pin in place: the nearest pin to a point becomes fixed, so a
 * bridge lip or a tower foot stays put while the rest of the structure
 * takes the load — and snaps — around it.
 */
function anchorPin(world, x, y) {
  const pin = nearestPin(world, x, y, 40);
  if (pin) rootPin(pin);
  return pin;
}

/**
 * Build a bridge across the chasm: a flat deck the cart rolls along, with
 * its truss hung UNDER the deck, in the chasm, instead of over it. A truss
 * above the deck would stand in the cart's lane — every post and diagonal
 * rising from a deck pin crosses the path the cart rolls — so the
 * structure hangs below, where the cart never goes.
 */
function buildBridge(world) {
  const deckY = GROUND.top - 6;
  // The lips sit ON the ground, so the first and last deck beams slope
  // gently up from the cliff: a deck that starts six pixels in the air
  // presents its end to the cart like a wall, and the cart bounces off
  // it instead of rolling up onto the bridge.
  const lipL = { x: GROUND.chasmStart - 14, y: GROUND.top };
  const lipR = { x: GROUND.chasmEnd + 14, y: GROUND.top };
  const d1 = { x: 610, y: deckY };
  const d2 = { x: 670, y: deckY };
  const d3 = { x: 730, y: deckY };
  // The under-slung truss, hanging in the chasm below the deck.
  const u1 = { x: 610, y: deckY + 68 };
  const u2 = { x: 670, y: deckY + 78 };
  const u3 = { x: 730, y: deckY + 68 };
  // The deck, in short spans so no single beam has far to sag.
  placeBeam(world, lipL.x, lipL.y, d1.x, d1.y, 'beam');
  placeBeam(world, d1.x, d1.y, d2.x, d2.y, 'beam');
  placeBeam(world, d2.x, d2.y, d3.x, d3.y, 'beam');
  placeBeam(world, d3.x, d3.y, lipR.x, lipR.y, 'beam');
  // Hangers: each deck pin hangs from the truss below it.
  placeBeam(world, d1.x, d1.y, u1.x, u1.y, 'beam');
  placeBeam(world, d2.x, d2.y, u2.x, u2.y, 'beam');
  placeBeam(world, d3.x, d3.y, u3.x, u3.y, 'beam');
  // Diagonals: the triangles that keep the deck from racking sideways.
  placeBeam(world, u1.x, u1.y, d2.x, d2.y, 'beam');
  placeBeam(world, u2.x, u2.y, d1.x, d1.y, 'beam');
  placeBeam(world, u2.x, u2.y, d3.x, d3.y, 'beam');
  placeBeam(world, u3.x, u3.y, d2.x, d2.y, 'beam');
  // The bottom chord, and the braces back to the lips.
  placeBeam(world, u1.x, u1.y, u2.x, u2.y, 'rod');
  placeBeam(world, u2.x, u2.y, u3.x, u3.y, 'rod');
  placeBeam(world, lipL.x, lipL.y, u1.x, u1.y, 'beam');
  placeBeam(world, lipR.x, lipR.y, u3.x, u3.y, 'beam');
  // Root both lips: without anchors the whole deck would sag into the
  // chasm under its own weight before the cart ever reached it.
  anchorPin(world, lipL.x, lipL.y);
  anchorPin(world, lipR.x, lipR.y);
}

/** A tall, slightly leaning tower of beams on the left cliff. */
function buildTower(world, lean = 0) {
  const baseX = 300 + lean;
  const baseY = GROUND.top;
  const levels = 4;
  let left = { x: baseX - 55, y: baseY };
  let right = { x: baseX + 55, y: baseY };
  for (let level = 0; level < levels; level += 1) {
    const y = baseY - (level + 1) * 62;
    const sway = lean * (level + 1) * 0.12;
    const nextLeft = { x: baseX - 45 + sway, y };
    const nextRight = { x: baseX + 45 + sway, y };
    placeBeam(world, left.x, left.y, nextLeft.x, nextLeft.y, 'beam');
    placeBeam(world, right.x, right.y, nextRight.x, nextRight.y, 'beam');
    placeBeam(world, nextLeft.x, nextLeft.y, nextRight.x, nextRight.y, 'beam');
    placeBeam(world, left.x, left.y, nextRight.x, nextRight.y, 'beam');
    placeBeam(world, right.x, right.y, nextLeft.x, nextLeft.y, 'beam');
    left = nextLeft;
    right = nextRight;
  }
  // Root the tower's feet, now that the pins exist: a tower that tips
  // over whole never snaps, and a collapse with no broken beams is just
  // a fall.
  anchorPin(world, baseX - 55, baseY);
  anchorPin(world, baseX + 55, baseY);
  return { topX: (left.x + right.x) / 2, topY: left.y };
}

/**
 * Drop a wrecker from above so it is mid-flight when the frame is taken.
 * `speed` is its starting downward speed in pixels per second: a wrecker
 * dropped with a running start hits hard enough to snap beams.
 */
function dropWrecker(world, x, y, delaySeconds, speed = 0) {
  const steps = Math.round(delaySeconds / SIM.step);
  for (let i = 0; i < steps; i += 1) stepWorld(world, SIM.step);
  const ball = spawnBall(world, x, y, true);
  if (ball) ball.py = ball.y - speed * SIM.step;
  return ball;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the cover: the yard at its most complete.
 */
export function stageShot(name, world) {
  if (name === 'build') {
    // Half a bridge, a ghost beam being dragged into place, a ball waiting.
    buildBridge(world);
    world.tool = 'beam';
    world.dragStart = { x: 700, y: 470 };
    world.dragCurrent = { x: 820, y: 520 };
    spawnBall(world, 250, 300, false);
    playForward(world, 1.2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // The cart has just rolled across the bridge to the flag; gold bursts.
    buildBridge(world);
    rollCart(world);
    playForward(world, 5.2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'chaos') {
    // A leaning tower, wreckers dropped on its crown: beams snapping,
    // pins flying, debris everywhere. The second wrecker comes down just
    // after the first, so the frame catches fresh breakage, not settled dust.
    const top = buildTower(world, 46);
    dropWrecker(world, top.topX + 10, 60, 0.4, 1400);
    playForward(world, 0.8);
    dropWrecker(world, top.topX - 50, 80, 0, 1200);
    playForward(world, 0.8);
    return { screen: SCREEN_PLAY };
  }
  // Cover: everything at once. A tower mid-collapse on the left, a bridge
  // across the chasm with the cart rolling over it, a wrecker falling
  // through the ring, and the toolbar along the bottom.
  const top = buildTower(world, 46);
  buildBridge(world);
  dropWrecker(world, GOAL.ringX, 120, 0.2);
  // The cart starts past the tower, on the run-up to the bridge, so it
  // rolls onto the deck instead of into the tower's feet.
  rollCart(world, 470);
  playForward(world, 1.9);
  // The second wrecker comes down on the tower's crown with a running
  // start, so the frame catches beams snapping, not just a tower standing.
  dropWrecker(world, top.topX + 10, 60, 0, 1400);
  playForward(world, 1.1);
  return { screen: SCREEN_PLAY };
}

export { SCREEN_TITLE };
