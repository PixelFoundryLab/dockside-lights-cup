// Shooting: a shot has power and rise, and a keeper who reads it. Power grows with
// how close the shooter is to goal; the ball leaves the foot rising (vz) and falls
// back under gravity, so a good strike dips under the bar instead of flying flat.
// The keeper commits to a side and dives; a well-placed shot beats him, a soft or
// central one does not.

import { GOAL, PITCH, SHOT } from './config.js';
import { kickBall } from './ball.js';

/** The centre of the goal this team attacks, in pitch coordinates. */
export function attackGoalCentre(attackDir) {
  const x = attackDir > 0 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** How far the shooter is from the goal he attacks, in pixels. */
export function distanceToGoal(shooter, attackDir) {
  const goal = attackGoalCentre(attackDir);
  return Math.hypot(goal.x - shooter.x, goal.y - shooter.y);
}

/** True when the shooter is close enough that a shot is worth taking. */
export function inShootingRange(shooter, attackDir) {
  return distanceToGoal(shooter, attackDir) < SHOT.range;
}

/**
 * Pick where the shot goes: the far corner from the shooter, with a little error
 * that shrinks when the shooter is close and fresh. Returns a point on the goal
 * line; `onTarget` says whether it stays inside the posts.
 */
export function pickShotTarget(shooter, attackDir, random) {
  const goal = attackGoalCentre(attackDir);
  const farSide = shooter.y < goal.y ? 1 : -1;
  const aimY = goal.y + farSide * (GOAL.halfWidth - 8);
  const dist = distanceToGoal(shooter, attackDir);
  const error = 6 + (dist / SHOT.range) * 22 + (shooter.stamina < 30 ? 10 : 0);
  const y = aimY + (random() - 0.5) * 2 * error;
  const onTarget = Math.abs(y - goal.y) <= GOAL.halfWidth - 2;
  return { x: goal.x, y, onTarget };
}

/**
 * Take the shot: power from distance, rise from the kick, and a target on the goal
 * line. Returns the target so the world can judge the keeper against it.
 */
export function takeShot(ball, shooter, attackDir, random) {
  const dist = distanceToGoal(shooter, attackDir);
  const closeness = 1 - dist / SHOT.range;
  const power = SHOT.minPower + (SHOT.maxPower - SHOT.minPower) * closeness;
  const target = pickShotTarget(shooter, attackDir, random);
  kickBall(ball, target.x, target.y, power, SHOT.rise, shooter.team, null);
  ball.shotBy = shooter.team;
  return target;
}

/**
 * The keeper's read on a shot in flight: where the ball will cross his line, and
 * whether he can get there before it does. He dives at SHOT.keeperDive once the
 * ball is close; a shot he cannot reach is a goal if it is on target.
 */
export function keeperRead(ball, keeper, attackDir) {
  const goal = attackGoalCentre(attackDir);
  const vx = ball.vx;
  if (Math.abs(vx) < 30) return { reaches: false, crossY: ball.y, time: Infinity };
  const time = (goal.x - ball.x) / vx;
  if (time < 0) return { reaches: false, crossY: ball.y, time: Infinity };
  const crossY = ball.y + ball.vy * time;
  const dive = Math.abs(crossY - keeper.y);
  // The keeper needs a beat to react, then dives: a hard shot from close range
  // to the far corner beats him, a soft or central one does not.
  const diveTime = Math.max(0, time - 0.18);
  const canReach = dive < SHOT.keeperDive * diveTime + 12;
  return { reaches: canReach, crossY, time };
}
