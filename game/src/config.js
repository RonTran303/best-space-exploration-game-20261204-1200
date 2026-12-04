// Starlight Survey — tuning constants and the names/palettes of the system.
// Everything here is original fiction: no names, places or art from any
// commercial game. The system is one star, nine planets and a home station.
export const VIEW_W = 1280;
export const VIEW_H = 1000;

export const SHIP = {
  thrust: 150,          // px/s^2 while the main engine burns
  turn: 3.4,            // rad/s
  maxSpeed: 330,
  brake: 0.94,          // velocity kept per frame while braking
  drag: 0.9992,         // velocity kept per frame in open space
  radius: 14,
  fuelMax: 100,
  fuelBurn: 2.6,        // fuel per second of full thrust
  hullMax: 100,
  cargoMax: 40,         // units of ore the hold starts able to carry
};

export const SCAN = {
  range: 520,           // px a scan pulse reaches
  speed: 380,           // px/s the pulse expands
  cooldown: 2.5,        // s between pulses
};

export const ROVER = {
  speed: 170,
  radius: 12,
};

// Original planet names, each with its own palette, biome and main resource.
// Surveying a planet to 100% pays a credit bonus; the far world Halcyon
// hides the Ancient Relic, the expedition's final goal.
export const PLANETS = [
  { name: 'Vireo',   biome: 'Verdant jungle',  color: '#4ecb5d', dark: '#1d5c2a', orbit: 430,  size: 34, resource: 'ferrite',  resColor: '#e8b34b', speed: 0.021 },
  { name: 'Kestrel', biome: 'Rust desert',     color: '#e07a4a', dark: '#7a3a1c', orbit: 640,  size: 30, resource: 'ferrite',  resColor: '#e8b34b', speed: 0.017 },
  { name: 'Marlowe', biome: 'Blue ocean',      color: '#4aa8e0', dark: '#17486e', orbit: 850,  size: 38, resource: 'cryo',     resColor: '#7fe7ff', speed: 0.014 },
  { name: 'Iona',    biome: 'Pale ice',        color: '#cfe8f2', dark: '#5d8296', orbit: 1060, size: 28, resource: 'cryo',     resColor: '#7fe7ff', speed: 0.012 },
  { name: 'Tessell', biome: 'Crystal fields',  color: '#c98df2', dark: '#5b2a86', orbit: 1270, size: 32, resource: 'xeno',     resColor: '#c98df2', speed: 0.010 },
  { name: 'Bracken', biome: 'Ashen volcanic',  color: '#e0524d', dark: '#6e1b18', orbit: 1500, size: 36, resource: 'ferrite',  resColor: '#e8b34b', speed: 0.0085 },
  { name: 'Solenne', biome: 'Golden steppe',   color: '#e8c95a', dark: '#7a6420', orbit: 1730, size: 30, resource: 'cryo',     resColor: '#7fe7ff', speed: 0.0075 },
  { name: 'Pell',    biome: 'Toxic haze',      color: '#8fd14f', dark: '#3f6420', orbit: 1980, size: 33, resource: 'xeno',     resColor: '#c98df2', speed: 0.0065 },
  { name: 'Halcyon', biome: 'Silent relic world', color: '#9fb4d8', dark: '#3d4a66', orbit: 2240, size: 40, resource: 'xeno', resColor: '#c98df2', speed: 0.0055 },
];

export const STATION = { name: 'Hearthgate', orbit: 540, size: 26 };

export const RESOURCES = {
  ferrite: { name: 'Ferrite',  price: 6,  color: '#e8b34b', unit: 'ore' },
  cryo:    { name: 'Cryo-ice', price: 9,  color: '#7fe7ff', unit: 'ice' },
  xeno:    { name: 'Xenocrystal', price: 22, color: '#c98df2', unit: 'gem' },
};

export const UPGRADES = [
  { id: 'tank',    name: 'Fuel tank +50',   cost: 120, desc: 'Bigger tank, longer legs' },
  { id: 'scanner', name: 'Scanner range +60%', cost: 150, desc: 'See further with each pulse' },
  { id: 'cargo',   name: 'Cargo hold +40',  cost: 100, desc: 'Carry more ore per run' },
  { id: 'engine',  name: 'Engine thrust +35%', cost: 180, desc: 'Faster burns, sharper turns' },
];

export const SURVEY_BONUS = 80;   // credits for surveying one planet to 100%
export const RELIC_BONUS = 250;    // credits for bringing the Ancient Relic home
export const REFUEL_RATE = 0.8;    // credits per unit of fuel at Hearthgate

export const FLARE_PERIOD = 95;    // s between solar flares
export const FLARE_WARN = 10;      // s of warning before a flare
export const FLARE_LEN = 18;       // s a flare lasts
export const FLARE_DRAIN = 0.9;    // hull per second in open space during a flare
