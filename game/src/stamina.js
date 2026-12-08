// Stamina: sprinting burns it, walking and standing win it back, and tired legs
// run slower. One small module so the rule lives in exactly one place: the loop
// asks it how fast a player may run, and the renderer asks it how full the bar is.

import { STAMINA } from './config.js';

/** A fresh stamina tank, full. */
export function freshStamina() {
  return STAMINA.max;
}

/**
 * Advance one player's stamina by dt. Returns nothing; the value is kept on the
 * player object as `stamina`. Sprinting only counts while the player is actually
 * moving — standing still with Shift held does not burn the tank.
 */
export function updateStamina(player, dt, sprinting, moving) {
  if (sprinting && moving) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  } else if (moving) {
    player.stamina = Math.max(0, player.stamina - STAMINA.walkDrain * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
  }
  if (player.stamina <= 0) player.sprinting = false;
}

/**
 * The speed multiplier for a player right now: sprinting on full legs is fastest,
 * tired legs (below STAMINA.tiredBelow) are slower even at a walk.
 */
export function speedFactor(player, sprinting) {
  const tired = player.stamina < STAMINA.tiredBelow ? STAMINA.tiredFactor : 1;
  if (sprinting && player.stamina > 0) return 1.55 * tired;
  return tired;
}

/** True when the player is too tired to sprint at all. */
export function isExhausted(player) {
  return player.stamina <= 0;
}

/** 0..1, for the stamina bar under the controlled player. */
export function staminaFraction(player) {
  return Math.max(0, Math.min(1, player.stamina / STAMINA.max));
}
