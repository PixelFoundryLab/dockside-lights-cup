// Pressing: the defending team hunts the ball carrier instead of standing off.
// The nearest defender sprints at the carrier to force a mistake; the second
// defender drops between the carrier and the most dangerous pass, cutting the lane;
// everyone else falls back toward their home spot. A press that gets too close too
// slowly is beaten by a sprint — stamina decides who wins the duel.

import { PRESS } from './config.js';

/** The two defenders nearest the carrier, in order. */
export function pressPair(defenders, carrier) {
  const sorted = [...defenders].sort(
    (a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y),
  );
  return { first: sorted[0] ?? null, second: sorted[1] ?? null };
}

/**
 * Where the first presser should run: straight at the carrier, but aimed a step
 * ahead of him so a carrier sprinting past still gets caught.
 */
export function pressTarget(presser, carrier) {
  const dx = carrier.x - presser.x;
  const dy = carrier.y - presser.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ahead = Math.min(26, dist * 0.3);
  return {
    x: carrier.x + (carrier.vx / 165) * ahead,
    y: carrier.y + (carrier.vy / 165) * ahead,
  };
}

/**
 * Where the covering defender should stand: on the line between the carrier and
 * the teammate the carrier would most like to pass to, a step off the carrier.
 */
export function coverTarget(coverer, carrier, mates) {
  let danger = null;
  let best = -Infinity;
  for (const mate of mates) {
    if (mate === carrier) continue;
    const forward = Math.abs(mate.x - carrier.x);
    if (forward > best) {
      best = forward;
      danger = mate;
    }
  }
  if (!danger) return { x: carrier.x, y: carrier.y };
  const dx = danger.x - carrier.x;
  const dy = danger.y - carrier.y;
  const len = Math.hypot(dx, dy) || 1;
  const gap = PRESS.coverGap;
  return { x: carrier.x + (dx / len) * gap, y: carrier.y + (dy / len) * gap };
}

/** True when this defender is close enough to the carrier to count as pressing. */
export function isPressing(defender, carrier) {
  return Math.hypot(defender.x - carrier.x, defender.y - carrier.y) < PRESS.radius;
}

/**
 * The presser's closing speed: he runs at most of his sprint, and faster when the
 * carrier is slow or tired — a gassed carrier gets hunted down.
 */
export function pressSpeed(presser, carrier) {
  const carrierSlow = Math.hypot(carrier.vx, carrier.vy) < 120 || carrier.stamina < 30;
  return PRESS.closeSpeed * (carrierSlow ? 1.08 : 1);
}
