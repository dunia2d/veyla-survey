// ship.js — one job: the survey ship Kestrel: its physics, its fuel,
// its scan pulse, and what happens when it docks, hits a rock or runs dry.

import { MISSION, SHIP } from './config.js';
import { flareDanger, surveyPercent } from './world.js';

export function createShip(world) {
  return {
    x: world.station.x + 90,
    y: world.station.y + 40,
    vx: 0,
    vy: 0,
    heading: -Math.PI / 2,
    thrusting: false,
    thrustDir: 0,
    fuel: SHIP.fuelMax,
    scan: { active: false, t: 0, radius: 0, cooldown: 0 },
    docked: false,
    stranded: false,
    shake: 0,
  };
}

// Steer the ship for one step. `input` carries the thrust vector and the
// scan request; `events` collects what happened, for the log and the sound.
export function updateShip(ship, input, world, dt, events) {
  const scan = ship.scan;
  if (scan.cooldown > 0) scan.cooldown -= dt;
  if (scan.active) {
    scan.t += dt;
    scan.radius = (scan.t / 1.1) * SHIP.scanRadius;
    if (scan.t >= 1.1) scan.active = false;
  }

  // Thrust: only while there is fuel, and only in a direction the pilot holds.
  ship.thrusting = false;
  if (input.thrustX !== 0 || input.thrustY !== 0) {
    if (ship.fuel > 0) {
      const len = Math.hypot(input.thrustX, input.thrustY);
      const nx = input.thrustX / len;
      const ny = input.thrustY / len;
      ship.vx += nx * SHIP.thrustAccel * dt;
      ship.vy += ny * SHIP.thrustAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
      ship.thrusting = true;
      ship.thrustDir = Math.atan2(ny, nx);
      // The nose chases the thrust direction, so the flame stays behind it.
      let diff = ship.thrustDir - ship.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const step = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      ship.heading += step;
    }
  }

  // Drift: velocity lingers, with a whisper of drag so the ship settles.
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: the nav computer nudges the ship back inside.
  const dist = Math.hypot(ship.x, ship.y);
  const maxR = 6000;
  if (dist > maxR) {
    const nx = ship.x / dist;
    const ny = ship.y / dist;
    ship.x = nx * maxR;
    ship.y = ny * maxR;
    ship.vx -= nx * Math.abs(ship.vx * nx + ship.vy * ny) * 1.4;
    ship.vy -= ny * Math.abs(ship.vx * nx + ship.vy * ny) * 1.4;
    events.push({ type: 'edge' });
  }

  // Solar flare zone: the sun drinks fuel while the ship lingers close.
  if (flareDanger(world, ship.x, ship.y)) {
    ship.fuel = Math.max(0, ship.fuel - MISSION.flareFuelLoss * dt);
    events.push({ type: 'flare' });
  }

  // Asteroids: a hit shoves the ship, costs fuel and shakes the camera.
  for (const rock of world.asteroids) {
    rock.rot += rock.spin * dt;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.size + SHIP.radius) {
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.vx += nx * 130;
      ship.vy += ny * 130;
      ship.x = rock.x + nx * (rock.size + SHIP.radius + 1);
      ship.y = rock.y + ny * (rock.size + SHIP.radius + 1);
      ship.fuel = Math.max(0, ship.fuel - MISSION.asteroidFuelLoss);
      ship.shake = 0.35;
      events.push({ type: 'hit' });
    }
  }

  // Docking: slow and close to the station refuels the ship.
  const sd = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  const slow = Math.hypot(ship.vx, ship.vy) < 90;
  const wasDocked = ship.docked;
  ship.docked = sd < SHIP.dockRange && slow;
  if (ship.docked) {
    const before = ship.fuel;
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.dockRefuel * dt);
    if (!wasDocked) events.push({ type: 'dock' });
    if (ship.fuel >= SHIP.fuelMax && before < SHIP.fuelMax) events.push({ type: 'full' });
  }

  // Stranded: no fuel and barely moving means the mission is over.
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8 && !ship.docked) {
    ship.stranded = true;
  }
  if (ship.shake > 0) ship.shake = Math.max(0, ship.shake - dt);
}

// Fire a scan pulse. Returns true when the pulse actually went out.
export function fireScan(ship) {
  const scan = ship.scan;
  if (scan.active || scan.cooldown > 0) return false;
  if (ship.fuel < SHIP.scanCost) return false;
  ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
  scan.active = true;
  scan.t = 0;
  scan.radius = 0;
  scan.cooldown = SHIP.scanCooldown;
  return true;
}

// What the scan pulse reaches right now: planets to survey, anomalies to
// reveal, fuel caches to collect. Called once per pulse, at its widest.
export function resolveScan(ship, world, events) {
  const reach = SHIP.scanRadius;
  for (const planet of world.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    // Surveying a planet takes a close pass: the ship must be near its
    // surface when the scan fires, not merely somewhere in the system.
    if (d < planet.size + SHIP.surveyRange) {
      planet.surveyed = true;
      events.push({ type: 'survey', name: planet.name, kind: planet.kind, points: planet.points });
    }
  }
  for (const anomaly of world.anomalies) {
    if (anomaly.found) continue;
    const d = Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y);
    if (d < reach) {
      anomaly.found = true;
      events.push({ type: 'discover', name: anomaly.name, blurb: anomaly.blurb, points: anomaly.points });
      if (anomaly.kind === 'cache') {
        anomaly.collected = true;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + anomaly.fuel);
        events.push({ type: 'refuel', amount: anomaly.fuel });
      }
    }
  }
}

export function shipSurveyPercent(world) {
  return surveyPercent(world);
}
