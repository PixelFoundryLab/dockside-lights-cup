// Passing: pick the teammate the ball should travel to, lead him, and kick it
// there. A pass is not a teleport — the ball flies, the receiver runs onto it, and
// a defender standing in the lane can cut it out. The highlighted ring on the pitch
// is the pass the carrier would make right now, so shaping a move is visible.

import { PASS, PITCH } from './config.js';
import { kickBall } from './ball.js';

/** Where the receiver will be when the ball arrives, if he keeps running. */
function leadPoint(receiver, fromX, fromY) {
  const dist = Math.hypot(receiver.x - fromX, receiver.y - fromY);
  const flight = dist / PASS.speed;
  return {
    x: receiver.x + receiver.vx * flight * PASS.lead,
    y: receiver.y + receiver.vy * flight * PASS.lead,
  };
}

/** How open a lane is: 1 when no defender stands near the line, 0 when one is on it. */
function laneOpenness(fromX, fromY, toX, toY, defenders) {
  let worst = 1;
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  for (const defender of defenders) {
    const along = ((defender.x - fromX) * dx + (defender.y - fromY) * dy) / (len * len);
    if (along < 0.05 || along > 0.95) continue;
    const px = fromX + dx * along;
    const py = fromY + dy * along;
    const gap = Math.hypot(defender.x - px, defender.y - py);
    worst = Math.min(worst, Math.max(0, (gap - 14) / 60));
  }
  return worst;
}

/**
 * Score a teammate as a pass target. Forward progress counts most, then the
 * direction the carrier is facing (or moving), then the open lane, then space
 * around the receiver. The keeper is never a pass target unless he is the only
 * man back.
 */
export function scoreReceiver(carrier, mate, aimX, aimY, defenders, attackDir) {
  const dx = mate.x - carrier.x;
  const dy = mate.y - carrier.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 30 || dist > PASS.maxRange) return -1;
  const forward = (dx * attackDir) / dist;
  const aimLen = Math.hypot(aimX, aimY) || 1;
  const aimScore = (dx * aimX + dy * aimY) / (dist * aimLen);
  const point = leadPoint(mate, carrier.x, carrier.y);
  const lane = laneOpenness(carrier.x, carrier.y, point.x, point.y, defenders);
  let nearestDefender = Infinity;
  for (const defender of defenders) {
    nearestDefender = Math.min(nearestDefender, Math.hypot(defender.x - point.x, defender.y - point.y));
  }
  const space = Math.min(1, nearestDefender / 90);
  const isKeeper = mate.role === 'GK';
  return forward * 1.6 + aimScore * 1.4 + lane * 1.2 + space - (isKeeper ? 1.5 : 0);
}

/**
 * The best receiver for `carrier` right now, or null when nobody is a good pass.
 * `mates` are his teammates, `defenders` the other team, `aim` the direction the
 * carrier is facing or moving, `attackDir` +1 to attack right, -1 to attack left.
 */
export function bestReceiver(carrier, mates, defenders, aim, attackDir) {
  let best = null;
  let bestScore = 0.35;
  for (const mate of mates) {
    if (mate === carrier) continue;
    const score = scoreReceiver(carrier, mate, aim.x, aim.y, defenders, attackDir);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Play the pass: kick the ball to the receiver's lead point. Returns the receiver,
 * or null when there was nobody worth passing to (the carrier keeps the ball).
 */
export function playPass(ball, carrier, mates, defenders, aim, attackDir) {
  const receiver = bestReceiver(carrier, mates, defenders, aim, attackDir);
  if (!receiver) return null;
  const point = leadPoint(receiver, carrier.x, carrier.y);
  const clamped = {
    x: Math.max(PITCH.x + 12, Math.min(PITCH.x + PITCH.width - 12, point.x)),
    y: Math.max(PITCH.y + 12, Math.min(PITCH.y + PITCH.height - 12, point.y)),
  };
  kickBall(ball, clamped.x, clamped.y, PASS.speed, 40, carrier.team, receiver);
  receiver.passIncoming = true;
  return receiver;
}

/**
 * Has the travelling pass arrived at its receiver (or been cut out)? Called by the
 * world each step while ball.passTarget is set.
 */
export function passArrived(ball, receiver) {
  if (!receiver) return true;
  return Math.hypot(ball.x - receiver.x, ball.y - receiver.y) < PASS.receiveRadius
    || ball.z === 0 && Math.hypot(ball.vx, ball.vy) < 40;
}
