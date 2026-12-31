// Le passage d'un jour à l'autre : ce qui est raté, protégé, tenu, et ce qui commence.

import { RECOVERIES } from '../data/library.js';
import { callBoss, closeWeek } from './boss.js';
import { marchCampaign } from './campaign.js';
import { celebrate, dayStat, dice, log, tidy } from './core.js';
import { addDays, CADS, daysBetween, dow, periodKey, periodRange, shiftPeriod } from './dates.js';
import { holdQuits } from './goals.js';
import { dayScore, dueIn, isDone, isPenal, recOf } from './queries.js';
import { rollBonus, setProgress, sweepSide } from './quests.js';
import { damageOf, FIX_DAYS, ITEMS, maxHp, passives } from './rules.js';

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
  const flag = (f, more = () => ({})) => {
    for (const q of missed) {
      const recs = (s.rec[q.id] ||= {});
      recs[key] = { n: recs[key]?.n || 0, [f]: 1, ...more(q) };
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
  const share = (q) => each * (1 - Math.min(1, (recOf(s, q, key)?.n || 0) / q.target));
  const raw = missed.reduce((n, q) => n + share(q), 0);
  sum.missed += missed.length;
  const lost = hurt(s, raw, day, sum);
  flag('x', (q) => (lost ? { lost: tidy((lost * share(q)) / raw) } : {})); // de quoi le rendre si on corrige
  log(s, t, 'miss', { d: day, cad, n: missed.length, hp: lost });
}

/** Règle toutes les journées écoulées depuis la dernière ouverture, puis démarre la nouvelle. */
export function startDay(s, t) {
  const sum = { days: 0, missed: 0, dmg: 0, shields: 0, perfect: 0, ko: false };
  const ev = [];
  const from = s.lastDay;
  for (let d = from; d < t.today; d = addDays(d, 1)) {
    sum.days++;
    judge(s, 'day', d, d, t, sum);
    holdQuits(s, d, t, ev);
    if (dow(d) === 7) {
      judge(s, 'week', periodKey('week', d), d, t, sum);
      closeWeek(s, d, t, ev);
    }
    const next = addDays(d, 1);
    if (next.slice(0, 7) !== d.slice(0, 7)) judge(s, 'month', periodKey('month', d), d, t, sum);
    if (next.slice(0, 4) !== d.slice(0, 4)) judge(s, 'year', periodKey('year', d), d, t, sum);
  }
  if (t.today > s.lastDay) s.lastDay = t.today;
  if (s.elixir && s.elixir < t.today) s.elixir = null;
  marchCampaign(s, t, ev);
  sweepSide(s, t.today);
  if (!s.bonus || s.bonus.day !== t.today) rollBonus(s, t.today);
  callBoss(s, t.today);
  // Une période vient de se terminer : l'interface en propose le bilan. L'année l'emporte sur le mois.
  const over = (cad) => from < t.today && periodKey(cad, from) !== periodKey(cad, t.today);
  for (const cad of [['year', 'month'].find(over), over('week') && 'week']) if (cad) ev.push({ k: 'ended', cad, key: periodKey(cad, from) });
  return { sum, events: celebrate(s, t, ev) };
}

/** La nouvelle journée a-t-elle encore quelque chose à mettre en place ? */
export const needsStart = (s, today) => s.bonus?.day !== today || s.boss?.week !== periodKey('week', today);

/* ----------------------------------------------------- corriger le passé */

/** Peut-on encore corriger cette période ? Les sept derniers jours, ou la dernière semaine, mois, année. */
export function canFix(s, q, key, today) {
  if (q.off || q.cad === 'once') return false;
  const { start, end } = periodRange(q.cad, key);
  if (end < s.created || end < q.start || !dueIn(q, q.cad, key)) return false;
  if (q.cad === 'day') return key < today && key >= addDays(today, -FIX_DAYS);
  return start === periodRange(q.cad, shiftPeriod(q.cad, periodKey(q.cad, today), -1)).start;
}

/** Un oubli, ou une erreur : inverse le résultat d'une période passée, et rend les PV perdus pour rien. */
export function fixPast(s, id, key, t) {
  const q = s.quests.find((x) => x.id === id);
  if (!q || !canFix(s, q, key, t.today)) return [];
  const day = periodRange(q.cad, key).end;
  const old = { n: 0, ...recOf(s, q, key) };
  const d = s.days[day];
  const judged = q.cad === 'day' && d?.ds != null;
  const missed = judged ? Math.max(1, d.ds - d.dd) : 1;
  const ev = setProgress(s, id, key, old.done ? 0 : q.target, { ...t, day });

  if (old.done) {
    (s.rec[id] ||= {})[key] = { n: 0, x: 1 };
    if (judged) d.dd = Math.max(0, d.dd - 1);
  } else {
    const r = s.rec[id][key];
    for (const f of ['x', 's', 'r', 'lost']) delete r[f];
    if (judged) {
      d.dd++;
      if (!old.x && !old.s && !old.r) d.ds++; // pas encore compté : créé ce jour-là
    }
    if (old.x) giveBack(s, q, day, old.lost ?? (judged && d.hp ? d.hp / missed : 0));
  }
  if (judged && d.p !== 'r') {
    const { due, done } = dayScore(s, day);
    if (due && due === done) {
      if (d.p === 's') s.bag.shield = Math.min(ITEMS.shield.max, s.bag.shield + 1);
      d.p = 1;
    } else if (d.p === 1) d.p = 0;
  }
  return celebrate(s, t, ev);
}

function giveBack(s, q, day, lost) {
  const back = Math.round(lost);
  const d = dayStat(s, day);
  if (s.ko?.day === day) s.ko = null; // tombé ce jour-là, à cause de cet oubli
  if (!s.ko) s.hp = Math.max(1, Math.min(maxHp(s), s.hp + back));
  d.hp = Math.max(0, (d.hp || 0) - back);
  const line = s.log.find((l) => l.k === 'miss' && l.d === day && l.cad === q.cad);
  if (!line) return;
  line.n--;
  line.hp = Math.max(0, (line.hp || 0) - back);
  if (line.n <= 0) s.log = s.log.filter((l) => l !== line);
}
