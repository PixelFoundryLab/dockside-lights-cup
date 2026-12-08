// Keyboard and mouse input. Held keys give a move direction and a sprint flag;
// one-shot presses (pass, shoot, confirm, pause) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted
// twice. A mouse click on the pitch shoots toward that spot; a click anywhere else
// confirms, like Space.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const PASS = new Set(['Space']);
const SHOOT = new Set(['KeyX', 'KeyK']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  let actions = 0;
  let click = null;

  function press(code) {
    if (UP.has(code)) held.up = true;
    else if (DOWN.has(code)) held.down = true;
    else if (LEFT.has(code)) held.left = true;
    else if (RIGHT.has(code)) held.right = true;
    else if (SPRINT.has(code)) held.sprint = true;
    else if (PASS.has(code)) actions |= ACTION_PASS;
    else if (SHOOT.has(code)) actions |= ACTION_SHOOT;
    else if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else return false;
    return true;
  }

  function release(code) {
    if (UP.has(code)) held.up = false;
    else if (DOWN.has(code)) held.down = false;
    else if (LEFT.has(code)) held.left = false;
    else if (RIGHT.has(code)) held.right = false;
    else if (SPRINT.has(code)) held.sprint = false;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (press(event.code) && !event.repeat) event.preventDefault();
    if (PASS.has(event.code) && event.repeat) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    release(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
    held.sprint = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    actions |= ACTION_SHOOT;
  });

  return {
    /** Normalised move vector from the held keys, or {x:0, y:0}. */
    move() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() {
      return held.sprint;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Put flags back, for bits a screen did not consume (pass and shoot). */
    returnActions(bits) {
      actions |= bits;
    },
    /** The last pointer spot, in canvas pixels, for a mouse shot. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** True while any move key is held: used to aim a pass. */
    hasMove() {
      return held.up || held.down || held.left || held.right;
    },
  };
}
