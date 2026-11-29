// physics.js: the yard's bones. Verlet particles joined by distance
// constraints, stepped forward in fixed slices. A beam is two pins and a
// promise: hold the distance, or snap and become debris.

import { BREAK, GRAVITY, SIM } from './config.js';

/** A point with a memory: where it is, where it was, how heavy it is. */
export function makeParticle(x, y, radius, mass, fixed = false) {
  return { x, y, px: x, py: y, radius, mass, invMass: fixed ? 0 : 1 / mass, fixed, kind: 'pin' };
}

/** A free ball: one particle that rolls, bounces and knocks things over. */
export function makeBallParticle(x, y, radius, mass) {
  const ball = makeParticle(x, y, radius, mass);
  ball.kind = 'ball';
  return ball;
}

/** A link between two particles that tries to keep its rest length. */
export function makeConstraint(a, b, kind) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  const strain = kind === 'rod' ? BREAK.rodStrain : kind === 'rope' ? BREAK.ropeStrain : BREAK.beamStrain;
  return { a, b, kind, rest, maxStrain: strain, broken: false };
}

/** How far a constraint is stretched past its rest length, as a share. */
export function constraintStrain(constraint) {
  const dx = constraint.b.x - constraint.a.x;
  const dy = constraint.b.y - constraint.a.y;
  const length = Math.hypot(dx, dy);
  return length / constraint.rest - 1;
}

/**
 * Pull two particles back toward their rest distance, splitting the
 * correction by how heavy each one is. Returns the strain it measured.
 */
export function satisfyConstraint(constraint) {
  const { a, b } = constraint;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 0.0001;
  const strain = length / constraint.rest - 1;
  const totalInverse = a.invMass + b.invMass;
  if (totalInverse === 0) return strain;
  // Ropes only pull when taut: they never push two pins apart.
  if (constraint.kind === 'rope' && strain <= 0) return strain;
  const correction = (length - constraint.rest) / length / totalInverse;
  const offsetX = dx * correction;
  const offsetY = dy * correction;
  a.x += offsetX * a.invMass;
  a.y += offsetY * a.invMass;
  b.x -= offsetX * b.invMass;
  b.y -= offsetY * b.invMass;
  return strain;
}

/** Move every particle by its velocity, then pull it down by gravity. */
export function integrateParticles(particles, gravity, step) {
  for (const p of particles) {
    if (p.fixed) continue;
    const vx = (p.x - p.px) * SIM.airDrag;
    const vy = (p.y - p.py) * SIM.airDrag;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + gravity * step * step;
  }
}

/** Keep a particle inside the yard and on the floor, with a bounce. */
export function collideWithBounds(p, floorTop, chasmStart, chasmEnd, width) {
  if (p.fixed) return; // a rooted pin never moves, for any reason
  if (p.x < p.radius) p.x = p.radius;
  if (p.x > width - p.radius) p.x = width - p.radius;
  if (p.y < p.radius) p.y = p.radius;
  // Once a particle's centre drops below the cliff tops WHILE it is over
  // the chasm, it is inside the pit: the cliff faces hold it there, so it
  // can never pop back up onto a cliff it did not climb. A particle on
  // solid ground that merely sinks a hair below the cliff top is NOT in
  // the pit — clamping its x would drag it sideways across the yard.
  const overChasm = p.x > chasmStart && p.x < chasmEnd;
  if (p.y > floorTop && overChasm) {
    if (p.x < chasmStart + p.radius) p.x = chasmStart + p.radius;
    if (p.x > chasmEnd - p.radius) p.x = chasmEnd - p.radius;
  }
  const floor = overChasm ? 700 : floorTop;
  if (p.y + p.radius > floor) {
    p.y = floor - p.radius;
    // Bounce: flip the vertical speed, keep a share of it.
    const vy = p.y - p.py;
    p.py = p.y + vy * SIM.bounce;
    const vx = p.x - p.px;
    p.px = p.x - vx * SIM.friction;
  }
}

/**
 * After a positional push, take the velocity the push created back out of
 * the particle: a ball that is shoved out of a beam should keep rolling
 * along it, not bounce off it. `nx, ny` is the push direction. `kept` is
 * how much of the inbound speed survives as a bounce: 1 keeps the slide
 * and drops the bounce, so a ball rolls up and over a beam's tip instead
 * of ricocheting off it like a wall.
 */
function removeInboundVelocity(p, nx, ny, kept = 1) {
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const into = vx * nx + vy * ny;
  if (into >= 0) return;
  p.px = p.x - (vx - kept * into * nx);
  p.py = p.y - (vy - kept * into * ny);
}

/** Push a ball out of a pin it overlaps, so a wrecker can shove a joint. */
export function collideBallPin(ball, pin) {
  const dx = ball.x - pin.x;
  const dy = ball.y - pin.y;
  const distance = Math.hypot(dx, dy);
  const overlap = ball.radius + pin.radius - distance;
  if (overlap <= 0 || distance === 0) return;
  const totalInverse = ball.invMass + pin.invMass;
  if (totalInverse === 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const push = overlap / totalInverse;
  ball.x += nx * push * ball.invMass;
  ball.y += ny * push * ball.invMass;
  pin.x -= nx * push * pin.invMass;
  pin.y -= ny * push * pin.invMass;
  removeInboundVelocity(ball, nx, ny);
  // A hard hit knocks the joint flying: the pin picks up a share of the
  // ball's speed, so a fast wrecker really snaps the beams hanging off
  // that joint instead of just leaning on it. A soft touch — a cart
  // rolling past a deck pin — stays a nudge: only a fast impact transfers.
  const bvx = ball.x - ball.px;
  const bvy = ball.y - ball.py;
  const pvx = pin.x - pin.px;
  const pvy = pin.y - pin.py;
  const closingSpeed = Math.hypot(bvx - pvx, bvy - pvy) / SIM.step;
  if (closingSpeed > 450) {
    pin.px = pin.x - bvx * 0.6;
    pin.py = pin.y - bvy * 0.6;
    ball.px = ball.x - bvx * 0.7;
    ball.py = ball.y - bvy * 0.7;
  }
}

/**
 * Push a ball out of a beam it overlaps, so a cart can roll along a deck
 * and a wrecker can smash into a wall of beams instead of falling through
 * it. The beam itself is held by its constraints, so only the ball moves.
 */
export function collideBallBeam(ball, link) {
  const halfWidth = link.kind === 'rod' ? 4 : link.kind === 'rope' ? 2 : 6;
  const dx = link.b.x - link.a.x;
  const dy = link.b.y - link.a.y;
  const lengthSq = dx * dx + dy * dy || 0.0001;
  const t = Math.max(0, Math.min(1, ((ball.x - link.a.x) * dx + (ball.y - link.a.y) * dy) / lengthSq));
  const closestX = link.a.x + t * dx;
  const closestY = link.a.y + t * dy;
  const ox = ball.x - closestX;
  const oy = ball.y - closestY;
  const distance = Math.hypot(ox, oy);
  const overlap = ball.radius + halfWidth - distance;
  if (overlap <= 0 || distance === 0) return;
  const nx = ox / distance;
  const ny = oy / distance;
  // The push is shared by mass, like a real impact on a beam: the ball
  // moves a little, and the beam's two pins take the rest — so a wrecker
  // landing on a beam bends the beam instead of bouncing off it, and a
  // cart rolling along a deck flexes the deck under it. A beam whose
  // pins are rooted does not move, and the ball takes the whole push.
  const pinInverse = (1 - t) * link.a.invMass + t * link.b.invMass;
  const totalInverse = ball.invMass + pinInverse;
  if (totalInverse === 0) return;
  const ballPush = (overlap / totalInverse) * ball.invMass;
  const pinPush = (overlap / totalInverse) * pinInverse;
  ball.x += nx * ballPush;
  ball.y += ny * ballPush;
  link.a.x -= nx * pinPush * (1 - t) * (link.a.invMass / (pinInverse || 1));
  link.a.y -= ny * pinPush * (1 - t) * (link.a.invMass / (pinInverse || 1));
  link.b.x -= nx * pinPush * t * (link.b.invMass / (pinInverse || 1));
  link.b.y -= ny * pinPush * t * (link.b.invMass / (pinInverse || 1));
  removeInboundVelocity(ball, nx, ny);
  // A hard hit knocks the beam's pins flying, as with a joint: only a
  // fast impact transfers speed, so a cart rolling along a deck stays a
  // gentle flex instead of a demolition.
  const bvx = ball.x - ball.px;
  const bvy = ball.y - ball.py;
  const closingSpeed = Math.hypot(bvx, bvy) / SIM.step;
  if (closingSpeed > 450) {
    for (const [pin, weight] of [[link.a, 1 - t], [link.b, t]]) {
      if (pin.invMass === 0 || weight === 0) continue;
      pin.px = pin.x - bvx * 0.6 * weight;
      pin.py = pin.y - bvy * 0.6 * weight;
    }
    ball.px = ball.x - bvx * 0.7;
    ball.py = ball.y - bvy * 0.7;
  }
}

/** Push two overlapping balls apart so they cannot sink into each other. */
export function collideBallPair(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const overlap = a.radius + b.radius - distance;
  if (overlap <= 0 || distance === 0) return;
  const totalInverse = a.invMass + b.invMass;
  if (totalInverse === 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const push = overlap / totalInverse;
  a.x -= nx * push * a.invMass;
  a.y -= ny * push * a.invMass;
  b.x += nx * push * b.invMass;
  b.y += ny * push * b.invMass;
}

/** One fixed slice of the simulation: integrate, relax, collide, snap. */
export function stepPhysics(world, step = SIM.step) {
  const gravity = GRAVITY[world.gravityMode];
  integrateParticles(world.particles, gravity, step);
  // Snap every over-strained link BEFORE the solver pulls it back: the
  // raw stretch one step of motion causes is what an impact really is.
  // Checking after the passes would never see it — the solver has
  // already corrected the stretch away by then.
  for (const c of world.constraints) {
    if (c.broken) continue;
    if (Math.abs(constraintStrain(c)) > c.maxStrain) {
      c.broken = true;
      world.brokenThisStep.push(c);
    }
  }
  for (let pass = 0; pass < SIM.constraintPasses; pass += 1) {
    for (const c of world.constraints) {
      if (!c.broken) satisfyConstraint(c);
    }
  }
  const balls = world.particles.filter((p) => p.kind === 'ball');
  for (let i = 0; i < balls.length; i += 1) {
    for (let j = i + 1; j < balls.length; j += 1) collideBallPair(balls[i], balls[j]);
  }
  // Balls against the structure itself: pins and beams, so a wrecker
  // smashes a tower and a cart rolls along a deck instead of through it.
  // Rooted pins are skipped: they sit flush in the ground, and a cart
  // must be able to roll past a rooted foot without bouncing off it.
  const pins = world.particles.filter((p) => p.kind === 'pin' && p.invMass > 0);
  for (const ball of balls) {
    for (const pin of pins) collideBallPin(ball, pin);
    for (const c of world.constraints) {
      if (!c.broken) collideBallBeam(ball, c);
    }
  }
  for (const p of world.particles) {
    collideWithBounds(p, world.floorTop, world.chasmStart, world.chasmEnd, world.width);
  }
}
