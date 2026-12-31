// Les objectifs de long terme : les donjons (un chiffre ou des étapes) et les malédictions
// (une habitude à arrêter, dont la vie baisse d'un point par jour tenu).

import { award, celebrate, log, revoke, tidy, uid, unlog } from './core.js';
import { addDays, daysBetween } from './dates.js';
import { goalPct, quitRun, quitSteps } from './queries.js';
import { FALL_COST, FLOORS, GOAL_XP, RESIST_MAX, RESIST_XP } from './rules.js';

export function addGoal(s, d, t) {
  const g = {
    id: uid(),
    title: d.title.trim(),
    stat: d.stat,
    diff: d.diff || 2,
    kind: d.kind,
    from: d.from || 0,
    target: d.target || 0,
    value: d.from || 0,
    unit: d.unit || '',
    step: d.step || 1,
    steps: (d.steps || []).map((x) => ({ id: uid(), title: x.title.trim(), done: null })),
    due: d.due || null,
    why: d.why || '',
    born: t.today,
    paid: {},
    done: null,
    hist: [],
  };
  if (g.kind === 'quit') beginQuit(g, d, t);
  else g.hist.push([t.today, g.kind === 'steps' ? 0 : g.value]);
  s.goals.push(g);
  return g;
}

export function editGoal(s, id, d, t) {
  const g = s.goals.find((x) => x.id === id);
  if (!g) return [];
  if (g.kind === 'quit') {
    Object.assign(g, { title: d.title.trim(), stat: d.stat, target: d.target, cost: d.cost || 0, why: d.why || '' });
    if (!g.done) g.value = Math.min(g.value, g.target - 1);
    return [];
  }
  // Rien n'a encore avancé : on suit le nouveau point de départ.
  if (g.kind === 'count' && g.value === g.from) g.value = d.from || 0;
  Object.assign(g, {
    title: d.title.trim(),
    stat: d.stat,
    diff: d.diff,
    from: d.from || 0,
    target: d.target || 0,
    unit: d.unit || '',
    step: d.step || 1,
    due: d.due || null,
    why: d.why || '',
  });
  if (g.kind === 'steps') {
    const old = new Map(g.steps.map((x) => [x.id, x]));
    g.steps = d.steps.map((x) => ({ id: x.id || uid(), title: x.title.trim(), done: old.get(x.id)?.done || null }));
  }
  return celebrate(s, t, syncGoal(s, g, t));
}

export function removeGoal(s, id) {
  s.goals = s.goals.filter((g) => g.id !== id);
  for (const q of s.quests) if (q.goal === id) q.goal = null;
  if (s.timer?.g === id) s.timer = null;
}

export function restoreGoal(s, g, index, linked = []) {
  s.goals.splice(index, 0, g);
  for (const q of s.quests) if (linked.includes(q.id)) q.goal = g.id;
}

/* --------------------------------------------------------------- donjons */

/** Chaque quart franchi est un « étage » payé une seule fois, et repris si on redescend. */
function syncGoal(s, g, t) {
  const ev = [];
  const pct = goalPct(g);
  FLOORS.forEach((f, i) => {
    const reached = pct >= f.at - 1e-9;
    if (reached && !g.paid[i]) {
      g.paid[i] = award(s, t, { base: Math.round(GOAL_XP[g.diff] * f.share), stat: g.stat }, ev);
      if (f.at < 1) ev.push({ k: 'floor', title: g.title, n: i + 1, xp: g.paid[i].xp });
    } else if (!reached && g.paid[i]) {
      revoke(s, g.paid[i]);
      delete g.paid[i];
    }
  });
  if (pct >= 1 && !g.done) {
    g.done = t.now;
    s.count.goal++;
    log(s, t, 'goal', { g: g.id, title: g.title });
    const xp = Object.values(g.paid).reduce((n, r) => n + r.xp, 0);
    ev.unshift({ k: 'goal', title: g.title, xp });
  } else if (pct < 1 && g.done) {
    g.done = null;
    s.count.goal--;
    unlog(s, 'goal', (l) => l.g === g.id);
  }
  const now = g.kind === 'steps' ? g.steps.filter((x) => x.done).length : g.value;
  const last = g.hist[g.hist.length - 1];
  if (last && last[0] === t.day) last[1] = now;
  else if (!last || last[1] !== now) g.hist.push([t.day, now]);
  if (g.hist.length > 400) g.hist.splice(1, 1);
  return ev;
}

export function setGoalValue(s, id, value, t, quiet = false) {
  const g = s.goals.find((x) => x.id === id);
  if (!g || g.kind !== 'count') return [];
  g.value = tidy(value);
  const ev = syncGoal(s, g, t);
  return quiet ? ev : celebrate(s, t, ev);
}

export function toggleStep(s, id, stepId, t) {
  const g = s.goals.find((x) => x.id === id);
  const step = g?.steps.find((x) => x.id === stepId);
  if (!step) return [];
  step.done = step.done ? null : t.now;
  return celebrate(s, t, syncGoal(s, g, t));
}

/* ----------------------------------------------------------- malédictions */

/**
 * `value`  jours tenus, qui font baisser la vie de la malédiction    `since`  début de la série en cours
 * `held`   jours tenus en tout, jamais repris (sert aux économies)   `falls`  les écarts
 */
function beginQuit(g, d, t) {
  g.unit = 'jours';
  g.cost = d.cost || 0;
  g.since = d.since && d.since < t.today ? d.since : t.today;
  g.best = 0;
  g.falls = [];
  g.resist = 0;
  g.held = quitRun(g, t.today);
  g.value = Math.min(g.held, g.target - 1);
  // Les paliers passés avant d'arriver ici sont acquis, mais ne rapportent rien.
  for (const [day] of quitSteps(g)) if (g.value >= day) g.paid[day] = { xp: 0 };
}

/** Une journée se termine sans écart : un jour de plus, et un point de vie en moins pour la malédiction. */
export function holdQuits(s, day, t, ev) {
  const late = { ...t, day };
  for (const g of s.goals) {
    if (g.kind !== 'quit' || g.since > day) continue;
    g.held++;
    s.count.hold = Math.max(s.count.hold, daysBetween(g.since, day) + 1);
    if (g.done) continue;
    g.value = Math.min(g.target, g.value + 1);
    for (const [at, xp] of quitSteps(g)) {
      if (g.value < at || g.paid[at]) continue;
      g.paid[at] = award(s, late, { base: xp, stat: g.stat }, ev);
      if (at < g.target) ev.push({ k: 'held', title: g.title, n: at, xp: g.paid[at].xp });
    }
    if (g.value < g.target) continue;
    g.done = t.now;
    s.count.quit++;
    log(s, late, 'quit', { g: g.id, title: g.title, d: day });
    ev.push({ k: 'freed', title: g.title, n: g.held, xp: Object.values(g.paid).reduce((n, r) => n + r.xp, 0) });
  }
}

/** Un écart : la série repart demain, le chemin parcouru reste. Une seule fois par jour. */
export function fall(s, id, t) {
  const g = s.goals.find((x) => x.id === id);
  if (g?.kind !== 'quit' || g.since > t.today) return false;
  const run = quitRun(g, t.today);
  g.best = Math.max(g.best, run);
  g.falls = [...g.falls, { d: t.today, run }].slice(-200);
  g.since = addDays(t.today, 1);
  if (!g.done) g.value = Math.max(0, g.value - FALL_COST);
  log(s, t, 'fall', { g: g.id, title: g.title, n: run });
  return true;
}

/** Fausse manœuvre : remet la malédiction exactement comme avant l'écart. */
export function undoFall(s, old) {
  const i = s.goals.findIndex((x) => x.id === old.id);
  if (i < 0) return;
  s.goals[i] = old;
  const at = s.log.findIndex((l) => l.k === 'fall' && l.g === old.id);
  if (at >= 0) s.log.splice(at, 1);
}

/** Une envie est passée sans craquer. */
export function resist(s, id, t) {
  const g = s.goals.find((x) => x.id === id);
  if (g?.kind !== 'quit') return [];
  const n = g.res?.d === t.today ? g.res.n : 0;
  g.res = { d: t.today, n: n + 1 };
  g.resist++;
  s.count.resist++;
  const ev = [];
  const xp = n < RESIST_MAX ? award(s, t, { base: RESIST_XP, stat: 'dis' }, ev).xp : 0;
  ev.unshift({ k: 'resist', xp, n: g.resist });
  return celebrate(s, t, ev);
}
