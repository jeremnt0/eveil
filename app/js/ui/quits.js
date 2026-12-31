// Les malédictions : ce qu'on veut arrêter. Chaque jour tenu leur enlève un point de vie.

import { QUIT_IDEAS } from '../data/library.js';
import { addDays, fullDay, midDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { quitBest, quitNext, quitRun, quitSteps } from '../engine/queries.js';
import { FALL_COST, QUIT_STEPS, QUIT_TARGETS } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Bar, Empty, Fen, Field, nf, plural, Seg, Sheet, StatPicker, toNumber } from './kit.js';
import { closeSheet, openSheet, toast } from './stage.js';
import { runUrge } from './timer.js';

const saved = (g) => g.cost * g.held;
const lifeOf = (g) => (g.target - g.value) / g.target;

/* ----------------------------------------------- dans l'onglet Objectifs */

export function Quits({ s, today }) {
  const list = s.goals.filter((g) => g.kind === 'quit');
  return html`
    <${Fen} title="Malédictions" tone="violet">
      <p class="fen-sub"><span>Ce que tu veux arrêter</span></p>
      ${list.length > 0
        ? html`<ul class="rows">${list.map((g) => html`<${QuitRow} key=${g.id} g=${g} today=${today} />`)}</ul>`
        : html`<${Empty}>
            <p>Une mauvaise habitude est une malédiction : chaque jour tenu lui enlève un point de vie. Craquer ne remet jamais tout à zéro.</p>
            <div class="picks">${QUIT_IDEAS.slice(0, 4).map(([title, stat]) => html`<button type="button" key=${title} onClick=${() => openSheet('quit-form', { preset: { title, stat } })}>${title}</button>`)}</div>
          <//>`}
      <div class="btns"><button type="button" class="btn main" onClick=${() => openSheet('quit-form')}><${Icon} name="plus" /> Nouvelle malédiction</button></div>
    <//>
  `;
}

const QuitRow = ({ g, today }) => {
  const run = quitRun(g, today);
  return html`
    <li class="goal">
      <button type="button" class="goal-main" onClick=${() => openSheet('quit', { id: g.id })}>
        <span class="goal-t">${g.title}</span>
        <span class="goal-n"><b>${plural(run, 'jour')}</b><span>${g.done ? 'malédiction brisée' : `vie ${g.target - g.value} / ${g.target}`}</span></span>
        ${!g.done && html`<${Bar} v=${lifeOf(g)} tone="curse" label=${`Vie de la malédiction : ${g.title}`} />`}
        <span class="q-meta">
          <span>record ${plural(quitBest(g, today), 'jour')}</span>
          ${g.cost > 0 && html`<span class="gain">${nf(Math.round(saved(g)))} € gardés</span>`}
        </span>
      </button>
      <button type="button" class="plus" aria-label=${`Une envie de « ${g.title} » ? Tenir 5 minutes`} title="Une envie ?" onClick=${() => runUrge(g)}><${Icon} name="shield" /></button>
    </li>
  `;
};

/* -------------------------------------------------------------- sa fiche */

export function QuitSheet({ id, s, today }) {
  const g = s.goals.find((x) => x.id === id);
  if (!g) return null;
  const run = quitRun(g, today);
  const next = quitNext(g);
  const fell = g.falls.at(-1)?.d === today;

  const crack = () => {
    const old = structuredClone(g);
    if (!act((d, t) => E.fall(d, g.id, t))) return;
    toast({
      icon: 'moon',
      title: 'Écart noté',
      text: `Tu repars demain. ${g.held ? `Tes ${plural(g.held, 'jour tenu', 'jours tenus')} restent acquis.` : 'Rien n’est perdu.'}`,
      action: { label: 'Annuler', run: () => act((d) => E.undoFall(d, structuredClone(old))) },
    });
  };
  const remove = () => {
    const index = s.goals.indexOf(g);
    act((d) => E.removeGoal(d, g.id));
    closeSheet();
    toast({ icon: 'trash', title: 'Malédiction retirée', text: 'L’XP déjà gagnée reste acquise.', action: { label: 'Annuler', run: () => act((d) => E.restoreGoal(d, structuredClone(g), index)) } });
  };

  return html`
    <${Sheet}
      title=${g.title}
      foot=${html`
        <button type="button" class="btn main" onClick=${() => openSheet('quit-form', { id: g.id })}><${Icon} name="edit" /> Modifier</button>
        <button type="button" class="btn red only" aria-label="Retirer cette malédiction" title="Retirer" onClick=${remove}><${Icon} name="trash" /></button>
      `}
    >
      ${g.why && html`<p class="note">${g.why}</p>`}
      <p class="count"><b>${run}</b><span>${run < 2 ? 'jour' : 'jours'} sans craquer<small>${fell ? 'Tu repars demain. Ce que tu as déjà tenu reste acquis.' : `depuis le ${fullDay(g.since)}`}</small></span></p>

      ${g.done
        ? html`<p class="stakes ok">Malédiction brisée. Le compteur continue, pour le plaisir.</p>`
        : html`
            <span class="q-count big"><${Bar} v=${lifeOf(g)} tone="curse" label="Vie de la malédiction" /><span>${g.target - g.value} / ${g.target} PV</span></span>
            <p class="hint gap">${next ? `Prochain palier : ${plural(next[0], 'jour tenu', 'jours tenus')}, +${next[1]} XP.` : ''} Un écart lui rend ${FALL_COST} PV, jamais plus.</p>
          `}

      <div class="btns">
        <button type="button" class="btn main" onClick=${() => runUrge(g)}><${Icon} name="shield" /> Une envie ? Tiens 5 minutes</button>
        <button type="button" class="btn red" disabled=${fell} onClick=${crack}>${fell ? 'Écart noté' : 'J’ai craqué'}</button>
      </div>

      <dl class="trio">
        <div><dt>Record</dt><dd>${plural(quitBest(g, today), 'jour')}</dd></div>
        <div><dt>Jours tenus</dt><dd>${nf(g.held)}</dd></div>
        ${g.cost > 0 ? html`<div><dt>Argent gardé</dt><dd>${nf(Math.round(saved(g)))} €</dd></div>` : html`<div><dt>Envies passées</dt><dd>${nf(g.resist)}</dd></div>`}
      </dl>

      <h3>Paliers</h3>
      <ol class="past">
        ${quitSteps(g).map(([day, xp]) => html`<li key=${day}><i class=${g.paid[day] ? 'm-done' : ''}></i><span>${plural(day, 'jour')}</span><small>${day === g.target ? `malédiction brisée, +${xp} XP` : `+${xp} XP`}</small></li>`)}
      </ol>
      ${g.falls.length > 0 &&
      html`<h3>Écarts</h3>
        <ul class="past">${[...g.falls].reverse().slice(0, 6).map((f) => html`<li key=${f.d}><i></i><span>${midDay(f.d)}</span><small>après ${plural(f.run, 'jour')}</small></li>`)}</ul>`}
    <//>
  `;
}

/* ------------------------------------------------------------ formulaire */

const total = (target) => QUIT_STEPS.filter(([d]) => d <= target).reduce((n, [, xp]) => n + xp, 0);

export function QuitForm({ id, preset, s, today }) {
  const old = id && s.goals.find((g) => g.id === id);
  const [d, setD] = useState(() => {
    const from = { title: '', stat: 'dis', target: 60, cost: '', why: '', ...preset, ...old };
    return { title: from.title, stat: from.stat, target: from.target, why: from.why, cost: from.cost ? String(from.cost).replace('.', ',') : '', begun: false, since: addDays(today, -1) };
  });
  const [err, setErr] = useState({});
  const set = (patch) => setD((x) => ({ ...x, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const cost = d.cost.trim() ? toNumber(d.cost) : 0;
    const bad = {};
    if (!d.title.trim()) bad.title = 'Dis ce que tu veux arrêter.';
    if (!(cost >= 0)) bad.cost = 'Indique un montant, ou laisse vide.';
    if (d.begun && (!d.since || d.since > today)) bad.since = 'Choisis une date passée.';
    setErr(bad);
    if (Object.keys(bad).length) {
      document.getElementById(`u-${Object.keys(bad)[0]}`)?.focus();
      return;
    }
    const data = { kind: 'quit', title: d.title, stat: d.stat, target: d.target, cost, why: d.why.trim(), since: d.begun ? d.since : today };
    if (old) {
      act((x, t) => void E.editGoal(x, old.id, data, t));
      openSheet('quit', { id: old.id });
      toast({ icon: 'check', text: 'Malédiction modifiée.' });
    } else {
      act((x, t) => void E.addGoal(x, data, t));
      play('notice');
      closeSheet();
      toast({ icon: 'lock', title: 'Le combat commence', text: `${d.title.trim()} : premier jour à tenir.` });
    }
  };

  return html`
    <${Sheet}
      solid
      title=${old ? 'Modifier' : 'Nouvelle malédiction'}
      foot=${html`
        <p class="reward"><span class="xp">+${total(d.target)} XP en tout</span></p>
        <button type="submit" form="quit-form" class="btn main">${old ? 'Enregistrer' : 'Commencer'}</button>
      `}
    >
      <form id="quit-form" onSubmit=${submit} novalidate>
        <${Field} label="Que veux-tu arrêter ?" id="u-title" error=${err.title}>
          <input id="u-title" type="text" maxlength="60" autocomplete="off" placeholder="Fumer" value=${d.title} aria-invalid=${!!err.title} onInput=${(e) => set({ title: e.currentTarget.value })} />
        <//>
        ${!old && !preset && html`<div class="chips">${QUIT_IDEAS.map(([title, stat]) => html`<button type="button" key=${title} aria-pressed=${d.title === title} onClick=${() => set({ title, stat })}>${title}</button>`)}</div>`}
        ${!old &&
        html`<${Field} label="Depuis quand ?" error=${err.since}>
          <${Seg} label="Depuis quand" value=${d.begun ? 'past' : 'now'} onChange=${(v) => set({ begun: v === 'past' })} options=${[{ id: 'now', label: 'Ça commence' }, { id: 'past', label: 'J’ai déjà commencé' }]} />
          ${d.begun && html`<input id="u-since" type="date" aria-label="Premier jour sans" max=${today} value=${d.since} onInput=${(e) => set({ since: e.currentTarget.value })} />`}
        <//>`}
        <${Field} label="Jours à tenir pour la briser" hint="Au total, pas forcément d’affilée.">
          <${Seg} label="Durée" value=${d.target} onChange=${(target) => set({ target })} options=${QUIT_TARGETS.map((n) => ({ id: n, label: plural(n, 'jour'), sub: `${total(n)} XP` }))} />
        <//>
        <${Field} label="Combien ça te coûtait par jour ? (facultatif)" id="u-cost" error=${err.cost}>
          <div class="with-unit"><input id="u-cost" type="text" inputmode="decimal" placeholder="8" value=${d.cost} aria-invalid=${!!err.cost} onInput=${(e) => set({ cost: e.currentTarget.value })} /><span>€, pour voir ce que tu gardes</span></div>
        <//>
        <${Field} label="Pourquoi tu arrêtes ? (facultatif)" id="u-why" hint="Ces mots s’afficheront pendant les envies.">
          <textarea id="u-why" rows="2" maxlength="300" value=${d.why} onInput=${(e) => set({ why: e.currentTarget.value })}></textarea>
        <//>
        <${Field} label="Quelle stat entraîne-t-elle ?"><${StatPicker} value=${d.stat} onChange=${(stat) => set({ stat })} /><//>
        <p class="care">Alcool, médicaments ou drogues : arrêter d’un coup peut être dangereux. Parles-en d’abord à un médecin.</p>
      </form>
    <//>
  `;
}
