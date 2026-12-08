// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and
// full time.
//
// ?seed=N fixes the match. ?shot=goal|midfield|shot|press (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. ?autoplay=1 plays a whole match with the autopilot at eight
// times speed and sets window.__matchDone when the full-time whistle blows.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_FULLTIME, EVENT_GOAL, EVENT_HALFTIME, EVENT_KICKOFF, EVENT_PASS,
  EVENT_SAVE, EVENT_SHOT, EVENT_TACKLE, PHASE_FULLTIME, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { autopilotInput } from './autopilot.js';
import { playCheer, playKick, playSave, playWhistle, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Autoplay runs this many world steps per frame, so a full match takes seconds. */
const AUTOPLAY_SPEED = 8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const random = createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(random);
const renderer = createRenderer(canvas);
const input = createInput(canvas);

// Exposed for play-testing and screenshots: the live world, the match result when
// autoplay finishes, and the shot-ready flag the screenshot driver waits for.
window.__world = world;
window.__matchDone = false;
window.__matchResult = null;
window.__shotReady = false;

function announce(message) {
  status.textContent = message;
}

function playEventSounds(events) {
  if (events & EVENT_GOAL) playCheer();
  if (events & EVENT_SHOT || events & EVENT_PASS) playKick();
  if (events & EVENT_SAVE) playSave();
  if (events & EVENT_HALFTIME || events & EVENT_FULLTIME) playWhistle(2);
  else if (events & EVENT_KICKOFF) playWhistle(1);
}

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.clockText());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runAutoplay() {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && !window.__matchDone) {
      for (let i = 0; i < AUTOPLAY_SPEED && !window.__matchDone; i += 1) {
        const events = world.step(STEP, autopilotInput(world, 'amber', random));
        playEventSounds(events);
        if (events & EVENT_FULLTIME) {
          window.__matchDone = true;
          window.__matchResult = {
            amber: world.state.score.amber,
            teal: world.state.score.teal,
            half: world.state.half,
            phase: world.state.phase,
          };
        }
      }
      accumulator -= STEP;
    }
    renderer.draw(world.state, SCREEN_PLAY, world.clockText());
    if (!window.__matchDone) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    unlockAudio();
    playWhistle(1);
    announce('Playing. Amber Cranes against Teal Gulls.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(`Full time. Amber Cranes ${world.state.score.amber}, Teal Gulls ${world.state.score.teal}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      // A click counts as confirm here, so Space, Enter or a click kicks off.
      if (actions & (ACTION_CONFIRM | ACTION_SHOOT | ACTION_PASS)) {
        input.takeClick();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM | ACTION_PASS)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY: pause is consumed here; pass and shoot go back for step().
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
    input.returnActions(actions & (ACTION_PASS | ACTION_SHOOT));
  }

  function step() {
    const actions = input.takeActions();
    const click = (actions & ACTION_SHOOT) !== 0 ? input.takeClick() : null;
    const events = world.step(STEP, {
      move: input.move(),
      sprinting: input.sprinting(),
      actions,
      click,
    });
    playEventSounds(events);
    if (events & EVENT_GOAL) {
      announce(`Goal! ${world.state.score.amber} — ${world.state.score.teal}.`);
    } else if (events & EVENT_TACKLE) {
      announce('Tackle — the ball changes hands.');
    } else if (events & EVENT_HALFTIME) {
      announce(`Half time. ${world.state.score.amber} — ${world.state.score.teal}.`);
    }
    if (events & EVENT_FULLTIME) endGame();
    if (world.state.phase === PHASE_FULLTIME && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += dt;
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title is a live backdrop: rain falls and the crowd sways, but the
      // match has not kicked off yet.
      world.state.time += dt;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.clockText());
  }

  // Leaving the tab pauses a running game rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Dockside Lights Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else if (autoplay) runAutoplay();
else runGame();
