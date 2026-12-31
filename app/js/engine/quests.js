// Les défis : les créer, les ranger, les faire avancer. Et la quête surprise du jour.

import { SURPRISES } from '../data/library.js';
import { allDomains } from './achievements.js';
import { award, celebrate, dayStat, dice, log, pick, revoke, tidy, uid, unlog } from './core.js';
import { daysBetween, periodKey } from './dates.js';
import { setGoalValue } from './goals.js';
import { dayScore, doneDay, isPerfect } from './queries.js';
import { BONUS_XP, healOf, QUEST_XP, STAT_IDS } from './rules.js';

const KEEP_SIDE = 30; // jours pendant lesquels une quête secondaire réglée reste en mémoire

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
    when: d.cad === 'day' ? d.when || '' : '',
    due: d.cad === 'once' ? d.due || null : null,
    goal: d.goal || null,
    amt: d.amt || 1,
    note: d.note || '',
    start: d.start || t.today,
    born: t.today,
    grace: t.today,
    off: false,
    ...(d.camp && { camp: d.camp, slot: d.slot }),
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
    when: d.cad === 'day' ? d.when || '' : '',
    due: d.cad === 'once' ? d.due || null : null,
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
  if (s.timer?.q === id) s.timer = null;
}

/** Annule une suppression : remet le défi et son historique à leur place. */
export function restoreQuest(s, q, rec, index) {
  s.quests.splice(index, 0, q);
  if (rec) s.rec[q.id] = rec;
}

/** Échange deux défis voisins dans la liste. */
export function swapQuests(s, a, b) {
  const i = s.quests.findIndex((q) => q.id === a);
  const j = s.quests.findIndex((q) => q.id === b);
  if (i >= 0 && j >= 0) [s.quests[i], s.quests[j]] = [s.quests[j], s.quests[i]];
}

/** Oublie les quêtes secondaires réglées depuis longtemps : l'historique, lui, les garde. */
export function sweepSide(s, today) {
  for (const q of s.quests.filter((x) => x.cad === 'once')) {
    const day = doneDay(s, q);
    if (day && daysBetween(day, today) > KEEP_SIDE) removeQuest(s, q.id);
  }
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
    const gain = award(s, t, { base: QUEST_XP[q.cad][q.diff], stat: q.stat, heal, roll: dice(s.seed + q.id + key), kind: q.cad === 'once' ? 'side' : undefined }, ev);
    Object.assign(r, gain, { done: t.now, was: before }); // `was` : où reprendre si on annule
    dayStat(s, t.day).n++;
    s.count.done++;
    s.count[q.cad]++;
    const hour = new Date(t.now).getHours();
    if (t.day === t.today && hour >= 4 && hour < 8) s.count.early++;
    if (t.day.endsWith('-01-01')) s.count.ny++;
    if (allDomains(s, t.day)) s.count.all4 = 1;
    log(s, t, 'quest', { q: q.id, p: key, title: q.title, xp: r.xp, gold: r.gold, stat: q.stat, ...(r.crit && { crit: 1 }), ...(t.day !== t.today && { d: t.day }) });
    // Le coffre ne s'ouvre que le jour même : une journée corrigée après coup n'en promet pas.
    ev.unshift({ k: 'done', q: q.id, xp: r.xp, gold: r.gold, hit: r.hit, crit: !!r.crit, perfect: q.cad === 'day' && t.day === t.today && isPerfect(s, t.day) });
  } else if (r.done && r.n < q.target) {
    revoke(s, r);
    const d = dayStat(s, r.day);
    d.n = Math.max(0, d.n - 1);
    s.count.done--;
    s.count[q.cad]--;
    unlog(s, 'quest', (l) => l.q === q.id && l.p === key);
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
    unlog(s, 'bonus', (l) => l.p === b.day);
    s.bonus = { ...b, done: 0, gain: undefined };
    return [{ k: 'undo' }];
  }
  b.gain = award(s, t, { base: BONUS_XP, stat: b.stat, heal: healOf('day', 1), kind: 'bonus' }, ev);
  b.done = t.now;
  dayStat(s, t.day).n++;
  s.count.done++;
  s.count.bonus++;
  if (allDomains(s, t.day)) s.count.all4 = 1;
  log(s, t, 'bonus', { p: b.day, title: b.title, xp: b.gain.xp, gold: b.gain.gold, stat: b.stat });
  ev.unshift({ k: 'done', xp: b.gain.xp, gold: b.gain.gold, hit: b.gain.hit });
  return celebrate(s, t, ev);
}
