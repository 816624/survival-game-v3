// Keyboard and mouse state. The game reads this object once per frame; nothing
// here knows about game rules. Keys are tracked by their `code` so WASD and the
// arrow keys both work, and `pressed` fires exactly once per key press.

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function makeInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    pressed: new Set(), // codes pressed since the last frame was consumed
    click: null, // {x, y} in canvas pixels, consumed by the game loop
    clickWorld: null, // same click converted to world coordinates
    consumePressed() {
      const out = this.pressed;
      this.pressed = new Set();
      return out;
    },
  };

  const down = (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    if (e.code === 'Space') e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
  };
  const up = (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.click = { x, y };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}
