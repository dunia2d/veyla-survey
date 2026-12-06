// world.js — one job: build the Veyla Reach from a seed and hold its state.
// Planets sit on fixed orbits (the star chart knows them). Anomalies, the
// asteroid belt and the nebula are scattered per seed, so every run differs.

import { ANOMALY_TYPES, MISSION, PLANETS, WORLD } from './config.js';
import { makeRng } from './random.js';

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const tau = Math.PI * 2;

  const planets = PLANETS.map((def, i) => {
    const angle = (i / PLANETS.length) * tau + rng.range(-0.35, 0.35);
    return {
      ...def,
      x: Math.cos(angle) * def.orbit,
      y: Math.sin(angle) * def.orbit,
      angle,
      surveyed: false,
      kind: 'planet',
    };
  });

  // Five anomalies: three wonders, two fuel caches, at scattered spots
  // between the orbits, never too close to a planet or the station.
  // The three wonders are fixed by key so the shot presets always find
  // them; the two caches share the cache definition.
  const anomalyDefs = ['derelict', 'crystal', 'comet', 'cache', 'cache'].map(
    (key) => ANOMALY_TYPES.find((d) => d.key === key),
  );
  const anomalies = [];
  let guard = 0;
  while (anomalies.length < 5 && guard++ < 400) {
    const def = anomalyDefs[anomalies.length];
    const radius = rng.range(1000, 5600);
    const angle = rng.angle();
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const tooClose =
      planets.some((p) => Math.hypot(p.x - x, p.y - y) < 420) ||
      Math.hypot(x, y) < 900 ||
      anomalies.some((a) => Math.hypot(a.x - x, a.y - y) < 700);
    if (tooClose) continue;
    anomalies.push({
      ...def,
      x,
      y,
      kind: def.fuel ? 'cache' : 'anomaly',
      found: false,
      collected: false,
      glimmer: rng.range(0, tau),
    });
  }

  // The asteroid belt: a ring of tumbling rocks between Cinder-9 and Verdant.
  const asteroids = [];
  for (let i = 0; i < 46; i++) {
    const radius = rng.range(2620, 2920);
    const angle = rng.angle();
    asteroids.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      size: rng.range(10, 26),
      spin: rng.range(-0.6, 0.6),
      rot: rng.angle(),
      vx: rng.range(-6, 6),
      vy: rng.range(-6, 6),
    });
  }

  // Nebula clouds: big soft colour washes fixed in world space.
  const nebulae = [];
  const nebulaColors = ['#274b8f', '#5a2d7a', '#1f6f5c', '#7a3a2d'];
  for (let i = 0; i < 6; i++) {
    const angle = rng.angle();
    const radius = rng.range(900, 5400);
    nebulae.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      r: rng.range(500, 1100),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // Parallax starfield: three layers of stars in a repeating tile.
  const starLayers = [0.2, 0.45, 0.8].map((parallax, layer) => {
    const stars = [];
    const count = 90 + layer * 60;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng.range(0, 1280),
        y: rng.range(0, 720),
        r: rng.range(0.5, 1.6 + layer * 0.5),
        tw: rng.range(0, tau),
      });
    }
    return { parallax, stars };
  });

  return {
    seed,
    time: 0,
    sun: { x: 0, y: 0, r: WORLD.sunRadius },
    station: { x: WORLD.stationOrbit, y: 0, r: 34, name: 'Kestrel Station' },
    planets,
    anomalies,
    asteroids,
    nebulae,
    starLayers,
    targetsTotal: planets.length + anomalies.length,
  };
}

export function targetsFound(world) {
  const planets = world.planets.filter((p) => p.surveyed).length;
  const anomalies = world.anomalies.filter((a) => a.found).length;
  return planets + anomalies;
}

export function surveyPercent(world) {
  return Math.round((targetsFound(world) / world.targetsTotal) * 100);
}

export function surveyComplete(world) {
  return targetsFound(world) >= world.targetsTotal;
}

export function nearestPlanet(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { planet: best, distance: bestD };
}

export function flareDanger(world, x, y) {
  return Math.hypot(x - world.sun.x, y - world.sun.y) < MISSION.flareRange;
}
