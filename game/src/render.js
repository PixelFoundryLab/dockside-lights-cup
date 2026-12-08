// The renderer: everything the eye sees, drawn in code — no images, no emoji.
// Floodlit pitch with mowed stripes and full markings, two stands of fans who jump
// on a goal, goals with nets, players in readable kits with shadows and numbers,
// a ball with a motion trail and a shadow that shrinks as it rises, rain under the
// lights, and a scoreboard with the cup name, the score and the clock.

import {
  FONT, GOAL, PALETTE, PITCH, TEAMS, VIEW,
} from './config.js';
import { fanJump } from './crowd.js';
import { staminaFraction } from './stamina.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_HALFTIME, PHASE_KICKOFF } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(state) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, VIEW.width, PITCH.y - 8);
    ctx.fillRect(0, PITCH.y + PITCH.height + 8, VIEW.width, VIEW.height - PITCH.y - PITCH.height - 8);
    ctx.fillStyle = PALETTE.standEdge;
    ctx.fillRect(0, PITCH.y - 8, VIEW.width, 4);
    ctx.fillRect(0, PITCH.y + PITCH.height + 4, VIEW.width, 4);
    // The fans, jumping with the excitement of the moment.
    for (const fan of state.crowd.fans) {
      const jump = fanJump(fan, state.crowd, state.time);
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // The chant line, when the stands are singing: a pill over the bottom stand.
    if (state.crowd.chant) {
      ctx.font = `700 15px ${FONT}`;
      const width = ctx.measureText(state.crowd.chant).width + 28;
      const cx = (VIEW.width - width) / 2;
      const cy = PITCH.y + PITCH.height + 18;
      ctx.fillStyle = 'rgba(16,24,46,0.92)';
      roundRect(cx, cy, width, 24, 12);
      ctx.fill();
      ctx.strokeStyle = PALETTE.bannerEdge;
      ctx.lineWidth = 1.5;
      roundRect(cx, cy, width, 24, 12);
      ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      ctx.textAlign = 'center';
      ctx.fillText(state.crowd.chant, VIEW.width / 2, cy + 17);
    }
  }

  function drawFloodlights() {
    const glow = ctx.createRadialGradient(90, 10, 10, 90, 10, 420);
    glow.addColorStop(0, 'rgba(255,244,200,0.16)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 500, 300);
    const glow2 = ctx.createRadialGradient(VIEW.width - 90, 10, 10, VIEW.width - 90, 10, 420);
    glow2.addColorStop(0, 'rgba(255,244,200,0.16)');
    glow2.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(VIEW.width - 500, 0, 500, 300);
  }

  function drawPitch() {
    // Mowed stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.pitchLine;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.pitchLine;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const boxX = left ? PITCH.x : PITCH.x + PITCH.width - 150;
      const sixX = left ? PITCH.x : PITCH.x + PITCH.width - 62;
      const spotX = left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
      ctx.strokeRect(boxX, CENTRE.y - 132, 150, 264);
      ctx.strokeRect(sixX, CENTRE.y - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(spotX, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      const arcX = spotX;
      const start = left ? -Math.PI / 3 : Math.PI * (2 / 3);
      const end = left ? Math.PI / 3 : Math.PI * (4 / 3);
      ctx.arc(arcX, CENTRE.y, 62, start, end);
      ctx.stroke();
    }
    // Corner arcs.
    ctx.lineWidth = 2;
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    const left = side === 0;
    const x = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    const top = CENTRE.y - GOAL.halfWidth;
    const height = GOAL.halfWidth * 2;
    // Net: a pale mesh inside the frame.
    ctx.fillStyle = 'rgba(240,244,240,0.16)';
    ctx.fillRect(x, top, GOAL.depth, height);
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + (i * GOAL.depth) / 4, top);
      ctx.lineTo(x + (i * GOAL.depth) / 4, top + height);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x, top + (i * height) / 6);
      ctx.lineTo(x + GOAL.depth, top + (i * height) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = PALETTE.goalFrame;
    ctx.lineWidth = GOAL.post;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, top);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, top + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + GOAL.depth, top);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, top + height);
    ctx.lineTo(x + GOAL.depth, top + height);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function drawPlayer(player, isControlled, isPassTarget) {
    const team = TEAMS[player.team];
    const r = 13;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + 10, r + 2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled ring and pass-target ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isPassTarget) {
      ctx.strokeStyle = team.shirt;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(player.x, player.y, r + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Legs: two short socks below the body.
    ctx.fillStyle = team.shorts;
    ctx.fillRect(player.x - 8, player.y + 6, 6, 9);
    ctx.fillRect(player.x + 2, player.y + 6, 6, 9);
    // Body: shirt circle with a darker rim and a light top for the floodlight.
    ctx.fillStyle = team.shirtDark;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x - 1, player.y - 1, r - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(player.x - 4, player.y - 5, 4, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(player.x, player.y - r - 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(player.x, player.y - r - 6, 6.5, Math.PI, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const number = player.role === 'GK' ? '1' : player.role === 'DF' ? String(player.index + 1) : player.role === 'MF' ? '8' : '9';
    ctx.fillText(number, player.x, player.y + 1);
    ctx.textBaseline = 'alphabetic';
    // Keeper mid-dive leans hard to one side.
    if (player.dive > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + player.diveDir * 22, player.y - 6);
      ctx.stroke();
    }
    // A celebrating scorer jumps.
    if (player.celebrate > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('★', player.x, player.y - r - 18 - Math.sin(player.celebrate * 9) * 4);
    }
  }

  function drawBall(ball) {
    // Trail: fading ghosts of where the ball has been, so speed reads.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const point = ball.trail[i];
      const age = i / ball.trail.length;
      ctx.fillStyle = `rgba(244,241,230,${(age * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y - point.z, 3 + age * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const x = ball.x;
    const y = ball.y - ball.z;
    // Shadow on the grass, shrinking as the ball rises.
    const shadowScale = Math.max(0.35, 1 - ball.z / 260);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball: white with dark patches and a bright top.
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(x - 1, y - 1, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(x - 1, y - 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 4, y + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(x - 3, y - 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state, clock) {
    const w = 720;
    const h = 58;
    const x = (VIEW.width - w) / 2;
    const y = 6;
    ctx.fillStyle = PALETTE.banner;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.bannerEdge;
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('DOCKSIDE LIGHTS CUP  •  SEMI-FINAL', VIEW.width / 2, y + 15);
    ctx.font = `800 22px ${FONT}`;
    ctx.fillStyle = PALETTE.amber;
    ctx.textAlign = 'right';
    ctx.fillText('AMBER CRANES', x + 250, y + 44);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score.amber} — ${state.score.teal}`, VIEW.width / 2, y + 44);
    ctx.fillStyle = PALETTE.teal;
    ctx.textAlign = 'left';
    ctx.fillText('TEAL GULLS', x + 465, y + 44);
    // Clock and half, at the right end of the bar, clear of the team name.
    ctx.fillStyle = PALETTE.whistle;
    ctx.textAlign = 'right';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`${state.half === 1 ? '1ST' : '2ND'}  ${clock}`, x + w - 14, y + 43);
    // The event ticker under the bar, on its own dark pill so it reads on grass.
    ctx.font = `400 13px ${FONT}`;
    const tickWidth = ctx.measureText(state.lastEvent).width + 24;
    const tickX = (VIEW.width - tickWidth) / 2;
    const tickY = y + h + 6;
    ctx.fillStyle = 'rgba(11,16,32,0.75)';
    roundRect(tickX, tickY, tickWidth, 20, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(242,245,242,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(state.lastEvent, VIEW.width / 2, tickY + 14);
  }

  function drawStaminaBar(state) {
    const player = state.controlled;
    if (!player) return;
    const x = 14;
    const y = VIEW.height - 40;
    const w = 170;
    ctx.fillStyle = '#10182e';
    roundRect(x, y, w, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,245,242,0.35)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, 34, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`YOU — ${TEAMS[player.team].name} #${player.role === 'GK' ? '1' : player.role === 'MF' ? '8' : player.role === 'FW' ? '9' : player.index + 1}`, x + 8, y + 13);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(x + 8, y + 19, w - 16, 7, 3);
    ctx.fill();
    const frac = staminaFraction(player);
    ctx.fillStyle = frac > 0.5 ? '#58d68d' : frac > 0.25 ? '#f5a623' : '#e5534b';
    roundRect(x + 8, y + 19, (w - 16) * frac, 7, 3);
    ctx.fill();
  }

  function drawHints() {
    const text = 'WASD / arrows move  •  SPACE pass  •  X or click shoot  •  SHIFT sprint  •  P pause';
    ctx.font = `400 12px ${FONT}`;
    const width = ctx.measureText(text).width + 20;
    const x = VIEW.width - 16 - width;
    const y = VIEW.height - 34;
    ctx.fillStyle = 'rgba(16,24,46,0.9)';
    roundRect(x, y, width, 22, 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(242,245,242,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 10, y + 15);
  }

  function drawRain(state) {
    ctx.strokeStyle = PALETTE.rain;
    ctx.lineWidth = 1;
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + state.time * 260) % (VIEW.width + 40)) - 20;
      const y = ((i * 97 + state.time * 720) % (VIEW.height + 30)) - 15;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
      ctx.stroke();
    }
  }

  function drawBanner(state) {
    if (!state.banner) return;
    ctx.fillStyle = 'rgba(11,16,32,0.72)';
    ctx.fillRect(0, VIEW.height / 2 - 52, VIEW.width, 84);
    ctx.fillStyle = PALETTE.bannerEdge;
    ctx.fillRect(0, VIEW.height / 2 - 52, VIEW.width, 3);
    ctx.fillRect(0, VIEW.height / 2 + 29, VIEW.width, 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, VIEW.width / 2, VIEW.height / 2 + 12);
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(11,16,32,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.bannerEdge;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('DOCKSIDE LIGHTS CUP', VIEW.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('Rainy night at the docks — Cranes v Gulls, semi-final', VIEW.width / 2, 258);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Five-a-side under the floodlights. Two halves, one cup place on the line.', VIEW.width / 2, 292);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('AMBER CRANES  —  Crane Berth 7', VIEW.width / 2, 350);
    ctx.fillStyle = PALETTE.teal;
    ctx.fillText('TEAL GULLS  —  Gull Pier 3', VIEW.width / 2, 382);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('Press SPACE or click to kick off', VIEW.width / 2, 452);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('WASD / arrows move  •  SPACE pass  •  X or click shoot  •  SHIFT sprint  •  P pause', VIEW.width / 2, 492);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(11,16,32,0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Press P or SPACE to carry on', VIEW.width / 2, VIEW.height / 2 + 36);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(11,16,32,0.72)';
    ctx.fillRect(0, VIEW.height / 2 - 90, VIEW.width, 150);
    ctx.fillStyle = PALETTE.bannerEdge;
    ctx.fillRect(0, VIEW.height / 2 - 90, VIEW.width, 3);
    ctx.fillRect(0, VIEW.height / 2 + 57, VIEW.width, 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(state.banner, VIEW.width / 2, VIEW.height / 2 - 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Press SPACE to play it again', VIEW.width / 2, VIEW.height / 2 + 24);
  }

  function draw(state, screen, clock) {
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawStands(state);
    drawPitch();
    drawGoal(0);
    drawGoal(1);
    drawFloodlights();
    // Players: the ball carrier last, so he is never hidden.
    const players = [...state.amber, ...state.teal].sort(
      (a, b) => (a === state.carrier ? 1 : 0) - (b === state.carrier ? 1 : 0),
    );
    for (const player of players) {
      const isControlled = player === state.controlled && screen === SCREEN_PLAY;
      const isPassTarget = state.ball.passTarget === player;
      drawPlayer(player, isControlled, isPassTarget);
    }
    drawBall(state.ball);
    drawRain(state);
    drawScoreboard(state, clock);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawStaminaBar(state);
    if (screen === SCREEN_PLAY) drawHints();
    // The kickoff / goal / half-time banner only over live play, never over the
    // title or the full-time panel, which carry their own words.
    if ((state.phase === PHASE_GOAL || state.phase === PHASE_HALFTIME || state.phase === PHASE_KICKOFF)
      && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) drawBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER || state.phase === PHASE_FULLTIME) drawFullTime(state);
  }

  return { draw };
}
