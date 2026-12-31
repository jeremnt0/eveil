// Créer ou modifier un défi, et piocher dans la bibliothèque.

import { LIBRARY } from '../data/library.js';
import { addDays, CADS, daysBetween, midDay, periodKey, periodRange } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { CADENCES, DIFFS, DOMAINS, GOLD_RATE, MOMENTS, QUEST_XP, STATS } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Field, nf, Seg, Sheet, Stat, StatPicker, toNumber } from './kit.js';
import { closeSheet, openSheet, present, toast } from './stage.js';

/**
 * Un défi annuel créé le 31 décembre serait perdu d'avance : quand la période touche à sa fin,
 * on propose d'office de commencer à la suivante.
 */
export function startFor(cad, today) {
  if (cad === 'once') return { next: addDays(today, 1), late: false, start: today };
  const { end } = periodRange(cad, periodKey(cad, today));
  const left = daysBetween(today, end);
  const late = { day: false, week: left < 2, month: left < 4, year: left < 30 }[cad];
  const next = addDays(end, 1);
  return { next, late, start: late ? next : today };
}

function blank(cad) {
  return { title: '', cad, stat: 'for', diff: 2, target: 1, unit: '', step: 1, days: [], when: '', due: null, goal: null, amt: 1, note: '' };
}

const text = (n) => String(n).replace('.', ',');

export function QuestForm({ id, cad = 'day', preset, s, today }) {
  const old = id && s.quests.find((q) => q.id === id);
  const [d, setD] = useState(() => {
    const from = { ...blank(cad), ...preset, ...old };
    return {
      ...from,
      counted: from.target > 1,
      target: from.target > 1 ? text(from.target) : '10',
      step: text(from.step),
      amt: text(from.amt),
      later: old ? old.start > today : startFor(from.cad, today).late,
      touched: false,
    };
  });
  const [err, setErr] = useState({});
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const plan = startFor(d.cad, today);
  const side = d.cad === 'once';
  const canDelay = !side && (!old || old.start > today);
  const goals = s.goals.filter((g) => g.kind === 'count' && !g.done && g.target > g.from);
  const goal = goals.find((g) => g.id === d.goal);
  const xp = QUEST_XP[d.cad][d.diff];

  const submit = (e) => {
    e.preventDefault();
    const counted = d.counted && !side;
    const target = counted ? toNumber(d.target) : 1;
    const step = counted ? toNumber(d.step) : 1;
    const amt = goal ? toNumber(d.amt) : 1;
    const bad = {};
    if (!d.title.trim()) bad.title = 'Donne un nom à ce défi.';
    if (!(target >= 1)) bad.target = target > 0 ? 'Au moins 1. Pour une demi-heure, écris 30 min.' : 'Indique un nombre plus grand que 0.';
    if (!(step > 0)) bad.step = 'Indique un nombre plus grand que 0.';
    if (goal && !(amt > 0)) bad.amt = 'Indique un nombre plus grand que 0.';
    setErr(bad);
    if (Object.keys(bad).length) {
      document.getElementById(`q-${Object.keys(bad)[0]}`)?.focus();
      return;
    }
    const start = canDelay ? (d.later ? plan.next : today) : old?.start || today;
    const data = { ...d, target, step, amt, unit: counted ? d.unit.trim() : '', due: side ? d.due || null : null, goal: goal?.id || null, note: d.note.trim(), start };
    if (old) {
      present(act((x, t) => E.editQuest(x, old.id, data, t)));
      openSheet('quest', { id: old.id });
      toast({ icon: 'check', text: side ? 'Quête modifiée.' : 'Défi modifié.' });
    } else {
      act((x, t) => void E.addQuest(x, data, t));
      play('notice');
      closeSheet();
      toast({ icon: 'quests', title: 'Nouvelle quête reçue', text: data.title.trim() });
    }
  };

  return html`
    <${Sheet}
      solid
      title=${side ? (old ? 'Modifier la quête' : 'Nouvelle quête secondaire') : old ? 'Modifier le défi' : 'Nouveau défi'}
      foot=${html`
        <p class="reward"><span class="xp">+${xp} XP</span> <span>+${Math.round(xp * GOLD_RATE)} or</span> <${Stat} id=${d.stat} /></p>
        <button type="submit" form="quest-form" class="btn main">${old ? 'Enregistrer' : side ? 'Ajouter la quête' : 'Ajouter le défi'}</button>
      `}
    >
      <form id="quest-form" onSubmit=${submit} novalidate>
        <${Field} label=${side ? 'Que faut-il faire ?' : 'Quel défi ?'} id="q-title" error=${err.title}>
          <input
            id="q-title"
            type="text"
            maxlength="80"
            autocomplete="off"
            placeholder=${side ? 'Appeler le garage' : 'Lire avant de dormir'}
            value=${d.title}
            aria-invalid=${!!err.title}
            onInput=${(e) => set({ title: e.currentTarget.value })}
          />
        <//>
        ${old?.cad !== 'once' &&
        html`<${Field} label="Rythme">
          <${Seg}
            cls=${old ? '' : 'five'}
            label="Rythme"
            value=${d.cad}
            onChange=${(c) => set({ cad: c, later: d.touched ? d.later : startFor(c, today).late })}
            options=${[...CADS, ...(old ? [] : ['once'])].map((c) => ({ id: c, label: CADENCES[c].name }))}
          />
        <//>`}
        ${side &&
        html`<${Field} label="Pour quand ? (facultatif)" id="q-due" hint="En retard, elle ne coûte rien : elle passe juste en tête de liste.">
          <input id="q-due" type="date" value=${d.due || ''} onInput=${(e) => set({ due: e.currentTarget.value || null })} />
        <//>`}
        ${d.cad === 'day' &&
        html`<${Field} label="Quels jours ?" hint=${d.days.length ? '' : 'Aucun jour choisi : tous les jours.'}>
          <div class="days" role="group" aria-label="Jours prévus">
            ${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => {
              const on = d.days.includes(i + 1);
              const next = on ? d.days.filter((x) => x !== i + 1) : [...d.days, i + 1].sort();
              return html`<button
                type="button"
                key=${i}
                aria-pressed=${on}
                aria-label=${['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][i]}
                onClick=${() => set({ days: next.length === 7 ? [] : next })}
              >${l}</button>`;
            })}
          </div>
        <//>`}
        ${d.cad === 'day' &&
        html`<${Field} label="À quel moment ?">
          <${Seg} label="Moment" value=${d.when} onChange=${(when) => set({ when })} options=${[{ id: '', label: 'Peu importe' }, ...Object.entries(MOMENTS).map(([id, label]) => ({ id, label }))]} />
        <//>`}
        ${!side &&
        html`<${Field} label="Comment le mesurer ?" hint=${d.counted ? 'En min, h ou s, tu pourras lancer un chrono.' : ''}>
          <${Seg}
            label="Mesure"
            value=${d.counted ? 'n' : 'x'}
            onChange=${(v) => set({ counted: v === 'n' })}
            options=${[
              { id: 'x', label: 'Une case à cocher' },
              { id: 'n', label: 'Un nombre à atteindre' },
            ]}
          />
        <//>`}
        ${d.counted &&
        !side &&
        html`<div class="cols">
          <${Field} label="Nombre" id="q-target" error=${err.target}>
            <input id="q-target" type="text" inputmode="decimal" value=${d.target} aria-invalid=${!!err.target} onInput=${(e) => set({ target: e.currentTarget.value })} />
          <//>
          <${Field} label="Unité" id="q-unit">
            <input id="q-unit" type="text" maxlength="14" placeholder="pages" autocomplete="off" value=${d.unit} onInput=${(e) => set({ unit: e.currentTarget.value })} />
          <//>
          <${Field} label="Bouton +" id="q-step" error=${err.step}>
            <input id="q-step" type="text" inputmode="decimal" value=${d.step} aria-invalid=${!!err.step} onInput=${(e) => set({ step: e.currentTarget.value })} />
          <//>
        </div>`}
        <${Field} label="Difficulté">
          <${Seg}
            label="Difficulté"
            value=${d.diff}
            onChange=${(v) => set({ diff: v })}
            options=${Object.entries(DIFFS).map(([k, name]) => ({ id: Number(k), label: name, sub: `${QUEST_XP[d.cad][k]} XP` }))}
          />
        <//>
        <${Field} label="Quelle stat entraîne-t-il ?">
          <${StatPicker} value=${d.stat} onChange=${(stat) => set({ stat })} />
        <//>
        ${canDelay &&
        html`<${Field} label="Début" hint=${plan.late && d.later ? 'La période en cours se termine bientôt : mieux vaut partir sur une période entière.' : ''}>
          <${Seg}
            label="Début"
            value=${d.later ? 'next' : 'now'}
            onChange=${(v) => set({ later: v === 'next', touched: true })}
            options=${[
              { id: 'now', label: d.cad === 'day' ? 'Aujourd’hui' : 'Maintenant' },
              { id: 'next', label: d.cad === 'day' ? 'Demain' : `Le ${midDay(plan.next)}` },
            ]}
          />
        <//>`}
        ${goals.length > 0 &&
        html`<${Field} label="Relier à un objectif" id="q-goal" hint=${goal ? '' : 'Chaque réussite fera avancer l’objectif choisi.'}>
          <select id="q-goal" value=${d.goal || ''} onChange=${(e) => set({ goal: e.currentTarget.value || null })}>
            <option value="">Aucun</option>
            ${goals.map((g) => html`<option key=${g.id} value=${g.id} selected=${g.id === d.goal}>${g.title}</option>`)}
          </select>
        <//>`}
        ${goal &&
        html`<${Field} label=${d.counted && !side ? `Chaque ${d.unit.trim() || 'unité'} de ce défi ajoute` : 'Chaque réussite ajoute'} id="q-amt" error=${err.amt}>
          <div class="with-unit">
            <input id="q-amt" type="text" inputmode="decimal" value=${d.amt} aria-invalid=${!!err.amt} onInput=${(e) => set({ amt: e.currentTarget.value })} />
            <span>${goal.unit || 'à l’objectif'}</span>
          </div>
        <//>`}
        <${Field} label="Note (facultatif)" id="q-note">
          <textarea id="q-note" rows="2" maxlength="300" placeholder="Pourquoi, où, avec qui…" value=${d.note} onInput=${(e) => set({ note: e.currentTarget.value })}></textarea>
        <//>
      </form>
    <//>
  `;
}

/* ---------------------------------------------------------- bibliothèque */

const amount = (i) => (i.target > 1 ? `${nf(i.target)} ${i.unit}` : 'à cocher');

export function Library({ cad: first = 'day', dom: area = 'all', s, today }) {
  const [cad, setCad] = useState(first);
  const [dom, setDom] = useState(area);
  const list = LIBRARY.filter((i) => i.cad === cad && (dom === 'all' || STATS[i.stat].dom === dom));
  const mine = new Set(s.quests.map((q) => q.cad + q.title));
  const add = (i) => () => {
    const { start, late } = startFor(i.cad, today);
    act((d, t) => void E.addQuest(d, { ...i, start }, t));
    play('tap');
    toast({ icon: 'quests', title: 'Nouvelle quête reçue', text: late ? `${i.title}. Elle commence le ${midDay(start)}.` : i.title });
  };
  return html`
    <${Sheet} title="Bibliothèque de défis">
      <${Seg} label="Rythme" value=${cad} onChange=${setCad} options=${CADS.map((c) => ({ id: c, label: CADENCES[c].name }))} />
      <div class="chips" role="group" aria-label="Domaine">
        ${[['all', 'Tout'], ...Object.entries(DOMAINS).map(([k, v]) => [k, v.name])].map(
          ([k, name]) => html`<button type="button" key=${k} aria-pressed=${dom === k} data-dom=${k} onClick=${() => setDom(k)}>${name}</button>`
        )}
      </div>
      <p class="hint">Touche un défi pour l’adapter, ou le + pour l’ajouter tel quel.</p>
      <ul class="rows">
        ${list.map((i) => {
          const have = mine.has(i.cad + i.title);
          return html`
            <li key=${i.cad + i.title} class=${`q idea ${have ? 'done' : ''}`}>
              <button type="button" class="q-main" onClick=${() => openSheet('form', { cad, preset: i })}>
                <span class="q-title">${i.title}</span>
                <span class="q-meta">
                  <${Stat} id=${i.stat} />
                  <span>${amount(i)}</span>
                  <span>${DIFFS[i.diff].toLowerCase()}</span>
                  <span class="xp">+${QUEST_XP[i.cad][i.diff]} XP</span>
                </span>
              </button>
              <button type="button" class="plus" disabled=${have} aria-label=${have ? `« ${i.title} » est déjà dans tes défis` : `Ajouter « ${i.title} »`} onClick=${add(i)}>
                <${Icon} name=${have ? 'check' : 'plus'} />
              </button>
            </li>
          `;
        })}
      </ul>
    <//>
  `;
}
