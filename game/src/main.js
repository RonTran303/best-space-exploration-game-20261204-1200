// Starlight Survey — entry point: the game loop, pause/mute, docked-menu
// mouse clicks, and the staged screenshot mode (?shot=start|scan|surface|finish).
import { VIEW_W, VIEW_H } from './config.js';
import { newGame, step, dockAction } from './sim.js';
import { render, dockButtons } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, setMuted, sfx, thrustSound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '20261204');

let state = shotName ? stageShot(shotName) : newGame(seed);
let paused = false;
let lastMode = state.mode;
let lastScanActive = false;
let lastLogLen = state.log.length;

const input = createInput(canvas);

// World coordinates of a canvas point, for the autopilot click.
function toWorld(pt) {
  if (state.mode === 'surface' || !state.rover) {
    const ship = state.ship;
    return { x: ship.x + pt.x - VIEW_W / 2, y: ship.y + pt.y - VIEW_H / 2 };
  }
  return { x: pt.x, y: pt.y };
}

function describeStatus() {
  const ship = state.ship;
  const surveyed = state.world.planets.filter((p) => p.surveyed >= 100).length;
  return `Starlight Survey, sol ${state.sol}, mode ${state.mode}. ` +
    `Fuel ${Math.round(ship.fuel)} percent, hull ${Math.round(ship.hull)} percent, ` +
    `${ship.credits} credits. ${surveyed} of 9 planets surveyed. ` +
    `Latest discovery: ${state.log[0] ? state.log[0].text : 'none yet'}`;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - lastNow) / 1000 || 0.016, 0.05);
  lastNow = now;

  if (shotName) {
    // Staged screenshot: one frozen frame, already built by stageShot.
    render(ctx, state);
    statusEl.textContent = describeStatus();
    window.__shotReady = true;
    return;
  }

  const inp = input.read(toWorld);
  ensureAudio();
  if (inp.mute) { state.muted = !state.muted; setMuted(state.muted); }
  if (inp.pause && (state.mode === 'space' || state.mode === 'surface')) paused = !paused;

  // Docked menu: mouse clicks land on the same actions as keys 1-6/L.
  if (state.mode === 'docked') {
    if (inp.click) {
      for (const b of dockButtons()) {
        if (inp.click.sx >= b.x && inp.click.sx <= b.x + b.w && inp.click.sy >= b.y && inp.click.sy <= b.y + b.h) {
          state.dockMsg = dockAction(state, b.id);
          if (b.id === 'launch') sfx('dock');
          else sfx('coin');
        }
      }
    }
    const keys = [inp.key1, inp.key2, inp.key3, inp.key4, inp.key5, inp.key6];
    const actions = ['refuel', 'sell', 'buy:tank', 'buy:scanner', 'buy:cargo', 'buy:engine'];
    keys.forEach((k, i) => {
      if (k) { state.dockMsg = dockAction(state, actions[i]); sfx('coin'); }
    });
    if (inp.keyL) { state.dockMsg = dockAction(state, 'launch'); sfx('dock'); }
    inp.interact = false; // E is for docking, not for launching from the menu
  }

  if (!paused) step(state, inp, dt);
  thrustSound(!paused && state.mode === 'space' && state.thrusting && inp.up);

  // Sound cues on state changes.
  if (state.mode !== lastMode) {
    if (state.mode === 'docked') sfx('dock');
    if (state.mode === 'surface') sfx('land');
    if (state.mode === 'won') sfx('win');
    if (state.mode === 'over') sfx('lose');
    lastMode = state.mode;
  }
  if (state.scan.active && !lastScanActive) sfx('scan');
  lastScanActive = state.scan.active;
  if (state.log.length > lastLogLen) {
    const latest = state.log[0];
    if (latest.kind === 'find') sfx('discover');
    if (latest.kind === 'warn') sfx('alarm');
    lastLogLen = state.log.length;
  }

  render(ctx, state);
  statusEl.textContent = describeStatus();
}

let lastNow = performance.now();
requestAnimationFrame(frame);
