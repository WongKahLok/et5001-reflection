/* ==========================================================================
   INPUT — keyboard + on-screen pad.
   Game code asks things like Input.held('left') or Input.pressed('action').
   ========================================================================== */
const Input = (() => {
  // keyboard key → game action  (change these to remap controls)
  const KEYS = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    KeyE: 'action', Space: 'action', Enter: 'action', NumpadEnter: 'action', KeyZ: 'action',
    Escape: 'cancel', KeyX: 'cancel',
    ShiftLeft: 'run', ShiftRight: 'run',
    KeyM: 'mute',
    F3: 'debug', Backquote: 'debug',
  };
  const MOVES = ['up', 'down', 'left', 'right'];

  const held = new Set();     // keys being held down right now
  const pressed = new Set();  // keys pressed since the last frame

  addEventListener('keydown', (e) => {
    const act = KEYS[e.code];
    if (!act || e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
    e.preventDefault();
    if (e.repeat) return; // after clear() a key only counts again once it is let go
    pressed.add(act);
    held.add(act);
  });
  addEventListener('keyup', (e) => {
    const act = KEYS[e.code];
    if (act) held.delete(act);
  });
  addEventListener('blur', () => held.clear());

  return {
    held: (a) => held.has(a),
    pressed: (a) => pressed.has(a),
    /** Was a direction pressed just now? */
    moved: () => MOVES.some((m) => pressed.has(m)),
    /** Direction from arrows / WASD / pad: x and y are -1, 0 or 1. */
    axis() {
      return {
        x: (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
        y: (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0),
      };
    },
    press(a) { pressed.add(a); held.add(a); },   // used by the touch pad
    release(a) { held.delete(a); },
    endFrame() { pressed.clear(); },
    clear() { held.clear(); pressed.clear(); },
  };
})();
