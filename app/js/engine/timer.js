// Le chrono : lancé depuis un défi en minutes, en heures ou en secondes, il le remplit tout seul.
// On garde l'heure de départ, pas un compteur : l'appli peut être fermée, le temps court quand même.

import { log, tidy } from './core.js';
import { periodKey, periodRange } from './dates.js';
import { resist } from './goals.js';
import { recOf } from './queries.js';
import { setProgress } from './quests.js';
import { RESIST_MIN } from './rules.js';

const UNITS = [
  { is: /^(min|mn|minutes?)$/i, ms: 60e3, grain: 1 },
  { is: /^(h|heures?)$/i, ms: 3600e3, grain: 100 },
  { is: /^(s|sec|secondes?)$/i, ms: 1e3, grain: 1 },
];
const unitOf = (q) => UNITS.find((u) => u.is.test(q.unit.trim()));

export const timed = (q) => !!unitOf(q);

export function startTimer(s, q, t) {
  const key = periodKey(q.cad, t.today);
  const left = (q.target - (recOf(s, q, key)?.n || 0)) * unitOf(q).ms;
  s.timer = { q: q.id, key, total: Math.max(1e3, left), since: t.now, acc: 0 };
}

/** Laisser passer une envie : quelques minutes, puis elle est repoussée. */
export function startUrge(s, g, t) {
  s.timer = { g: g.id, total: RESIST_MIN * 60e3, since: t.now, acc: 0 };
}

export const timerDone = (x, now) => Math.min(x.total, x.acc + (x.since ? Math.max(0, now - x.since) : 0));
export const timerLeft = (x, now) => x.total - timerDone(x, now);

export function pauseTimer(s, now) {
  if (!s.timer) return;
  s.timer.acc = timerDone(s.timer, now);
  s.timer.since = s.timer.since ? null : now;
}

/** Termine la séance et ajoute le temps passé au défi. */
export function endTimer(s, t) {
  const x = s.timer;
  if (!x) return [];
  const spent = timerDone(x, t.now);
  const full = x.total - spent < 500;
  s.timer = null;
  if (x.g) return full ? resist(s, x.g, t) : [];
  const q = s.quests.find((y) => y.id === x.q);
  if (!q) return [];
  if (spent >= 60e3 || full) s.count.timer++;
  s.count.focus = tidy(s.count.focus + spent / 60e3);
  const { ms, grain } = unitOf(q) || UNITS[0];
  const n = recOf(s, q, x.key)?.n || 0;
  const add = full ? x.total / ms : Math.floor((spent / ms) * grain + 0.01) / grain;
  // Une séance commencée hier soir compte pour hier.
  const { end } = periodRange(q.cad, x.key);
  const day = end < t.today ? end : t.day;
  const ev = setProgress(s, q.id, x.key, n + add, { ...t, day });
  if (add) log(s, { ...t, day }, 'timer', { title: q.title, n: Math.round(spent / 60e3), s: Math.round(spent / 1e3) });
  return [...ev, { k: 'timed', title: q.title, ms: spent, add, full }];
}
