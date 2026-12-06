// audio.js — one job: every sound the game makes, synthesized live with
// the Web Audio API. No audio files, no network: oscillators and noise only.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    thrustGain: null,
    thrustSrc: null,
    padGain: null,
    enabled: false,
  };
}

// Must be called from a user gesture at least once; browsers block audio
// before that. Safe to call repeatedly: it starts only once.
export function ensureAudio(audio) {
  if (audio.enabled || audio.ctx) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    audio.enabled = true;

    // Thrust: looped noise through a lowpass filter, gain follows the ship.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    audio.thrustSrc = src;
    audio.thrustGain = gain;

    // Ambient pad: two slow detuned sines, barely there.
    const pad = ctx.createGain();
    pad.gain.value = 0.035;
    pad.connect(ctx.destination);
    for (const freq of [55, 82.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(pad);
      osc.start();
    }
    audio.padGain = pad;
  } catch {
    audio.enabled = false;
  }
}

export function setThrust(audio, on) {
  if (!audio.enabled || !audio.thrustGain || !audio.ctx) return;
  const target = audio.muted ? 0 : on ? 0.055 : 0;
  audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.ctx) {
    audio.ctx.destination.gain?.setTargetAtTime?.(muted ? 0 : 1, audio.ctx.currentTime, 0.05);
  }
  if (audio.thrustGain && audio.ctx) {
    audio.thrustGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
  }
}

function tone(audio, { freq, freqEnd, dur, type, vol, when = 0 }) {
  if (!audio.enabled || !audio.ctx || audio.muted) return;
  try {
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Sound is garnish: a failure here never breaks the game.
  }
}

export function playPing(audio) {
  tone(audio, { freq: 880, freqEnd: 1760, dur: 0.5, type: 'sine', vol: 0.12 });
}

export function playChime(audio) {
  tone(audio, { freq: 523, dur: 0.35, type: 'sine', vol: 0.14 });
  tone(audio, { freq: 784, dur: 0.5, type: 'sine', vol: 0.14, when: 0.12 });
}

export function playBlip(audio) {
  tone(audio, { freq: 1200, freqEnd: 900, dur: 0.12, type: 'square', vol: 0.05 });
}

export function playDock(audio) {
  tone(audio, { freq: 220, freqEnd: 110, dur: 0.3, type: 'triangle', vol: 0.16 });
}

export function playThud(audio) {
  tone(audio, { freq: 90, freqEnd: 45, dur: 0.25, type: 'sine', vol: 0.22 });
}

export function playAlarm(audio) {
  tone(audio, { freq: 660, dur: 0.16, type: 'square', vol: 0.06 });
  tone(audio, { freq: 660, dur: 0.16, type: 'square', vol: 0.06, when: 0.22 });
}
