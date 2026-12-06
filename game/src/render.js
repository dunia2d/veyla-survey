// render.js — one job: draw everything the pilot sees.
// Planets are painted once to offscreen sprites at load; every frame draws
// the starfield, nebula, sun, station, planets, ship, particles and rings.

import { COLORS, SHIP, VIEW_H, VIEW_W } from './config.js';

export function createCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(camera, ship, dt) {
  const k = 1 - Math.exp(-4 * dt);
  camera.x += (ship.x - camera.x) * k;
  camera.y += (ship.y - camera.y) * k;
}

// --- planet sprites: one offscreen canvas per planet, painted at load ---

function paintPlanetSprite(planet) {
  const pad = 26;
  const size = planet.size;
  const canvas = document.createElement('canvas');
  canvas.width = (size + pad) * 2;
  canvas.height = (size + pad) * 2;
  const ctx = canvas.getContext('2d');
  const cx = size + pad;
  const cy = size + pad;
  const [light, dark, bright] = planet.palette;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(cx, cy, size * 0.7, cx, cy, size + pad);
  glow.addColorStop(0, light + '55');
  glow.addColorStop(1, light + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // The sphere itself, lit from the upper left.
  const sphere = ctx.createRadialGradient(cx - size * 0.35, cy - size * 0.35, size * 0.1, cx, cy, size);
  sphere.addColorStop(0, bright);
  sphere.addColorStop(0.55, light);
  sphere.addColorStop(1, dark);
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(cx, cy, size, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail, clipped to the sphere.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size, 0, Math.PI * 2);
  ctx.clip();
  if (planet.detail === 'bands') {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? dark + '88' : bright + '66';
      const y = cy - size + (i * size * 2) / 7;
      ctx.fillRect(cx - size, y, size * 2, size * 0.28);
    }
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(cx + size * 0.3, cy + size * 0.25, size * 0.3, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.detail === 'craters') {
    const craters = [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.3], [0.05, -0.45, 0.16], [-0.45, 0.35, 0.18], [0.4, -0.35, 0.14]];
    for (const [ox, oy, r] of craters) {
      ctx.fillStyle = dark + 'aa';
      ctx.beginPath();
      ctx.arc(cx + ox * size, cy + oy * size, r * size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bright + '55';
      ctx.beginPath();
      ctx.arc(cx + ox * size - r * size * 0.25, cy + oy * size - r * size * 0.25, r * size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.detail === 'clouds') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = size * 0.08;
    ctx.lineCap = 'round';
    for (const [ox, oy, len] of [[-0.4, -0.3, 0.9], [0.1, 0.05, 1.1], [-0.2, 0.4, 0.8], [0.35, -0.45, 0.6]]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox * size, cy + oy * size);
      ctx.lineTo(cx + (ox + len) * size, cy + oy * size);
      ctx.stroke();
    }
  } else if (planet.detail === 'dunes') {
    ctx.strokeStyle = dark + '99';
    ctx.lineWidth = size * 0.05;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - size, cy - size * 0.6 + i * size * 0.32);
      ctx.quadraticCurveTo(cx, cy - size * 0.75 + i * size * 0.32, cx + size, cy - size * 0.6 + i * size * 0.32);
      ctx.stroke();
    }
  } else if (planet.detail === 'forests') {
    ctx.fillStyle = dark + '88';
    for (const [ox, oy, r] of [[-0.35, -0.1, 0.3], [0.2, 0.3, 0.35], [0.3, -0.35, 0.22], [-0.1, 0.45, 0.2]]) {
      ctx.beginPath();
      ctx.arc(cx + ox * size, cy + oy * size, r * size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e8f5ff';
    ctx.beginPath();
    ctx.arc(cx - size * 0.55, cy - size * 0.55, size * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.detail === 'cracks') {
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = size * 0.04;
    for (const [x1, y1, x2, y2] of [[-0.6, -0.2, 0.1, 0.3], [0.1, 0.3, 0.7, -0.1], [-0.2, 0.6, 0.4, 0.1], [0.5, -0.6, 0.1, -0.2]]) {
      ctx.beginPath();
      ctx.moveTo(cx + x1 * size, cy + y1 * size);
      ctx.lineTo(cx + x2 * size, cy + y2 * size);
      ctx.stroke();
    }
  }
  // Night side: a soft dark wash on the lower right.
  const night = ctx.createRadialGradient(cx + size * 0.5, cy + size * 0.5, size * 0.2, cx + size * 0.4, cy + size * 0.4, size * 1.1);
  night.addColorStop(0, 'rgba(2,4,16,0.5)');
  night.addColorStop(1, 'rgba(2,4,16,0)');
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  return canvas;
}

export function buildSprites(world) {
  const sprites = new Map();
  for (const planet of world.planets) {
    sprites.set(planet.key, paintPlanetSprite(planet));
  }
  return sprites;
}

// --- anomaly bodies: each wonder reads as a thing, not just a marker ---

function drawAnomalyBody(ctx, anomaly, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  if (anomaly.key === 'crystal') {
    ctx.fillStyle = anomaly.color;
    for (const [ox, oy, w, h] of [[-14, 4, 10, 26], [0, -2, 12, 34], [14, 6, 9, 22]]) {
      ctx.beginPath();
      ctx.moveTo(ox - w / 2, oy + h / 2);
      ctx.lineTo(ox, oy - h / 2);
      ctx.lineTo(ox + w / 2, oy + h / 2);
      ctx.closePath();
      ctx.globalAlpha = 0.9;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (anomaly.key === 'derelict') {
    ctx.fillStyle = '#5a6478';
    ctx.fillRect(-22, -7, 44, 14);
    ctx.fillStyle = '#8a94a8';
    ctx.fillRect(-8, -14, 16, 7);
    ctx.strokeStyle = '#c8d0e0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
  } else if (anomaly.key === 'comet') {
    const tail = ctx.createLinearGradient(0, 0, -70, 0);
    tail.addColorStop(0, anomaly.color + 'cc');
    tail.addColorStop(1, anomaly.color + '00');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-70, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (anomaly.key === 'probe') {
    ctx.fillStyle = '#c8a24a';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = '#7f9cc9';
    ctx.fillRect(-20, -3, 12, 6);
    ctx.fillRect(8, -3, 12, 6);
    ctx.strokeStyle = '#e8ecf5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
  } else if (anomaly.key === 'vent') {
    for (let i = 0; i < 3; i++) {
      const rise = ((time * 22 + i * 14) % 42);
      ctx.globalAlpha = Math.max(0, 0.7 - rise / 60);
      ctx.fillStyle = anomaly.color;
      ctx.beginPath();
      ctx.arc(-8 + i * 8, 10 - rise, 5 + rise * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (anomaly.key === 'cache') {
    ctx.fillStyle = '#8a6d1f';
    ctx.fillRect(-13, -9, 26, 18);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(-13, -9, 26, 5);
    ctx.fillStyle = '#fff3b0';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', 0, 7);
  }
  ctx.restore();
}

// --- frame ---

export function drawWorld(ctx, game) {
  const { world, ship, camera, time } = game;
  const shakeX = ship.shake > 0 ? (Math.random() - 0.5) * ship.shake * 26 : 0;
  const shakeY = ship.shake > 0 ? (Math.random() - 0.5) * ship.shake * 26 : 0;
  const camX = camera.x + shakeX;
  const camY = camera.y + shakeY;

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, COLORS.spaceTop);
  bg.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Parallax stars.
  for (const layer of world.starLayers) {
    for (const star of layer.stars) {
      let sx = (star.x - camX * layer.parallax) % VIEW_W;
      let sy = (star.y - camY * layer.parallax) % VIEW_H;
      if (sx < 0) sx += VIEW_W;
      if (sy < 0) sy += VIEW_H;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + star.tw);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#e8f1ff';
      ctx.fillRect(sx, sy, star.r, star.r);
    }
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => [x - camX + VIEW_W / 2, y - camY + VIEW_H / 2];

  // Nebula washes.
  for (const neb of world.nebulae) {
    const [sx, sy] = toScreen(neb.x, neb.y);
    if (sx < -neb.r || sx > VIEW_W + neb.r || sy < -neb.r || sy > VIEW_H + neb.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, neb.color + '30');
    g.addColorStop(1, neb.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }

  // The sun: glow, core, slow flare rays.
  const [sunX, sunY] = toScreen(world.sun.x, world.sun.y);
  const sunGlow = ctx.createRadialGradient(sunX, sunY, world.sun.r * 0.4, sunX, sunY, world.sun.r * 2.6);
  sunGlow.addColorStop(0, 'rgba(255, 214, 110, 0.55)');
  sunGlow.addColorStop(0.5, 'rgba(255, 150, 60, 0.18)');
  sunGlow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - world.sun.r * 2.6, sunY - world.sun.r * 2.6, world.sun.r * 5.2, world.sun.r * 5.2);
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(time * 0.05);
  ctx.fillStyle = 'rgba(255, 190, 90, 0.2)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -world.sun.r * 0.95);
    ctx.lineTo(world.sun.r * 0.05, -world.sun.r * 1.35);
    ctx.lineTo(-world.sun.r * 0.05, -world.sun.r * 1.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const sunCore = ctx.createRadialGradient(sunX - 40, sunY - 40, 20, sunX, sunY, world.sun.r);
  sunCore.addColorStop(0, '#fff6c8');
  sunCore.addColorStop(0.6, '#ffd66e');
  sunCore.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, world.sun.r, 0, Math.PI * 2);
  ctx.fill();

  // Planets with their names.
  ctx.textAlign = 'center';
  for (const planet of world.planets) {
    const [px, py] = toScreen(planet.x, planet.y);
    if (px < -200 || px > VIEW_W + 200 || py < -200 || py > VIEW_H + 200) continue;
    const sprite = game.sprites.get(planet.key);
    const pad = 26;
    ctx.drawImage(sprite, px - planet.size - pad, py - planet.size - pad);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = planet.surveyed ? COLORS.hudGood : '#eaf2ff';
    ctx.fillText(planet.name, px, py + planet.size + 24);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(223, 234, 255, 0.65)';
    ctx.fillText(planet.surveyed ? 'surveyed' : planet.kind, px, py + planet.size + 42);
    if (planet.surveyed) {
      ctx.strokeStyle = COLORS.hudGood;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, planet.size + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Kestrel Station: a ring with docking arms and a blinking light.
  const [stX, stY] = toScreen(world.station.x, world.station.y);
  ctx.save();
  ctx.translate(stX, stY);
  ctx.strokeStyle = '#9fb4d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#31406a';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8d8f2';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7f9cc9';
  ctx.lineWidth = 3;
  for (const a of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.stroke();
  }
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? '#ffe066' : '#8a6d1f';
  ctx.beginPath();
  ctx.arc(0, -44, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText('Kestrel Station', stX, stY + 62);

  // Anomalies: a body of their own once found, a faint glimmer when close.
  for (const anomaly of world.anomalies) {
    const [ax, ay] = toScreen(anomaly.x, anomaly.y);
    if (ax < -120 || ax > VIEW_W + 120 || ay < -120 || ay > VIEW_H + 120) continue;
    const d = Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y);
    if (anomaly.found && !anomaly.collected) {
      drawAnomalyBody(ctx, anomaly, ax, ay, time);
      const pulse = 1 + 0.12 * Math.sin(time * 3 + anomaly.glimmer);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = anomaly.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-24 * pulse, -24 * pulse, 48 * pulse, 48 * pulse);
      ctx.restore();
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = anomaly.color;
      ctx.fillText(anomaly.name, ax, ay - 36);
    } else if (!anomaly.found && d < SHIP.glimpseRange) {
      const alpha = 0.25 + 0.2 * Math.sin(time * 2.4 + anomaly.glimmer);
      ctx.globalAlpha = Math.max(0.05, alpha);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Asteroids: tumbling grey rocks.
  ctx.fillStyle = '#8a8fa3';
  for (const rock of world.asteroids) {
    const [rx, ry] = toScreen(rock.x, rock.y);
    if (rx < -40 || rx > VIEW_W + 40 || ry < -40 || ry > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    ctx.moveTo(-rock.size, -rock.size * 0.4);
    ctx.lineTo(-rock.size * 0.3, -rock.size);
    ctx.lineTo(rock.size * 0.7, -rock.size * 0.5);
    ctx.lineTo(rock.size, rock.size * 0.4);
    ctx.lineTo(rock.size * 0.2, rock.size);
    ctx.lineTo(-rock.size * 0.6, rock.size * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6d7286';
    ctx.beginPath();
    ctx.arc(-rock.size * 0.2, 0, rock.size * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a8fa3';
    ctx.restore();
  }

  // Waypoint: a dashed line from the ship to the mark.
  if (game.waypoint) {
    const [sx, sy] = toScreen(ship.x, ship.y);
    const [wx, wy] = toScreen(game.waypoint.x, game.waypoint.y);
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = COLORS.waypoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(wx, wy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = COLORS.waypoint;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();
  }

  // Particles: engine trail, discovery sparkles, dock puffs.
  for (const p of game.particles) {
    const [px, py] = toScreen(p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Scan pulse: an expanding ring with a soft inner wash.
  if (ship.scan.active) {
    const [sx, sy] = toScreen(ship.x, ship.y);
    const progress = ship.scan.t / 1.1;
    const alpha = (1 - progress) * 0.9;
    ctx.strokeStyle = `rgba(127, 227, 255, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, ship.scan.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(127, 227, 255, ${alpha * 0.12})`;
    ctx.beginPath();
    ctx.arc(sx, sy, ship.scan.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // The ship: a survey hull with a dish, drawn pointing along its heading.
  // Drawn larger than its collision circle so it reads at a glance.
  const [shipX, shipY] = toScreen(ship.x, ship.y);
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.rotate(ship.heading + Math.PI / 2);
  ctx.scale(1.35, 1.35);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 14);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, '#ff9a3c');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe8f5';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(11, 8);
  ctx.lineTo(5, 14);
  ctx.lineTo(-5, 14);
  ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#31406a';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(7, 4);
  ctx.lineTo(-7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fe3ff';
  ctx.beginPath();
  ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9fb4d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 2, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Vignette: a soft dark edge so the HUD reads over bright space.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.78);
  vig.addColorStop(0, 'rgba(2,4,16,0)');
  vig.addColorStop(1, 'rgba(2,4,16,0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// --- minimap: the whole system on a small canvas ---

export function drawMinimap(canvas, game) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const scale = w / 12400;
  const toMap = (x, y) => [w / 2 + x * scale, h / 2 + y * scale];
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(4, 8, 26, 0.85)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(127, 195, 255, 0.25)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 6000 * scale, 0, Math.PI * 2);
  ctx.stroke();
  const [sunX, sunY] = toMap(0, 0);
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 5, 0, Math.PI * 2);
  ctx.fill();
  const [stX, stY] = toMap(game.world.station.x, game.world.station.y);
  ctx.fillStyle = '#c8d8f2';
  ctx.fillRect(stX - 2, stY - 2, 4, 4);
  for (const planet of game.world.planets) {
    const [px, py] = toMap(planet.x, planet.y);
    ctx.fillStyle = planet.surveyed ? COLORS.hudGood : planet.palette[0];
    ctx.beginPath();
    ctx.arc(px, py, planet.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const anomaly of game.world.anomalies) {
    if (!anomaly.found) continue;
    const [ax, ay] = toMap(anomaly.x, anomaly.y);
    ctx.fillStyle = anomaly.color;
    ctx.fillRect(ax - 2, ay - 2, 4, 4);
  }
  if (game.waypoint) {
    const [wx, wy] = toMap(game.waypoint.x, game.waypoint.y);
    ctx.strokeStyle = COLORS.waypoint;
    ctx.strokeRect(wx - 4, wy - 4, 8, 8);
  }
  const [shipX, shipY] = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 6, 0, Math.PI * 2);
  ctx.stroke();
}

// --- full chart overlay: the system at a glance, with names ---

export function drawChart(canvas, game) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const scale = Math.min(w, h) / 12600;
  const toChart = (x, y) => [w / 2 + x * scale, h / 2 + y * scale];
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(3, 6, 20, 0.94)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(127, 195, 255, 0.18)';
  for (const planet of game.world.planets) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, planet.orbit * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  const [sunX, sunY] = toChart(0, 0);
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Veyla', sunX, sunY + 30);
  for (const planet of game.world.planets) {
    const [px, py] = toChart(planet.x, planet.y);
    ctx.fillStyle = planet.palette[0];
    ctx.beginPath();
    ctx.arc(px, py, planet.surveyed ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = planet.surveyed ? COLORS.hudGood : '#eaf2ff';
    ctx.fillText(planet.name, px, py - 14);
    if (planet.surveyed) {
      ctx.fillStyle = COLORS.hudGood;
      ctx.fillText('surveyed', px, py + 22);
    }
  }
  for (const anomaly of game.world.anomalies) {
    if (!anomaly.found) continue;
    const [ax, ay] = toChart(anomaly.x, anomaly.y);
    ctx.fillStyle = anomaly.color;
    ctx.fillRect(ax - 4, ay - 4, 8, 8);
    ctx.fillText(anomaly.name, ax, ay - 12);
  }
  const [stX, stY] = toChart(game.world.station.x, game.world.station.y);
  ctx.fillStyle = '#c8d8f2';
  ctx.fillRect(stX - 5, stY - 5, 10, 10);
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText('Kestrel Station', stX, stY - 14);
  const [shipX, shipY] = toChart(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 11, 0, Math.PI * 2);
  ctx.stroke();
  if (game.waypoint) {
    const [wx, wy] = toChart(game.waypoint.x, game.waypoint.y);
    ctx.strokeStyle = COLORS.waypoint;
    ctx.strokeRect(wx - 7, wy - 7, 14, 14);
  }
}
