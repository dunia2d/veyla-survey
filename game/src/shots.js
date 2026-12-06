// shots.js — one job: set up a deterministic scene for a screenshot.
// A shot is a real render of the game's own code: the state is arranged
// through the same fields the game itself uses, then the loop keeps drawing.
// ?shot=start | survey | discovery | complete, with ?seed= for the world.

import { addLog, showBanner, showScreen } from './ui.js';

function markFound(world, planetKeys, anomalyKeys) {
  for (const planet of world.planets) {
    if (planetKeys.includes(planet.key)) planet.surveyed = true;
  }
  for (const anomaly of world.anomalies) {
    if (anomalyKeys.includes(anomaly.key)) anomaly.found = true;
  }
}

function logEntries(ui, entries) {
  for (const [clock, text] of entries) addLog(ui, clock, text, 'found');
}

export function applyShot(game, shot) {
  const { world, ship, ui } = game;
  game.shotMode = true;
  game.state = 'playing';

  if (shot === 'start') {
    game.state = 'title';
    ship.x = world.station.x + 90;
    ship.y = world.station.y + 40;
    // Frame the sun on the left and the station with the ship on the right.
    game.camera.x = 500;
    game.camera.y = -40;
    showScreen(ui, 'title');
    return;
  }

  if (shot === 'survey') {
    // The cover: mid-flight beside the gas giant Halcyon, thrust on, a scan
    // pulse halfway out, the log already holding three finds, and a waypoint
    // reaching for Nyx, the farthest world.
    const halcyon = world.planets.find((p) => p.key === 'halcyon');
    const nyx = world.planets.find((p) => p.key === 'nyx');
    markFound(world, ['ember', 'thale', 'cinder'], ['derelict', 'comet']);
    ship.x = halcyon.x - 300;
    ship.y = halcyon.y - 170;
    ship.vx = 120;
    ship.vy = 60;
    ship.heading = Math.atan2(halcyon.y - ship.y, halcyon.x - ship.x);
    ship.thrusting = true;
    ship.fuel = 62;
    ship.scan.active = true;
    ship.scan.t = 0.55;
    ship.scan.radius = 325;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    game.score = 850;
    game.timeLeft = 252;
    game.time = 108;
    game.waypoint = { x: nyx.x, y: nyx.y, label: 'Nyx' };
    logEntries(ui, [
      [12, 'Surveyed Ember-3 — lava world +150'],
      [64, 'Found Comet Veyla-9 — a comet trailing blue ice +200'],
      [101, 'Surveyed Thale — ocean world +150'],
    ]);
    return;
  }

  if (shot === 'discovery') {
    // A crystal field, just revealed: the scan ring still expanding, the
    // discovery banner up, the log telling the story.
    const crystal = world.anomalies.find((a) => a.key === 'crystal');
    const verdant = world.planets.find((p) => p.key === 'verdant');
    markFound(world, ['verdant', 'glacies'], ['derelict', 'crystal']);
    ship.x = crystal.x - 200;
    ship.y = crystal.y + 120;
    ship.vx = 40;
    ship.vy = -20;
    ship.heading = Math.atan2(crystal.y - ship.y, crystal.x - ship.x);
    ship.thrusting = true;
    ship.fuel = 48;
    ship.scan.active = true;
    ship.scan.t = 0.3;
    ship.scan.radius = 180;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    game.score = 700;
    game.timeLeft = 198;
    game.time = 162;
    logEntries(ui, [
      [58, 'Surveyed Verdant — garden world +150'],
      [141, 'Found Derelict Station — an old station, dark and silent +200'],
      [158, 'Found Crystal Field — crystals humming with stored light +200'],
    ]);
    showBanner(ui, 'DISCOVERY: Crystal Field', 9000);
    return;
  }

  if (shot === 'complete') {
    // Every world surveyed, every wonder found, the Kestrel home at last:
    // the mission-complete screen with the score broken down.
    for (const planet of world.planets) planet.surveyed = true;
    for (const anomaly of world.anomalies) {
      anomaly.found = true;
      if (anomaly.kind === 'cache') anomaly.collected = true;
    }
    ship.x = world.station.x + 90;
    ship.y = world.station.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = 71;
    ship.docked = true;
    game.camera.x = 500;
    game.camera.y = -40;
    game.score = 2155;
    game.timeLeft = 96;
    game.time = 264;
    game.state = 'complete';
    const breakdown =
      '7 planets surveyed · 3 wonders found · 2 fuel caches\n' +
      'Survey points 1,750 · time bonus 192 · fuel bonus 213\n' +
      'Total 2,155 — the Veyla Reach is mapped.';
    showScreen(ui, 'complete', breakdown);
    return;
  }

  // Unknown shot name: fall back to the title screen.
  game.state = 'title';
  showScreen(ui, 'title');
}
