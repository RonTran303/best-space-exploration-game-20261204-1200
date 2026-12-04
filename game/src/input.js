// Keyboard + mouse input for Starlight Survey.
// Keys are edge-triggered where the game needs a single press (interact,
// restart, pause, mute); held keys (thrust, steer, mine, scan) stay true
// while held. A mouse click on the starfield sets an autopilot waypoint in
// world coordinates; the canvas scales the page to its 1280x1000 frame.
import { VIEW_W, VIEW_H } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let click = null; // {x, y} in canvas pixels, consumed once
  let mouse = { x: 0, y: 0 };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'scan',
    KeyF: 'mine',
    KeyE: 'interact',
    KeyR: 'restart',
    KeyP: 'pause',
    KeyM: 'mute',
    Enter: 'interact',
    Digit1: 'key1', Digit2: 'key2', Digit3: 'key3',
    Digit4: 'key4', Digit5: 'key5', Digit6: 'key6',
    KeyL: 'keyL',
  };

  function onKeyDown(e) {
    const name = KEYMAP[e.code];
    if (!name) return;
    e.preventDefault();
    if (!e.repeat) pressed.add(name);
    held.add(name);
  }
  function onKeyUp(e) {
    const name = KEYMAP[e.code];
    if (name) held.delete(name);
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (e.clientX - rect.left) * (VIEW_W / rect.width),
      y: (e.clientY - rect.top) * (VIEW_H / rect.height),
    };
  }
  function onMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (e.clientX - rect.left) * (VIEW_W / rect.width),
      y: (e.clientY - rect.top) * (VIEW_H / rect.height),
    };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMove);

  // Read the frame's input and clear the one-shot presses. `toWorld`
  // converts a canvas click into world coordinates for autopilot.
  function read(toWorld) {
    const input = {
      up: held.has('up'),
      down: held.has('down'),
      left: held.has('left'),
      right: held.has('right'),
      scan: held.has('scan'),
      mine: held.has('mine'),
      interact: pressed.has('interact'),
      restart: pressed.has('restart'),
      pause: pressed.has('pause'),
      mute: pressed.has('mute'),
      key1: pressed.has('key1'),
      key2: pressed.has('key2'),
      key3: pressed.has('key3'),
      key4: pressed.has('key4'),
      key5: pressed.has('key5'),
      key6: pressed.has('key6'),
      keyL: pressed.has('keyL'),
      click: null,
      mouse,
    };
    if (click && toWorld) {
      input.click = { wx: toWorld(click).x, wy: toWorld(click).y, sx: click.x, sy: click.y };
    } else if (click) {
      input.click = { sx: click.x, sy: click.y };
    }
    pressed.clear();
    click = null;
    return input;
  }

  return { read };
}
