// config.js — every tunable number and every piece of content for The Veyla Survey.
// One job: hold the game's constants so balance and content can be read in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// --- ship physics ---
export const SHIP = {
  thrustAccel: 150, // world units per second^2 while thrusting
  maxSpeed: 340, // world units per second
  drag: 0.12, // velocity lost per second (keeps drift, stops runaway)
  turnRate: 5.2, // radians per second the nose follows the thrust direction
  radius: 14, // collision radius
  fuelMax: 100,
  thrustBurn: 4.0, // fuel per second while thrusting
  scanCost: 2, // fuel per scan pulse
  scanRadius: 650, // scan pulse reach in world units
  scanCooldown: 3.0, // seconds between scans
  scanRevealRange: 650, // anomalies revealed when a scan reaches them
  glimpseRange: 380, // faint glimmer of a hidden anomaly this close
  dockRange: 130, // distance to the station that counts as docked
  dockRefuel: 14, // fuel per second while docked
  surveyRange: 300, // a scan surveys a planet inside this range
};

// --- mission ---
export const MISSION = {
  timeLimit: 360, // seconds on the mission clock
  planetPoints: 150,
  anomalyPoints: 200,
  cachePoints: 50,
  timeBonus: 2, // points per second left when the survey completes
  fuelBonus: 3, // points per fuel unit left when the survey completes
  asteroidFuelLoss: 6, // fuel lost on an asteroid hit
  flareFuelLoss: 2, // fuel per second inside the solar flare zone
  flareRange: 560, // distance from the sun that counts as the flare zone
};

// --- the star system ---
export const WORLD = {
  radius: 6000, // playable world radius in world units
  sunRadius: 250,
  stationOrbit: 760,
};

// Planets are always on the star chart: the surveyor knows where they are,
// but must fly close and scan each one to survey it.
export const PLANETS = [
  { key: 'ember', name: 'Ember-3', kind: 'lava world', orbit: 1250, size: 46, points: 150, palette: ['#ff7a1a', '#d63c00', '#ffb347'], detail: 'craters' },
  { key: 'thale', name: 'Thale', kind: 'ocean world', orbit: 1850, size: 58, points: 150, palette: ['#2e7fd9', '#0d4d8f', '#7fc4ff'], detail: 'clouds' },
  { key: 'cinder', name: 'Cinder-9', kind: 'desert world', orbit: 2450, size: 52, points: 150, palette: ['#d9a45b', '#a8763a', '#f2d49b'], detail: 'dunes' },
  { key: 'verdant', name: 'Verdant', kind: 'garden world', orbit: 3050, size: 60, points: 150, palette: ['#3fae5a', '#1f7a37', '#9be15d'], detail: 'forests' },
  { key: 'glacies', name: 'Glacies', kind: 'ice world', orbit: 3850, size: 54, points: 150, palette: ['#cfe8f5', '#7fb8d9', '#ffffff'], detail: 'cracks' },
  { key: 'halcyon', name: 'Halcyon', kind: 'gas giant', orbit: 4650, size: 110, points: 150, palette: ['#e8c98f', '#b98a4e', '#f5e3b3'], detail: 'bands' },
  { key: 'nyx', name: 'Nyx', kind: 'dark rock world', orbit: 5300, size: 48, points: 150, palette: ['#6b5b7a', '#3d3247', '#9b8bb0'], detail: 'craters' },
];

// Hidden anomalies: five are scattered per seed. Two of them are fuel caches;
// the rest are wonders worth points. A scan is the only way to find them.
export const ANOMALY_TYPES = [
  { key: 'derelict', name: 'Derelict Station', blurb: 'an old station, dark and silent', points: 200, color: '#ffd76a' },
  { key: 'crystal', name: 'Crystal Field', blurb: 'crystals humming with stored light', points: 200, color: '#7fe3ff' },
  { key: 'comet', name: 'Comet Veyla-9', blurb: 'a comet trailing blue ice', points: 200, color: '#a8c8ff' },
  { key: 'probe', name: 'Ancient Probe', blurb: 'a probe older than the Reach itself', points: 200, color: '#ffb3d9' },
  { key: 'vent', name: 'Gas Vent', blurb: 'a vent breathing frozen vapour', points: 200, color: '#b8ffb0' },
  { key: 'cache', name: 'Fuel Cache', blurb: 'a supply pod, still sealed', points: 50, color: '#ffe066', fuel: 30 },
];

// --- look ---
export const COLORS = {
  spaceTop: '#04081a',
  spaceBottom: '#0a1030',
  hudPanel: 'rgba(6, 12, 32, 0.72)',
  hudBorder: 'rgba(127, 195, 255, 0.35)',
  hudText: '#dfeaff',
  hudAccent: '#7fc3ff',
  hudWarn: '#ffb347',
  hudBad: '#ff6b5e',
  hudGood: '#8dff9e',
  fuelBar: '#ffb347',
  scanRing: '#7fe3ff',
  waypoint: '#ffe066',
};
