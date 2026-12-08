// The crowd: two stands of dockworkers under the floodlights, drawn as rows of
// fans who sway with the game and jump when a goal goes in. Excitement is a number
// the world raises on shots and goals and lets fade; the renderer reads it to make
// the stands bounce. A goal is also a chant line the scoreboard shows.

import { CROWD, PITCH, VIEW } from './config.js';

export function createCrowd(random) {
  const fans = [];
  const rows = [
    { y: 14, count: 96 },
    { y: 32, count: 96 },
    { y: 50, count: 96 },
    { y: VIEW.height - 52, count: 96 },
    { y: VIEW.height - 34, count: 96 },
    { y: VIEW.height - 16, count: 96 },
  ];
  const palette = ['#f5a623', '#17b8a6', '#e8e4d8', '#d95f4b', '#7aa5e8', '#c9c2b2', '#f2f5f2'];
  for (const row of rows) {
    for (let i = 0; i < row.count; i += 1) {
      fans.push({
        x: 30 + (i / row.count) * (VIEW.width - 60) + (random() - 0.5) * 6,
        y: row.y + (random() - 0.5) * 4,
        color: palette[Math.floor(random() * palette.length)],
        phase: random() * Math.PI * 2,
        jump: 0,
      });
    }
  }
  return { fans, excitement: 0.3, chant: '', chantTimer: 0 };
}

/** Raise the excitement: a shot lifts it, a goal sends it through the roof. */
export function excite(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

/** A goal sets the chant the stands sing for a few seconds. */
export function goalChant(crowd, teamName) {
  crowd.chant = `${teamName} SCORE AT THE DOCKS!`;
  crowd.chantTimer = 4;
  excite(crowd, 1);
}

/** One step: excitement fades, the chant runs out, fans keep their bounce phase. */
export function stepCrowd(crowd, dt) {
  crowd.excitement = Math.max(0.12, crowd.excitement - CROWD.excitementDecay * dt);
  if (crowd.chantTimer > 0) crowd.chantTimer -= dt;
  if (crowd.chantTimer <= 0) crowd.chant = '';
}

/** How high a fan jumps this frame: excitement times his own phase wave. */
export function fanJump(fan, crowd, time) {
  const wave = Math.sin(time * 7 + fan.phase);
  const jumping = crowd.excitement > 0.55 ? Math.max(0, wave) : Math.max(0, wave) * 0.25;
  return jumping * CROWD.jump * (0.5 + crowd.excitement);
}

/** True while the stands are on their feet. */
export function crowdRoaring(crowd) {
  return crowd.excitement > 0.7;
}
