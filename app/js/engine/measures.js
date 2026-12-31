// Les mesures : un chiffre suivi dans le temps (poids, sommeil, épargne…), sans XP ni pénalité.

import { celebrate, tidy, uid } from './core.js';
import { addDays, periodKey } from './dates.js';

export function saveMeasure(s, d) {
  const old = d.id && s.meas.find((m) => m.id === d.id);
  const data = { name: d.name.trim(), unit: d.unit.trim(), aim: d.aim || '' };
  if (old) return Object.assign(old, data);
  const m = { id: uid(), ...data, log: {} };
  s.meas.push(m);
  return m;
}

export const removeMeasure = (s, id) => void (s.meas = s.meas.filter((m) => m.id !== id));

/** Note la valeur d'un jour ; `null` l'efface. */
export function setMeasure(s, id, day, value, t) {
  const m = s.meas.find((x) => x.id === id);
  if (!m) return [];
  if (value == null) {
    delete m.log[day];
    return [];
  }
  if (!(day in m.log)) s.count.meas++;
  m.log[day] = tidy(value);
  return celebrate(s, t, []);
}

export const measureDays = (m) => Object.keys(m.log).sort();
const mean = (list) => tidy(list.reduce((a, b) => a + b, 0) / list.length);

/** Moyenne des valeurs notées entre deux jours, ou null. */
export function measureMean(m, from, to) {
  const list = measureDays(m).filter((d) => d >= from && d <= to).map((d) => m.log[d]);
  return list.length ? mean(list) : null;
}

/** Tendance : les 7 derniers jours comparés aux 30 d'avant. Un jour isolé ne la fait pas basculer. */
export function measureTrend(m, today) {
  const now = measureMean(m, addDays(today, -6), today);
  const before = measureMean(m, addDays(today, -36), addDays(today, -7));
  return now == null || before == null ? null : tidy(now - before);
}

/** Points de la courbe : chaque valeur, ou une moyenne par semaine quand il y en a trop pour être lisible. */
export function measureCurve(m) {
  const days = measureDays(m);
  if (days.length <= 40) return { by: 'day', pts: days.map((d) => [d, m.log[d]]) };
  const weeks = new Map();
  for (const d of days) {
    const k = periodKey('week', d);
    weeks.set(k, [...(weeks.get(k) || []), m.log[d]]);
  }
  return { by: 'week', pts: [...weeks].map(([k, list]) => [k.slice(1), mean(list)]) };
}

export const lastMeasure = (m) => {
  const day = measureDays(m).at(-1);
  return day ? { day, v: m.log[day] } : null;
};
