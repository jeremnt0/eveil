// Sons fabriqués à la volée (aucun fichier audio) et vibrations.

import { getState } from './store.js';

let ctx;

function audio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  ctx ||= new Ctx();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function note(freq, at, length, { type = 'sine', gain = 0.07, to = freq } = {}) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const vol = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(vol).connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const SOUNDS = {
  tap: () => note(520, 0, 0.05, { gain: 0.03 }),
  done: () => {
    note(660, 0, 0.1);
    note(990, 0.07, 0.2);
  },
  crit: () => {
    note(660, 0, 0.1);
    note(990, 0.07, 0.12);
    note(1480, 0.14, 0.3);
  },
  coin: () => {
    note(1180, 0, 0.07, { type: 'triangle' });
    note(1570, 0.06, 0.18, { type: 'triangle' });
  },
  level: () => {
    [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.32, { type: 'triangle', gain: 0.08 }));
    note(1046, 0.4, 0.7, { gain: 0.06 });
  },
  notice: () => {
    note(880, 0, 0.09, { type: 'triangle', gain: 0.05 });
    note(880, 0.14, 0.14, { type: 'triangle', gain: 0.05 });
  },
  alarm: () => {
    for (const k of [0, 0.75, 1.5]) {
      note(784, k, 0.22, { type: 'triangle', gain: 0.11 });
      note(1046, k + 0.16, 0.4, { type: 'triangle', gain: 0.11 });
    }
  },
  hurt: () => note(170, 0, 0.35, { type: 'sawtooth', gain: 0.05, to: 60 }),
};

const BUZZ = { done: 18, crit: [18, 40, 40], coin: 12, level: [30, 50, 30, 50, 90], hurt: [90, 40, 90], tap: 8, alarm: [250, 120, 250, 120, 500] };

export function play(name) {
  const { sound, vib } = getState().set;
  try {
    if (sound) SOUNDS[name]?.();
    if (vib && BUZZ[name]) navigator.vibrate?.(BUZZ[name]);
  } catch {
    // Un son qui ne part pas ne doit jamais bloquer le jeu.
  }
}
