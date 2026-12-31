// Toute l'appli raisonne en jours locaux, sous forme de clé « AAAA-MM-JJ ».
// Les dates sont toujours construites à midi : les changements d'heure n'ont aucun effet.

const pad = (n) => String(n).padStart(2, '0');

export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function toDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return keyOf(d);
}

export const daysBetween = (a, b) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);

/** 1 = lundi … 7 = dimanche */
export const dow = (key) => ((toDate(key).getDay() + 6) % 7) + 1;

/** Jour logique d'un instant : avant `startHour`, on est encore la veille. */
export function dayAt(ts, startHour = 0) {
  const d = new Date(ts);
  d.setHours(d.getHours() - startHour);
  return keyOf(d);
}

/* ------------------------------------------------------------- périodes */
// jour « 2026-12-31 », semaine « W2026-12-28 » (son lundi), mois « M2026-12 », année « Y2026 »,
// et « once » pour ce qui ne se fait qu'une fois : une seule période, sans fin

export const CADS = ['day', 'week', 'month', 'year'];

export function periodKey(cad, day) {
  if (cad === 'day') return day;
  if (cad === 'once') return 'once';
  if (cad === 'week') return 'W' + addDays(day, 1 - dow(day));
  if (cad === 'month') return 'M' + day.slice(0, 7);
  return 'Y' + day.slice(0, 4);
}

export function periodRange(cad, key) {
  if (cad === 'day') return { start: key, end: key };
  if (cad === 'once') return { start: '0001-01-01', end: '9999-12-31' };
  if (cad === 'week') return { start: key.slice(1), end: addDays(key.slice(1), 6) };
  if (cad === 'month') {
    const [y, m] = key.slice(1).split('-').map(Number);
    return { start: `${key.slice(1)}-01`, end: keyOf(new Date(y, m, 0, 12)) };
  }
  return { start: `${key.slice(1)}-01-01`, end: `${key.slice(1)}-12-31` };
}

export function shiftPeriod(cad, key, n) {
  if (cad === 'day') return addDays(key, n);
  if (cad === 'week') return 'W' + addDays(key.slice(1), 7 * n);
  if (cad === 'month') {
    const [y, m] = key.slice(1).split('-').map(Number);
    return 'M' + keyOf(new Date(y, m - 1 + n, 15, 12)).slice(0, 7);
  }
  return 'Y' + (Number(key.slice(1)) + n);
}

/** Instant où la période se termine vraiment, avec l'heure de fin de journée choisie. */
export function periodClose(cad, key, startHour = 0) {
  const d = toDate(addDays(periodRange(cad, key).end, 1));
  d.setHours(startHour, 0, 0, 0);
  return d.getTime();
}

/* -------------------------------------------------------------- libellés */

const french = (opts) => {
  const f = new Intl.DateTimeFormat('fr-FR', opts);
  return (key) => f.format(toDate(key)).replace(/\b1 (?=\p{L})/u, '1er ');
};

export const longDay = french({ weekday: 'long', day: 'numeric', month: 'long' });
export const midDay = french({ day: 'numeric', month: 'long' });
export const shortDay = french({ day: 'numeric', month: 'short' });
export const fullDay = french({ day: 'numeric', month: 'long', year: 'numeric' });
export const monthYear = french({ month: 'long', year: 'numeric' });
export const shortMonth = french({ month: 'short' });

export function periodLabel(cad, key) {
  if (cad === 'day') return longDay(key);
  if (cad === 'week') {
    const { start, end } = periodRange(cad, key);
    return `du ${shortDay(start)} au ${shortDay(end)}`;
  }
  if (cad === 'month') return monthYear(`${key.slice(1)}-01`);
  return key.slice(1);
}

/** Temps restant, en français court : « 12 jours », « 5 h 12 », « 42 min ». */
export function timeLeft(ms) {
  const min = Math.max(0, Math.ceil(ms / 60000));
  if (min >= 48 * 60) return `${Math.round(min / 1440)} jours`;
  if (min >= 60) {
    const m = min % 60;
    return `${Math.floor(min / 60)} h${m ? ` ${pad(m)}` : ''}`;
  }
  return `${min} min`;
}
