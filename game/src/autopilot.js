// The autopilot: how the game plays itself. It drives the human's man for the
// screenshot scenes and for the autoplay full-match test, using the same decisions
// the AI carrier makes — dribble at the goal, pass when pressed, shoot in range —
// expressed as the move vector and action flags main.js reads from the keyboard.

import { ACTION_PASS, ACTION_SHOOT } from './input.js';
import { attackGoalCentre, distanceToGoal, inShootingRange } from './shooting.js';
import { PLAYER } from './config.js';

function normalise(x, y) {
  const len = Math.hypot(x, y);
  if (len < 0.001) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

/**
 * The input for the controlled player of `team` this step, or a null move when
 * there is nothing to do. `random` is the world's seeded random, so the same seed
 * always plays the same match.
 */
export function autopilotInput(world, team, random) {
  const state = world.state;
  const controlled = state.controlled;
  if (!controlled || controlled.team !== team) return { move: { x: 0, y: 0 }, sprinting: false, actions: 0, click: null };
  const dir = team === 'amber' ? 1 : -1;
  const ball = state.ball;

  if (state.carrier === controlled) {
    const goal = attackGoalCentre(dir);
    const defenders = team === 'amber' ? state.teal : state.amber;
    const pressed = defenders.some((d) => Math.hypot(d.x - controlled.x, d.y - controlled.y) < 55);
    if (inShootingRange(controlled, dir) && random() < 0.8) {
      return { move: { x: 0, y: 0 }, sprinting: false, actions: ACTION_SHOOT, click: null };
    }
    if (pressed) {
      return { move: { x: dir, y: 0 }, sprinting: false, actions: ACTION_PASS, click: null };
    }
    let tx = goal.x - dir * 60;
    let ty = goal.y;
    let nearest = null;
    let nearestDist = Infinity;
    for (const defender of defenders) {
      const dist = Math.hypot(defender.x - controlled.x, defender.y - controlled.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = defender;
      }
    }
    if (nearest && nearestDist < 90) {
      const away = controlled.y < nearest.y ? -1 : 1;
      ty = controlled.y + away * 90;
      tx = controlled.x + dir * 120;
    }
    const sprinting = nearestDist > 120 && controlled.stamina > 40;
    return { move: normalise(tx - controlled.x, ty - controlled.y), sprinting, actions: 0, click: null };
  }

  // Off the ball: chase the ball's landing spot when it is loose or travelling.
  const targetX = ball.x + ball.vx * 0.25;
  const targetY = ball.y + ball.vy * 0.25;
  const dist = Math.hypot(targetX - controlled.x, targetY - controlled.y);
  if (dist < 12) return { move: { x: 0, y: 0 }, sprinting: false, actions: 0, click: null };
  return {
    move: normalise(targetX - controlled.x, targetY - controlled.y),
    sprinting: dist > 140 && controlled.stamina > 30,
    actions: 0,
    click: null,
  };
}

/** True when the autopilot's team has the ball in the attacking third. */
export function inAttackingThird(world, team) {
  const ball = world.state.ball;
  const { x, width } = { x: 44, width: 1192 };
  return team === 'amber' ? ball.x > x + width * 0.66 : ball.x < x + width * 0.34;
}

export { PLAYER };
