// input.js — one job: read the keyboard and the mouse, and hand the game
// clean signals: which way to thrust, and which buttons were just pressed.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    thrustX: 0,
    thrustY: 0,
    scanQueued: false,
    chartQueued: false,
    pauseQueued: false,
    restartQueued: false,
    startQueued: false,
    muteQueued: false,
    mouseX: 0,
    mouseY: 0,
    clickQueued: false,
    clickX: 0,
    clickY: 0,
  };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'KeyE', 'Space', 'KeyC', 'KeyP', 'KeyR', 'KeyM', 'Enter', 'Escape', 'Digit0',
  ]);

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'KeyE' || event.code === 'Space') input.scanQueued = true;
    if (event.code === 'KeyC') input.chartQueued = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pauseQueued = true;
    if (event.code === 'KeyR') input.restartQueued = true;
    if (event.code === 'Enter') input.startQueued = true;
    if (event.code === 'Digit0') input.muteQueued = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickQueued = true;
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });

  return input;
}

// Read the held keys into a thrust vector, then clear the one-shot queues.
export function pollInput(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) x -= 1;
  if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) x += 1;
  if (input.keys.has('ArrowUp') || input.keys.has('KeyW')) y -= 1;
  if (input.keys.has('ArrowDown') || input.keys.has('KeyS')) y += 1;
  input.thrustX = x;
  input.thrustY = y;
  const queued = {
    scan: input.scanQueued,
    chart: input.chartQueued,
    pause: input.pauseQueued,
    restart: input.restartQueued,
    start: input.startQueued,
    mute: input.muteQueued,
    click: input.clickQueued,
    clickX: input.clickX,
    clickY: input.clickY,
  };
  input.scanQueued = false;
  input.chartQueued = false;
  input.pauseQueued = false;
  input.restartQueued = false;
  input.startQueued = false;
  input.muteQueued = false;
  input.clickQueued = false;
  return queued;
}
