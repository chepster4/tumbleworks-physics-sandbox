// Tumbleworks — build it, break it, balance it.
// config.js: every number that tunes the yard lives here, in one place,
// so the physics, the world and the renderer all read the same truth.

export const VIEW = { width: 1280, height: 720 };

export const GRAVITY = {
  normal: 1500, // pixels per second squared, feels like chunky wood and iron
  moon: 500, // low gravity: slow, floaty tumbles
  none: 0, // zero gravity: parts drift where you leave them
};

export const GROUND = {
  // The yard floor: two cliffs with a chasm between them. The chasm is the
  // whole point of the bridge goal — cross it and the cart reaches the flag.
  leftEdge: 0,
  chasmStart: 560,
  chasmEnd: 780,
  rightEdge: 1280,
  top: 600,
  chasmFloor: 700, // anything that falls in the chasm lands here, out of play
};

export const GOAL = {
  // The flag the cart must reach, standing on the right cliff.
  flagX: 1080,
  flagY: GROUND.top,
  // The floating ring: drop a heavy ball through it to score.
  ringX: 400,
  ringY: 330,
  ringRadius: 46,
  ringPoints: 100,
  cartPoints: 250,
};

export const PART = {
  ballRadius: 16,
  heavyRadius: 22,
  heavyMass: 6, // a heavy ball hits like a wrecking ball
  ballMass: 1,
  jointRadius: 7, // the wooden pin at each beam end
  beamWidth: 12,
  maxParts: 220, // the yard refuses more parts than the simulation can hold fairly
  maxBeams: 160,
};

export const BREAK = {
  // A beam snaps when a step stretches it past this share of its rest length.
  beamStrain: 0.18,
  rodStrain: 0.10, // rods are stiff and brittle
  ropeStrain: 0.60, // ropes stretch a long way before they give
};

export const SIM = {
  step: 1 / 60,
  constraintPasses: 6, // relaxation passes per step; more passes, stiffer bridges
  airDrag: 0.999,
  bounce: 0.35, // how much speed a ball keeps after hitting the floor
  friction: 0.995, // rolling/sliding loss on the ground; light enough that a cart pushed at speed crosses the yard
};

export const TOOLS = {
  beam: 'beam',
  rod: 'rod',
  rope: 'rope',
  ball: 'ball',
  heavy: 'heavy',
  erase: 'erase',
  grab: 'grab',
};

export const TOOL_ORDER = ['beam', 'rod', 'rope', 'ball', 'heavy', 'erase', 'grab'];

export const TOOL_LABEL = {
  beam: 'Beam',
  rod: 'Rod',
  rope: 'Rope',
  ball: 'Ball',
  heavy: 'Wrecker',
  erase: 'Erase',
  grab: 'Grab',
};

export const TOOL_KEY = {
  beam: '1',
  rod: '2',
  rope: '3',
  ball: '4',
  heavy: '5',
  erase: '6',
  grab: '7',
};
