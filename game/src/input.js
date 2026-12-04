// Starlight Surveyor — keyboard and mouse. One job: turn keys and clicks into the
// controls the world step reads, and expose one-shot actions (confirm, pause, scan).
export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Enter: 'confirm', Space: 'confirm',
  KeyP: 'pause', Escape: 'pause',
  KeyE: 'scan',
  KeyR: 'restart',
  KeyM: 'mute',
};

/** Attach listeners to the window and the canvas; returns the input handle. */
export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  let click = null;

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'confirm'].includes(action)) event.preventDefault();
    if (!event.repeat) {
      held.add(action);
      if (action === 'confirm') queue.push(ACTION_CONFIRM);
      else if (action === 'pause') queue.push(ACTION_PAUSE);
      else if (action === 'scan') queue.push(ACTION_SCAN);
      else if (action === 'restart') queue.push(ACTION_RESTART);
      else if (action === 'mute') queue.push(ACTION_MUTE);
    }
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top, button: event.button };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Held keys as a controls object: { thrust, turn, scan }. */
    controls() {
      const thrust = held.has('up') || false;
      const brake = held.has('down') || false;
      const turn = (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
      return { thrust, brake, turn, scan: held.has('scan') };
    },
    /** One-shot actions pressed since the last call, as a bitmask. */
    takeActions() {
      let actions = ACTION_NONE;
      while (queue.length > 0) actions |= queue.shift();
      return actions;
    },
    /** The latest canvas click since the last call, or null. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Whether a key is currently held. */
    isHeld(action) {
      return held.has(action);
    },
  };
}
