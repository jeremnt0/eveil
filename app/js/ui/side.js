// Les quêtes secondaires : ce qu'on ne fait qu'une fois. Une ligne à taper, rien à perdre.

import { SIDE_IDEAS } from '../data/library.js';
import { addDays, daysBetween, longDay, midDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { sideQuests } from '../engine/queries.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Fen, plural } from './kit.js';
import { Row } from './quests.js';

/** « pour demain », « pour jeudi », « en retard de 2 jours ». */
export function dueText(due, today) {
  const n = daysBetween(today, due);
  if (n < 0) return `en retard de ${plural(-n, 'jour')}`;
  if (n === 0) return 'pour aujourd’hui';
  if (n === 1) return 'pour demain';
  return n < 7 ? `pour ${longDay(due).split(' ')[0]}` : `pour le ${midDay(due)}`;
}

export const lateSide = (due, today) => !!due && due < addDays(today, 1);

export function SideQuests({ s, today }) {
  const [title, setTitle] = useState('');
  const { open, done } = sideQuests(s, today);
  const add = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    act((d, t) => void E.addQuest(d, { title, cad: 'once', stat: 'dis', diff: 1 }, t));
    play('tap');
    setTitle('');
  };
  return html`
    <${Fen} title="Quêtes secondaires">
      <p class="fen-sub"><span>À faire une seule fois, sans rien à perdre</span></p>
      ${open.length + done.length > 0 && html`<ul class="rows">${[...open, ...done].map((q) => html`<${Row} key=${q.id} s=${s} q=${q} qkey="once" today=${today} />`)}</ul>`}
      ${!open.length && !done.length && html`<div class="chips mid">${SIDE_IDEAS.map((x) => html`<button type="button" key=${x} onClick=${() => { setTitle(`${x} `); document.getElementById('side-new')?.focus(); }}>${x}</button>`)}</div>`}
      <form class="inline tight" onSubmit=${add}>
        <input id="side-new" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="Nouvelle quête secondaire" placeholder="Appeler le garage…" value=${title} onInput=${(e) => setTitle(e.currentTarget.value)} />
        <button type="submit" class="btn" disabled=${!title.trim()}>Ajouter</button>
      </form>
    <//>
  `;
}
