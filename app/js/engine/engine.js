// Tout ce qui modifie la partie passe par ici.
// Chaque action reçoit l'état `s` (déjà copié par le store) et l'instant `t` :
//   t.now   : horodatage     t.today : jour en cours     t.day : jour auquel l'action est comptée
// et renvoie une liste d'événements que l'interface met en scène (gain, niveau, succès…).

import { RECOVERIES, REWARDS, SURPRISES } from '../data/library.js';
import { allDomains, unlock } from './achievements.js';
import { addDays, CADS, daysBetween, dow, periodKey, periodRange, shiftPeriod } from './dates.js';
import { dayScore, dueIn, goalPct, isDone, isPenal, isPerfect, pointsLeft, priceOf, xpFactor } from './queries.js';
import {
  BONUS_XP,
  damageOf,
  FLOORS,
  GOAL_XP,
  GOLD_RATE,
  healOf,
  ITEMS,
  LEVEL_HEAL,
  levelOf,
  maxHp,
  MOOD_XP,
  passives,
  PERFECT_GOLD,
  POTION_HP,
  QUEST_XP,
  rankOf,
  STAT_IDS,
  TAGS,
  zeroStats,
} from './rules.js';

export const VERSION = 1;
const LOG_MAX = 300;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Hasard reproductible : la même graine donne toujours le même tirage, entre 0 et 1. */
export function dice(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const pick = (list, seed) => list[Math.floor(dice(seed) * list.length)];
const tidy = (n) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------- la partie */

export function newState(today) {
  return {
    v: VERSION,
    seed: uid(),
    created: today,
    ready: false,
    name: '',
    title: null,
    xp: 0,
    gold: 0,
    hp: 100,
    sx: zeroStats(),
    pts: zeroStats(),
    quests: [],
    rec: {},
    goals: [],
    rewards: REWARDS.map(([title, price]) => ({ id: uid(), title, price })),
    bag: { potion: 1, shield: 1, elixir: 0 },
    days: {},
    log: [],
    ach: {},
    count: { done: 0, day: 0, week: 0, month: 0, year: 0, bonus: 0, goal: 0, gold: 0, ko: 0, buy: 0, early: 0, ny: 0, all4: 0, chest: 0, mood: 0 },
    mood: {},
    tags: [...TAGS],
    eased: null,
    ko: null,
    bonus: null,
    seen: [],
    elixir: null,
    rest: false,
    lastDay: today,
    set: { sound: true, vib: true, dayStart: 0, dmg: 1, remind: '20:00' },
    saved: null,
    nagged: today,
  };
}

/** Relit une partie enregistrée ou importée, en complétant ce qui manque. */
export function normalize(raw, today) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.quests) || typeof raw.xp !== 'number') return null;
  if (raw.v > VERSION) return null;
  const base = newState(today);
  const s = { ...base, ...raw, v: VERSION };
  for (const k of ['sx', 'pts', 'bag', 'count', 'set']) s[k] = { ...base[k], ...raw[k] };
  for (const k of ['quests', 'goals', 'rewards', 'log', 'seen', 'tags']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['rec', 'days', 'ach', 'mood']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  s.quests = s.quests.map((q) => ({ days: [], unit: '', step: 1, target: 1, amt: 1, goal: null, note: '', off: false, ...q }));
  return s;
}

const dayStat = (s, day) => (s.days[day] ||= { xp: 0, n: 0, sx: {} });

function log(s, t, k, data = {}) {
  s.log.unshift({ t: t.now, k, ...data });
  if (s.log.length > LOG_MAX) s.log.length = LOG_MAX;
}

/* ----------------------------------------------------- gains et retraits */

/** Donne XP, or, stat et soin. Le reçu renvoyé permet d'annuler au point près. */
function award(s, t, { base, stat, heal = 0, roll = 1 }, ev) {
  const p = passives(s);
  const crit = roll < p.crit;
  const xp = Math.round(base * xpFactor(s, t.day) * (crit ? 2 : 1));
  const gold = Math.round(base * GOLD_RATE * (1 + p.gold));
  const from = levelOf(s.xp);
  const hp = s.hp;
  s.xp += xp;
  s.gold += gold;
  s.count.gold += gold;
  s.sx[stat] += base;
  const to = levelOf(s.xp);
  if (!s.ko) {
    const care = Math.round(heal * (1 + p.heal) + (to > from ? maxHp(s) * LEVEL_HEAL : 0));
    s.hp = Math.max(hp, Math.min(maxHp(s), hp + care));
  }

  const d = dayStat(s, t.day);
  d.xp += xp;
  d.sx[stat] = (d.sx[stat] || 0) + base;

  if (to > from) {
    log(s, t, 'level', { n: to });
    ev.push({ k: 'level', from, to });
    if (rankOf(to).id !== rankOf(from).id) ev.push({ k: 'rank', id: rankOf(to).id });
  }
  return { day: t.day, xp, gold, base, stat, hp: s.hp - hp, ...(crit && { crit: 1 }) };
}

function revoke(s, r) {
  s.xp = Math.max(0, s.xp - r.xp);
  s.gold -= r.gold;
  s.count.gold -= r.gold;
  s.sx[r.stat] = Math.max(0, s.sx[r.stat] - r.base);
  if (!s.ko) s.hp = Math.min(maxHp(s), Math.max(1, s.hp - r.hp));
  const d = dayStat(s, r.day);
  d.xp = Math.max(0, d.xp - r.xp);
  d.sx[r.stat] = Math.max(0, (d.sx[r.stat] || 0) - r.base);
}

function celebrate(s, t, ev) {
  for (const a of unlock(s, t)) {
    log(s, t, 'ach', { id: a.id });
    ev.push({ k: 'ach', id: a.id });
  }
  return ev;
}

/* ----------------------------------------------------------------- défis */

export function addQuest(s, d, t) {
  const q = {
    id: uid(),
    title: d.title.trim(),
    cad: d.cad,
    stat: d.stat,
    diff: d.diff || 1,
    target: Math.max(1, d.target || 1),
    unit: d.unit || '',
    step: Math.max(0.1, d.step || 1),
    days: d.cad === 'day' ? d.days || [] : [],
    goal: d.goal || null,
    amt: d.amt || 1,
    note: d.note || '',
    start: d.start || t.today,
    born: t.today,
    grace: t.today,
    off: false,
  };
  s.quests.push(q);
  return q;
}

export function editQuest(s, id, d, t) {
  const q = s.quests.find((x) => x.id === id);
  if (!q) return [];
  if (q.cad !== d.cad) q.grace = t.today;
  Object.assign(q, {
    title: d.title.trim(),
    cad: d.cad,
    stat: d.stat,
    diff: d.diff,
    target: Math.max(1, d.target || 1),
    unit: d.unit || '',
    step: Math.max(0.1, d.step || 1),
    days: d.cad === 'day' ? d.days || [] : [],
    goal: d.goal || null,
    amt: d.amt || 1,
    note: d.note || '',
    start: d.start || q.start,
  });
  const key = periodKey(q.cad, t.today);
  const r = s.rec[q.id]?.[key];
  if (!r) return [];
  // Un défi déjà réussi le reste, même si la cible augmente.
  if (r.done) r.n = Math.max(r.n, q.target);
  else if (r.n >= q.target) return setProgress(s, id, key, r.n, t);
  return [];
}

export function pauseQuest(s, id, off, t) {
  const q = s.quests.find((x) => x.id === id);
  if (!q) return;
  q.off = off;
  if (!off) q.grace = t.today;
}

/** Retire le défi. L'XP et les statistiques déjà gagnées restent acquises. */
export function removeQuest(s, id) {
  s.quests = s.quests.filter((q) => q.id !== id);
  delete s.rec[id];
}

/** Annule une suppression : remet le défi et son historique à leur place. */
export function restoreQuest(s, q, rec, index) {
  s.quests.splice(index, 0, q);
  if (rec) s.rec[q.id] = rec;
}

/** Fixe l'avancement d'un défi pour une période ; la réussite et son annulation en découlent. */
export function setProgress(s, id, key, value, t) {
  const ev = [];
  const q = s.quests.find((x) => x.id === id);
  if (!q) return ev;
  const recs = (s.rec[q.id] ||= {});
  const r = (recs[key] ||= { n: 0 });
  const before = r.n;
  r.n = Math.max(0, tidy(value));

  if (!r.done && r.n >= q.target) {
    const heal = healOf(q.cad, dayScore(s, t.day).due);
    const gain = award(s, t, { base: QUEST_XP[q.cad][q.diff], stat: q.stat, heal, roll: dice(s.seed + q.id + key) }, ev);
    Object.assign(r, gain, { done: t.now, was: before }); // `was` : où reprendre si on annule
    dayStat(s, t.day).n++;
    s.count.done++;
    s.count[q.cad]++;
    const hour = new Date(t.now).getHours();
    if (t.day === t.today && hour >= 4 && hour < 8) s.count.early++;
    if (t.day.endsWith('-01-01')) s.count.ny++;
    if (allDomains(s, t.day)) s.count.all4 = 1;
    log(s, t, 'quest', { q: q.id, p: key, title: q.title, xp: r.xp, gold: r.gold, stat: q.stat, ...(r.crit && { crit: 1 }) });
    ev.unshift({ k: 'done', q: q.id, xp: r.xp, gold: r.gold, crit: !!r.crit, perfect: q.cad === 'day' && isPerfect(s, t.day) });
  } else if (r.done && r.n < q.target) {
    revoke(s, r);
    const d = dayStat(s, r.day);
    d.n = Math.max(0, d.n - 1);
    s.count.done--;
    s.count[q.cad]--;
    s.log = s.log.filter((l) => !(l.k === 'quest' && l.q === q.id && l.p === key));
    recs[key] = { n: r.n };
    ev.push({ k: 'undo', q: q.id });
  }

  // Un défi relié fait avancer son objectif au fur et à mesure.
  const g = q.goal && s.goals.find((x) => x.id === q.goal);
  const moved = recs[key].n - before;
  if (g && g.kind === 'count' && moved) ev.push(...setGoalValue(s, g.id, g.value + moved * q.amt, t, true));

  if (!recs[key].n && !recs[key].done) delete recs[key];
  return celebrate(s, t, ev);
}

/* --------------------------------------------------------- quête surprise */

export function rollBonus(s, day, re = 0) {
  const seed = `${s.seed}${day}/${re}`;
  const low = [...STAT_IDS].sort((a, b) => s.sx[a] - s.sx[b] || dice(seed + a) - dice(seed + b)).slice(0, 3);
  const stat = pick(low, seed + 'stat');
  const fresh = SURPRISES[stat].filter((x) => !s.seen.includes(x));
  const title = pick(fresh.length ? fresh : SURPRISES[stat], seed + 'quest');
  s.seen = [...s.seen, title].slice(-24);
  s.bonus = { day, title, stat, re, done: 0 };
}

export function toggleBonus(s, t) {
  const ev = [];
  const b = s.bonus;
  if (!b || b.day !== t.today) return ev;
  if (b.done) {
    revoke(s, b.gain);
    dayStat(s, b.gain.day).n--;
    s.count.done--;
    s.count.bonus--;
    s.log = s.log.filter((l) => !(l.k === 'bonus' && l.p === b.day));
    s.bonus = { ...b, done: 0, gain: undefined };
    return [{ k: 'undo' }];
  }
  b.gain = award(s, t, { base: BONUS_XP, stat: b.stat, heal: healOf('day', 1) }, ev);
  b.done = t.now;
  dayStat(s, t.day).n++;
  s.count.done++;
  s.count.bonus++;
  if (allDomains(s, t.day)) s.count.all4 = 1;
  log(s, t, 'bonus', { p: b.day, title: b.title, xp: b.gain.xp, gold: b.gain.gold, stat: b.stat });
  ev.unshift({ k: 'done', xp: b.gain.xp, gold: b.gain.gold });
  return celebrate(s, t, ev);
}

/* ------------------------------------------------------- journal d'humeur */

/** Note la journée `t.day`, ou la corrige. La récompense n'est donnée qu'une fois. */
export function setMood(s, { v, tags, note }, t) {
  const ev = [];
  const old = s.mood[t.day];
  const entry = { v, tags: tags ?? old?.tags ?? [], note: note ?? old?.note ?? '', gain: old?.gain };
  if (!old) {
    entry.gain = award(s, t, { base: MOOD_XP, stat: 'sag', heal: healOf('day', 1) }, ev);
    s.count.mood++;
    log(s, t, 'mood', { d: t.day, xp: entry.gain.xp });
    ev.unshift({ k: 'mood', xp: entry.gain.xp });
  }
  s.mood[t.day] = entry;
  return celebrate(s, t, ev);
}

export function removeMood(s, day) {
  const m = s.mood[day];
  if (!m) return;
  if (m.gain) revoke(s, m.gain);
  s.count.mood--;
  s.log = s.log.filter((l) => !(l.k === 'mood' && l.d === day));
  delete s.mood[day];
}

export function addTag(s, name) {
  const tag = name.trim();
  if (tag && !s.tags.some((x) => x.toLowerCase() === tag.toLowerCase())) s.tags.push(tag);
}

/** Retire l'étiquette de la liste. Les journées déjà notées la gardent. */
export const removeTag = (s, tag) => void (s.tags = s.tags.filter((x) => x !== tag));

/* --------------------------------------------------------- coffre du jour */

export const chestReady = (s, today) => isPerfect(s, today) && !s.days[today]?.chest;

export function openChest(s, t) {
  if (!chestReady(s, t.today)) return null;
  const quests = s.quests.filter((q) => dueIn(q, 'day', t.today)).length;
  const seed = `${s.seed}${t.today}chest`;
  const gold = PERFECT_GOLD * quests + Math.floor(dice(seed) * 16);
  const roll = dice(seed + 'item');
  let item = roll < 0.18 ? 'potion' : roll < 0.28 ? 'shield' : roll < 0.36 ? 'elixir' : null;
  if (item && s.bag[item] >= ITEMS[item].max) item = null;
  s.gold += gold;
  s.count.gold += gold;
  s.count.chest++;
  if (item) s.bag[item]++;
  dayStat(s, t.today).chest = 1;
  log(s, t, 'chest', { gold, item });
  return { gold, item, events: celebrate(s, t, []) };
}

/* -------------------------------------------------------------- objectifs */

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
  g.hist.push([t.today, g.kind === 'steps' ? 0 : g.value]);
  s.goals.push(g);
  return g;
}

export function editGoal(s, id, d, t) {
  const g = s.goals.find((x) => x.id === id);
  if (!g) return [];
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
}

export function restoreGoal(s, g, index, linked) {
  s.goals.splice(index, 0, g);
  for (const q of s.quests) if (linked.includes(q.id)) q.goal = g.id;
}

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
    s.log = s.log.filter((l) => !(l.k === 'goal' && l.g === g.id));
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

/* ------------------------------------------------------------- personnage */

export function spendPoint(s, stat) {
  if (pointsLeft(s) < 1) return false;
  const before = maxHp(s);
  s.pts[stat]++;
  if (!s.ko) s.hp += maxHp(s) - before;
  return true;
}

export function resetPoints(s) {
  s.pts = zeroStats();
  s.hp = Math.min(s.hp, maxHp(s));
}

export function recover(s, title, t) {
  if (!s.ko) return [];
  s.ko = null;
  s.hp = Math.ceil(maxHp(s) / 2);
  s.count.ko++;
  log(s, t, 'up', { title });
  return celebrate(s, t, [{ k: 'up' }]);
}

/* --------------------------------------------------------------- boutique */

export function buyItem(s, id, t) {
  const price = priceOf(s, ITEMS[id].price);
  if (s.gold < price || s.bag[id] >= ITEMS[id].max) return false;
  s.gold -= price;
  s.bag[id]++;
  log(s, t, 'item', { id, gold: price });
  return true;
}

export function useItem(s, id, t) {
  if (!s.bag[id]) return false;
  if (id === 'potion') {
    if (s.ko || s.hp >= maxHp(s)) return false;
    s.hp = Math.min(maxHp(s), s.hp + POTION_HP);
  } else if (id === 'elixir') {
    if (s.elixir === t.today) return false;
    s.elixir = t.today;
  } else return false;
  s.bag[id]--;
  log(s, t, 'use', { id });
  return true;
}

export function buyReward(s, id, t) {
  const r = s.rewards.find((x) => x.id === id);
  if (!r) return null;
  const price = priceOf(s, r.price);
  if (s.gold < price) return null;
  s.gold -= price;
  s.count.buy++;
  log(s, t, 'buy', { title: r.title, gold: price });
  return celebrate(s, t, [{ k: 'buy', title: r.title }]);
}

export function saveReward(s, d) {
  const r = d.id && s.rewards.find((x) => x.id === d.id);
  if (r) Object.assign(r, { title: d.title.trim(), price: d.price });
  else s.rewards.push({ id: uid(), title: d.title.trim(), price: d.price });
}

export function removeReward(s, id) {
  s.rewards = s.rewards.filter((r) => r.id !== id);
}

/* ------------------------------------------------ passage au jour suivant */

/**
 * Défis non cochés de la dernière période terminée (hier, la semaine, le mois ou l'année d'avant).
 * L'interface les montre avant de compter les PV, pour cocher ce qui a été fait sans être noté.
 */
export function pendingReport(s, today) {
  if (today <= s.lastDay) return null;
  const yesterday = addDays(today, -1);
  const items = [];
  if (!s.rest) {
    for (const cad of CADS) {
      const key = shiftPeriod(cad, periodKey(cad, today), -1);
      if (periodRange(cad, key).end < s.lastDay) continue;
      for (const q of s.quests) {
        if (dueIn(q, cad, key) && !isDone(s, q, key)) items.push({ id: q.id, cad, key, penal: isPenal(q, cad, key) });
      }
    }
  }
  return { yesterday, away: daysBetween(s.lastDay, today), items };
}

function hurt(s, raw, day, sum) {
  if (s.ko || s.set.dmg === 0) return 0;
  const lost = Math.min(s.hp, Math.round(raw * (1 - passives(s).armor) * s.set.dmg));
  if (!lost) return 0;
  s.hp -= lost;
  sum.dmg += lost;
  const d = dayStat(s, day);
  d.hp = (d.hp || 0) + lost;
  if (s.hp <= 0) {
    const start = Math.floor(dice(s.seed + day + 'ko') * RECOVERIES.length);
    s.ko = { day, opts: [0, 4, 7].map((k) => RECOVERIES[(start + k) % RECOVERIES.length]) };
    sum.ko = true;
  }
  return lost;
}

function judge(s, cad, key, day, t, sum) {
  let done = 0;
  let open = 0;
  const missed = [];
  for (const q of s.quests) {
    if (!dueIn(q, cad, key)) continue;
    if (isDone(s, q, key)) done++;
    else if (!isPenal(q, cad, key)) open++;
    else missed.push(q);
  }
  const flag = (f) => {
    for (const q of missed) {
      const recs = (s.rec[q.id] ||= {});
      recs[key] = { n: recs[key]?.n || 0, [f]: 1 };
    }
  };

  if (s.rest) {
    flag('r');
    if (cad === 'day' && (done || missed.length)) dayStat(s, day).p = 'r';
    return;
  }
  if (cad === 'day' && done + missed.length + open > 0) {
    const d = dayStat(s, day);
    d.dd = done;
    d.ds = done + missed.length;
    if (!missed.length) {
      if (done && !open) {
        d.p = 1;
        sum.perfect++;
      }
      return;
    }
    if (s.bag.shield > 0) {
      s.bag.shield--;
      sum.shields++;
      d.p = 's';
      flag('s');
      log(s, t, 'shield', { d: day });
      return;
    }
    d.p = 0;
  }
  if (!missed.length) return;
  // Un défi commencé fait moins mal qu'un défi ignoré.
  const each = damageOf(cad, done + open + missed.length);
  const raw = missed.reduce((n, q) => n + each * (1 - Math.min(1, (s.rec[q.id]?.[key]?.n || 0) / q.target)), 0);
  flag('x');
  sum.missed += missed.length;
  const lost = hurt(s, raw, day, sum);
  log(s, t, 'miss', { d: day, cad, n: missed.length, hp: lost });
}

/** Règle toutes les journées écoulées depuis la dernière ouverture, puis démarre la nouvelle. */
export function startDay(s, t) {
  const sum = { days: 0, missed: 0, dmg: 0, shields: 0, perfect: 0, ko: false };
  for (let d = s.lastDay; d < t.today; d = addDays(d, 1)) {
    sum.days++;
    judge(s, 'day', d, d, t, sum);
    if (dow(d) === 7) judge(s, 'week', periodKey('week', d), d, t, sum);
    const next = addDays(d, 1);
    if (next.slice(0, 7) !== d.slice(0, 7)) judge(s, 'month', periodKey('month', d), d, t, sum);
    if (next.slice(0, 4) !== d.slice(0, 4)) judge(s, 'year', periodKey('year', d), d, t, sum);
  }
  if (t.today > s.lastDay) s.lastDay = t.today;
  if (s.elixir && s.elixir < t.today) s.elixir = null;
  if (!s.bonus || s.bonus.day !== t.today) rollBonus(s, t.today);
  return { sum, events: celebrate(s, t, []) };
}
