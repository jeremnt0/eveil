// Les mesures : un chiffre suivi dans le temps, noté depuis le Bilan ou en même temps que l'humeur.

import { MEASURE_IDEAS } from '../data/library.js';
import { addDays, daysBetween, longDay, midDay, shortDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Curve, Empty, Fen, Field, nf, plural, Seg, Sheet, toNumber } from './kit.js';
import { closeSheet, openSheet, present, toast } from './stage.js';

const text = (n) => String(n).replace('.', ',');
const unit = (m) => (m.unit ? ` ${m.unit}` : '');
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${nf(Math.abs(n))}`;

/** La tendance, arrondie, et si elle va dans le sens voulu. */
function trend(m, today) {
  const raw = E.measureTrend(m, today);
  if (raw == null) return null;
  const gap = Math.abs(raw) >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10;
  return { gap, tone: !m.aim || !gap ? '' : (gap > 0) === (m.aim === 'up') ? 'up' : 'down' };
}

/* ---------------------------------------------------- dans l'onglet Bilan */

export function Measures({ s, today }) {
  const taken = new Set(s.meas.map((m) => m.name));
  const ideas = MEASURE_IDEAS.filter(([name]) => !taken.has(name));
  const start = ([name, u, aim]) => () => {
    const m = act((d) => E.saveMeasure(d, { name, unit: u, aim }));
    openSheet('measure', { id: m.id });
  };
  return html`
    <${Fen} title="Mesures">
      <p class="fen-sub"><span>Un chiffre que tu suis dans le temps</span></p>
      ${s.meas.length > 0
        ? html`<ul class="rows">
            ${s.meas.map((m) => {
              const last = E.lastMeasure(m);
              const t = trend(m, today);
              return html`<li key=${m.id}>
                <button type="button" class="meas" onClick=${() => openSheet('measure', { id: m.id })}>
                  <span class="meas-n"><b>${m.name}</b><small>${last ? (last.day === today ? 'aujourd’hui' : `le ${shortDay(last.day)}`) : 'rien de noté'}</small></span>
                  <${Spark} m=${m} />
                  <span class="meas-v"><b>${last ? `${nf(last.v)}${unit(m)}` : '–'}</b>${t && html`<small class=${t.tone}>${t.gap ? signed(t.gap) : 'stable'}</small>`}</span>
                </button>
              </li>`;
            })}
          </ul>`
        : html`<${Empty}><p>Sommeil, poids, épargne : note une valeur quand tu veux, le Système en trace la courbe et la compare à ton humeur.</p><//>`}
      ${ideas.length > 0 && s.meas.length < 3 && html`<div class="chips mid">${ideas.slice(0, 4).map((i) => html`<button type="button" key=${i[0]} onClick=${start(i)}><${Icon} name="plus" size=${14} /> ${i[0]}</button>`)}</div>`}
      <div class="btns"><button type="button" class="btn" onClick=${() => openSheet('measure-form')}><${Icon} name="plus" /> Autre mesure</button></div>
    <//>
  `;
}

/** Petite courbe, lissée comme la grande quand les valeurs sont nombreuses. */
function Spark({ m }) {
  const pts = E.measureCurve(m).pts.slice(-16);
  if (pts.length < 2) return html`<i></i>`;
  const W = 72;
  const H = 26;
  const v = pts.map((p) => p[1]);
  const lo = Math.min(...v);
  const span = Math.max(...v) - lo || 1;
  const len = Math.max(1, daysBetween(pts[0][0], pts.at(-1)[0]));
  const x = (d) => 3 + ((W - 6) * daysBetween(pts[0][0], d)) / len;
  const y = (n) => 3 + (H - 6) * (1 - (n - lo) / span);
  return html`<svg class="spark" width=${W} height=${H} viewBox=${`0 0 ${W} ${H}`} aria-hidden="true">
    <path d=${pts.map(([d, n], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)} ${y(n).toFixed(1)}`).join('')} />
    <circle cx=${x(pts.at(-1)[0])} cy=${y(v.at(-1))} r="2.6" />
  </svg>`;
}

/* --------------------------------------------------------------- la fiche */

export function MeasureSheet({ id, s, today }) {
  const m = s.meas.find((x) => x.id === id);
  const [day, setDay] = useState(today);
  const [value, setValue] = useState('');
  const [max, setMax] = useState(10);
  if (!m) return null;
  const days = E.measureDays(m).reverse();
  const last = E.lastMeasure(m);
  const mean = E.measureMean(m, addDays(today, -29), today);
  const curve = E.measureCurve(m);
  const t = trend(m, today);
  const v = toNumber(value);

  const save = (e) => {
    e.preventDefault();
    if (Number.isNaN(v) || !day || day > today) return;
    present(act((d, now) => E.setMeasure(d, m.id, day, v, now)));
    play('done');
    setValue('');
    setDay(today);
  };
  const cut = (d) => () => {
    const old = m.log[d];
    act((x, now) => void E.setMeasure(x, m.id, d, null, now));
    toast({ icon: 'trash', text: 'Valeur effacée.', action: { label: 'Annuler', run: () => act((x, now) => void E.setMeasure(x, m.id, d, old, now)) } });
  };
  const remove = () => {
    const index = s.meas.indexOf(m);
    act((d) => E.removeMeasure(d, m.id));
    closeSheet();
    toast({ icon: 'trash', text: 'Mesure supprimée.', action: { label: 'Annuler', run: () => act((d) => void d.meas.splice(index, 0, structuredClone(m))) } });
  };

  return html`
    <${Sheet}
      title=${m.name}
      foot=${html`
        <button type="button" class="btn" onClick=${() => openSheet('measure-form', { id: m.id })}><${Icon} name="edit" /> Modifier</button>
        <button type="button" class="btn red only" aria-label="Supprimer cette mesure" title="Supprimer" onClick=${remove}><${Icon} name="trash" /></button>
      `}
    >
      <form class="log-in" onSubmit=${save}>
        <label for="n-value">Valeur${m.unit ? `, en ${m.unit}` : ''}</label>
        <label for="n-day">Jour</label>
        <input id="n-value" type="text" inputmode="decimal" autocomplete="off" placeholder=${last ? text(last.v) : '0'} value=${value} onInput=${(e) => setValue(e.currentTarget.value)} />
        <input id="n-day" type="date" max=${today} value=${day} onInput=${(e) => setDay(e.currentTarget.value)} />
        <button type="submit" class="btn main" disabled=${Number.isNaN(v) || !day || day > today}>${day in m.log ? 'Remplacer' : 'Noter'}</button>
      </form>
      ${last &&
      html`
        <dl class="trio">
          <div><dt>Dernière</dt><dd>${nf(last.v)}${unit(m)}</dd></div>
          <div><dt>Moyenne, 30 j</dt><dd>${mean == null ? '–' : nf(Math.round(mean * 10) / 10)}</dd></div>
          <div><dt>Tendance</dt><dd class=${t?.tone || ''}>${t ? (t.gap ? signed(t.gap) : 'stable') : '–'}</dd></div>
        </dl>
        ${t && html`<p class="hint after">Tendance : tes 7 derniers jours comparés aux 30 d’avant.</p>`}
        ${curve.pts.length > 2 && html`<h3>${curve.by === 'week' ? 'Moyenne par semaine' : 'Jour par jour'}</h3><${Curve} pts=${curve.pts} unit=${m.unit} />`}
        <h3>${plural(days.length, 'valeur notée', 'valeurs notées')}</h3>
        <ul class="values">
          ${days.slice(0, max).map((d) => html`<li key=${d}><span>${d === today ? 'aujourd’hui' : longDay(d)}</span><b>${nf(m.log[d])}${unit(m)}</b><button type="button" class="icon-btn" aria-label=${`Effacer la valeur du ${midDay(d)}`} onClick=${cut(d)}><${Icon} name="close" size=${15} /></button></li>`)}
        </ul>
        ${days.length > max && html`<button type="button" class="link" onClick=${() => setMax(max + 30)}>Voir plus</button>`}
      `}
    <//>
  `;
}

export function MeasureForm({ id, s }) {
  const old = id && s.meas.find((m) => m.id === id);
  const [d, setD] = useState({ name: old?.name || '', unit: old?.unit || '', aim: old?.aim || '' });
  const [err, setErr] = useState('');
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const submit = (e) => {
    e.preventDefault();
    if (!d.name.trim()) return setErr('Donne un nom à cette mesure.');
    const m = act((x) => E.saveMeasure(x, { ...d, id: old?.id }));
    openSheet('measure', { id: m.id });
  };
  return html`
    <${Sheet} solid title=${old ? 'Modifier la mesure' : 'Nouvelle mesure'} foot=${html`<button type="submit" form="meas-form" class="btn main">${old ? 'Enregistrer' : 'Créer la mesure'}</button>`}>
      <form id="meas-form" onSubmit=${submit} novalidate>
        <${Field} label="Que veux-tu suivre ?" id="y-name" error=${err}>
          <input id="y-name" type="text" maxlength="40" autocomplete="off" placeholder="Fréquence cardiaque au repos" value=${d.name} aria-invalid=${!!err} onInput=${(e) => set({ name: e.currentTarget.value })} />
        <//>
        <${Field} label="Unité (facultatif)" id="y-unit">
          <input id="y-unit" type="text" maxlength="10" autocomplete="off" placeholder="bpm" value=${d.unit} onInput=${(e) => set({ unit: e.currentTarget.value })} />
        <//>
        <${Field} label="Dans quel sens ça te fait plaisir ?">
          <${Seg} label="Sens" value=${d.aim} onChange=${(aim) => set({ aim })} options=${[{ id: 'up', label: 'Quand ça monte' }, { id: 'down', label: 'Quand ça baisse' }, { id: '', label: 'Peu importe' }]} />
        <//>
      </form>
    <//>
  `;
}

/* --------------------------------------------- en même temps que l'humeur */

/** Champs des mesures d'un jour. `values` et `onChange` vivent dans la fiche d'humeur. */
export const DayMeasures = ({ s, day, values, onChange }) =>
  s.meas.length > 0 &&
  html`
    <${Field} label="Tes mesures du jour">
      <div class="day-meas">
        ${s.meas.map((m) => {
          const last = E.lastMeasure(m);
          return html`<label key=${m.id}>
            <span>${m.name}</span>
            <input type="text" inputmode="decimal" autocomplete="off" aria-label=${`${m.name}${m.unit ? `, en ${m.unit}` : ''}`} placeholder=${last ? text(last.v) : ''} value=${values[m.id] ?? (day in m.log ? text(m.log[day]) : '')} onInput=${(e) => onChange({ ...values, [m.id]: e.currentTarget.value })} />
            <small>${m.unit}</small>
          </label>`;
        })}
      </div>
    <//>
  `;

/** Enregistre ce qui a été tapé ; un champ vidé efface la valeur du jour. */
export function saveDay(day, values) {
  const list = Object.entries(values);
  if (!list.length) return;
  present(
    act((d, t) => {
      const ev = [];
      for (const [id, raw] of list) {
        const v = raw.trim() ? toNumber(raw) : null;
        if (!Number.isNaN(v)) ev.push(...E.setMeasure(d, id, day, v, t));
      }
      return ev;
    })
  );
}
