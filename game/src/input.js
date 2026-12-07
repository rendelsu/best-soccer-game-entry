// Keyboard and mouse state, translated into one movement intent per frame.
// The game reads this, never the raw events, so keys can be rebound in one place.
export function createInput() {
  return {
    keys: new Set(),
    moveX: 0, moveY: 0, sprint: false,
    passPressed: false, shootPressed: false,
    passX: undefined, passY: undefined,
    clickX: null, clickY: null, clickFresh: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'pass', KeyZ: 'pass',
  KeyX: 'shoot', KeyK: 'shoot',
  Tab: 'switch', KeyQ: 'switch',
  KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart', Enter: 'start',
};

export function attachInput(input, canvas, handlers) {
  window.addEventListener('keydown', (ev) => {
    const action = KEYMAP[ev.code];
    if (!action) return;
    if (action === 'pass' || action === 'shoot' || action === 'switch' || action === 'pause' || action === 'restart' || action === 'start') {
      if (!ev.repeat) handlers.onAction(action);
      ev.preventDefault();
      return;
    }
    input.keys.add(action);
    ev.preventDefault();
  });
  window.addEventListener('keyup', (ev) => {
    const action = KEYMAP[ev.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousedown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = ev.clientX - rect.left;
    input.clickY = ev.clientY - rect.top;
    input.clickFresh = true;
    handlers.onClick(input.clickX, input.clickY);
  });
}

// Read the held keys into a movement intent. Called once per fixed step.
export function pollInput(input) {
  const left = input.keys.has('left') ? 1 : 0;
  const right = input.keys.has('right') ? 1 : 0;
  const up = input.keys.has('up') ? 1 : 0;
  const down = input.keys.has('down') ? 1 : 0;
  input.moveX = right - left;
  input.moveY = down - up;
  input.sprint = input.keys.has('sprint');
  return input;
}
