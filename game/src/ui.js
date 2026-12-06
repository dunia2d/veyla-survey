// ui.js — one job: the HUD around the canvas — fuel, clock, score, survey
// progress, the discovery log, the waypoint readout and the menu screens.

import { COLORS, SHIP } from './config.js';
import { drawMinimap } from './render.js';

export function createUI(document) {
  const $ = (id) => document.getElementById(id);
  return {
    fuelFill: $('fuel-fill'),
    fuelNum: $('fuel-num'),
    timeNum: $('time-num'),
    scoreNum: $('score-num'),
    surveyNum: $('survey-num'),
    objective: $('objective'),
    scanState: $('scan-state'),
    waypointInfo: $('waypoint-info'),
    logList: $('log-list'),
    banner: $('banner'),
    minimap: $('minimap'),
    overlay: $('overlay'),
    overlayTitle: $('overlay-title'),
    overlayBody: $('overlay-body'),
    overlayHint: $('overlay-hint'),
    chartWrap: $('chart-wrap'),
    chartCanvas: $('chart'),
    muteBtn: $('mute-btn'),
    bannerTimer: 0,
  };
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function updateHUD(ui, game) {
  const { ship, score, timeLeft } = game;
  const fuelPct = Math.max(0, Math.round((ship.fuel / SHIP.fuelMax) * 100));
  ui.fuelFill.style.width = `${fuelPct}%`;
  ui.fuelFill.style.background = fuelPct < 25 ? COLORS.hudBad : fuelPct < 50 ? COLORS.hudWarn : COLORS.fuelBar;
  ui.fuelNum.textContent = `${fuelPct}%`;
  ui.timeNum.textContent = fmtTime(timeLeft);
  ui.timeNum.style.color = timeLeft < 60 ? COLORS.hudBad : COLORS.hudText;
  ui.scoreNum.textContent = String(score);
  ui.surveyNum.textContent = `${game.surveyPct}%`;
  ui.objective.textContent = game.objective;

  if (ship.scan.cooldown > 0) {
    ui.scanState.textContent = `SCAN ${ship.scan.cooldown.toFixed(1)}s`;
    ui.scanState.style.color = COLORS.hudWarn;
  } else {
    ui.scanState.textContent = 'SCAN READY [E]';
    ui.scanState.style.color = COLORS.hudGood;
  }

  if (game.waypointInfo) {
    ui.waypointInfo.textContent = `WP ${game.waypointInfo.label} · ${game.waypointInfo.distance} km · ~${game.waypointInfo.fuelEst} fuel`;
  } else {
    ui.waypointInfo.textContent = 'Click the map to set a waypoint';
  }

  drawMinimap(ui.minimap, game);
}

export function addLog(ui, clock, text, kind) {
  const item = document.createElement('li');
  item.className = kind || '';
  item.textContent = `T+${fmtTime(clock)}  ${text}`;
  ui.logList.prepend(item);
  while (ui.logList.children.length > 6) {
    ui.logList.removeChild(ui.logList.lastChild);
  }
}

export function showBanner(ui, text, ms) {
  ui.banner.textContent = text;
  ui.banner.classList.add('show');
  window.clearTimeout(ui.bannerTimer);
  ui.bannerTimer = window.setTimeout(() => {
    ui.banner.classList.remove('show');
  }, ms || 2600);
}

export function hideBanner(ui) {
  ui.banner.classList.remove('show');
}

const SCREENS = {
  title: {
    title: 'THE VEYLA SURVEY',
    body: 'You are the surveyor ship Kestrel, mapping the uncharted Veyla Reach. Fly close to each planet and scan it. Scan the dark between the worlds to find what hides there. Mind your fuel and your clock: both run out.',
    hint: 'WASD / arrows — thrust · E or Space — scan · C — star chart · click map — set waypoint · P — pause · ENTER — launch',
  },
  pause: {
    title: 'PAUSED',
    body: 'The Reach waits for no one, but it will wait for you.',
    hint: 'P or Esc — resume · R — restart the survey',
  },
  complete: {
    title: 'SURVEY COMPLETE',
    body: '',
    hint: 'R — fly the survey again',
  },
  stranded: {
    title: 'STRANDED',
    body: 'Out of fuel, adrift between the worlds. A rescue tug is on its way — but the survey ends here.',
    hint: 'R — fly the survey again',
  },
  timeup: {
    title: 'WINDOW CLOSED',
    body: 'The solar window has shut. Whatever the Reach still hides, it keeps for now.',
    hint: 'R — fly the survey again',
  },
};

export function showScreen(ui, name, bodyOverride) {
  if (!name) {
    ui.overlay.classList.remove('show');
    return;
  }
  const screen = SCREENS[name];
  ui.overlayTitle.textContent = screen.title;
  ui.overlayBody.textContent = bodyOverride || screen.body;
  ui.overlayHint.textContent = screen.hint;
  ui.overlay.classList.add('show');
}

export function showChart(ui, show) {
  ui.chartWrap.classList.toggle('show', show);
}
