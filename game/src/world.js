// The world: the match itself, with no drawing and no browser in it. Two five-a-side
// dock teams, a clock that runs two halves to a full-time whistle, kickoffs, goals,
// throw-ins and goal kicks, tackles, and the AI that moves everyone who is not the
// human's man. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.

import {
  GOAL, HALF_SECONDS, KICKOFF, PASS, PITCH, PLAYER, SHOT, TEAMS,
} from './config.js';
import { ballIsLoose, ballSpeed, createBall, kickBall, placeBall, stepBall } from './ball.js';
import { passArrived, playPass } from './passing.js';
import { coverTarget, pressPair, pressSpeed, pressTarget } from './pressing.js';
import { attackGoalCentre, distanceToGoal, inShootingRange, keeperRead, takeShot } from './shooting.js';
import { freshStamina, speedFactor, updateStamina } from './stamina.js';
import { defendGoalMouth, homeSpot, shapeSpot, squadRoles, supportRun } from './tactics.js';
import { createCrowd, excite, goalChant, stepCrowd } from './crowd.js';
import { ACTION_PASS, ACTION_SHOOT } from './input.js';

export const EVENT_GOAL = 1;
export const EVENT_SHOT = 2;
export const EVENT_PASS = 4;
export const EVENT_TACKLE = 8;
export const EVENT_HALFTIME = 16;
export const EVENT_FULLTIME = 32;
export const EVENT_KICKOFF = 64;
export const EVENT_SAVE = 128;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';

function makePlayer(team, role, index, skin) {
  return {
    team, role, index,
    x: 0, y: 0, vx: 0, vy: 0,
    fx: team === 'amber' ? 1 : -1, fy: 0,
    stamina: freshStamina(),
    sprinting: false,
    tackleTimer: 0,
    passIncoming: false,
    dive: 0,
    diveDir: 0,
    celebrate: 0,
    skin,
  };
}

function placeSquad(players, attackDir) {
  const roles = squadRoles();
  for (let i = 0; i < players.length; i += 1) {
    const spot = homeSpot(roles[i], i, attackDir);
    players[i].x = spot.x;
    players[i].y = spot.y;
    players[i].vx = 0;
    players[i].vy = 0;
    players[i].fx = attackDir;
    players[i].fy = 0;
    players[i].tackleTimer = 0;
    players[i].passIncoming = false;
    players[i].dive = 0;
    players[i].celebrate = 0;
  }
}

export function createWorld(random) {
  const amber = [];
  const teal = [];
  for (let i = 0; i < 5; i += 1) {
    amber.push(makePlayer('amber', squadRoles()[i], i, TEAMS.amber.skin[i]));
    teal.push(makePlayer('teal', squadRoles()[i], i, TEAMS.teal.skin[i]));
  }
  const ball = createBall();
  const crowd = createCrowd(random);
  const state = {
    amber, teal, ball, crowd,
    score: { amber: 0, teal: 0 },
    half: 1,
    elapsed: 0,
    phase: PHASE_KICKOFF,
    phaseTimer: KICKOFF.countdown,
    carrier: null,
    possession: null,
    controlled: amber[4],
    banner: '',
    bannerTimer: 0,
    lastEvent: 'Kick-off at the Dockside Lights Cup — Cranes v Gulls, semi-final.',
    goalScorer: null,
    lastGoalTeam: null,
    shotTarget: null,
    time: 0,
  };

  function attackDir(team) {
    return team === 'amber' ? 1 : -1;
  }

  function allPlayers() {
    return [...state.amber, ...state.teal];
  }

  function teamPlayers(team) {
    return team === 'amber' ? state.amber : state.teal;
  }

  function opponentsOf(team) {
    return team === 'amber' ? state.teal : state.amber;
  }

  function kickoffPositions(kickoffTeam) {
    placeSquad(state.amber, 1);
    placeSquad(state.teal, -1);
    const centre = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
    placeBall(ball, centre.x, centre.y);
    const taker = teamPlayers(kickoffTeam).find((p) => p.role === 'FW');
    taker.x = centre.x - attackDir(kickoffTeam) * 24;
    taker.y = centre.y;
    state.carrier = taker;
    state.possession = kickoffTeam;
    state.controlled = kickoffTeam === 'amber' ? taker : nearestToBall(state.amber);
  }

  function nearestToBall(players) {
    let best = players[0];
    let bestDist = Infinity;
    for (const player of players) {
      const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = player;
      }
    }
    return best;
  }

  function reset() {
    state.score.amber = 0;
    state.score.teal = 0;
    state.half = 1;
    state.elapsed = 0;
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF.countdown;
    state.banner = 'DOCKSIDE LIGHTS CUP — SEMI-FINAL';
    state.bannerTimer = 2.5;
    state.lastEvent = 'Kick-off at the Dockside Lights Cup — Cranes v Gulls, semi-final.';
    state.goalScorer = null;
    state.lastGoalTeam = null;
    state.shotTarget = null;
    state.time = 0;
    kickoffPositions('amber');
  }

  /** Match minute for the scoreboard: 0-45 in the first half, 45-90 in the second. */
  function matchMinute() {
    const halfElapsed = state.half === 1 ? state.elapsed : state.elapsed - HALF_SECONDS;
    const base = state.half === 1 ? 0 : 45;
    return base + (halfElapsed / HALF_SECONDS) * 45;
  }

  function clockText() {
    const minute = Math.floor(matchMinute());
    const seconds = Math.floor((matchMinute() - minute) * 60);
    return `${String(minute).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      player.vx *= 0.8;
      player.vy *= 0.8;
      return false;
    }
    const wantX = (dx / dist) * speed;
    const wantY = (dy / dist) * speed;
    player.vx += (wantX - player.vx) * Math.min(1, (PLAYER.accel / speed) * dt);
    player.vy += (wantY - player.vy) * Math.min(1, (PLAYER.accel / speed) * dt);
    const moving = Math.hypot(player.vx, player.vy) > 20;
    if (moving) {
      player.fx = player.vx / Math.hypot(player.vx, player.vy);
      player.fy = player.vy / Math.hypot(player.vx, player.vy);
    }
    return moving;
  }

  function integratePlayer(player, dt) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(PITCH.x - 30, Math.min(PITCH.x + PITCH.width + 30, player.x));
    player.y = Math.max(PITCH.y - 10, Math.min(PITCH.y + PITCH.height + 10, player.y));
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
    if (player.dive > 0) player.dive -= dt;
    if (player.celebrate > 0) player.celebrate -= dt;
  }

  function separatePlayers() {
    const players = allPlayers();
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (dist > 0 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function goalFor(team, scorer) {
    state.score[team] += 1;
    state.goalScorer = scorer;
    state.lastGoalTeam = team;
    state.phase = PHASE_GOAL;
    state.phaseTimer = KICKOFF.afterGoal;
    state.banner = `GOAL! ${TEAMS[team].name} ${state.score.amber} — ${state.score.teal}`;
    state.bannerTimer = KICKOFF.afterGoal;
    state.lastEvent = `GOAL ${clockText()} — ${TEAMS[team].name} score at the docks.`;
    goalChant(crowd, TEAMS[team].name);
    for (const player of teamPlayers(team)) player.celebrate = KICKOFF.afterGoal;
    state.carrier = null;
    state.possession = null;
    return EVENT_GOAL;
  }

  function checkGoal() {
    const centreY = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(ball.y - centreY) <= GOAL.halfWidth;
    if (ball.z < 34 && inMouth) {
      if (ball.x > PITCH.x + PITCH.width + 2) return goalFor('amber', state.carrier);
      if (ball.x < PITCH.x - 2) return goalFor('teal', state.carrier);
    }
    return 0;
  }

  function restartAfterDeadBall(kind) {
    const lastTouch = ball.lastTouch ?? 'amber';
    if (kind === 'throw') {
      const team = lastTouch === 'amber' ? 'teal' : 'amber';
      const taker = nearestToBall(teamPlayers(team));
      ball.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.width - 14, ball.x));
      ball.y = ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 16 : PITCH.y + PITCH.height - 16;
      placeBall(ball, ball.x, ball.y);
      state.carrier = taker;
      state.possession = team;
      state.lastEvent = 'Throw-in — play resumes on the touchline.';
      return 0;
    }
    // Goal kick: the defending keeper takes it.
    const defending = ball.x < PITCH.x + PITCH.width / 2 ? 'amber' : 'teal';
    const keeper = teamPlayers(defending).find((p) => p.role === 'GK');
    const mouth = defendGoalMouth(attackDir(defending));
    placeBall(ball, mouth.x + attackDir(defending) * 30, PITCH.y + PITCH.height / 2);
    state.carrier = keeper;
    state.possession = defending;
    keeper.x = ball.x;
    keeper.y = ball.y;
    state.lastEvent = 'Goal kick — the keeper restarts from his box.';
    return 0;
  }

  function checkDeadBall() {
    if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.height + 2) return restartAfterDeadBall('throw');
    if (ball.x < PITCH.x - 2 || ball.x > PITCH.x + PITCH.width + 2) return restartAfterDeadBall('kick');
    return 0;
  }

  function tryPickup() {
    if (state.carrier) return 0;
    if (ball.passTarget) {
      const receiver = ball.passTarget;
      if (Math.hypot(ball.x - receiver.x, ball.y - receiver.y) < PASS.receiveRadius) {
        receiver.passIncoming = false;
        state.carrier = receiver;
        state.possession = receiver.team;
        ball.passTarget = null;
        ball.vx = 0;
        ball.vy = 0;
        return 0;
      }
      // A defender in the lane cuts the pass out.
      for (const defender of opponentsOf(receiver.team)) {
        if (Math.hypot(ball.x - defender.x, ball.y - defender.y) < 20 && ball.z < 20) {
          receiver.passIncoming = false;
          state.carrier = defender;
          state.possession = defender.team;
          ball.passTarget = null;
          ball.vx = 0;
          ball.vy = 0;
          state.lastEvent = 'Intercepted! The pass is cut out on the lane.';
          return 0;
        }
      }
      if (passArrived(ball, receiver)) {
        receiver.passIncoming = false;
        ball.passTarget = null;
      }
      return 0;
    }
    if (ball.shotBy) return 0;
    if (ballSpeed(ball) > 320 || ball.z > 26) return 0;
    for (const player of allPlayers()) {
      if (Math.hypot(player.x - ball.x, player.y - ball.y) < PLAYER.controlRadius) {
        state.carrier = player;
        state.possession = player.team;
        ball.vx = 0;
        ball.vy = 0;
        return 0;
      }
    }
    return 0;
  }

  function tryTackle() {
    const carrier = state.carrier;
    if (!carrier) return 0;
    for (const defender of opponentsOf(carrier.team)) {
      if (defender.tackleTimer > 0) continue;
      const dist = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
      if (dist < PLAYER.tackleRadius) {
        // One attempt, then a breather whether it worked or not: a tackle is a
        // duel, not a magnet. A tired carrier or a full-speed challenge is
        // easier to win.
        defender.tackleTimer = 0.7;
        const tired = carrier.stamina < 40 ? 0.25 : 0;
        const charging = Math.hypot(defender.vx, defender.vy) > 200 ? 0.15 : 0;
        if (random() < 0.4 + tired + charging) {
          state.carrier = defender;
          state.possession = defender.team;
          state.lastEvent = `Tackle! ${TEAMS[defender.team].name} win it back.`;
          return EVENT_TACKLE;
        }
      }
    }
    return 0;
  }

  function tryKeeperSave() {
    if (!ball.shotBy) return 0;
    const defending = ball.shotBy === 'amber' ? 'teal' : 'amber';
    const keeper = teamPlayers(defending).find((p) => p.role === 'GK');
    const goal = attackGoalCentre(attackDir(ball.shotBy));
    const distToLine = Math.abs(goal.x - ball.x);
    if (distToLine > 260) return 0;
    const read = keeperRead(ball, keeper, attackDir(ball.shotBy));
    if (read.time > 0 && read.reaches) {
      keeper.dive = 0.7;
      keeper.diveDir = Math.sign(read.crossY - keeper.y) || 1;
      kickBall(ball, keeper.x - attackDir(ball.shotBy) * 120, keeper.y + keeper.diveDir * 60, 300, 160, defending, null);
      ball.shotBy = null;
      state.lastEvent = 'Saved! The keeper gets a glove to it.';
      excite(crowd, 0.4);
      return EVENT_SAVE;
    }
    return 0;
  }

  function aiCarrierMove(carrier, dt) {
    const dir = attackDir(carrier.team);
    const mates = teamPlayers(carrier.team);
    const defenders = opponentsOf(carrier.team);
    const goal = attackGoalCentre(dir);
    const distGoal = distanceToGoal(carrier, dir);
    const pressed = defenders.some((d) => Math.hypot(d.x - carrier.x, d.y - carrier.y) < 55);
    if (inShootingRange(carrier, dir) && (!pressed || random() < 0.5) && random() < 0.75) {
      state.shotTarget = takeShot(ball, carrier, dir, random);
      state.carrier = null;
      state.possession = null;
      excite(crowd, 0.35);
      return EVENT_SHOT;
    }
    if (pressed) {
      const aim = { x: carrier.fx, y: carrier.fy };
      const receiver = playPass(ball, carrier, mates, defenders, aim, dir);
      if (receiver) {
        state.carrier = null;
        state.possession = null;
        return EVENT_PASS;
      }
    }
    // Dribble at the goal, steering away from the nearest defender.
    let tx = goal.x - dir * 60;
    let ty = goal.y;
    let nearest = null;
    let nearestDist = Infinity;
    for (const defender of defenders) {
      const dist = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = defender;
      }
    }
    if (nearest && nearestDist < 90) {
      const away = carrier.y < nearest.y ? -1 : 1;
      ty = carrier.y + away * 90;
      tx = carrier.x + dir * 120;
    }
    const speed = nearest && nearestDist <= 90
      ? PLAYER.walkSpeed * 1.05 * speedFactor(carrier, false)
      : PLAYER.sprintSpeed * speedFactor(carrier, true);
    const sprinting = !nearest || nearestDist > 90;
    const moving = movePlayer(carrier, tx, ty, speed, dt);
    updateStamina(carrier, dt, sprinting && carrier.stamina > 30, moving);
    return 0;
  }

  function aiTeammateMove(player, dt) {
    const hasBall = state.possession === player.team;
    const dir = attackDir(player.team);
    // A pass is coming to this man: run onto the ball, do not hold the shape.
    if (ball.passTarget === player) {
      const moving = movePlayer(player, ball.x + ball.vx * 0.2, ball.y + ball.vy * 0.2, PLAYER.sprintSpeed * speedFactor(player, true), dt);
      updateStamina(player, dt, true, moving);
      return;
    }
    if (player.role === 'GK') {
      const spot = shapeSpot(player, ball, hasBall, dir);
      const moving = movePlayer(player, spot.x, spot.y, PLAYER.walkSpeed * 0.8, dt);
      updateStamina(player, dt, false, moving);
      return;
    }
    if (!hasBall && state.carrier) {
      const { first, second } = pressPair(opponentsOf(state.carrier.team), state.carrier);
      if (player === first) {
        const target = pressTarget(player, state.carrier);
        const moving = movePlayer(player, target.x, target.y, PLAYER.sprintSpeed * pressSpeed(player, state.carrier), dt);
        updateStamina(player, dt, true, moving);
        return;
      }
      if (player === second) {
        const target = coverTarget(player, state.carrier, teamPlayers(state.carrier.team));
        const moving = movePlayer(player, target.x, target.y, PLAYER.walkSpeed, dt);
        updateStamina(player, dt, false, moving);
        return;
      }
    }
    if (state.carrier && state.carrier.team === player.team) {
      const run = supportRun(player, state.carrier, dir, ball);
      if (run) {
        const moving = movePlayer(player, run.x, run.y, PLAYER.walkSpeed * 1.15, dt);
        updateStamina(player, dt, false, moving);
        return;
      }
    }
    const spot = shapeSpot(player, ball, hasBall, dir);
    const moving = movePlayer(player, spot.x, spot.y, PLAYER.walkSpeed, dt);
    updateStamina(player, dt, false, moving);
  }

  /**
   * Drive the human's man with a move vector and action flags, as main.js reads
   * them from the keyboard and mouse. Returns events as bit flags.
   */
  function humanStep(move, sprinting, actions, click, dt) {
    const controlled = state.controlled;
    let events = 0;
    if (state.carrier === controlled) {
      const speed = PLAYER.walkSpeed * speedFactor(controlled, sprinting && controlled.stamina > 0);
      const moving = movePlayer(
        controlled,
        controlled.x + move.x * 100,
        controlled.y + move.y * 100,
        sprinting ? PLAYER.sprintSpeed * speedFactor(controlled, true) : speed,
        dt,
      );
      updateStamina(controlled, dt, sprinting, moving);
      if (actions & ACTION_PASS) {
        const aim = move.x !== 0 || move.y !== 0 ? move : { x: controlled.fx, y: controlled.fy };
        const receiver = playPass(ball, controlled, teamPlayers('amber'), state.teal, aim, 1);
        if (receiver) {
          state.carrier = null;
          state.possession = null;
          events |= EVENT_PASS;
        }
      } else if (actions & ACTION_SHOOT) {
        if (click) {
          const dist = Math.hypot(click.x - controlled.x, click.y - controlled.y);
          const power = Math.min(SHOT.maxPower, 320 + dist);
          kickBall(ball, click.x, click.y, power, SHOT.rise * 0.8, 'amber', null);
          ball.shotBy = 'amber';
          state.shotTarget = { x: click.x, y: click.y, onTarget: true };
          state.carrier = null;
          state.possession = null;
          excite(crowd, 0.35);
          events |= EVENT_SHOT;
        } else {
          state.shotTarget = takeShot(ball, controlled, 1, random);
          state.carrier = null;
          state.possession = null;
          excite(crowd, 0.35);
          events |= EVENT_SHOT;
        }
      }
    } else {
      const speed = sprinting ? PLAYER.sprintSpeed * speedFactor(controlled, true) : PLAYER.walkSpeed * speedFactor(controlled, false);
      const moving = movePlayer(
        controlled,
        controlled.x + move.x * 100,
        controlled.y + move.y * 100,
        speed,
        dt,
      );
      updateStamina(controlled, dt, sprinting, moving);
    }
    return events;
  }

  function switchControl() {
    if (state.possession === 'amber') {
      if (state.carrier && state.carrier.team === 'amber') state.controlled = state.carrier;
    } else if (state.possession === 'teal') {
      state.controlled = nearestToBall(state.amber.filter((p) => p.role !== 'GK'));
    } else {
      state.controlled = nearestToBall(state.amber);
    }
  }

  function step(dt, input) {
    let events = 0;
    state.time += dt;
    stepCrowd(crowd, dt);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = '';

    if (state.phase === PHASE_FULLTIME) {
      for (const player of allPlayers()) integratePlayer(player, dt);
      return 0;
    }

    if (state.phase === PHASE_KICKOFF || state.phase === PHASE_GOAL || state.phase === PHASE_HALFTIME) {
      state.phaseTimer -= dt;
      for (const player of allPlayers()) integratePlayer(player, dt);
      if (state.phaseTimer <= 0) {
        if (state.phase === PHASE_HALFTIME) {
          state.half = 2;
          kickoffPositions('teal');
          state.phase = PHASE_KICKOFF;
          state.phaseTimer = KICKOFF.countdown;
          state.banner = 'SECOND HALF — Gulls kick off';
          state.bannerTimer = 2.5;
          state.lastEvent = 'Second half — Teal Gulls kick off at the docks.';
          events |= EVENT_KICKOFF;
        } else if (state.phase === PHASE_GOAL) {
          const conceded = state.lastGoalTeam === 'amber' ? 'teal' : 'amber';
          kickoffPositions(conceded);
          state.phase = PHASE_KICKOFF;
          state.phaseTimer = KICKOFF.countdown;
          events |= EVENT_KICKOFF;
        } else {
          state.phase = PHASE_PLAY;
          events |= EVENT_KICKOFF;
        }
      }
      return events;
    }

    // PHASE_PLAY: the clock runs, and only the clock can end the match.
    state.elapsed += dt;
    if (state.elapsed >= HALF_SECONDS && state.half === 1) {
      state.half = 1;
      state.phase = PHASE_HALFTIME;
      state.phaseTimer = KICKOFF.halfTime;
      state.banner = 'HALF TIME';
      state.bannerTimer = KICKOFF.halfTime;
      state.lastEvent = `Half time — ${TEAMS.amber.name} ${state.score.amber} — ${state.score.teal} ${TEAMS.teal.name}.`;
      state.carrier = null;
      state.possession = null;
      return EVENT_HALFTIME;
    }
    if (state.elapsed >= HALF_SECONDS * 2) {
      state.phase = PHASE_FULLTIME;
      state.banner = state.score.amber === state.score.teal
        ? `FULL TIME — DRAW ${state.score.amber} — ${state.score.teal}`
        : `FULL TIME — ${state.score.amber > state.score.teal ? TEAMS.amber.name : TEAMS.teal.name} WIN ${state.score.amber} — ${state.score.teal}`;
      state.bannerTimer = 999;
      state.lastEvent = `Full time at the docks — ${TEAMS.amber.name} ${state.score.amber}, ${TEAMS.teal.name} ${state.score.teal}.`;
      excite(crowd, 0.8);
      return EVENT_FULLTIME;
    }

    stepBall(ball, dt);
    events |= checkGoal();
    if (state.phase !== PHASE_PLAY) return events;
    events |= checkDeadBall();
    if (state.phase !== PHASE_PLAY) return events;
    events |= tryKeeperSave();
    events |= tryPickup();

    // The ball carrier dribbles: the ball stays at his feet.
    if (state.carrier) {
      const carrier = state.carrier;
      ball.x = carrier.x + carrier.fx * PLAYER.dribbleGap;
      ball.y = carrier.y + carrier.fy * PLAYER.dribbleGap;
      ball.z = 0;
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
    }

    if (input) {
      events |= humanStep(input.move, input.sprinting, input.actions, input.click, dt);
    }

    // Everyone else plays by the AI: the teal carrier, and all off-ball players.
    for (const player of allPlayers()) {
      if (player === state.controlled) continue;
      if (player === state.carrier) {
        if (player.team === 'teal') events |= aiCarrierMove(player, dt);
        continue;
      }
      aiTeammateMove(player, dt);
    }
    // The amber carrier is the human's man; when the autopilot drives him, the
    // caller passes input as null and the AI takes him too.
    if (!input && state.carrier && state.carrier.team === 'amber') {
      events |= aiCarrierMove(state.carrier, dt);
    }

    events |= tryTackle();
    for (const player of allPlayers()) integratePlayer(player, dt);
    separatePlayers();
    switchControl();
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    clockText,
    matchMinute,
    nearestToBall,
    kickoffPositions,
    ballIsLoose: () => ballIsLoose(ball),
  };
}
