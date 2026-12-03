// Keyboard and mouse: turns held keys into throttle, brake, steer and handbrake, and remembers clicks.

const held = new Set();
const pressedThisFrame = new Set();
const mouse = { x: 0, y: 0, clicked: false, moved: false };

const DRIVE_KEYS = {
  throttle: ['ArrowUp', 'KeyW'],
  brake: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  handbrake: ['Space'],
};

export function listenForInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (!held.has(event.code)) pressedThisFrame.add(event.code);
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  // A key released while the tab is hidden never sends keyup; drop everything so the car does not drive on by itself.
  document.addEventListener('visibilitychange', () => held.clear());
  canvas.addEventListener('mousemove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * canvas.width;
    mouse.y = ((event.clientY - box.top) / box.height) * canvas.height;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * canvas.width;
    mouse.y = ((event.clientY - box.top) / box.height) * canvas.height;
    mouse.clicked = true;
  });
}

const anyHeld = (codes) => codes.some((code) => held.has(code));

/** What the driver's hands and feet are doing right now. */
export function readDriverControls() {
  return {
    throttle: anyHeld(DRIVE_KEYS.throttle) ? 1 : 0,
    brake: anyHeld(DRIVE_KEYS.brake) ? 1 : 0,
    steer: (anyHeld(DRIVE_KEYS.right) ? 1 : 0) - (anyHeld(DRIVE_KEYS.left) ? 1 : 0),
    handbrake: anyHeld(DRIVE_KEYS.handbrake),
  };
}

export function wasPressed(...codes) {
  return codes.some((code) => pressedThisFrame.has(code));
}

export function readMouse() {
  return mouse;
}

/** Call once at the end of every frame so a key press or click is seen exactly once. */
export function endInputFrame() {
  pressedThisFrame.clear();
  mouse.clicked = false;
  mouse.moved = false;
}
