// Tactics: where every player stands when he does not have the ball. Each side
// holds a 5-a-side shape — keeper, two defenders, a midfielder, a forward — that
// slides up and down the pitch with the ball, so the team keeps its shape while it
// attacks or defends. Off the ball, teammates make support runs into the space
// ahead of the carrier instead of standing still.

import { FORMATION, GOAL, PITCH, ROLES } from './config.js';

/** Home spot for a role, for a team attacking right; mirrored for attacking left. */
export function homeSpot(role, index, attackDir) {
  const key = role === 'DF' && index === 2 ? 'DF2' : role;
  const [fx, fy] = FORMATION[key];
  const x = attackDir > 0 ? fx : 1 - fx;
  return {
    x: PITCH.x + x * PITCH.width,
    y: PITCH.y + fy * PITCH.height,
  };
}

/**
 * Where a player without the ball should be right now. The whole shape slides
 * toward the ball: defenders push up when the team attacks, forwards drop back
 * when it defends, and the keeper shuffles along his line with the ball.
 */
export function shapeSpot(player, ball, hasPossession, attackDir) {
  const home = homeSpot(player.role, player.index, attackDir);
  const ballFx = (ball.x - PITCH.x) / PITCH.width;
  const attackShift = hasPossession ? 0.16 : -0.08;
  const shift = (ballFx - 0.5) * 2 * attackShift * (attackDir > 0 ? 1 : -1);
  const slide = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
  if (player.role === 'GK') {
    const goalX = attackDir > 0 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
    return { x: goalX, y: PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.3 };
  }
  return {
    x: home.x + shift * PITCH.width * 0.5,
    y: home.y + slide,
  };
}

/**
 * A support run: the teammate ahead of the carrier sprints into the space the
 * defence just left, giving the carrier a forward pass. Returns the spot to run
 * to, or null when the mate should hold his shape.
 */
export function supportRun(mate, carrier, attackDir, ball) {
  if (mate.role === 'GK' || mate.role === 'DF') return null;
  const ahead = (mate.x - carrier.x) * attackDir;
  if (ahead > 0 && ahead < 320) {
    return {
      x: mate.x + attackDir * 90,
      y: PITCH.y + PITCH.height / 2 + (mate.y - (PITCH.y + PITCH.height / 2)) * 0.7,
    };
  }
  return null;
}

/** The build-up line: how far up the pitch this team plays its passes. */
export function buildUpLine(team, ball) {
  return ball.x;
}

/** All five outfield roles for a fresh side, in squad order. */
export function squadRoles() {
  return [...ROLES];
}

/** The goal line a team defends, as an x coordinate. */
export function defendGoalX(attackDir) {
  return attackDir > 0 ? PITCH.x : PITCH.x + PITCH.width;
}

/** The goal mouth this team defends, for the keeper's line. */
export function defendGoalMouth(attackDir) {
  const x = defendGoalX(attackDir);
  return {
    x,
    top: PITCH.y + PITCH.height / 2 - GOAL.halfWidth,
    bottom: PITCH.y + PITCH.height / 2 + GOAL.halfWidth,
  };
}
