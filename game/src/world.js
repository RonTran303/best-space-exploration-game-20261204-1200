// The star system: one sun, nine planets on fixed orbits, a home station,
// an asteroid belt, three anomalies and the hidden relic world.
// Positions are generated from a seed so every run of the game shows the
// same system; only the ship and the clock move.
import { PLANETS, STATION } from './config.js';
import { mulberry32, range } from './rng.js';

export const WORLD_SEED = 20261204;
export const SUN = { x: 0, y: 0, radius: 95 };

export function buildWorld(seed) {
  const rand = mulberry32(seed);
  const planets = PLANETS.map((p, i) => ({
    ...p,
    index: i,
    angle: range(rand, 0, Math.PI * 2),
    surveyed: 0,          // percent, 0..100
    scanned: false,       // revealed by a scan pulse at least once
    landed: false,        // rover has touched down here
    samples: 0,           // samples taken on the surface
    sampleNodes: [],      // surface nodes, built on first landing
    explored: [],         // surface grid cells the rover has driven over
    x: 0, y: 0,
  }));
  // Spread the starting angles so no two planets begin on top of each other.
  planets.forEach((p, i) => { p.angle = (i * 2.39996 + 0.6) % (Math.PI * 2); });

  const station = {
    ...STATION,
    angle: 1.9,
    x: 0, y: 0,
  };

  // Asteroid belt between Tessell and Bracken: ferrite and cryo rocks.
  const asteroids = [];
  for (let i = 0; i < 42; i++) {
    const a = range(rand, 0, Math.PI * 2);
    const r = range(rand, 1330, 1460);
    asteroids.push({
      id: i,
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      radius: range(rand, 9, 20),
      resource: rand() < 0.55 ? 'ferrite' : 'cryo',
      amount: Math.floor(range(rand, 3, 8)),
      spin: range(rand, -0.4, 0.4),
      rot: range(rand, 0, Math.PI * 2),
      mined: false,
    });
  }

  // Three anomalies: a derelict probe, a comet, and the clue that points
  // at Halcyon. Each one, once scanned, writes a discovery log entry.
  const anomalies = [
    { id: 'probe',  name: 'Derelict probe',   x: 980,  y: -760, found: false, clue: 'Its star chart marks an old signal from the outer dark.' },
    { id: 'comet',  name: 'Comet Ashfall',    x: -1520, y: 1180, found: false, clue: 'Ice rich with xenocrystals — worth a mining pass.' },
    { id: 'signal', name: 'Faint old signal', x: 2050, y: -1420, found: false, clue: 'The signal repeats a landing beacon for HALCYON.' },
  ];

  // Background stars for the parallax field (fixed in world space).
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: range(rand, -3200, 3200), y: range(rand, -3200, 3200),
      size: range(rand, 0.6, 2.2), tw: range(rand, 0, Math.PI * 2),
      tint: rand() < 0.75 ? '#ffffff' : (rand() < 0.5 ? '#ffd9a0' : '#a0c8ff'),
    });
  }

  return { seed, planets, station, asteroids, anomalies, stars, time: 0 };
}

// Advance the orbits by dt seconds; planets and the station drift slowly.
export function stepWorld(world, dt) {
  for (const p of world.planets) {
    p.angle += p.speed * dt;
    p.x = Math.cos(p.angle) * p.orbit;
    p.y = Math.sin(p.angle) * p.orbit;
  }
  world.station.angle += 0.011 * dt;
  world.station.x = Math.cos(world.station.angle) * world.station.orbit;
  world.station.y = Math.sin(world.station.angle) * world.station.orbit;
  for (const a of world.asteroids) a.rot += a.spin * dt;
}

// Build the surface of a planet the first time the rover lands on it:
// sample nodes scattered over a 1600x1000 field, plus crater hazards.
export function buildSurface(planet, seed) {
  if (planet.sampleNodes.length > 0) return;
  const rand = mulberry32(seed + planet.index * 977 + 13);
  const nodes = [];
  for (let i = 0; i < 7; i++) {
    nodes.push({
      x: range(rand, 120, 1480), y: range(rand, 120, 880),
      resource: planet.resource, amount: Math.floor(range(rand, 2, 5)),
      taken: false,
    });
  }
  // The Ancient Relic sits on Halcyon's surface, unmarked until the
  // signal anomaly has been scanned.
  if (planet.name === 'Halcyon') {
    nodes.push({ x: 1230, y: 240, resource: 'relic', amount: 1, taken: false, relic: true });
  }
  planet.sampleNodes = nodes;
  planet.craters = [];
  for (let i = 0; i < 9; i++) {
    planet.craters.push({ x: range(rand, 100, 1500), y: range(rand, 100, 900), r: range(rand, 34, 70) });
  }
  planet.explored = new Set();
}
