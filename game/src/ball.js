// The ball: a point on the pitch with a height above it. Ground speed is slowed by
// friction; height rises on a kicked ball and falls back under gravity, bouncing once
// softly. The trail is the last few ground positions, so a fast ball reads at speed.

import { BALL, GOAL, PITCH } from './config.js';

export function createBall() {
  return {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    trail: [],
    /** The last team to touch it, 'amber' | 'teal' | null. */
    lastTouch: null,
    /** True while a pass is travelling to a named receiver. */
    passTarget: null,
    /** The team that kicked the current shot, for the keeper's read. */
    shotBy: null,
  };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.trail.length = 0;
  ball.passTarget = null;
  ball.shotBy = null;
}

/**
 * Kick the ball toward (tx, ty) at `speed`, with an optional upward `rise`.
 * The ball remembers who kicked it and, for a pass, who should receive it.
 */
export function kickBall(ball, tx, ty, speed, rise, team, target) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise;
  ball.lastTouch = team;
  ball.passTarget = target ?? null;
  ball.shotBy = null;
}

/** Current ground speed, in px/s. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/**
 * The only wall the ball knows: the back of the goal net. A ball on target may
 * cross the goal line into the net and is stopped at its back; anything else that
 * crosses a line — a touchline, a goal line outside the mouth, or over the bar —
 * is left for the world to restart as a throw-in or a goal kick.
 */
function clampToPitch(ball) {
  const centreY = PITCH.y + PITCH.height / 2;
  const inMouth = Math.abs(ball.y - centreY) <= GOAL.halfWidth;
  if (ball.z < 34 && inMouth) {
    const leftNet = PITCH.x - GOAL.depth;
    const rightNet = PITCH.x + PITCH.width + GOAL.depth;
    if (ball.x < leftNet) {
      ball.x = leftNet;
      ball.vx = Math.abs(ball.vx) * 0.2;
    }
    if (ball.x > rightNet) {
      ball.x = rightNet;
      ball.vx = -Math.abs(ball.vx) * 0.2;
    }
  }
}

/** One fixed step of ball physics. Goals are checked by the world, not here. */
export function stepBall(ball, dt) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > BALL.trail) ball.trail.shift();

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz > 0) ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0) {
    if (ball.vz < -140) {
      // A hard landing bounces once, softly, and keeps a little of its height.
      ball.z = 0;
      ball.vz = -ball.vz * 0.35;
    } else {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const ground = Math.hypot(ball.vx, ball.vy);
  if (ground > 0) {
    const slowed = Math.max(0, ground - BALL.friction * ground * dt - BALL.stopSpeed * dt);
    const scale = slowed / ground;
    ball.vx *= scale;
    ball.vy *= scale;
  }
  if (ballSpeed(ball) > BALL.maxSpeed) {
    const scale = BALL.maxSpeed / ballSpeed(ball);
    ball.vx *= scale;
    ball.vy *= scale;
  }
  clampToPitch(ball);
}

/** True when the ball is rolling free for anyone to take. */
export function ballIsLoose(ball) {
  return ball.passTarget === null && ball.shotBy === null && ballSpeed(ball) < 60;
}
