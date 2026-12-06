// main.js — one job: run The Veyla Survey. It wires the world, the ship,
// the input, the sound and the HUD into one loop, and owns the game states:
// title, playing, paused, complete, stranded and time-up.

import { MISSION, SHIP, VIEW_H, VIEW_W } from './config.js';
import { buildWorld, surveyComplete, surveyPercent, targetsFound } from './world.js';
import { createShip, fireScan, resolveScan, updateShip } from './ship.js';
import { buildSprites, drawChart, drawWorld, createCamera, updateCamera } from './render.js';
import { createAudio, ensureAudio, playAlarm, playBlip, playChime, playDock, playPing, playThud, setMuted, setThrust } from './audio.js';
import { createInput, pollInput } from './input.js';
import { addLog, createUI, showBanner, showChart, showScreen, updateHUD } from './ui.js';
import { applyShot } from './shots.js';

function makeGame(canvas, seed) {
  const world = buildWorld(seed);
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    world,
    ship: createShip(world),
    camera: createCamera(),
    sprites: null,
    particles: [],
    audio: createAudio(),
    ui: null,
    input: null,
    state: 'title',
    score: 0,
    timeLeft: MISSION.timeLimit,
    time: 0,
    surveyPct: 0,
    objective: 'Survey the Reach',
    waypoint: null,
    waypointInfo: null,
    chartOpen: false,
    shotMode: false,
    seed,
    lastFrame: 0,
    edgeLogAt: -10,
    flareLogAt: -10,
    flareWarned: false,
  };
  game.sprites = buildSprites(world);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  return game;
}

function screenToWorld(game, sx, sy) {
  return {
    x: sx - VIEW_W / 2 + game.camera.x,
    y: sy - VIEW_H / 2 + game.camera.y,
  };
}

function nearestNamedBody(game, x, y) {
  let best = null;
  let bestD = Infinity;
  const consider = (name, bx, by) => {
    const d = Math.hypot(bx - x, by - y);
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  };
  for (const planet of game.world.planets) consider(planet.name, planet.x, planet.y);
  consider('Kestrel Station', game.world.station.x, game.world.station.y);
  return best;
}

function setWaypoint(game, x, y) {
  const label = nearestNamedBody(game, x, y) || 'mark';
  game.waypoint = { x, y, label };
}

function updateWaypointInfo(game) {
  if (!game.waypoint) {
    game.waypointInfo = null;
    return;
  }
  const dist = Math.hypot(game.waypoint.x - game.ship.x, game.waypoint.y - game.ship.y);
  const km = Math.round(dist / 10);
  const fuelEst = Math.max(1, Math.ceil((dist / 250 + 4) * 2));
  game.waypointInfo = { label: game.waypoint.label, distance: km, fuelEst };
}

function spawnTrail(game) {
  const ship = game.ship;
  const backX = ship.x - Math.cos(ship.heading) * 14;
  const backY = ship.y - Math.sin(ship.heading) * 14;
  for (let i = 0; i < 2; i++) {
    game.particles.push({
      x: backX + (Math.random() - 0.5) * 8,
      y: backY + (Math.random() - 0.5) * 8,
      vx: -Math.cos(ship.heading) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.heading) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5,
      maxLife: 0.5,
      size: 2.5 + Math.random() * 2,
      color: Math.random() < 0.5 ? '#ffb347' : '#ff7a3c',
    });
  }
  if (game.particles.length > 240) game.particles.splice(0, game.particles.length - 240);
}

function burst(game, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.9,
      maxLife: 0.9,
      size: 2 + Math.random() * 2.5,
      color,
    });
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function handleEvents(game, events) {
  const { ship, ui, audio } = game;
  for (const event of events) {
    if (event.type === 'survey') {
      game.score += event.points;
      addLog(ui, game.time, `Surveyed ${event.name} — ${event.kind} +${event.points}`, 'found');
      showBanner(ui, `SURVEYED: ${event.name}`);
      playChime(audio);
      burst(game, ship.x, ship.y, '#8dff9e', 16);
    } else if (event.type === 'discover') {
      game.score += event.points;
      addLog(ui, game.time, `Found ${event.name} — ${event.blurb} +${event.points}`, 'found');
      showBanner(ui, `DISCOVERY: ${event.name}`);
      playChime(audio);
      const anomaly = game.world.anomalies.find((a) => a.name === event.name);
      if (anomaly) burst(game, anomaly.x, anomaly.y, anomaly.color, 24);
    } else if (event.type === 'refuel') {
      addLog(ui, game.time, `Fuel cache secured +${event.amount} fuel`, 'good');
      playBlip(audio);
    } else if (event.type === 'dock') {
      addLog(ui, game.time, 'Docked at Kestrel Station — refuelling', 'good');
      playDock(audio);
    } else if (event.type === 'full') {
      addLog(ui, game.time, 'Tanks full', 'good');
    } else if (event.type === 'hit') {
      addLog(ui, game.time, 'Hull strike — asteroid! −6 fuel', 'bad');
      playThud(audio);
    } else if (event.type === 'edge') {
      if (game.time - game.edgeLogAt > 5) {
        game.edgeLogAt = game.time;
        addLog(ui, game.time, 'Nav limit — the Reach ends here', 'bad');
      }
    } else if (event.type === 'flare') {
      if (!game.flareWarned) {
        game.flareWarned = true;
        addLog(ui, game.time, 'Solar flare zone — fuel draining!', 'bad');
        showBanner(ui, 'SOLAR FLARE — FUEL DRAINING');
        playAlarm(audio);
      }
    }
  }
  if (!events.some((e) => e.type === 'flare')) game.flareWarned = false;
}

function finishSurvey(game) {
  const timeBonus = Math.round(game.timeLeft) * MISSION.timeBonus;
  const fuelBonus = Math.round(game.ship.fuel) * MISSION.fuelBonus;
  game.score += timeBonus + fuelBonus;
  const found = targetsFound(game.world);
  const breakdown =
    `${found} targets surveyed · time bonus ${timeBonus} · fuel bonus ${fuelBonus}\n` +
    `Total ${game.score} — the Veyla Reach is mapped.`;
  game.state = 'complete';
  showScreen(game.ui, 'complete', breakdown);
  setThrust(game.audio, false);
}

function startRun(game, seed) {
  const world = buildWorld(seed);
  game.world = world;
  game.ship = createShip(world);
  game.sprites = buildSprites(world);
  game.particles = [];
  game.score = 0;
  game.timeLeft = MISSION.timeLimit;
  game.time = 0;
  game.waypoint = null;
  game.waypointInfo = null;
  game.chartOpen = false;
  game.state = 'playing';
  game.ui.logList.innerHTML = '';
  addLog(game.ui, 0, 'Launch from Kestrel Station — survey the Reach', 'good');
  showScreen(game.ui, null);
  showChart(game.ui, false);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}

function step(game, now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - game.lastFrame) / 1000));
  game.lastFrame = now;
  const queued = pollInput(game.input);

  if (queued.mute) {
    game.audio.muted = !game.audio.muted;
    setMuted(game.audio, game.audio.muted);
    game.ui.muteBtn.textContent = game.audio.muted ? 'muted' : 'sound on';
  }

  // Shot mode: the scene is arranged, the loop only keeps it alive. The scan
  // ring and the camera stay frozen where the shot put them, so the frame is
  // the same every time it is taken.
  if (game.shotMode) {
    game.time += dt;
    if (game.ship.thrusting) spawnTrail(game);
    updateParticles(game, dt);
    game.surveyPct = surveyPercent(game.world);
    game.objective = surveyComplete(game.world)
      ? 'Survey complete — return to Kestrel Station'
      : `Survey the Reach — ${targetsFound(game.world)}/${game.world.targetsTotal} found`;
    updateWaypointInfo(game);
    drawWorld(game.ctx, game);
    updateHUD(game.ui, game);
    if (game.chartOpen) drawChart(game.ui.chartCanvas, game);
    return;
  }

  if (game.state === 'title') {
    game.time += dt;
    updateCamera(game.camera, game.ship, dt);
    drawWorld(game.ctx, game);
    if (queued.start) {
      ensureAudio(game.audio);
      startRun(game, game.seed);
    }
    return;
  }

  if (game.state === 'paused') {
    if (queued.pause || queued.start) {
      game.state = 'playing';
      showScreen(game.ui, null);
    } else if (queued.restart) {
      startRun(game, Math.floor(Math.random() * 1e9));
    }
    drawWorld(game.ctx, game);
    return;
  }

  if (game.state === 'playing') {
    if (queued.pause) {
      game.state = 'paused';
      showScreen(game.ui, 'pause');
      setThrust(game.audio, false);
    } else if (queued.restart) {
      startRun(game, Math.floor(Math.random() * 1e9));
      return;
    } else if (queued.chart) {
      game.chartOpen = !game.chartOpen;
      showChart(game.ui, game.chartOpen);
    }

    if (game.chartOpen) {
      drawChart(game.ui.chartCanvas, game);
      drawWorld(game.ctx, game);
      updateHUD(game.ui, game);
      return;
    }

    game.time += dt;
    game.timeLeft -= dt;

    if (queued.click) {
      const world = screenToWorld(game, queued.clickX, queued.clickY);
      setWaypoint(game, world.x, world.y);
      playBlip(game.audio);
    }

    const events = [];
    updateShip(game.ship, game.input, game.world, dt, events);
    if (queued.scan) {
      if (fireScan(game.ship)) {
        playPing(game.audio);
        resolveScan(game.ship, game.world, events);
      }
    }
    handleEvents(game, events);
    if (game.ship.thrusting) spawnTrail(game);
    updateParticles(game, dt);
    updateCamera(game.camera, game.ship, dt);
    game.surveyPct = surveyPercent(game.world);
    updateWaypointInfo(game);
    game.objective = surveyComplete(game.world)
      ? (game.ship.docked ? 'Survey complete' : 'Survey complete — return to Kestrel Station')
      : `Survey the Reach — ${targetsFound(game.world)}/${game.world.targetsTotal} found`;
    setThrust(game.audio, game.ship.thrusting);

    if (game.ship.stranded) {
      game.state = 'stranded';
      showScreen(game.ui, 'stranded');
      setThrust(game.audio, false);
    } else if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      game.state = 'timeup';
      showScreen(game.ui, 'timeup');
      setThrust(game.audio, false);
    } else if (surveyComplete(game.world) && game.ship.docked) {
      finishSurvey(game);
    }

    drawWorld(game.ctx, game);
    updateHUD(game.ui, game);
    return;
  }

  // complete / stranded / timeup: the world keeps turning behind the screen.
  game.time += dt;
  updateCamera(game.camera, game.ship, dt);
  drawWorld(game.ctx, game);
  if (queued.restart || queued.start) {
    startRun(game, Math.floor(Math.random() * 1e9));
  }
}

export function boot() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  const seed = seedParam ? Number(seedParam) || 1 : Math.floor(Math.random() * 1e9);
  const game = makeGame(canvas, seed);
  game.ui = createUI(document);
  game.input = createInput(canvas);
  game.surveyPct = 0;

  game.ui.muteBtn.addEventListener('click', () => {
    ensureAudio(game.audio);
    game.audio.muted = !game.audio.muted;
    setMuted(game.audio, game.audio.muted);
    game.ui.muteBtn.textContent = game.audio.muted ? 'muted' : 'sound on';
  });
  canvas.addEventListener('pointerdown', () => ensureAudio(game.audio));
  window.addEventListener('keydown', () => ensureAudio(game.audio), { once: true });

  // The minimap is a second way to set a waypoint.
  game.ui.minimap.addEventListener('click', (event) => {
    const rect = game.ui.minimap.getBoundingClientRect();
    const mx = ((event.clientX - rect.left) / rect.width) * game.ui.minimap.width;
    const my = ((event.clientY - rect.top) / rect.height) * game.ui.minimap.height;
    const wx = (mx - game.ui.minimap.width / 2) / (game.ui.minimap.width / 12400);
    const wy = (my - game.ui.minimap.height / 2) / (game.ui.minimap.height / 12400);
    setWaypoint(game, wx, wy);
    playBlip(game.audio);
  });

  const shot = params.get('shot');
  if (shot) {
    applyShot(game, shot);
  } else {
    showScreen(game.ui, 'title');
  }

  // Hooks for automated play-testing: the page's own state, read-only.
  window.__game = game;
  window.__gameReady = false;

  const loop = (now) => {
    step(game, now);
    window.__gameReady = true;
    requestAnimationFrame(loop);
  };
  game.lastFrame = performance.now();
  requestAnimationFrame(loop);
}

boot();
