// `html` avec la typographie française : espaces insécables avant « : ; ! ? % € » et dans les
// guillemets, pour qu'aucune ligne ne commence par un signe tout seul.

import { html as raw } from './lib/preact.js';

const NB = '\u00a0';
export const fr = (t) =>
  t
    .replace(/ (?=[:;!?»%€])/g, NB)
    .replace(/« /g, `«${NB}`)
    .replace(/(^|\d) (?=(?:PV|XP|or|h|min|jours?)\b)/g, `$1${NB}`);

const seen = new WeakMap();

export function html(strings, ...values) {
  let fixed = seen.get(strings);
  if (!fixed) seen.set(strings, (fixed = strings.map(fr)));
  // Les attributs (valeur d'un champ, par exemple) gardent le texte tel qu'il a été tapé.
  return raw(fixed, ...values.map((v, i) => (typeof v === 'string' && !strings[i].endsWith('=') ? fr(v) : v)));
}
