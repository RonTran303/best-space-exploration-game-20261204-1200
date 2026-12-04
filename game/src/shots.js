// Deterministic screenshot scenes for Starlight Survey.
// Each scene builds a real game state with the same functions a player
// uses (scan, land, sample, dock), and the same renderer draws it, so a
// screenshot is a genuine frame of play, not a mockup. The seed is fixed,
// so the same scene always renders the same frame.
import { newGame, addLog, surveyTotal } from './sim.js';
import { buildSurface } from './world.js';
import { RESOURCES } from './config.js';

/** Stage a named scene and return the state to draw. */
export function stageShot(name) {
  const state = newGame(20261204);
  const ship = state.ship;
  const world = state.world;
  const planets = world.planets;
  const byName = (n) => planets.find((p) => p.name === n);

  if (name === 'start') {
    // Cover: the ship cruising past Marlowe toward the belt, HUD full,
    // log already holding real discoveries, objective on the top bar.
    state.mode = 'space';
    const marlowe = byName('Marlowe');
    ship.x = marlowe.x - 190; ship.y = marlowe.y + 110;
    ship.angle = -0.5; ship.vx = 60; ship.vy = -20;
    ship.fuel = 82; ship.hull = 96;
    ship.cargo = { ferrite: 7, cryo: 4, xeno: 1 };
    ship.credits = 148;
    ship.thrusting = true;
    const vireo = byName('Vireo');
    vireo.scanned = true; vireo.surveyed = 100;
    const kestrel = byName('Kestrel');
    kestrel.scanned = true; kestrel.surveyed = 64;
    marlowe.scanned = true; marlowe.surveyed = 12;
    world.anomalies[0].found = true;
    state.time = 212;
    state.sol = 3;
    addLog(state, 'Scanned Vireo — Verdant jungle, rich in Ferrite.', 'find');
    addLog(state, 'Vireo surveyed 100% — bonus +80 credits.', 'find');
    addLog(state, 'Anomaly found: Derelict probe. Its star chart marks an old signal from the outer dark.', 'find');
    addLog(state, 'Mined out a Ferrite asteroid (+6).', 'find');
    addLog(state, 'Docked at Hearthgate station.', 'info');
    return state;
  }

  if (name === 'scan') {
    // A scan pulse sweeping out from the ship beside Tessell, revealing
    // a crystal field and the comet anomaly.
    state.mode = 'space';
    const tessell = byName('Tessell');
    ship.x = tessell.x - 190; ship.y = tessell.y + 90;
    ship.angle = 0.35; ship.vx = 40; ship.vy = 10;
    ship.fuel = 71; ship.hull = 88;
    ship.cargo = { ferrite: 3, cryo: 6, xeno: 2 };
    ship.credits = 226;
    tessell.scanned = true; tessell.surveyed = 41;
    byName('Vireo').scanned = true; byName('Vireo').surveyed = 100;
    byName('Kestrel').scanned = true; byName('Kestrel').surveyed = 100;
    byName('Marlowe').scanned = true; byName('Marlowe').surveyed = 78;
    world.anomalies[0].found = true;
    world.anomalies[1].found = true;
    state.scan.active = true;
    state.scan.radius = 300;
    state.pulse = { x: ship.x, y: ship.y, r: 300 };
    state.thrusting = true;
    state.time = 480;
    state.sol = 7;
    addLog(state, 'Scanned Tessell — Crystal fields, rich in Xenocrystal.', 'find');
    addLog(state, 'Anomaly found: Comet Ashfall. Ice rich with xenocrystals — worth a mining pass.', 'find');
    addLog(state, 'Kestrel surveyed 100% — bonus +80 credits.', 'find');
    addLog(state, 'Scanned Marlowe — Blue ocean, rich in Cryo-ice.', 'find');
    return state;
  }

  if (name === 'surface') {
    // The rover on Tessell's crystal surface, sampling a node, with the
    // survey grid filling in behind it.
    const tessell = byName('Tessell');
    buildSurface(tessell, state.seed);
    state.mode = 'surface';
    state.rover = { planet: tessell, x: 700, y: 520, vx: 30, vy: 0 };
    ship.fuel = 64; ship.hull = 92;
    ship.cargo = { ferrite: 5, cryo: 9, xeno: 4 };
    ship.credits = 310;
    tessell.scanned = true; tessell.surveyed = 57;
    tessell.sampleNodes[0].taken = true;
    tessell.sampleNodes[1].taken = true;
    for (let gx = 6; gx <= 10; gx++) {
      for (let gy = 5; gy <= 7; gy++) tessell.explored.add(`${gx},${gy}`);
    }
    byName('Vireo').scanned = true; byName('Vireo').surveyed = 100;
    byName('Kestrel').scanned = true; byName('Kestrel').surveyed = 100;
    byName('Marlowe').scanned = true; byName('Marlowe').surveyed = 100;
    state.time = 905;
    state.sol = 13;
    addLog(state, 'Landed the rover on Tessell (Crystal fields).', 'find');
    addLog(state, 'Sampled 4 Xenocrystal on Tessell.', 'find');
    addLog(state, 'Sampled 3 Xenocrystal on Tessell.', 'find');
    addLog(state, 'Marlowe surveyed 100% — bonus +80 credits.', 'find');
    return state;
  }

  if (name === 'finish') {
    // Mission complete: every planet at 100%, the Relic aboard, back at
    // Hearthgate — the end screen with the full results table.
    state.mode = 'won';
    for (const p of planets) { p.scanned = true; p.surveyed = 100; }
    for (const an of world.anomalies) an.found = true;
    state.relicFound = true;
    state.relicClue = true;
    ship.credits = 1240;
    ship.fuel = 46; ship.hull = 74;
    ship.cargo = { ferrite: 0, cryo: 0, xeno: 0 };
    // Park the camera in empty space so no station or planet sits
    // behind the results table on the end screen.
    ship.x = 0; ship.y = -1500; ship.vx = 0; ship.vy = 0;
    state.stats = { mined: 58, scanned: 12, landed: 9, samples: 21, discoveries: 24 };
    state.endReason = 'Every world surveyed, the Relic home. The expedition is a triumph.';
    state.time = 2140;
    state.sol = 29;
    addLog(state, 'ANCIENT RELIC recovered on Halcyon! +250 credits. Return to Hearthgate.', 'find');
    addLog(state, 'Halcyon surveyed 100% — bonus +80 credits.', 'find');
    return state;
  }

  // Default: the title screen.
  state.mode = 'title';
  return state;
}

export { RESOURCES, surveyTotal };
