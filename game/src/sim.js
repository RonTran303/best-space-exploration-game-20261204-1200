// Starlight Survey — simulation: ship flight, scanning, mining, docking,
// landing, the rover, solar flares, and the win/lose conditions.
// The game is a complete loop: scan to find things, fly to them, mine or
// land to collect, sell at Hearthgate, upgrade the ship, survey every
// planet, and bring the Ancient Relic home.
import {
  SHIP, SCAN, ROVER, RESOURCES, UPGRADES, SURVEY_BONUS, RELIC_BONUS,
  REFUEL_RATE, FLARE_PERIOD, FLARE_WARN, FLARE_LEN, FLARE_DRAIN,
} from './config.js';
import { buildWorld, stepWorld, buildSurface, WORLD_SEED, SUN } from './world.js';
import { clamp, dist, angleTo, turnDelta } from './rng.js';

export function newGame(seed = WORLD_SEED) {
  const world = buildWorld(seed);
  stepWorld(world, 0);
  const state = {
    mode: 'title',
    world,
    seed,
    time: 0,            // seconds since launch
    sol: 1,             // day counter shown in the log
    ship: {
      x: world.station.x + 70, y: world.station.y + 40,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax,
      cargo: { ferrite: 0, cryo: 0, xeno: 0 },
      credits: 40,
      upgrades: new Set(),
      scanRange: SCAN.range,
      cargoMax: SHIP.cargoMax,
      thrust: SHIP.thrust,
    },
    rover: null,        // { planet, x, y, vx, vy } while on a surface
    scan: { active: false, radius: 0, cooldown: 0 },
    pulse: null,        // last scan pulse {x, y, r} for the renderer
    log: [],
    toasts: [],         // short floating messages
    particles: [],
    nav: null,          // mouse-set autopilot target {x, y, label}
    flare: { next: FLARE_PERIOD, state: 'calm', t: 0 },
    stats: { mined: 0, scanned: 0, landed: 0, samples: 0, discoveries: 0 },
    relicFound: false,
    relicClue: false,   // the signal anomaly has been scanned
    endReason: '',
    muted: false,
    thrusting: false,
  };
  addLog(state, 'Expedition launched from Hearthgate. Survey all 9 planets and find the Ancient Relic.', 'info');
  addLog(state, 'Objective: scan planets, land the rover, survey each world to 100%.', 'info');
  return state;
}

export function addLog(state, text, kind = 'find') {
  state.log.unshift({ sol: state.sol, text, kind });
  if (state.log.length > 9) state.log.length = 9;
  if (kind === 'find') state.stats.discoveries++;
}

export function toast(state, text) {
  state.toasts.unshift({ text, t: 0 });
  if (state.toasts.length > 3) state.toasts.length = 3;
}

export function cargoUsed(ship) {
  return ship.cargo.ferrite + ship.cargo.cryo + ship.cargo.xeno;
}

export function surveyTotal(state) {
  const sum = state.world.planets.reduce((s, p) => s + p.surveyed, 0);
  return Math.round(sum / state.world.planets.length);
}

export function objectiveText(state) {
  if (state.mode === 'won') return 'Mission complete — the Relic is home.';
  if (state.relicFound) return 'Relic secured — return to Hearthgate to finish.';
  if (state.relicClue) return 'Signal decoded: land on HALCYON and find the Relic.';
  const done = state.world.planets.filter((p) => p.surveyed >= 100).length;
  if (done >= 9) return 'All planets surveyed — scan for the old signal.';
  return `Survey the 9 planets (${done}/9 at 100%) — scan, land, collect.`;
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 2 });
  }
}

// ---- space flight ----
function stepSpace(state, input, dt) {
  const ship = state.ship;
  const world = state.world;

  // Mouse click sets an autopilot waypoint; the ship turns and burns
  // toward it until the pilot takes the stick again.
  if (input.click) {
    state.nav = { x: input.click.wx, y: input.click.wy };
    toast(state, 'Autopilot waypoint set');
  }
  if (input.up || input.left || input.right || input.down) state.nav = null;

  let thrusting = false;
  if (input.left) ship.angle -= SHIP.turn * dt;
  if (input.right) ship.angle += SHIP.turn * dt;
  if (state.nav) {
    const want = angleTo(ship.x, ship.y, state.nav.x, state.nav.y);
    const d = turnDelta(ship.angle, want);
    ship.angle += clamp(d, -SHIP.turn * dt, SHIP.turn * dt);
    if (Math.abs(d) < 0.5 && dist(ship.x, ship.y, state.nav.x, state.nav.y) > 40) {
      input.up = true;
    } else if (dist(ship.x, ship.y, state.nav.x, state.nav.y) <= 40) {
      state.nav = null;
      toast(state, 'Waypoint reached');
    }
  }
  if (input.up && ship.fuel > 0) {
    const power = ship.thrust * (ship.upgrades.has('engine') ? 1.35 : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    thrusting = true;
    if (Math.random() < dt * 30) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 30,
        t: 0, life: 0.35, color: '#ffb347', size: 3,
      });
    }
  }
  if (input.down) { ship.vx *= Math.pow(SHIP.brake, dt * 60); ship.vy *= Math.pow(SHIP.brake, dt * 60); }
  const drag = Math.pow(SHIP.drag, dt * 60);
  ship.vx *= drag; ship.vy *= drag;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / sp; ship.vy *= SHIP.maxSpeed / sp; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Sun: heat damage and a hard bounce.
  const dSun = dist(ship.x, ship.y, SUN.x, SUN.y);
  if (dSun < SUN.radius + SHIP.radius) {
    const push = angleTo(SUN.x, SUN.y, ship.x, ship.y);
    ship.x = SUN.x + Math.cos(push) * (SUN.radius + SHIP.radius);
    ship.y = SUN.y + Math.sin(push) * (SUN.radius + SHIP.radius);
    const vn = ship.vx * Math.cos(push) + ship.vy * Math.sin(push);
    if (vn < 0) { ship.vx -= 1.6 * vn * Math.cos(push); ship.vy -= 1.6 * vn * Math.sin(push); }
    damageHull(state, 12);
    toast(state, 'Too close to the sun!');
  }

  // Planets: slow bounce off the atmosphere, or land when slow + E.
  for (const p of world.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < p.size + SHIP.radius + 6) {
      const push = angleTo(p.x, p.y, ship.x, ship.y);
      ship.x = p.x + Math.cos(push) * (p.size + SHIP.radius + 6);
      ship.y = p.y + Math.sin(push) * (p.size + SHIP.radius + 6);
      const vn = ship.vx * Math.cos(push) + ship.vy * Math.sin(push);
      if (vn < 0) { ship.vx -= 1.5 * vn * Math.cos(push); ship.vy -= 1.5 * vn * Math.sin(push); }
      if (sp > 200) { damageHull(state, 8); toast(state, `Atmosphere scrape on ${p.name}`); }
      if (input.interact && sp < 90) landOn(state, p);
    }
    // Passive survey: lingering in orbit slowly maps the world.
    if (d < p.size + 160 && p.surveyed < 100) {
      p.surveyed = Math.min(100, p.surveyed + dt * 0.55);
      if (p.surveyed >= 100) {
        ship.credits += SURVEY_BONUS;
        addLog(state, `${p.name} surveyed 100% — bonus +${SURVEY_BONUS} credits.`, 'find');
      }
    }
  }

  // Asteroids: bounce, or mine with F when close.
  for (const a of world.asteroids) {
    if (a.mined) continue;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.radius + SHIP.radius) {
      const push = angleTo(a.x, a.y, ship.x, ship.y);
      ship.x = a.x + Math.cos(push) * (a.radius + SHIP.radius);
      ship.y = a.y + Math.sin(push) * (a.radius + SHIP.radius);
      if (sp > 220) damageHull(state, 5);
    }
    if (input.mine && d < a.radius + 70) mineAsteroid(state, a);
  }

  // Docking at Hearthgate with E when slow and close.
  const st = world.station;
  if (dist(ship.x, ship.y, st.x, st.y) < st.size + 70 && input.interact && sp < 90) {
    state.mode = 'docked';
    ship.vx = 0; ship.vy = 0;
    addLog(state, 'Docked at Hearthgate station.', 'info');
  }

  // Scanning: Space fires a pulse that reveals what is near.
  state.scan.cooldown = Math.max(0, state.scan.cooldown - dt);
  if (input.scan && state.scan.cooldown <= 0) fireScan(state);

  if (state.scan.active) {
    state.scan.radius += SCAN.speed * dt;
    state.pulse = { x: ship.x, y: ship.y, r: state.scan.radius };
    const reach = state.scan.radius;
    for (const p of world.planets) {
      if (!p.scanned && dist(ship.x, ship.y, p.x, p.y) <= reach + p.size) {
        p.scanned = true;
        state.stats.scanned++;
        addLog(state, `Scanned ${p.name} — ${p.biome}, rich in ${RESOURCES[p.resource].name}.`, 'find');
      }
    }
    for (const an of world.anomalies) {
      if (!an.found && dist(ship.x, ship.y, an.x, an.y) <= reach) {
        an.found = true;
        state.stats.scanned++;
        addLog(state, `Anomaly found: ${an.name}. ${an.clue}`, 'find');
        if (an.id === 'signal') state.relicClue = true;
        if (an.id === 'comet') { ship.cargo.xeno = Math.min(ship.cargoMax, ship.cargo.xeno + 2); }
      }
    }
    if (state.scan.radius >= state.ship.scanRange) state.scan.active = false;
  }

  // Solar flare: warning, then hull drain in open space.
  stepFlare(state, dt, false);
  if (state.flare.state === 'active') damageHull(state, FLARE_DRAIN * dt);

  // Stranded: no fuel, barely moving, far from help.
  if (ship.fuel <= 0 && sp < 12 && dist(ship.x, ship.y, st.x, st.y) > 200) {
    state.mode = 'over';
    state.endReason = 'Out of fuel, adrift in the dark between worlds.';
  }
  if (ship.hull <= 0) {
    state.mode = 'over';
    state.endReason = 'Hull failure — the Starlight Surveyor is lost.';
  }
  state.thrusting = thrusting;
}

function fireScan(state) {
  state.scan.active = true;
  state.scan.radius = 0;
  state.scan.cooldown = SCAN.cooldown;
  state.pulse = { x: state.ship.x, y: state.ship.y, r: 0 };
}

function mineAsteroid(state, a) {
  const ship = state.ship;
  if (cargoUsed(ship) >= ship.cargoMax) { toast(state, 'Cargo hold full — sell at Hearthgate'); return; }
  const take = Math.min(a.amount, ship.cargoMax - cargoUsed(ship));
  ship.cargo[a.resource] += take;
  a.amount -= take;
  state.stats.mined += take;
  burst(state, a.x, a.y, RESOURCES[a.resource].color, 10, 70);
  if (a.amount <= 0) {
    a.mined = true;
    addLog(state, `Mined out a ${RESOURCES[a.resource].name} asteroid (+${take}).`, 'find');
  } else {
    toast(state, `Mined +${take} ${RESOURCES[a.resource].name}`);
  }
}

function damageHull(state, amount) {
  state.ship.hull = Math.max(0, state.ship.hull - amount);
}

function landOn(state, planet) {
  buildSurface(planet, state.seed);
  state.rover = { planet, x: 800, y: 500, vx: 0, vy: 0 };
  state.mode = 'surface';
  planet.landed = true;
  state.stats.landed++;
  addLog(state, `Landed the rover on ${planet.name} (${planet.biome}).`, 'find');
}

// ---- rover on a planet surface ----
function stepSurface(state, input, dt) {
  const r = state.rover;
  const planet = r.planet;
  let ax = 0, ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  const len = Math.hypot(ax, ay) || 1;
  r.vx += (ax / len) * ROVER.speed * 2.4 * dt;
  r.vy += (ay / len) * ROVER.speed * 2.4 * dt;
  r.vx *= Math.pow(0.86, dt * 60);
  r.vy *= Math.pow(0.86, dt * 60);
  const sp = Math.hypot(r.vx, r.vy);
  if (sp > ROVER.speed) { r.vx *= ROVER.speed / sp; r.vy *= ROVER.speed / sp; }
  r.x = clamp(r.x + r.vx * dt, 30, 1570);
  r.y = clamp(r.y + r.vy * dt, 30, 970);

  // Craters slow the rover down.
  for (const c of planet.craters) {
    if (dist(r.x, r.y, c.x, c.y) < c.r) { r.vx *= 0.94; r.vy *= 0.94; }
  }

  // Driving over new ground maps the planet: survey rises with coverage.
  const cell = `${Math.floor(r.x / 80)},${Math.floor(r.y / 80)}`;
  if (!planet.explored.has(cell)) {
    planet.explored.add(cell);
    planet.surveyed = Math.min(100, planet.surveyed + 1.1);
    if (planet.surveyed >= 100) {
      state.ship.credits += SURVEY_BONUS;
      addLog(state, `${planet.name} surveyed 100% — bonus +${SURVEY_BONUS} credits.`, 'find');
    }
  }

  // Collect samples with F near a node.
  for (const n of planet.sampleNodes) {
    if (n.taken) continue;
    if (dist(r.x, r.y, n.x, n.y) < 46 && input.mine) {
      n.taken = true;
      state.stats.samples++;
      if (n.relic) {
        state.relicFound = true;
        state.ship.credits += RELIC_BONUS;
        burst(state, n.x, n.y, '#ffe9a8', 26, 120);
        addLog(state, `ANCIENT RELIC recovered on Halcyon! +${RELIC_BONUS} credits. Return to Hearthgate.`, 'find');
      } else {
        const take = Math.min(n.amount, state.ship.cargoMax - cargoUsed(state.ship));
        state.ship.cargo[n.resource] += take;
        burst(state, n.x, n.y, RESOURCES[n.resource].color, 12, 80);
        addLog(state, `Sampled ${take} ${RESOURCES[n.resource].name} on ${planet.name}.`, 'find');
      }
    }
  }

  stepFlare(state, dt, true); // landed: the ground shields the rover
  if (input.interact) {
    state.mode = 'space';
    state.rover = null;
    state.ship.x = planet.x + planet.size + 60;
    state.ship.y = planet.y;
    state.ship.vx = 0; state.ship.vy = 0;
    addLog(state, `Lifted off from ${planet.name}.`, 'info');
  }
}

// ---- solar flares ----
function stepFlare(state, dt, sheltered) {
  const f = state.flare;
  if (f.state === 'calm') {
    f.next -= dt;
    if (f.next <= FLARE_WARN) { f.state = 'warn'; f.t = FLARE_WARN; addLog(state, 'WARNING: solar flare in 10s — dock or land to shelter.', 'warn'); }
  } else if (f.state === 'warn') {
    f.t -= dt;
    if (f.t <= 0) { f.state = 'active'; f.t = FLARE_LEN; }
  } else {
    f.t -= dt;
    if (f.t <= 0) { f.state = 'calm'; f.next = FLARE_PERIOD; addLog(state, 'Solar flare passed.', 'info'); }
  }
  void sheltered;
}

// ---- docked at Hearthgate ----
export function dockAction(state, action) {
  const ship = state.ship;
  if (action === 'refuel') {
    const need = Math.ceil(100 - ship.fuel);
    const cost = Math.ceil(need * REFUEL_RATE);
    if (need <= 0) return 'Tanks already full.';
    if (ship.credits < cost) return 'Not enough credits to refuel.';
    ship.credits -= cost;
    ship.fuel = 100;
    return `Refuelled to 100% for ${cost} credits.`;
  }
  if (action === 'sell') {
    const used = cargoUsed(ship);
    if (used === 0) return 'Hold is empty — nothing to sell.';
    let gain = 0;
    for (const k of Object.keys(ship.cargo)) { gain += ship.cargo[k] * RESOURCES[k].price; ship.cargo[k] = 0; }
    ship.credits += gain;
    return `Sold ${used} units for ${gain} credits.`;
  }
  if (action === 'launch') {
    state.mode = 'space';
    return '';
  }
  if (action.startsWith('buy:')) {
    const id = action.slice(4);
    const up = UPGRADES.find((u) => u.id === id);
    if (!up) return 'Unknown upgrade.';
    if (ship.upgrades.has(id)) return 'Already installed.';
    if (ship.credits < up.cost) return 'Not enough credits for that upgrade.';
    ship.credits -= up.cost;
    ship.upgrades.add(id);
    if (id === 'tank') ship.fuel = 150;
    if (id === 'scanner') ship.scanRange = Math.round(SCAN.range * 1.6);
    if (id === 'cargo') ship.cargoMax += 40;
    if (id === 'engine') ship.thrust = Math.round(SHIP.thrust * 1.35);
    return `${up.name} installed.`;
  }
  return '';
}

// ---- main step ----
export function step(state, input, dt) {
  dt = Math.min(dt, 0.05);
  state.time += dt;
  state.sol = 1 + Math.floor(state.time / 75);
  stepWorld(state.world, dt);
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < 3);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.t += dt; }
  state.particles = state.particles.filter((p) => p.t < p.life);

  if (state.mode === 'space') stepSpace(state, input, dt);
  else if (state.mode === 'surface') stepSurface(state, input, dt);
  else if (state.mode === 'title' && input.interact) {
    state.mode = 'space';
    addLog(state, 'Expedition launched from Hearthgate.', 'info');
  } else if ((state.mode === 'over' || state.mode === 'won') && input.restart) {
    const seed = state.seed;
    const fresh = newGame(seed);
    Object.assign(state, fresh);
  }

  // Win: relic aboard and docked back at Hearthgate.
  if (state.mode === 'docked' && state.relicFound && surveyTotal(state) >= 100) {
    state.mode = 'won';
    state.endReason = 'Every world surveyed, the Relic home. The expedition is a triumph.';
  }
}
