// Onglet Quêtes : les défis du jour, de la semaine, du mois et de l'année.

import { addDays, CADS, dow, longDay, midDay, periodClose, periodKey, periodLabel, periodRange, shiftPeriod, timeLeft } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { dueIn, isDone, isPenal, questBest, questRate, questsFor, questStreak, recOf, xpFactor } from '../engine/queries.js';
import { BONUS_XP, CADENCES, damageOf, DIFFS, maxHp, passives, QUEST_XP } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useRef, useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Bar, Empty, Fen, nf, percent, plural, Seg, Sheet, Stat } from './kit.js';
import { MoodCard } from './mood.js';
import { Notices } from './notices.js';
import { closeSheet, openSheet, present, scene, toast } from './stage.js';

const SPAN = { day: ['jour', 'jours'], week: ['semaine', 'semaines'], month: ['mois', 'mois'], year: ['an', 'ans'] };

/* ------------------------------------------------------- une ligne de défi */

/** `day` : jour auquel la réussite est comptée (hier, dans le rapport du matin). */
export function Row({ s, q, qkey, today, day = today, plain }) {
  const r = recOf(s, q, qkey);
  const n = r?.n || 0;
  const done = !!r?.done;
  const counter = q.target > 1;
  const run = questStreak(s, q, day);
  const xp = done ? r.xp : Math.round(QUEST_XP[q.cad][q.diff] * xpFactor(s, day));
  const set = (value) => (e) => present(act((d, t) => E.setProgress(d, q.id, qkey, value, { ...t, day })), e.currentTarget);

  const body = html`
    <span class="q-title">${q.title}</span>
    ${counter &&
    html`<span class="q-count">
      <${Bar} v=${n / q.target} slim label=${`Avancement : ${q.title}`} />
      <span>${nf(n)} / ${nf(q.target)} ${q.unit}</span>
    </span>`}
    <span class="q-meta">
      <${Stat} id=${q.stat} />
      <span class="xp">+${xp} XP${r?.crit ? ' critique' : ''}</span>
      ${!plain && run > 1 && html`<span class="run"><${Icon} name="flame" size=${14} label="Série" />${run}</span>`}
    </span>
  `;

  return html`
    <li class=${`q ${done ? 'done' : ''}`}>
      <button
        type="button"
        class="tick"
        aria-pressed=${done}
        aria-label=${done ? `Annuler « ${q.title} »` : `Valider « ${q.title} »`}
        onClick=${set(done ? (r.was < q.target ? r.was : 0) : q.target)}
      >
        <i><${Icon} name="check" size=${16} /></i>
      </button>
      ${plain
        ? html`<div class="q-main">${body}</div>`
        : html`<button type="button" class="q-main" onClick=${() => openSheet('quest', { id: q.id })}>${body}</button>`}
      ${counter &&
      !done &&
      html`<button type="button" class="plus" aria-label=${`Ajouter ${nf(q.step)} ${q.unit}`} onClick=${set(n + q.step)}>+${nf(q.step)}</button>`}
    </li>
  `;
}

/** Un défi coché reste à sa place tant qu'on est sur la liste : rien ne bouge sous le doigt. */
function useSteadyOrder(id, list) {
  const seen = useRef({});
  const order = (seen.current[id] ||= list.map((q) => q.id));
  for (const q of list) if (!order.includes(q.id)) order.push(q.id);
  return [...list].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/* ---------------------------------------------------------------- l'écran */

export function Quests({ s, today, now }) {
  const [cad, setCad] = useState('day');
  const all = Object.fromEntries(CADS.map((c) => [c, questsFor(s, c, today)]));
  const { key, done, later, off, rest } = all[cad];
  const due = useSteadyOrder(`${cad}${key}`, all[cad].due);
  const left = periodClose(cad, key, s.set.dayStart) - now;
  const open = due.length - done;

  return html`
    <h1 class="sr">Quêtes</h1>
    <${Notices} s=${s} today=${today} />
    ${s.ko && html`<${Fallen} s=${s} />`}
    ${E.chestReady(s, today) && html`<${Chest} />`}

    <${Seg}
      cls="cads"
      label="Rythme"
      value=${cad}
      onChange=${(c) => {
        play('tap');
        setCad(c);
      }}
      options=${CADS.map((c) => ({ id: c, label: CADENCES[c].name, sub: all[c].due.length ? `${all[c].done}/${all[c].due.length}` : '–' }))}
    />

    <${Fen} key=${cad} title=${CADENCES[cad].title}>
      <p class="fen-sub">
        <span>${periodLabel(cad, key)}</span>
        <span class=${open && left < 3 * 3600e3 ? 'late' : ''}><${Icon} name="clock" size=${14} /> encore ${timeLeft(left)}</span>
      </p>
      ${due.length > 0 &&
      html`
        <${Bar} v=${done / due.length} label="Défis réussis" tone=${done === due.length ? 'full' : ''} />
        <ul class="rows">
          ${due.map((q) => html`<${Row} key=${q.id} s=${s} q=${q} qkey=${key} today=${today} />`)}
        </ul>
        <${Stakes} s=${s} cad=${cad} due=${due} qkey=${key} open=${open} />
      `}
      ${!due.length &&
      html`<${Empty}>
        <p>${later.length ? `Rien à faire ${CADENCES[cad].this} : tes défis commencent bientôt.` : `Aucun défi ${CADENCES[cad].adj} pour l’instant.`}</p>
      <//>`}
      <div class="btns">
        <button type="button" class="btn main" onClick=${() => openSheet('form', { cad })}><${Icon} name="plus" /> Nouveau défi</button>
        <button type="button" class="btn" onClick=${() => openSheet('library', { cad })}><${Icon} name="book" /> Bibliothèque</button>
      </div>
    <//>

    ${cad === 'day' && html`<${MoodCard} s=${s} today=${today} /><${Bonus} s=${s} today=${today} />`}

    <${Group} title="Bientôt" list=${later} open=${!due.length} note=${(q) => `Commence ${q.start === addDays(today, 1) ? 'demain' : `le ${midDay(q.start)}`}`} />
    <${Group} title="Pas prévus aujourd’hui" list=${rest} note=${(q) => daysText(q.days)} />
    <${Group} title="En pause" list=${off} note=${() => 'En pause'} />
  `;
}

export const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const daysText = (days) => (days.length ? days.map((d) => DAY_NAMES[d - 1]).join(', ') : 'tous les jours');

/** Ce qu'on risque si la période se termine maintenant. */
function Stakes({ s, cad, due, qkey, open }) {
  if (!open) return html`<p class="stakes ok">Tout est fait ${CADENCES[cad].this}.</p>`;
  if (s.rest) return html`<p class="stakes">Mode repos : aucun PV perdu, tes séries sont gelées.</p>`;
  if (!s.set.dmg || s.ko) return null;
  const risky = due.some((q) => !isDone(s, q, qkey) && isPenal(q, cad, qkey));
  if (!risky) return html`<p class="stakes">Défis tout neufs : les rater cette fois ne coûte rien.</p>`;
  const each = Math.max(1, Math.round(damageOf(cad, due.length) * (1 - passives(s).armor) * s.set.dmg));
  if (cad === 'day' && s.bag.shield) return html`<p class="stakes">Ton bouclier protège cette journée. Sans lui, chaque défi raté coûterait ${each} PV.</p>`;
  const when = { day: 'Ce soir', week: 'Dimanche soir', month: 'À la fin du mois', year: 'Le 31 décembre' }[cad];
  return html`<p class="stakes risk">${when}, chaque défi raté coûtera ${each} PV.</p>`;
}

const Group = ({ title, list, note, open }) =>
  list.length > 0 &&
  html`
    <details class="group" open=${open}>
      <summary>${title} <small>${list.length}</small></summary>
      <ul class="rows">
        ${list.map(
          (q) => html`
            <li key=${q.id} class="q idle">
              <button type="button" class="q-main" onClick=${() => openSheet('quest', { id: q.id })}>
                <span class="q-title">${q.title}</span>
                <span class="q-meta"><${Stat} id=${q.stat} /><span>${note(q)}</span></span>
              </button>
            </li>
          `
        )}
      </ul>
    </details>
  `;

/* ------------------------------------------------- quête surprise, coffre */

function Bonus({ s, today }) {
  const b = s.bonus;
  if (!b || b.day !== today) return null;
  const flip = (e) => present(act((d, t) => E.toggleBonus(d, t)), e.currentTarget);
  const xp = b.done ? b.gain.xp : Math.round(BONUS_XP * xpFactor(s, today));
  return html`
    <${Fen} title="Quête surprise" tone="violet">
      <p class=${`bonus-t ${b.done ? 'done' : ''}`}>${b.title}</p>
      <p class="q-meta center"><${Stat} id=${b.stat} long /><span class="xp">+${xp} XP</span><span>facultative</span></p>
      <div class="btns">
        ${b.done
          ? html`<button type="button" class="btn" onClick=${flip}><${Icon} name="check" /> Accomplie. Annuler ?</button>`
          : html`
              <button type="button" class="btn main" onClick=${flip}><${Icon} name="check" /> C’est fait</button>
              ${b.re < 1 &&
              html`<button
                type="button"
                class="btn"
                onClick=${() => {
                  play('tap');
                  act((d, t) => E.rollBonus(d, t.today, b.re + 1));
                }}
              >
                <${Icon} name="reroll" /> Une autre
              </button>`}
            `}
      </div>
    <//>
  `;
}

const Chest = () => html`
  <${Fen} title="Coffre du jour" tone="gold">
    <p class="center">Tous tes défis du jour sont réussis. Le Système te doit quelque chose.</p>
    <div class="btns">
      <button
        type="button"
        class="btn gold"
        onClick=${() => {
          const loot = act((d, t) => E.openChest(d, t));
          if (!loot) return;
          play('level');
          scene({ type: 'chest', ...loot });
          present(loot.events);
        }}
      >
        <${Icon} name="chest" /> Ouvrir le coffre
      </button>
    </div>
  <//>
`;

/* -------------------------------------------------------------- à 0 PV */

function Fallen({ s }) {
  const [pick, setPick] = useState(null);
  return html`
    <${Fen} title="Quête de rattrapage" tone="red">
      <p class="center">
        Tu es à 0 PV. Accomplis une de ces quêtes pour te relever avec ${Math.ceil(maxHp(s) / 2)} PV. En attendant, tu ne gagnes que la moitié de l’XP.
      </p>
      <div class="picks" role="group" aria-label="Quête choisie">
        ${s.ko.opts.map(
          (o) => html`<button type="button" key=${o} aria-pressed=${pick === o} onClick=${() => setPick(o)}>${o}</button>`
        )}
      </div>
      <div class="btns">
        <button type="button" class="btn main" disabled=${!pick} onClick=${() => present(act((d, t) => E.recover(d, pick, t)))}>
          <${Icon} name="heart" /> ${pick ? 'C’est fait, je me relève' : 'Choisis une quête'}
        </button>
      </div>
    <//>
  `;
}

/* ----------------------------------------------------- fiche d'un défi */

export function QuestSheet({ id, s, today }) {
  const q = s.quests.find((x) => x.id === id);
  if (!q) return null;
  const key = periodKey(q.cad, today);
  const due = dueIn(q, q.cad, key) && q.start <= today;
  const r = recOf(s, q, key);
  const n = r?.n || 0;
  const rate = questRate(s, q);
  const goal = q.goal && s.goals.find((g) => g.id === q.goal);
  const set = (value) => (e) => present(act((d, t) => E.setProgress(d, q.id, key, Math.max(0, value), t)), e.currentTarget);

  const remove = () => {
    const index = s.quests.indexOf(q);
    const rec = s.rec[q.id];
    act((d) => E.removeQuest(d, q.id));
    closeSheet();
    toast({
      icon: 'trash',
      title: 'Défi supprimé',
      text: 'L’XP déjà gagnée reste acquise.',
      action: { label: 'Annuler', run: () => act((d) => E.restoreQuest(d, structuredClone(q), structuredClone(rec), index)) },
    });
  };

  return html`
    <${Sheet}
      title=${q.title}
      foot=${html`
        <button type="button" class="btn main" onClick=${() => openSheet('form', { id: q.id })}><${Icon} name="edit" /> Modifier</button>
        <button
          type="button"
          class="btn"
          onClick=${() => {
            act((d, t) => E.pauseQuest(d, q.id, !q.off, t));
            toast(q.off ? { icon: 'play', text: 'Défi repris. Pas de pénalité pour la période en cours.' } : { icon: 'pause', text: 'Défi en pause : plus de pénalité jusqu’à ce que tu le reprennes.' });
          }}
        >
          <${Icon} name=${q.off ? 'play' : 'pause'} /> ${q.off ? 'Reprendre' : 'Pause'}
        </button>
        <button type="button" class="btn red only" aria-label="Supprimer ce défi" title="Supprimer" onClick=${remove}><${Icon} name="trash" /></button>
      `}
    >
      <p class="q-meta">
        <${Stat} id=${q.stat} long />
        <span>${CADENCES[q.cad].adj}</span>
        <span>${DIFFS[q.diff].toLowerCase()}</span>
        <span class="xp">+${QUEST_XP[q.cad][q.diff]} XP</span>
      </p>
      ${q.note && html`<p class="note">${q.note}</p>`}
      ${q.cad === 'day' && q.days.length > 0 && html`<p class="hint">Prévu le ${daysText(q.days)}.</p>`}
      ${goal && html`<p class="linked"><${Icon} name="link" size=${16} /> Fait avancer « ${goal.title} » (+${nf(q.amt)} ${goal.unit} ${q.target > 1 ? `par ${q.unit || 'unité'}` : 'à chaque fois'})</p>`}
      ${due &&
      q.target > 1 &&
      html`
        <div class="stepper">
          <button type="button" class="icon-btn" aria-label=${`Retirer ${nf(q.step)}`} disabled=${!n} onClick=${set(n - q.step)}><${Icon} name="minus" /></button>
          <p><b>${nf(n)}</b> / ${nf(q.target)} ${q.unit}</p>
          <button type="button" class="icon-btn" aria-label=${`Ajouter ${nf(q.step)}`} onClick=${set(n + q.step)}><${Icon} name="plus" /></button>
        </div>
      `}
      <dl class="trio">
        <div><dt>Série</dt><dd>${plural(questStreak(s, q, today), ...SPAN[q.cad])}</dd></div>
        <div><dt>Record</dt><dd>${plural(Math.max(questBest(s, q), questStreak(s, q, today)), ...SPAN[q.cad])}</dd></div>
        <div><dt>Réussite</dt><dd>${rate == null ? '–' : percent(rate)}</dd></div>
      </dl>
      <${History} s=${s} q=${q} today=${today} />
    <//>
  `;
}

const MARK = { done: 'réussi', x: 'raté', s: 'protégé par un bouclier', r: 'repos', now: 'en cours', none: 'rien de prévu' };

function markOf(r, live) {
  if (r?.done) return 'done';
  if (r?.x) return 'x';
  if (r?.s) return 's';
  if (r?.r) return 'r';
  return live ? 'now' : 'none';
}

/** Calendrier des 5 dernières semaines, ou frise des 12 dernières périodes. */
function History({ s, q, today }) {
  const recs = s.rec[q.id] || {};
  if (q.cad === 'day') {
    const start = addDays(today, 1 - dow(today) - 28);
    const cells = Array.from({ length: 35 }, (_, i) => addDays(start, i));
    return html`
      <div class="cal" role="img" aria-label="Historique des 5 dernières semaines">
        ${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => html`<span key=${`h${i}`} class="cal-h">${d}</span>`)}
        ${cells.map((d) => {
          const m = markOf(recs[d], d === today);
          return html`<i key=${d} class=${`m-${m} ${d > today || d < q.born ? 'off' : ''}`} title=${`${longDay(d)} : ${MARK[m]}`}>${Number(d.slice(8))}</i>`;
        })}
      </div>
    `;
  }
  const now = periodKey(q.cad, today);
  const first = periodKey(q.cad, q.born);
  const keys = Array.from({ length: 12 }, (_, i) => shiftPeriod(q.cad, now, i - 11)).filter((k) => k >= first);
  return html`
    <ul class="past">
      ${keys.map((k) => {
        const m = markOf(recs[k], k === now);
        const label = q.cad === 'week' ? midDay(periodRange('week', k).start) : periodLabel(q.cad, k);
        return html`<li key=${k}><i class=${`m-${m}`}></i><span>${label}</span><small>${MARK[m]}</small></li>`;
      })}
    </ul>
  `;
}
