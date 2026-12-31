// Chiffres de l'onglet Bilan. Tout vient de `s.days`, un résumé par journée.

import { addDays, daysBetween, dow, longDay, monthYear, periodKey, periodRange, shiftPeriod, shortDay, shortMonth } from './dates.js';
import { bestStreak, dayScore, isPerfect, perfectDays } from './queries.js';
import { levelOf, STAT_IDS } from './rules.js';

/** Périodes proposées : nombre de jours et façon de regrouper les barres. */
export const SPANS = {
  7: { label: '7 jours', unit: 'day' },
  30: { label: '30 jours', unit: 'day' },
  90: { label: '90 jours', unit: 'week' },
  365: { label: '12 mois', unit: 'month' },
};

export function spanRange(span, today) {
  if (Number(span) === 365) {
    return { from: periodRange('month', shiftPeriod('month', periodKey('month', today), -11)).start, to: today };
  }
  if (Number(span) === 90) {
    return { from: periodRange('week', shiftPeriod('week', periodKey('week', today), -12)).start, to: today };
  }
  return { from: addDays(today, 1 - span), to: today };
}

/** Défis quotidiens jugés un jour donné. Aujourd'hui, seuls ceux déjà réussis comptent. */
function judged(s, day, today) {
  if (day === today) {
    const { done } = dayScore(s, day);
    return { done, due: done };
  }
  const d = s.days[day];
  return { done: d?.dd || 0, due: d?.ds || 0 };
}

export function totals(s, from, to, today) {
  const out = { xp: 0, n: 0, done: 0, due: 0, perfect: 0, dmg: 0, active: 0, sx: Object.fromEntries(STAT_IDS.map((id) => [id, 0])) };
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const d = s.days[day];
    const j = judged(s, day, today);
    out.done += j.done;
    out.due += j.due;
    if (day === today ? isPerfect(s, day) : d?.p === 1) out.perfect++;
    if (!d) continue;
    out.xp += d.xp;
    out.n += d.n;
    out.dmg += d.hp || 0;
    if (d.n > 0) out.active++;
    for (const id in d.sx) out.sx[id] += d.sx[id];
  }
  return { ...out, rate: out.due ? out.done / out.due : null };
}

/** Même durée, juste avant : sert à dire « +20 % ». Null si l'appli n'était pas encore utilisée. */
export function previousTotals(s, from, to, today) {
  const len = daysBetween(from, to) + 1;
  const end = addDays(from, -1);
  if (end < s.created) return null;
  return totals(s, addDays(from, -len), end, today);
}

/** Barres du graphique d'XP. */
export function xpBars(s, span, today) {
  const { from, to } = spanRange(span, today);
  const unit = SPANS[span].unit;
  const bars = [];
  if (unit === 'day') {
    for (let day = from; day <= to; day = addDays(day, 1)) {
      bars.push({ key: day, xp: s.days[day]?.xp || 0, n: s.days[day]?.n || 0, short: shortDay(day), long: longDay(day), now: day === today });
    }
    return bars;
  }
  const last = periodKey(unit, to);
  for (let k = periodKey(unit, from); k <= last; k = shiftPeriod(unit, k, 1)) {
    const r = periodRange(unit, k);
    const sum = totals(s, r.start, r.end < to ? r.end : to, today);
    bars.push({
      key: k,
      xp: sum.xp,
      n: sum.n,
      short: unit === 'week' ? shortDay(r.start) : shortMonth(r.start),
      long: unit === 'week' ? `semaine du ${shortDay(r.start)}` : monthYear(r.start),
      now: k === last,
    });
  }
  return bars;
}

const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

/** Humeur moyenne entre deux jours, ou null si rien n'est noté. */
export function moodAverage(s, from, to) {
  const list = Object.keys(s.mood).filter((d) => d >= from && d <= to);
  return { avg: average(list.map((d) => s.mood[d].v)), n: list.length };
}

/** Points de la courbe d'humeur, regroupés comme les barres d'XP. `v` est null si rien n'est noté. */
export function moodPoints(s, span, today) {
  return xpBars(s, span, today).map((b) => {
    if (SPANS[span].unit === 'day') return { key: b.key, short: b.short, long: b.long, v: s.mood[b.key]?.v ?? null, n: s.mood[b.key] ? 1 : 0 };
    const { start, end } = periodRange(SPANS[span].unit, b.key);
    const { avg, n } = moodAverage(s, start, end < today ? end : today);
    return { key: b.key, short: b.short, long: b.long, v: avg, n };
  });
}

/** Bilan d'une semaine, d'un mois ou d'une année qui vient de se terminer. */
export function recap(s, cad, key, today) {
  const { start, end } = periodRange(cad, key);
  const now = totals(s, start, end, today);
  const before = periodRange(cad, shiftPeriod(cad, key, -1));
  let best = null;
  let total = 0; // XP gagnée depuis le début, jusqu'à la fin de la période
  for (const [day, d] of Object.entries(s.days)) {
    if (day <= end) total += d.xp;
    if (day >= start && day <= end && d.xp > (best?.xp || 0)) best = { day, xp: d.xp };
  }
  const stat = STAT_IDS.reduce((a, b) => (now.sx[b] > now.sx[a] ? b : a));
  return {
    ...now,
    start,
    end,
    best,
    past: before.end < s.created ? null : totals(s, before.start, before.end, today),
    stat: now.sx[stat] ? stat : null,
    mood: moodAverage(s, start, end),
    levels: levelOf(total) - levelOf(total - now.xp),
    hunts: s.hunts.filter((h) => {
      const sunday = addDays(h.week.slice(1), 6);
      return sunday >= start && sunday <= end;
    }),
  };
}

/** Réussite des défis quotidiens par jour de la semaine, lundi en premier. */
export function weekdays(s, from, to, today) {
  const out = Array.from({ length: 7 }, () => ({ done: 0, due: 0 }));
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const j = judged(s, day, today);
    out[dow(day) - 1].done += j.done;
    out[dow(day) - 1].due += j.due;
  }
  return out.map((d) => ({ ...d, rate: d.due ? d.done / d.due : null }));
}

/** Grille de régularité : une colonne par semaine, un carré par jour, 5 intensités. */
export function heat(s, today, weeks) {
  const last = periodRange('week', periodKey('week', today)).start;
  const cols = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = addDays(last, -7 * w);
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(start, i);
      const score = day === today ? dayScore(s, day) : { done: s.days[day]?.dd || 0, due: s.days[day]?.ds || 0 };
      const n = s.days[day]?.n || 0;
      const rate = score.due ? score.done / score.due : n ? 0.5 : 0;
      const lvl = !n && !score.done ? 0 : rate >= 1 ? 4 : rate >= 0.66 ? 3 : rate >= 0.33 ? 2 : 1;
      cells.push({ day, n, ...score, lvl, off: day > today || day < s.created, now: day === today });
    }
    cols.push({ start, cells });
  }
  return cols;
}

export function records(s, today) {
  let day = null;
  let active = 0;
  for (const [k, d] of Object.entries(s.days)) {
    if (d.n > 0) active++;
    if (d.xp > 0 && (!day || d.xp > day.xp)) day = { key: k, xp: d.xp };
  }
  return {
    streak: bestStreak(s, today),
    day,
    active,
    since: daysBetween(s.created, today) + 1,
    perfect: perfectDays(s, today),
    done: s.count.done,
    goals: s.count.goal,
    boss: s.count.boss,
    focus: s.count.focus,
  };
}
