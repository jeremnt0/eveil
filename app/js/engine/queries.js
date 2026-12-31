// Lectures seules : tout ce qui se déduit de la partie, sans jamais la modifier.

import { addDays, daysBetween, dow, periodKey, periodRange, shiftPeriod } from './dates.js';
import { ELIXIR_MULT, levelOf, passives, POINTS_PER_LEVEL, QUIT_STEPS, STAT_IDS } from './rules.js';

/* ------------------------------------------------------------- quels défis */

/** Le défi compte-t-il pour cette période ? */
export function dueIn(q, cad, key) {
  if (q.cad !== cad || q.off) return false;
  if (cad !== 'day') return q.start <= periodRange(cad, key).end;
  return q.start <= key && (!q.days.length || q.days.includes(dow(key)));
}

/** Un défi ne coûte rien pendant la période où il a été créé (ou repris). */
export const isPenal = (q, cad, key) => q.grace < periodRange(cad, key).start;

export const recOf = (s, q, key) => s.rec[q.id]?.[key];
export const isDone = (s, q, key) => !!recOf(s, q, key)?.done;

/** Défis d'une période, ceux qui restent à faire en premier. */
export function questsFor(s, cad, today) {
  const key = periodKey(cad, today);
  const due = s.quests.filter((q) => dueIn(q, cad, key) && q.start <= today);
  return {
    key,
    due: [...due.filter((q) => !isDone(s, q, key)), ...due.filter((q) => isDone(s, q, key))],
    done: due.filter((q) => isDone(s, q, key)).length,
    later: s.quests.filter((q) => q.cad === cad && !q.off && q.start > today),
    off: s.quests.filter((q) => q.cad === cad && q.off),
    // défis quotidiens actifs mais pas prévus ce jour de la semaine
    rest: s.quests.filter((q) => q.cad === cad && !q.off && q.start <= today && !dueIn(q, cad, key)),
  };
}

/* -------------------------------------------------- quêtes secondaires */

export const doneDay = (s, q) => recOf(s, q, 'once')?.day || null;

/** À faire une seule fois : les plus pressées d'abord, puis celles réglées aujourd'hui. */
export function sideQuests(s, today) {
  const all = s.quests.filter((q) => q.cad === 'once');
  const open = all.filter((q) => !isDone(s, q, 'once'));
  const rank = (q) => q.due || '9999';
  return {
    open: open.sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0)),
    done: all.filter((q) => doneDay(s, q) === today),
  };
}

/* ------------------------------------------------- journées et séries */

export function dayScore(s, day) {
  const due = s.quests.filter((q) => dueIn(q, 'day', day));
  return { due: due.length, done: due.filter((q) => isDone(s, q, day)).length };
}

export function isPerfect(s, day) {
  const { due, done } = dayScore(s, day);
  return due > 0 && done === due;
}

/** Journées parfaites d'affilée, jusqu'à `upto` inclus. Repos, bouclier et jours vides sont neutres. */
export function streakAt(s, upto) {
  let n = 0;
  for (let d = upto; d >= s.created; d = addDays(d, -1)) {
    const p = s.days[d]?.p;
    if (p === 1) n++;
    else if (p === 0) break;
  }
  return n;
}

export const liveStreak = (s, today) => streakAt(s, addDays(today, -1)) + (isPerfect(s, today) ? 1 : 0);

export function bestStreak(s, today) {
  let best = 0;
  let run = 0;
  for (const d of Object.keys(s.days).sort()) {
    if (d >= today) break;
    if (s.days[d].p === 1) best = Math.max(best, ++run);
    else if (s.days[d].p === 0) run = 0;
  }
  return Math.max(best, liveStreak(s, today));
}

export const perfectDays = (s, today) =>
  Object.entries(s.days).filter(([d, v]) => d < today && v.p === 1).length + (isPerfect(s, today) ? 1 : 0);

/** +1 % d'XP par journée parfaite d'affilée, plafonné par la Discipline. */
export const streakBonus = (s, day) => Math.min(passives(s).streakCap, 0.01 * streakAt(s, addDays(day, -1)));

/** Tout ce qui multiplie l'XP ce jour-là, hors coup critique. `kind` : « bonus » ou « side ». */
export function xpFactor(s, day, kind) {
  const p = passives(s);
  let f = 1 + p.xp + streakBonus(s, day) + (p[kind] || 0);
  if (s.elixir === day) f *= ELIXIR_MULT + p.elixir;
  if (s.ko) f *= 0.5;
  return f;
}

/* ------------------------------------------------------ suivi d'un défi */

export function questStreak(s, q, today) {
  if (q.cad === 'once') return 0;
  const recs = s.rec[q.id] || {};
  const now = periodKey(q.cad, today);
  let n = recs[now]?.done ? 1 : 0;
  const first = periodKey(q.cad, q.born);
  for (let k = shiftPeriod(q.cad, now, -1); k >= first; k = shiftPeriod(q.cad, k, -1)) {
    if (recs[k]?.done) n++;
    else if (recs[k]?.x) break;
  }
  return n;
}

const sameCad = (cad) => (k) => (cad === 'day' ? /^\d/.test(k) : k[0] === cad[0].toUpperCase());

/** Périodes jugées d'un défi, de la plus ancienne à la plus récente. */
const history = (s, q) =>
  Object.keys(s.rec[q.id] || {})
    .filter(sameCad(q.cad))
    .sort()
    .map((k) => s.rec[q.id][k])
    .filter((r) => r.done || r.x);

export function questBest(s, q) {
  let best = 0;
  let run = 0;
  for (const r of history(s, q)) best = Math.max(best, (run = r.done ? run + 1 : 0));
  return best;
}

/** Taux de réussite sur les `n` dernières périodes jugées, ou null s'il n'y en a pas. */
export function questRate(s, q, n = 30) {
  const h = history(s, q).slice(-n);
  return h.length ? h.filter((r) => r.done).length / h.length : null;
}

/* ------------------------------------------------------------- objectifs */

const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function goalPct(g) {
  if (g.kind === 'steps') return g.steps.length ? g.steps.filter((x) => x.done).length / g.steps.length : 0;
  const span = g.target - g.from;
  return span ? clamp01((g.value - g.from) / span) : 0;
}

/**
 * Où en est l'objectif par rapport à son échéance ?
 * `ideal` est l'avancement attendu aujourd'hui en progressant régulièrement.
 */
export function goalPace(g, today) {
  if (!g.due || g.done) return null;
  const left = daysBetween(today, g.due);
  const total = Math.max(1, daysBetween(g.born, g.due));
  const pct = goalPct(g);
  const ideal = clamp01(daysBetween(g.born, today) / total);
  const state = left < 0 ? 'late' : pct >= ideal - 0.05 ? 'ok' : 'behind';
  let need = null;
  if (g.kind === 'count' && left >= 0) {
    const rest = Math.abs(g.target - g.value);
    const days = left + 1;
    const [n, per] = days > 60 ? [days / 30.44, 'mois'] : days > 14 ? [days / 7, 'semaine'] : [days, 'jour'];
    need = { amount: rest / n, per };
  }
  return { left, ideal, state, need };
}

/* ----------------------------------------------------------- malédictions */

/** Jours tenus d'affilée. Le jour d'un écart, on repart demain. */
export const quitRun = (g, today) => Math.max(0, daysBetween(g.since, today));
export const quitBest = (g, today) => Math.max(g.best || 0, quitRun(g, today));
export const quitSteps = (g) => QUIT_STEPS.filter(([day]) => day <= g.target);
export const quitNext = (g) => quitSteps(g).find(([day]) => !g.paid[day]) || null;

/* ------------------------------------------------------- journal d'humeur */

/** Semaine difficile : au moins 4 jours notés sur 7, à 2 sur 5 ou moins en moyenne. */
export function hardWeek(s, today) {
  const list = Object.keys(s.mood).filter((d) => d > addDays(today, -7) && d <= today).map((d) => s.mood[d].v);
  return list.length >= 4 && list.reduce((a, b) => a + b, 0) / list.length <= 2;
}

/* ----------------------------------------------------------- personnage */

export const pointsSpent = (s) => STAT_IDS.reduce((n, id) => n + s.pts[id], 0);
export const pointsLeft = (s) => Math.max(0, POINTS_PER_LEVEL * (levelOf(s.xp) - 1) - pointsSpent(s));

export const priceOf = (s, base) => Math.max(1, Math.round(base * (1 - passives(s).price)));
