// Le rapport de fin de semaine, de mois et d'année, et tes mots gardés au fil des semaines.

import { recap } from '../engine/analytics.js';
import { longDay, periodKey, periodLabel, shiftPeriod } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { STATS } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { huntText } from './boss.js';
import { Empty, Field, nf, plural, Sheet, Window } from './kit.js';
import { Face } from './mood.js';
import { nextScene, present } from './stage.js';

const WORDS = {
  week: { title: 'Ta semaine', past: 'la semaine d’avant', go: 'Commencer la semaine' },
  month: { title: 'Ton mois', past: 'le mois d’avant', go: 'Continuer' },
  year: { title: 'Ton année', past: 'l’année d’avant', go: 'Commencer l’année' },
};

const gapText = (a, b) => (a === b ? 'stable' : `${a > b ? '+' : '−'}${nf(Math.abs(a - b))}`);
const tone = (a, b) => (a > b ? 'up' : a < b ? 'down' : '');

const Numbers = ({ r }) => html`
  <dl class="tiles">
    <div><dt>XP gagnée</dt><dd>${nf(r.xp)}${r.past && html`<small class=${tone(r.xp, r.past.xp)}>${gapText(r.xp, r.past.xp)}</small>`}</dd></div>
    <div><dt>Défis réussis</dt><dd>${nf(r.n)}${r.past && html`<small class=${tone(r.n, r.past.n)}>${gapText(r.n, r.past.n)}</small>`}</dd></div>
    <div><dt>Journées parfaites</dt><dd>${nf(r.perfect)}${r.past && html`<small class=${tone(r.perfect, r.past.perfect)}>${gapText(r.perfect, r.past.perfect)}</small>`}</dd></div>
    <div><dt>${r.levels ? 'Niveaux gagnés' : 'Jours actifs'}</dt><dd>${r.levels ? `+${r.levels}` : r.active}</dd></div>
  </dl>
`;

const Facts = ({ r }) => {
  const mood = r.mood.n >= 3 ? r.mood.avg : null;
  const hunt = huntText(r.hunts);
  return html`
    <ul class="facts">
      ${r.best && html`<li>Ta meilleure journée : <b>${longDay(r.best.day)}</b>, ${nf(r.best.xp)} XP.</li>`}
      ${r.stat && html`<li>Ce que tu as le plus entraîné : <b>${STATS[r.stat].name}</b>.</li>`}
      ${hunt && html`<li>${hunt}</li>`}
      ${mood && html`<li class="fact-mood"><${Face} v=${Math.round(mood)} size=${24} /> Ton humeur moyenne : <b>${nf(Math.round(mood * 10) / 10)} sur 5</b>.</li>`}
    </ul>
  `;
};

export function RecapScene({ data, s, today }) {
  const { cad, key } = data;
  const w = WORDS[cad];
  const [r] = useState(() => recap(s, cad, key, today));
  const old = s.weeks[key];
  // Ce que tu t'étais fixé il y a une semaine, pour cette semaine-ci.
  const aim = cad === 'week' && s.weeks[shiftPeriod('week', key, -1)]?.focus;
  const [win, setWin] = useState(old?.win || '');
  const [focus, setFocus] = useState(old?.focus || '');
  const done = () => {
    if (cad === 'week') present(act((d, t) => E.setWeek(d, key, { win, focus }, t)));
    play('tap');
    nextScene();
  };
  return html`
    <${Window} title=${w.title} cls="tall" onCancel=${done}>
      <p class="center">${periodLabel(cad, key)}</p>
      <div class="report">
        <${Numbers} r=${r} />
        ${r.past && html`<p class="hint center">Comparé à ${w.past}.</p>`}
        <${Facts} r=${r} />
        ${aim && html`<p class="aim"><small>Tu t’étais fixé</small>${aim}</p>`}
        ${cad === 'week' &&
        html`
          <${Field} label="Une victoire, même petite" id="k-win"><input id="k-win" type="text" maxlength="120" autocomplete="off" value=${win} onInput=${(e) => setWin(e.currentTarget.value)} /><//>
          <${Field} label="Ta priorité pour la semaine qui commence" id="k-focus" hint="Une seule. Elle restera affichée en haut de tes quêtes."><input id="k-focus" type="text" maxlength="120" autocomplete="off" value=${focus} onInput=${(e) => setFocus(e.currentTarget.value)} /><//>
        `}
      </div>
      <div class="btns col"><button type="button" class="btn main" onClick=${done}>${w.go}</button></div>
    <//>
  `;
}

/** La priorité choisie au dernier rapport, rappelée en haut des quêtes. */
export function Focus({ s, today }) {
  const focus = s.weeks[shiftPeriod('week', periodKey('week', today), -1)]?.focus;
  return focus ? html`<p class="aim"><small>Ta priorité de la semaine</small>${focus}</p>` : null;
}

export function WeeksSheet({ s, today }) {
  const keys = Object.keys(s.weeks).sort().reverse();
  return html`
    <${Sheet} title="Mes semaines">
      ${!keys.length && html`<${Empty}><p>Chaque lundi, le rapport de la semaine te demande une victoire et une priorité. Elles s’écriront ici.</p><//>`}
      <ul class="weeks">
        ${keys.map((key) => {
          const r = recap(s, 'week', key, today);
          const { win, focus } = s.weeks[key];
          return html`<li key=${key}>
            <h3>Semaine ${periodLabel('week', key)}</h3>
            <p class="hint">${nf(r.xp)} XP, ${plural(r.n, 'défi réussi', 'défis réussis')}, ${plural(r.perfect, 'journée parfaite', 'journées parfaites')}</p>
            ${win && html`<p><small>Victoire</small> ${win}</p>`}
            ${focus && html`<p><small>Priorité pour la suite</small> ${focus}</p>`}
          </li>`;
        })}
      </ul>
    <//>
  `;
}
