# best-physics-sandbox-game-20261129-0300 — Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chepster4/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chepster4/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks — a complete 2D physics sandbox that runs offline in a desktop browser from its own static files. Build it. Break it. Balance it.

## The yard

A sunny yard with a chasm through the middle. On the left cliff stands a little teepee of beams; on the right, a flag. A golden ring floats in the air. Everything in the yard is real physics: wooden beams joined by pins, ropes that stretch, rods that snap, balls that roll and wreckers that hit six times as hard.

## How to play

- **Drag** — build a beam, rod or rope between two points. Ends snap onto nearby pins, so separate beams join into one structure.
- **1–7** — pick a tool: Beam, Rod, Rope, Ball, Wrecker, Erase, Grab.
- **Space** — roll the cart. It starts on the left cliff with a running start; if your bridge holds, it crosses the chasm and reaches the flag for +250.
- **G** — cycle gravity: normal, moon, none.
- **P** — pause. **C** — clear everything you built (the starter teepee stays).

## Goals, not just free play

- **Bridge the chasm** — the cart has to reach the flag. A flat deck sags; a truss hung under the deck holds.
- **The ring** — drop a Wrecker through the golden ring for +100.
- **Break it and rebuild it** — beams snap when a step stretches them past their limit, bursting into wooden debris. A fast wrecker knocks joints flying. Whatever falls can be built again, better.

## The physics

Verlet particles joined by distance constraints, stepped at 60 Hz: gravity, relaxation, collisions with the ground, the chasm walls, pins and beams, then a break check on the raw stretch each step causes — so an impact really snaps a beam instead of being solved away. Balls push beams and their pins around with mass-weighted shares, and a hard hit transfers speed into the joint it strikes. Gravity, friction, bounce and break strain all live in `game/src/config.js`.

## Run it

Serve `game/` with any static server and open `index.html` in desktop Chrome, for example:

```sh
cd game && python3 -m http.server 8123
# open http://localhost:8123
```

No network request, no build step, no library: the game is plain ES modules under `game/src/`, one job per file — `config.js` tunes it, `physics.js` steps it, `world.js` owns the rules, `render.js` draws it, `input.js` listens, `shots.js` stages the screenshot scenes.

## Screenshots

The four screenshots are real renders of the game's own code, staged by `?shot=` scenes that play the real rules forward from a fresh world: the cover catches a tower mid-collapse, a bridge holding under the cart and the cart reaching the flag; `build` catches a ghost beam mid-drag; `goal` catches the cart at the flag; `chaos` catches a leaning tower coming apart under two wreckers.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
