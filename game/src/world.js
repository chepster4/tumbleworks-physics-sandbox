// world.js: the yard itself — what is built, what is falling, what the
// player is trying to do. Physics lives in physics.js; this file owns the
// rules of the game: build, spawn, erase, grab, goals and debris.

import { GOAL, GROUND, PART, SIM, VIEW } from './config.js';
import { makeBallParticle, makeConstraint, makeParticle, stepPhysics } from './physics.js';
import { makeSeededRandom, randomBetween } from './random.js';

/** A fresh, empty yard with a starter bridge frame already standing. */
export function createWorld(seed = 1) {
  const world = {
    width: VIEW.width,
    height: VIEW.height,
    floorTop: GROUND.top,
    chasmStart: GROUND.chasmStart,
    chasmEnd: GROUND.chasmEnd,
    particles: [],
    constraints: [],
    balls: [],
    debris: [],
    tool: 'beam',
    gravityMode: 'normal',
    paused: false,
    score: 0,
    best: 0,
    partsBuilt: 0,
    beamsBroken: 0,
    cartRolled: false,
    cartReached: false,
    ringScored: false,
    goalMessage: '',
    goalMessageUntil: 0,
    time: 0,
    random: makeSeededRandom(seed),
    brokenThisStep: [],
    dragStart: null,
    dragCurrent: null,
    grabbed: null,
    cart: null,
  };
  buildStarterFrame(world);
  return world;
}

/** Add a particle to the yard and hand it back. */
export function addParticle(world, particle) {
  world.particles.push(particle);
  return particle;
}

/** A pin stuck in the air where a beam end wants to be. */
export function addPin(world, x, y) {
  return addParticle(world, makeParticle(x, y, PART.jointRadius, 1));
}

/** Join two pins with a beam, rod or rope. */
export function addLink(world, a, b, kind) {
  if (world.constraints.filter((c) => !c.broken).length >= PART.maxBeams) return null;
  const link = makeConstraint(a, b, kind);
  world.constraints.push(link);
  world.partsBuilt += 1;
  return link;
}

/** The nearest pin to a point, when one is close enough to grab onto. */
export function nearestPin(world, x, y, reach = 26) {
  let best = null;
  let bestDistance = reach;
  for (const p of world.particles) {
    if (p.kind !== 'pin') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  return best;
}

/** The nearest live link to a point, for the eraser. */
export function nearestLink(world, x, y, reach = 18) {
  let best = null;
  let bestDistance = reach;
  for (const c of world.constraints) {
    if (c.broken) continue;
    const d = distanceToSegment(x, y, c.a.x, c.a.y, c.b.x, c.b.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = c;
    }
  }
  return best;
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy || 0.0001;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Lay a beam from `from` to `to`, snapping its ends onto nearby pins so
 * separate beams join into one structure instead of floating past it.
 */
export function placeBeam(world, fromX, fromY, toX, toY, kind = 'beam') {
  const a = nearestPin(world, fromX, fromY) ?? addPin(world, fromX, fromY);
  const b = nearestPin(world, toX, toY) ?? addPin(world, toX, toY);
  if (a === b) return null;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < 24 || length > 340) return null;
  return addLink(world, a, b, kind);
}

/** Drop a ball (or a heavy wrecker) into the yard at a point. */
export function spawnBall(world, x, y, heavy = false) {
  if (world.balls.length >= PART.maxParts) return null;
  const radius = heavy ? PART.heavyRadius : PART.ballRadius;
  const mass = heavy ? PART.heavyMass : PART.ballMass;
  const ball = makeBallParticle(x, y, radius, mass);
  ball.heavy = heavy;
  world.particles.push(ball);
  world.balls.push(ball);
  return ball;
}

/** Remove a link, a ball, or a loose pin under the cursor. */
export function eraseAt(world, x, y) {
  const link = nearestLink(world, x, y);
  if (link) {
    link.broken = true;
    world.brokenThisStep.push(link);
    burstDebris(world, (link.a.x + link.b.x) / 2, (link.a.y + link.b.y) / 2, 6, '#c98f4e');
    return true;
  }
  for (const ball of world.balls) {
    if (Math.hypot(ball.x - x, ball.y - y) < ball.radius + 6) {
      ball.dead = true;
      burstDebris(world, ball.x, ball.y, 8, ball.heavy ? '#5b6470' : '#e8b34b');
      return true;
    }
  }
  const pin = nearestPin(world, x, y);
  if (pin) {
    for (const c of world.constraints) {
      if ((c.a === pin || c.b === pin) && !c.broken) {
        c.broken = true;
        world.brokenThisStep.push(c);
      }
    }
    pin.dead = true;
    return true;
  }
  return false;
}

/** Spray wooden chips and dust where something just snapped. */
export function burstDebris(world, x, y, count, color) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const speed = randomBetween(world.random, 40, 260);
    world.debris.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 80,
      life: randomBetween(world.random, 1.2, 2.4),
      maxLife: 2.4,
      size: randomBetween(world.random, 2, 6),
      color,
      spin: randomBetween(world.random, -6, 6),
      angle: world.random() * Math.PI,
    });
  }
}

/** Let the cart roll: a heavy ball with a flag, pushed toward the chasm. */
export function rollCart(world, startX = 180) {
  if (world.cartRolled || world.cartReached) return;
  const cart = spawnBall(world, startX, GROUND.top - PART.heavyRadius - 4, true);
  if (!cart) return;
  cart.isCart = true;
  cart.px = cart.x - 480 * SIM.step; // a running start toward the gap
  world.cart = cart;
  world.cartRolled = true;
}

/** Switch gravity: normal, then moon, then none, then back to normal. */
export function cycleGravity(world) {
  world.gravityMode = world.gravityMode === 'normal' ? 'moon' : world.gravityMode === 'moon' ? 'none' : 'normal';
}

/** Clear every player-built part and ball, keep the starter frame. */
export function clearPlayerParts(world) {
  world.particles = world.particles.filter((p) => p.starter);
  world.constraints = world.constraints.filter((c) => c.starter);
  world.balls = [];
  world.debris = [];
  world.cart = null;
  world.cartRolled = false;
  world.cartReached = false;
  world.ringScored = false;
  world.partsBuilt = 0;
  world.beamsBroken = 0;
}

/** Root a pin in place: fixed means the solver never moves it, which needs
 * both the flag (so integration skips it) and zero inverse mass (so the
 * constraint solver and collisions skip it too). Setting one without the
 * other lets the pin drift, and the beams hanging off it snap. */
export function rootPin(pin) {
  pin.fixed = true;
  pin.invMass = 0;
  return pin;
}

/**
 * A modest starter frame: a little teepee of beams on the far left cliff,
 * out of the cart's lane. It shows the yard is buildable from the first
 * second, and nothing in it stands where the cart has to roll: an earlier
 * version was an A-frame over the chasm, and its legs blocked the cart
 * like a wall.
 */
function buildStarterFrame(world) {
  const footL = addPin(world, 60, GROUND.top);
  footL.starter = true;
  const footR = addPin(world, 130, GROUND.top);
  footR.starter = true;
  const apex = addPin(world, 95, 520);
  apex.starter = true;
  for (const link of [
    addLink(world, footL, apex, 'beam'),
    addLink(world, apex, footR, 'beam'),
    addLink(world, footL, footR, 'beam'),
  ]) {
    if (link) link.starter = true;
  }
}

/** Score a goal and flash its message on the screen. */
function awardGoal(world, points, message) {
  world.score += points;
  world.best = Math.max(world.best, world.score);
  world.goalMessage = message;
  world.goalMessageUntil = world.time + 2.5;
}

/** One tick of the game: step the physics, then judge the goals. */
export function stepWorld(world, step = SIM.step) {
  if (world.paused) return;
  world.time += step;
  world.brokenThisStep = [];
  stepPhysics(world, step);
  for (const link of world.brokenThisStep) {
    world.beamsBroken += 1;
    burstDebris(world, (link.a.x + link.b.x) / 2, (link.a.y + link.b.y) / 2, 10, '#c98f4e');
  }
  // Sweep away the dead and the fallen: balls that sank into the chasm.
  world.particles = world.particles.filter((p) => !p.dead && p.y < 760);
  world.balls = world.balls.filter((b) => !b.dead && b.y < 760);
  world.constraints = world.constraints.filter((c) => !c.broken);
  for (const d of world.debris) {
    d.life -= step;
    d.x += d.vx * step;
    d.y += d.vy * step;
    d.vy += 900 * step;
    d.angle += d.spin * step;
  }
  world.debris = world.debris.filter((d) => d.life > 0);
  // The ring: a heavy ball passing through it scores, once per clear.
  if (!world.ringScored) {
    for (const ball of world.balls) {
      if (ball.heavy && Math.hypot(ball.x - GOAL.ringX, ball.y - GOAL.ringY) < GOAL.ringRadius) {
        world.ringScored = true;
        awardGoal(world, GOAL.ringPoints, `RING! +${GOAL.ringPoints} — nice shot`);
        burstDebris(world, GOAL.ringX, GOAL.ringY, 24, '#ffd34d');
      }
    }
  }
  // The cart: reaching the flag across the chasm wins the round's big points.
  if (world.cart && !world.cartReached && world.cart.x > GOAL.flagX - 30 && world.cart.y < GROUND.top + 4) {
    world.cartReached = true;
    awardGoal(world, GOAL.cartPoints, `CART ACROSS! +${GOAL.cartPoints} — the bridge held!`);
    burstDebris(world, GOAL.flagX, GROUND.top - 60, 30, '#ffd34d');
  }
}

/** Reset the yard to its starter frame, keeping the best score. */
export function resetWorld(world) {
  const best = world.best;
  const fresh = createWorld(1);
  Object.assign(world, fresh, { best });
}
