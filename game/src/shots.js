// The screenshot scenes behind ?shot=goal|midfield|shot|press. Each one plays the
// real rules forward from a fresh world for as long as it takes, steered by the
// autopilot, and freezes at the moment the scene is about: a goal going in, a
// midfield build-up, a shot rising at the keeper, a press winning the ball back.
// The same seed always gives the same frame, because the autopilot and the world
// share one seeded random.

import { STEP } from './config.js';
import { EVENT_GOAL, EVENT_TACKLE } from './world.js';
import { autopilotInput } from './autopilot.js';
import { SCREEN_PLAY } from './render.js';

/** Step the world once under the autopilot and return the events. */
function autoStep(world, random) {
  const input = autopilotInput(world, 'amber', random);
  return world.step(STEP, input);
}

/** Step the world a fixed number of times with no human input. */
function coast(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, null);
}

/** The goal scene: play until the Cranes score, then hold the celebration. */
function stageGoal(world, random) {
  for (let seconds = 0; seconds < 240; seconds += STEP) {
    const events = autoStep(world, random);
    if ((events & EVENT_GOAL) && world.state.score.amber > 0) {
      coast(world, 1.0);
      return;
    }
  }
}

/** The midfield scene: a build-up in the middle third, Cranes on the ball. */
function stageMidfield(world, random) {
  for (let seconds = 0; seconds < 90; seconds += STEP) {
    autoStep(world, random);
    const state = world.state;
    if (state.elapsed > 25 && state.possession === 'amber' && state.carrier) {
      const mid = state.ball.x > 380 && state.ball.x < 900;
      if (mid) return;
    }
  }
}

/** The shot scene: freeze a rising shot a blink after it leaves the boot. */
function stageShotScene(world, random) {
  for (let seconds = 0; seconds < 240; seconds += STEP) {
    autoStep(world, random);
    const ball = world.state.ball;
    if (ball.shotBy && ball.z > 25) {
      coast(world, 0.28);
      return;
    }
  }
}

/** The press scene: freeze the moment a tackle wins the ball back. */
function stagePress(world, random) {
  for (let seconds = 0; seconds < 180; seconds += STEP) {
    const events = autoStep(world, random);
    if (events & EVENT_TACKLE) {
      coast(world, 0.12);
      return;
    }
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any name other than goal, midfield, shot or press is the goal scene.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name === 'midfield') stageMidfield(world, random);
  else if (name === 'shot') stageShotScene(world, random);
  else if (name === 'press') stagePress(world, random);
  else stageGoal(world, random);
  return { screen: SCREEN_PLAY };
}
