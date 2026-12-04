// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (confirm, scan, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. A mouse click
// sets a navigation waypoint the ship can steer itself toward.

export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_PAUSE = 4;

const THRUST_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const SCAN = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let waypoint = null;
  let scanHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.code in THRUST_KEYS) held.add(event.code);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SCAN.has(event.code)) {
      scanHeld = true;
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (event.code in THRUST_KEYS) held.delete(event.code);
    else if (SCAN.has(event.code)) scanHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    scanHeld = false;
  });
  // A click both confirms (launch on the title screen, restart on the end
  // screen) and drops a navigation waypoint the ship steers itself toward.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    waypoint = { x: event.clientX - rect.left, y: event.clientY - rect.top, screen: true };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held thrust direction, each component -1, 0 or 1, normalised. */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const vector = THRUST_KEYS[code];
        x += vector[0];
        y += vector[1];
      }
      const length = Math.hypot(x, y);
      if (length === 0) return { x: 0, y: 0 };
      return { x: x / length, y: y / length };
    },
    /** True while the scan key is held down. */
    scanning() {
      return scanHeld;
    },
    /** The latest click waypoint in screen pixels, or null. */
    takeWaypoint() {
      const point = waypoint;
      waypoint = null;
      return point;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
