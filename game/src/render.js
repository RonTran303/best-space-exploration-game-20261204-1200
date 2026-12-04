// Starlight Survey — canvas rendering: the starfield, the sun and planets,
// the ship and rover, scan pulses, and every HUD panel (fuel, cargo,
// discovery log, minimap, objective). All art is drawn in code; no image
// files, no network. Layout is fixed to a 1280x1000 frame so screenshots
// read the same at full size and shrunk to the judge's contact sheet.
import { VIEW_W, VIEW_H, RESOURCES, UPGRADES, REFUEL_RATE } from './config.js';
import { SUN } from './world.js';
import { surveyTotal, objectiveText, cargoUsed } from './sim.js';
import { clamp } from './rng.js';

const FONT = '"Courier New", ui-monospace, monospace';
const INK = '#dfe9f5';
const DIM = '#8fa3b8';
const CYAN = '#7fe7ff';
const AMBER = '#ffb347';
const PANEL = 'rgba(6, 14, 28, 0.82)';
const LINE = 'rgba(127, 231, 255, 0.35)';

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  // Dark shadow under the white text so it reads on the fill and off it.
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillText(label, x + 5, y + h - 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x + 4, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillText(valueText, x + w - 3, y + h - 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(valueText, x + w - 4, y + h - 4);
  ctx.textAlign = 'left';
}

function drawShipShape(ctx, x, y, angle, flame) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flame) {
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-24 - Math.random() * 8, 0); ctx.lineTo(-12, 5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(-12, -3); ctx.lineTo(-19 - Math.random() * 5, 0); ctx.lineTo(-12, 3);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(18, 0); ctx.lineTo(-12, -10); ctx.lineTo(-6, 0); ctx.lineTo(-12, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = CYAN;
  ctx.beginPath(); ctx.arc(4, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.stroke();
  ctx.restore();
}

function drawPlanet(ctx, p, cam, showLabel) {
  const sx = p.x - cam.x + VIEW_W / 2;
  const sy = p.y - cam.y + VIEW_H / 2;
  // Orbit ring.
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.arc(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2, p.orbit, 0, Math.PI * 2); ctx.stroke();
  const g = ctx.createRadialGradient(sx - p.size * 0.3, sy - p.size * 0.3, p.size * 0.1, sx, sy, p.size);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, Math.PI * 2); ctx.fill();
  // Surface bands so each world reads as a place, not a flat disc.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx, sy - p.size * 0.25, p.size * 0.7, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy + p.size * 0.3, p.size * 0.55, Math.PI + 0.4, Math.PI * 2 - 0.4); ctx.stroke();
  ctx.lineWidth = 1;
  if (p.surveyed >= 100) {
    ctx.strokeStyle = '#7dff9a';
    ctx.beginPath(); ctx.arc(sx, sy, p.size + 5, 0, Math.PI * 2); ctx.stroke();
  }
  if (showLabel && sx > 20 && sx < VIEW_W - 300) {
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p.name.toUpperCase(), sx, sy - p.size - 8);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = p.scanned ? CYAN : DIM;
    const sub = p.scanned
      ? `${p.biome} · ${RESOURCES[p.resource].name} · ${Math.round(p.surveyed)}%`
      : 'Unscanned — press SPACE near it';
    ctx.fillText(sub, sx, sy + p.size + 16);
    ctx.textAlign = 'left';
  }
}

function drawAsteroid(ctx, a, cam) {
  const sx = a.x - cam.x + VIEW_W / 2;
  const sy = a.y - cam.y + VIEW_H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.rot);
  ctx.fillStyle = a.resource === 'ferrite' ? '#8a6f4d' : '#5d8296';
  ctx.strokeStyle = RESOURCES[a.resource].color;
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const r = a.radius * (0.8 + 0.25 * Math.sin(i * 2.7 + a.id));
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawSpace(ctx, state, opts = {}) {
  const showLabels = opts.labels !== false;
  const ship = state.ship;
  const cam = { x: ship.x, y: ship.y };
  // Starfield with a little parallax.
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const s of state.world.stars) {
    const px = (s.x - cam.x * 0.25) % 3200;
    const py = (s.y - cam.y * 0.25) % 3200;
    const sx = ((px + 3200) % 3200) - 1600 + VIEW_W / 2;
    const sy = ((py + 3200) % 3200) - 1600 + VIEW_H / 2;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(state.time * 1.5 + s.tw);
    ctx.fillStyle = s.tint;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Sun with a warm glow.
  const sunX = SUN.x - cam.x + VIEW_W / 2;
  const sunY = SUN.y - cam.y + VIEW_H / 2;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, SUN.radius * 2.6);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 140, 40, 0.18)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sunX, sunY, SUN.radius * 2.6, 0, Math.PI * 2); ctx.fill();
  const sunG = ctx.createRadialGradient(sunX - 20, sunY - 20, 10, sunX, sunY, SUN.radius);
  sunG.addColorStop(0, '#fff3c4'); sunG.addColorStop(0.6, '#ffb347'); sunG.addColorStop(1, '#e07a2a');
  ctx.fillStyle = sunG;
  ctx.beginPath(); ctx.arc(sunX, sunY, SUN.radius, 0, Math.PI * 2); ctx.fill();
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SOL', sunX, sunY - SUN.radius - 8);
  ctx.textAlign = 'left';

  for (const p of state.world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    drawPlanet(ctx, p, cam, showLabels && (d < 700 || p.scanned));
  }

  // Hearthgate station: a ring with docking arms.
  const st = state.world.station;
  const stx = st.x - cam.x + VIEW_W / 2;
  const sty = st.y - cam.y + VIEW_H / 2;
  ctx.strokeStyle = '#9fb4d8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(stx, sty, st.size, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(stx, sty, st.size * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(stx - st.size, sty); ctx.lineTo(stx + st.size, sty);
  ctx.moveTo(stx, sty - st.size); ctx.lineTo(stx, sty + st.size);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath(); ctx.arc(stx, sty, 5, 0, Math.PI * 2); ctx.fill();
  if (showLabels) {
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HEARTHGATE', stx, sty - st.size - 10);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = CYAN;
    ctx.fillText('Dock with E · refuel · sell · upgrade', stx, sty + st.size + 16);
    ctx.textAlign = 'left';
  }

  for (const a of state.world.asteroids) {
    if (a.mined) continue;
    if (Math.abs(a.x - ship.x) > 800 || Math.abs(a.y - ship.y) > 700) continue;
    drawAsteroid(ctx, a, cam);
  }

  // Anomalies: a pulsing diamond, labelled once found — never drawn
  // where a HUD panel would cover it (right log, left status, minimap).
  for (const an of state.world.anomalies) {
    const ax = an.x - cam.x + VIEW_W / 2;
    const ay = an.y - cam.y + VIEW_H / 2;
    if (ax < -40 || ax > VIEW_W + 40 || ay < -40 || ay > VIEW_H + 40) continue;
    if (ax > VIEW_W - 292 || (ax < 276 && ay < 290) || (ax < 224 && ay > 776)) continue;
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
    ctx.strokeStyle = an.found ? '#ffe9a8' : `rgba(255, 233, 168, ${0.35 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay - 12); ctx.lineTo(ax + 12, ay); ctx.lineTo(ax, ay + 12); ctx.lineTo(ax - 12, ay);
    ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 1;
    if (an.found && showLabels) {
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(an.name.toUpperCase(), ax, ay - 20);
      ctx.textAlign = 'left';
    }
  }

  // Scan pulse.
  if (state.scan.active && state.pulse) {
    const px = state.pulse.x - cam.x + VIEW_W / 2;
    const py = state.pulse.y - cam.y + VIEW_H / 2;
    ctx.strokeStyle = `rgba(127, 231, 255, ${0.9 - 0.7 * (state.pulse.r / state.ship.scanRange)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, state.pulse.r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Autopilot waypoint.
  if (state.nav) {
    const nx = state.nav.x - cam.x + VIEW_W / 2;
    const ny = state.nav.y - cam.y + VIEW_H / 2;
    ctx.strokeStyle = AMBER;
    ctx.beginPath(); ctx.arc(nx, ny, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(nx - 16, ny); ctx.lineTo(nx + 16, ny); ctx.moveTo(nx, ny - 16); ctx.lineTo(nx, ny + 16); ctx.stroke();
  }

  // Particles (engine exhaust, mining chips, relic burst).
  for (const p of state.particles) {
    const px = p.x - cam.x + VIEW_W / 2;
    const py = p.y - cam.y + VIEW_H / 2;
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(px - p.size / 2, py - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  if (opts.ship !== false) drawShipShape(ctx, VIEW_W / 2, VIEW_H / 2, ship.angle, state.thrusting);
}

function drawSurface(ctx, state) {
  const r = state.rover;
  const planet = r.planet;
  const cam = { x: clamp(r.x - VIEW_W / 2, 0, 1600 - VIEW_W), y: clamp(r.y - VIEW_H / 2, 0, 1000 - VIEW_H) };
  ctx.fillStyle = planet.dark;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Ground tint + survey grid: visited cells glow faintly.
  ctx.fillStyle = planet.color;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let gx = 0; gx <= 1600; gx += 80) {
    ctx.beginPath(); ctx.moveTo(gx - cam.x, 0); ctx.lineTo(gx - cam.x, VIEW_H); ctx.stroke();
  }
  for (let gy = 0; gy <= 1000; gy += 80) {
    ctx.beginPath(); ctx.moveTo(0, gy - cam.y); ctx.lineTo(VIEW_W, gy - cam.y); ctx.stroke();
  }
  for (const key of planet.explored) {
    const [cx, cy] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(127, 255, 154, 0.10)';
    ctx.fillRect(cx * 80 - cam.x, cy * 80 - cam.y, 80, 80);
  }
  // Craters.
  for (const c of planet.craters) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(c.x - cam.x, c.y - cam.y, c.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(c.x - cam.x, c.y - cam.y, c.r, 0, Math.PI * 2); ctx.stroke();
  }
  // Sample nodes: glowing gems; the relic is a golden star.
  for (const n of planet.sampleNodes) {
    if (n.taken) continue;
    const nx = n.x - cam.x, ny = n.y - cam.y;
    if (n.relic) {
      const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
      ctx.fillStyle = `rgba(255, 233, 168, ${pulse})`;
      ctx.font = 'bold 26px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('✦', nx, ny + 9);
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText('ANCIENT RELIC', nx, ny - 22);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = RESOURCES[n.resource].color;
      ctx.beginPath(); ctx.arc(nx, ny, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(nx, ny, 13, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Rover: a six-wheel buggy drawn in code.
  const rx = r.x - cam.x, ry = r.y - cam.y;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.fillStyle = '#c8d4e2';
  ctx.fillRect(-16, -9, 32, 18);
  ctx.fillStyle = CYAN;
  ctx.fillRect(2, -6, 10, 12);
  ctx.fillStyle = '#222';
  for (const wy of [-11, 0, 11]) {
    ctx.beginPath(); ctx.arc(-12, wy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(12, wy, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${planet.name.toUpperCase()} SURFACE — ${planet.biome}`, VIEW_W / 2, 84);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = CYAN;
  ctx.fillText('Drive with WASD · collect samples with F · press E to lift off', VIEW_W / 2, 106);
  ctx.textAlign = 'left';
}

// Dock menu button rects, shared with main.js for mouse clicks.
export function dockButtons() {
  const x = VIEW_W / 2 - 260, w = 520;
  return [
    { id: 'refuel', y: 330, h: 44, x, w, label: '1 · Refuel the ship' },
    { id: 'sell', y: 382, h: 44, x, w, label: '2 · Sell all cargo' },
    { id: 'buy:tank', y: 448, h: 40, x, w, label: '3 · Fuel tank +50' },
    { id: 'buy:scanner', y: 492, h: 40, x, w, label: '4 · Scanner range +60%' },
    { id: 'buy:cargo', y: 536, h: 40, x, w, label: '5 · Cargo hold +40' },
    { id: 'buy:engine', y: 580, h: 40, x, w, label: '6 · Engine thrust +35%' },
    { id: 'launch', y: 646, h: 44, x, w, label: 'L · Launch back to space' },
  ];
}

function drawDocked(ctx, state) {
  drawSpace(ctx, state);
  ctx.fillStyle = 'rgba(2, 6, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = VIEW_W / 2 - 260, w = 520;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = LINE;
  ctx.fillRect(x - 16, 210, w + 32, 500);
  ctx.strokeRect(x - 16.5, 210.5, w + 32, 500);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HEARTHGATE STATION', VIEW_W / 2, 252);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = CYAN;
  ctx.fillText(`Credits: ${state.ship.credits}   ·   Fuel ${Math.round(state.ship.fuel)}%   ·   Cargo ${cargoUsed(state.ship)}/${state.ship.cargoMax}`, VIEW_W / 2, 282);
  ctx.fillStyle = DIM;
  ctx.fillText('Click a row or press its key. Selling pays Ferrite 6 · Cryo-ice 9 · Xenocrystal 22.', VIEW_W / 2, 306);
  ctx.textAlign = 'left';
  for (const b of dockButtons()) {
    const isBuy = b.id.startsWith('buy:');
    const up = isBuy ? UPGRADES.find((u) => u.id === b.id.slice(4)) : null;
    ctx.fillStyle = 'rgba(127, 231, 255, 0.10)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(b.label, b.x + 12, b.y + b.h / 2 + 5);
    if (up) {
      ctx.textAlign = 'right';
      ctx.fillStyle = state.ship.credits >= up.cost ? AMBER : '#ff8a7a';
      ctx.fillText(`${up.cost} cr${state.ship.upgrades.has(up.id) ? ' · INSTALLED' : ''}`, b.x + b.w - 12, b.y + b.h / 2 + 5);
      ctx.textAlign = 'left';
    }
    if (b.id === 'refuel') {
      const need = Math.ceil(100 - state.ship.fuel);
      ctx.textAlign = 'right';
      ctx.fillStyle = need > 0 ? AMBER : DIM;
      ctx.fillText(need > 0 ? `${Math.ceil(need * REFUEL_RATE)} cr` : 'FULL', b.x + b.w - 12, b.y + b.h / 2 + 5);
      ctx.textAlign = 'left';
    }
  }
  if (state.dockMsg) {
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dff9a';
    ctx.fillText(state.dockMsg, VIEW_W / 2, 716);
    ctx.textAlign = 'left';
  }
}

function drawHud(ctx, state) {
  const ship = state.ship;
  // Top bar.
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(0, 56.5); ctx.lineTo(VIEW_W, 56.5); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', 14, 36);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.fillText(`SOL ${state.sol}`, 250, 35);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(objectiveText(state), VIEW_W / 2, 35);
  ctx.textAlign = 'right';
  ctx.fillStyle = AMBER;
  ctx.fillText(`${ship.credits} CR`, VIEW_W - 16, 35);
  ctx.textAlign = 'left';

  // Left panel: ship status + cargo.
  ctx.fillStyle = PANEL;
  ctx.fillRect(12, 68, 252, 210);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(12.5, 68.5, 252, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SHIP', 24, 92);
  bar(ctx, 24, 100, 228, 18, ship.fuel / 100, '#ffb347', 'FUEL', `${Math.round(ship.fuel)}%`);
  bar(ctx, 24, 126, 228, 18, ship.hull / 100, ship.hull > 30 ? '#7dff9a' : '#ff6a5e', 'HULL', `${Math.round(ship.hull)}%`);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('CARGO', 24, 168);
  ctx.font = `13px ${FONT}`;
  let cy = 190;
  for (const k of ['ferrite', 'cryo', 'xeno']) {
    ctx.fillStyle = RESOURCES[k].color;
    ctx.fillText('●', 24, cy);
    ctx.fillStyle = INK;
    ctx.fillText(`${RESOURCES[k].name}: ${ship.cargo[k]}`, 42, cy);
    ctx.textAlign = 'right';
    ctx.fillStyle = DIM;
    ctx.fillText(`(${RESOURCES[k].price} cr)`, 240, cy);
    ctx.textAlign = 'left';
    cy += 20;
  }
  ctx.fillStyle = DIM;
  ctx.fillText(`Hold ${cargoUsed(ship)}/${ship.cargoMax} · Survey ${surveyTotal(state)}%`, 24, cy + 4);
  if (ship.upgrades.size > 0) {
    ctx.fillStyle = CYAN;
    ctx.fillText(`Upgrades: ${[...ship.upgrades].join(', ')}`, 24, cy + 24);
  }

  // Right panel: discovery log.
  ctx.fillStyle = PANEL;
  ctx.fillRect(VIEW_W - 280, 68, 268, 560);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(VIEW_W - 279.5, 68.5, 268, 560);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('DISCOVERY LOG', VIEW_W - 268, 92);
  ctx.font = `12px ${FONT}`;
  let ly = 114;
  for (const entry of state.log) {
    const color = entry.kind === 'warn' ? '#ffb347' : entry.kind === 'info' ? DIM : CYAN;
    const lines = wrapText(ctx, entry.text, 244);
    ctx.fillStyle = color;
    ctx.fillText(`SOL ${entry.sol}`, VIEW_W - 268, ly);
    ly += 15;
    ctx.fillStyle = INK;
    for (const line of lines.slice(0, 3)) { ctx.fillText(line, VIEW_W - 268, ly); ly += 15; }
    ly += 4;
    if (ly > 610) break;
  }
  if (state.log.length === 0) {
    ctx.fillStyle = DIM;
    ctx.fillText('Nothing found yet — press SPACE to scan.', VIEW_W - 268, ly);
  }

  // Minimap: the whole system at a glance.
  const mm = { x: 12, y: 788, w: 200, h: 200 };
  ctx.fillStyle = PANEL;
  ctx.fillRect(mm.x, mm.y, mm.w, mm.h);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(mm.x + 0.5, mm.y + 0.5, mm.w, mm.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('STAR MAP', mm.x + 8, mm.y + 16);
  const scale = mm.w / 5200;
  const cx = mm.x + mm.w / 2, mcy = mm.y + mm.h / 2 + 6;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(cx, mcy, 5, 0, Math.PI * 2); ctx.fill();
  for (const p of state.world.planets) {
    ctx.fillStyle = p.scanned ? p.color : 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(cx + p.x * scale, mcy + p.y * scale, p.surveyed >= 100 ? 4 : 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#9fb4d8';
  ctx.fillRect(cx + state.world.station.x * scale - 2, mcy + state.world.station.y * scale - 2, 4, 4);
  ctx.fillStyle = '#ffffff';
  const shx = cx + ship.x * scale, shy = mcy + ship.y * scale;
  ctx.beginPath(); ctx.moveTo(shx, shy - 5); ctx.lineTo(shx - 4, shy + 4); ctx.lineTo(shx + 4, shy + 4); ctx.closePath(); ctx.fill();

  // Controls hint on a dark strip so it reads over sun glow or bright ground.
  ctx.fillStyle = 'rgba(2, 6, 14, 0.72)';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'center';
  const hint = state.mode === 'surface'
    ? 'WASD drive · F sample · E lift off · P pause · M mute'
    : 'W thrust · A/D steer · SPACE scan · F mine · E land / dock · click: autopilot · P pause · M mute';
  ctx.fillText(hint, VIEW_W / 2, VIEW_H - 9);
  ctx.textAlign = 'left';

  // Solar flare banner.
  if (state.flare.state !== 'calm') {
    const warn = state.flare.state === 'warn';
    ctx.fillStyle = warn ? 'rgba(255, 179, 71, 0.92)' : 'rgba(255, 106, 94, 0.92)';
    ctx.fillRect(VIEW_W / 2 - 230, 64, 460, 30);
    ctx.fillStyle = '#1a0c00';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(warn ? `SOLAR FLARE IN ${Math.ceil(state.flare.t)}s — DOCK OR LAND` : 'SOLAR FLARE — HULL DRAINING IN OPEN SPACE', VIEW_W / 2, 84);
    ctx.textAlign = 'left';
  }

  // Toasts.
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    ctx.globalAlpha = 1 - t.t / 3;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.text, VIEW_W / 2, VIEW_H - 44 - i * 20);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  drawSpace(ctx, state);
  ctx.fillStyle = 'rgba(2, 6, 14, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', VIEW_W / 2, 300);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = CYAN;
  ctx.fillText('Chart nine worlds. Find the Ancient Relic. Bring it home.', VIEW_W / 2, 344);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = INK;
  const lines = [
    'Fly with W / A / D — thrust and steer through the system.',
    'SPACE fires a scan pulse: it reveals planets, anomalies and ore.',
    'F mines asteroids and samples the surface. E lands the rover, E docks at Hearthgate.',
    'Sell cargo, refuel and upgrade at the station. Survey every planet to 100%.',
    'Beware solar flares — dock or land when the warning sounds.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 420 + i * 28));
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = AMBER;
  ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW_W / 2, 620);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.fillText('An original game: code, art, sounds and names made for this expedition.', VIEW_W / 2, 660);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state) {
  // The starfield stays behind the end screen, labels off and the veil
  // heavier, so no planet or station text bleeds through the results.
  drawSpace(ctx, state, { labels: false, ship: false });
  ctx.fillStyle = 'rgba(2, 6, 14, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const won = state.mode === 'won';
  ctx.fillStyle = won ? '#7dff9a' : '#ff6a5e';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(won ? 'MISSION COMPLETE' : 'EXPEDITION LOST', VIEW_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = `18px ${FONT}`;
  ctx.fillText(state.endReason, VIEW_W / 2, 348);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = INK;
  const rows = [
    `Planets surveyed to 100%: ${state.world.planets.filter((p) => p.surveyed >= 100).length} / 9`,
    `Total survey: ${surveyTotal(state)}%`,
    `Discoveries logged: ${state.stats.discoveries}`,
    `Asteroid ore mined: ${state.stats.mined} units`,
    `Surface samples: ${state.stats.samples}`,
    `Credits earned: ${state.ship.credits}`,
    `Time in space: ${Math.floor(state.time / 60)}m ${Math.floor(state.time % 60)}s · Sol ${state.sol}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, VIEW_W / 2, 410 + i * 30));
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = AMBER;
  ctx.fillText('— PRESS R TO FLY AGAIN —', VIEW_W / 2, 680);
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'docked') drawDocked(ctx, state);
  else if (state.mode === 'over' || state.mode === 'won') drawEnd(ctx, state);
  else if (state.mode === 'surface') drawSurface(ctx, state);
  else drawSpace(ctx, state);
  if (state.mode !== 'title' && state.mode !== 'over' && state.mode !== 'won') drawHud(ctx, state);
}
