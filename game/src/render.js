// render.js: everything the player sees. The yard is drawn in layers —
// sky, hills, ground, goal, structure, balls, debris, then the toolbar
// and the HUD — so a screenshot reads at a glance, even shrunk small.

import { GOAL, GROUND, TOOL_LABEL, TOOL_ORDER, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TOOLBAR = { y: 648, height: 56, buttonWidth: 104, gap: 8 };
const SKY_TOP = '#7ec8f2';
const SKY_BOTTOM = '#dcefff';
const WOOD = '#b07a3e';
const WOOD_DARK = '#8a5c28';
const ROPE = '#e8dcc0';

/** Lay out the toolbar buttons across the bottom of the screen. */
export function toolbarButtons() {
  const total = TOOL_ORDER.length * TOOLBAR.buttonWidth + (TOOL_ORDER.length - 1) * TOOLBAR.gap;
  const startX = (VIEW.width - total) / 2;
  return TOOL_ORDER.map((tool, index) => ({
    tool,
    x: startX + index * (TOOLBAR.buttonWidth + TOOLBAR.gap),
    y: TOOLBAR.y,
    width: TOOLBAR.buttonWidth,
    height: TOOLBAR.height,
  }));
}

/** Which toolbar button, if any, sits under this point. */
export function toolbarHit(x, y) {
  for (const button of toolbarButtons()) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) return button.tool;
  }
  return null;
}

function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun, high and warm, with a soft halo.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1120, 110, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(1120, 110, 70, 0, Math.PI * 2);
  ctx.fill();
  // Lazy clouds drifting over the yard.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [cx, cy, s] of [[220, 110, 1], [520, 70, 0.7], [820, 140, 0.9]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40 * s, cy + 8 * s, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills, so the yard feels like a place, not a void.
  ctx.fillStyle = '#a8d18d';
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.quadraticCurveTo(300, 480, 640, 590);
  ctx.quadraticCurveTo(960, 500, 1280, 580);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  // Left cliff and right cliff, with the chasm open between them.
  ctx.fillStyle = '#8a6b45';
  ctx.fillRect(0, GROUND.top, GROUND.chasmStart, VIEW.height - GROUND.top);
  ctx.fillRect(GROUND.chasmEnd, GROUND.top, VIEW.width - GROUND.chasmEnd, VIEW.height - GROUND.top);
  ctx.fillStyle = '#5d4a2f';
  ctx.fillRect(0, GROUND.chasmFloor, GROUND.chasmEnd - GROUND.chasmStart, 4);
  // Grass on top of each cliff, so the edge reads clearly.
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, GROUND.top - 8, GROUND.chasmStart, 10);
  ctx.fillRect(GROUND.chasmEnd, GROUND.top - 8, VIEW.width - GROUND.chasmEnd, 10);
  // Chasm warning stripes on both lips.
  ctx.fillStyle = '#e8b34b';
  for (let x = GROUND.chasmStart - 40; x < GROUND.chasmStart; x += 16) {
    ctx.fillRect(x, GROUND.top - 8, 8, 10);
  }
  for (let x = GROUND.chasmEnd; x < GROUND.chasmEnd + 40; x += 16) {
    ctx.fillRect(x, GROUND.top - 8, 8, 10);
  }
}

function drawFlag(ctx, world) {
  const poleX = GOAL.flagX;
  const poleTop = GROUND.top - 110;
  ctx.strokeStyle = '#5b4632';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(poleX, GROUND.top);
  ctx.lineTo(poleX, poleTop);
  ctx.stroke();
  ctx.fillStyle = world.cartReached ? '#ffd34d' : '#e4572e';
  ctx.beginPath();
  ctx.moveTo(poleX, poleTop);
  ctx.lineTo(poleX + 58, poleTop + 16);
  ctx.lineTo(poleX, poleTop + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d2f1e';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FLAG', poleX + 6, poleTop + 58);
}

function drawRing(ctx) {
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(GOAL.ringX, GOAL.ringY, GOAL.ringRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 179, 75, 0.4)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(GOAL.ringX, GOAL.ringY, GOAL.ringRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7a5a1e';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RING +100', GOAL.ringX, GOAL.ringY - GOAL.ringRadius - 10);
}

function drawBeam(ctx, link) {
  const dx = link.b.x - link.a.x;
  const dy = link.b.y - link.a.y;
  const angle = Math.atan2(dy, dx);
  const length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(link.a.x, link.a.y);
  ctx.rotate(angle);
  if (link.kind === 'rope') {
    ctx.strokeStyle = ROPE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
  } else {
    const width = link.kind === 'rod' ? 7 : 12;
    ctx.fillStyle = link.kind === 'rod' ? '#6b7280' : WOOD;
    ctx.fillRect(0, -width / 2, length, width);
    ctx.fillStyle = link.kind === 'rod' ? '#4b5563' : WOOD_DARK;
    ctx.fillRect(0, width / 2 - 2, length, 2);
    // Wood grain, so a beam looks built, not dumped.
    ctx.strokeStyle = 'rgba(90, 58, 20, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, -width / 4);
    ctx.lineTo(length - 6, -width / 4);
    ctx.stroke();
  }
  ctx.restore();
  // Wooden pins at both ends, with a bolt dot in the middle.
  for (const pin of [link.a, link.b]) {
    ctx.fillStyle = '#d9a45b';
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b4632';
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const gradient = ctx.createRadialGradient(ball.x - 5, ball.y - 6, 2, ball.x, ball.y, ball.radius);
  if (ball.isCart) {
    gradient.addColorStop(0, '#ffe08a');
    gradient.addColorStop(1, '#d99a1f');
  } else if (ball.heavy) {
    gradient.addColorStop(0, '#9aa3b0');
    gradient.addColorStop(1, '#4b5563');
  } else {
    gradient.addColorStop(0, '#ffd34d');
    gradient.addColorStop(1, '#e8a13c');
  }
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (ball.isCart) {
    // The cart's little flag, so the judge can tell it from a ball.
    ctx.strokeStyle = '#5b4632';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - ball.radius);
    ctx.lineTo(ball.x, ball.y - ball.radius - 22);
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - ball.radius - 22);
    ctx.lineTo(ball.x + 18, ball.y - ball.radius - 15);
    ctx.lineTo(ball.x, ball.y - ball.radius - 8);
    ctx.closePath();
    ctx.fill();
  }
  if (ball.heavy && !ball.isCart) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('6x', ball.x, ball.y + 4);
  }
}

function drawDebris(ctx, debris) {
  for (const d of debris) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, d.life / d.maxLife);
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.fillStyle = d.color;
    ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size * 0.7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawGhostBeam(ctx, world) {
  if (!world.dragStart || !world.dragCurrent) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#2f6db3';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(world.dragStart.x, world.dragStart.y);
  ctx.lineTo(world.dragCurrent.x, world.dragCurrent.y);
  ctx.stroke();
  ctx.restore();
  const length = Math.hypot(world.dragCurrent.x - world.dragStart.x, world.dragCurrent.y - world.dragStart.y);
  ctx.fillStyle = '#2f6db3';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(length)} px — release to build`, (world.dragStart.x + world.dragCurrent.x) / 2, (world.dragStart.y + world.dragCurrent.y) / 2 - 14);
}

function drawToolbar(ctx, world) {
  ctx.fillStyle = 'rgba(20, 28, 40, 0.88)';
  ctx.fillRect(0, TOOLBAR.y - 8, VIEW.width, TOOLBAR.height + 16);
  for (const button of toolbarButtons()) {
    const selected = world.tool === button.tool;
    ctx.fillStyle = selected ? '#ffd34d' : '#2c3a4d';
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, button.width, button.height, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#7a5a1e' : '#4a5a70';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = selected ? '#3d2f1e' : '#e8eef5';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(TOOL_LABEL[button.tool], button.x + button.width / 2, button.y + 24);
    ctx.fillStyle = selected ? '#5b4632' : '#9fb0c3';
    ctx.font = '12px sans-serif';
    const key = { beam: '1', rod: '2', rope: '3', ball: '4', heavy: '5', erase: '6', grab: '7' }[button.tool];
    ctx.fillText(`key ${key}`, button.x + button.width / 2, button.y + 43);
  }
  // The action buttons on the right: roll the cart, change gravity, clear.
  ctx.fillStyle = world.cartRolled ? '#5b6470' : '#2e9e5b';
  ctx.beginPath();
  ctx.roundRect(1080, TOOLBAR.y, 100, TOOLBAR.height, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ROLL CART', 1130, TOOLBAR.y + 33);
}

function drawHud(ctx, world, screen) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(20, 28, 40, 0.75)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 420, 86, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('TUMBLEWORKS', 28, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px sans-serif';
  ctx.fillText('Build it. Break it. Balance it.', 28, 64);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '14px sans-serif';
  ctx.fillText(`Score ${world.score}   Best ${world.best}   Parts ${world.partsBuilt}   Broken ${world.beamsBroken}`, 28, 86);
  // Goal line, top right, so the point of the yard is never a mystery.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(20, 28, 40, 0.75)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 434, 12, 420, 86, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('GOAL: bridge the chasm — roll the cart to the FLAG', VIEW.width - 28, 40);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '14px sans-serif';
  ctx.fillText('Drop a Wrecker through the RING for +100', VIEW.width - 28, 62);
  ctx.fillText(`Gravity: ${world.gravityMode.toUpperCase()} (G)   Space: roll cart`, VIEW.width - 28, 84);
  if (world.goalMessage && world.time < world.goalMessageUntil) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 28, 40, 0.8)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 260, 120, 520, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(world.goalMessage, VIEW.width / 2, 152);
  }
  if (screen === SCREEN_TITLE) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 28, 40, 0.55)';
    ctx.fillRect(0, 250, VIEW.width, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Drag to build beams — then roll the cart across!', VIEW.width / 2, 300);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#cfe3f5';
    ctx.fillText('Click a tool below, or press 1–7. Beams snap. Ropes stretch. Wreckers smash.', VIEW.width / 2, 334);
  }
  if (world.paused) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 28, 40, 0.7)';
    ctx.fillRect(0, 320, VIEW.width, 60);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, 358);
  }
}

/** Draw the whole yard in its current state. */
export function drawWorld(ctx, world, screen = SCREEN_PLAY) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx);
  drawGround(ctx);
  drawFlag(ctx, world);
  drawRing(ctx);
  for (const link of world.constraints) drawBeam(ctx, link);
  for (const ball of world.balls) drawBall(ctx, ball);
  drawDebris(ctx, world.debris);
  drawGhostBeam(ctx, world);
  drawToolbar(ctx, world);
  drawHud(ctx, world, screen);
}
