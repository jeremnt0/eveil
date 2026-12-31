// « Ce qui te fait du bien » : compare l'humeur des jours avec et sans chaque élément.
// On ne montre que les écarts trop nets pour être dus au hasard, et jamais sur une poignée de jours.

import { addDays, dow } from './dates.js';
import { dueIn } from './queries.js';

export const MIN_DAYS = 10; // journées notées avant de comparer quoi que ce soit
const MIN_SIDE = 5; // journées de chaque côté (avec / sans)
const MIN_GAP = 0.3; // écart d'humeur, sur une échelle de 1 à 5

/**
 * Netteté exigée d'un écart (statistique t). Plus on compare de choses, plus le hasard en fait
 * ressortir : le seuil monte avec leur nombre pour garder environ une fausse piste tous les 4 bilans.
 */
function clearFrom(tries) {
  const l = 2 * Math.log(8 * Math.max(1, tries));
  return 0.1 + Math.sqrt(l - Math.log(l) - Math.log(2 * Math.PI));
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

function compare(yes, no) {
  if (yes.length < MIN_SIDE || no.length < MIN_SIDE) return null;
  const a = mean(yes);
  const b = mean(no);
  const spread = [...yes.map((v) => (v - a) ** 2), ...no.map((v) => (v - b) ** 2)].reduce((x, y) => x + y, 0);
  const sd = Math.max(0.5, Math.sqrt(spread / (yes.length + no.length - 2)));
  return { a, b, gap: a - b, t: (a - b) / (sd * Math.sqrt(1 / yes.length + 1 / no.length)), yes: yes.length, no: no.length };
}

/** Défi du jour réussi ? null quand la question ne se pose pas (pas prévu, repos, journée en cours). */
function did(s, q, day, today) {
  const r = s.rec[q.id]?.[day];
  if (r?.done) return true;
  if (r?.r || day >= today || day < q.born || !dueIn(q, 'day', day)) return null;
  return false;
}

export function insights(s, today) {
  const days = Object.keys(s.mood).filter((d) => d <= today);
  const out = { days: days.length, need: Math.max(0, MIN_DAYS - days.length), good: [], bad: [] };
  if (out.need) return out;

  let tries = 0;
  const test = (ask) => {
    const yes = [];
    const no = [];
    for (const d of days) {
      const r = ask(d);
      if (r != null) (r ? yes : no).push(s.mood[d].v);
    }
    const c = compare(yes, no);
    if (c) tries++;
    return c;
  };

  const found = [];
  const add = (label, c, extra) => c && found.push({ label, ...c, ...extra });

  const tags = new Set(days.flatMap((d) => s.mood[d].tags));
  for (const tag of tags) add(tag, test((d) => s.mood[d].tags.includes(tag)), { kind: 'tag' });

  for (const q of s.quests.filter((x) => x.cad === 'day')) {
    const same = test((d) => did(s, q, d, today));
    const next = test((d) => did(s, q, addDays(d, -1), today)); // le sommeil, par exemple, se paie le lendemain
    const later = next && (!same || Math.abs(next.t) > Math.abs(same.t));
    add(q.title, later ? next : same, { kind: 'quest', id: q.id, later });
  }

  // Une mesure suivie (sommeil, écran…) : les jours au-dessus de sa valeur médiane contre les autres.
  for (const m of s.meas) {
    const values = days.filter((d) => d in m.log).map((d) => m.log[d]).sort((a, b) => a - b);
    if (values.length < MIN_DAYS) continue;
    const mid = values[Math.floor(values.length / 2)];
    add(`${m.name} : ${mid.toLocaleString('fr-FR')} ${m.unit} ou plus`.replace('  ', ' '), test((d) => (d in m.log ? m.log[d] >= mid : null)), { kind: 'meas' });
  }

  add('Journée parfaite', test((d) => ({ 1: true, 0: false, s: false })[s.days[d]?.p] ?? null), { kind: 'day' });
  add('Week-end', test((d) => dow(d) >= 6), { kind: 'day' });

  const limit = clearFrom(tries);
  const clear = found.filter((f) => Math.abs(f.t) >= limit && Math.abs(f.gap) >= MIN_GAP);
  out.good = clear.filter((f) => f.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 5);
  out.bad = clear.filter((f) => f.gap < 0).sort((a, b) => a.gap - b.gap).slice(0, 3);
  return out;
}
