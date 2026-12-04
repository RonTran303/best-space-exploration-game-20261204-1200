// Synthesised sound for Starlight Survey — every sound is a small WebAudio
// patch, no audio files and no network. The context starts on the first
// user gesture, as browsers require.
let ctx = null;
let master = null;
let muted = false;
let thrustNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'scan':    tone(880, 0.5, 'sine', 0.25, 1760); break;
    case 'mine':    tone(220, 0.12, 'square', 0.16, 330); break;
    case 'discover': tone(523, 0.35, 'sine', 0.25); tone(784, 0.5, 'sine', 0.22); break;
    case 'dock':    tone(392, 0.25, 'triangle', 0.22); tone(523, 0.4, 'triangle', 0.2); break;
    case 'land':    tone(160, 0.3, 'sine', 0.3, 70); break;
    case 'coin':    tone(660, 0.12, 'sine', 0.2, 990); break;
    case 'alarm':   tone(440, 0.3, 'sawtooth', 0.14, 330); break;
    case 'relic':   tone(523, 0.4, 'sine', 0.25); tone(659, 0.4, 'sine', 0.25); tone(784, 0.8, 'sine', 0.25); break;
    case 'win':     tone(523, 0.5, 'triangle', 0.25); tone(659, 0.5, 'triangle', 0.25); tone(784, 0.9, 'triangle', 0.25); break;
    case 'lose':    tone(330, 0.8, 'sawtooth', 0.18, 110); break;
    default: break;
  }
}

// A soft looping rumble while the main engine burns.
export function thrustSound(on) {
  if (!ctx || muted) { on = false; }
  if (on && !thrustNodes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    g.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start();
    thrustNodes = { osc, g };
  } else if (!on && thrustNodes) {
    const { osc, g } = thrustNodes;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 300);
    thrustNodes = null;
  }
}
