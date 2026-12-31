// Les campagnes guidées : la carte de celle en cours, le catalogue, et les annonces d'étape.

import { CAMPAIGNS, campaignOf } from '../data/campaigns.js';
import * as E from '../engine/engine.js';
import { dueIn } from '../engine/queries.js';
import { CAMP_XP, STAGE_DAYS, STAGE_PASS, STAGE_XP } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Fen, nf, percent, plural, Sheet, Stat, Window } from './kit.js';
import { Row } from './quests.js';
import { closeSheet, nextScene, openSheet, toast } from './stage.js';

const lengthOf = (c) => plural(c.stages.length, 'semaine');
const goalOf = (q) => (q.target > 1 ? `${nf(q.target)} ${q.unit}` : '');

/** Une case par étape : faites, en cours, à venir. */
const Track = ({ c, stage }) => html`
  <ol class="track" aria-label=${`Étape ${stage + 1} sur ${c.stages.length}`}>
    ${c.stages.map((_, i) => html`<li key=${i} class=${i < stage ? 'on' : i === stage ? 'now' : ''}></li>`)}
  </ol>
`;

/* ----------------------------------------------- dans l'onglet Objectifs */

export function CampaignNow({ s, today }) {
  if (!s.camp) return null;
  const c = campaignOf(s.camp.id);
  const e = c.stages[s.camp.stage];
  const score = E.stageScore(s, today);
  const due = E.campQuests(s).filter((q) => dueIn(q, 'day', today));
  return html`
    <${Fen} title="Campagne">
      <p class="camp-t"><b>${c.title}</b><span>Étape ${s.camp.stage + 1} sur ${c.stages.length} : ${e.name}</span></p>
      <${Track} c=${c} stage=${s.camp.stage} />
      <p class="fen-sub gap">
        <span>jour ${score.day} sur ${STAGE_DAYS}</span>
        <span class=${score.rate == null ? '' : score.rate >= STAGE_PASS ? 'good' : 'late'}>${score.rate == null ? `objectif ${percent(STAGE_PASS)}` : `${percent(score.rate)} réussis, il en faut ${percent(STAGE_PASS)}`}</span>
      </p>
      ${due.length > 0
        ? html`<ul class="rows">${due.map((q) => html`<${Row} key=${q.id} s=${s} q=${q} qkey=${today} today=${today} />`)}</ul>`
        : html`<p class="center gap">Rien de prévu aujourd’hui pour cette étape.</p>`}
      <p class="tip">${e.tip}</p>
      <p class="center"><button type="button" class="link dim" onClick=${() => openSheet('campaign', { id: c.id })}>Voir tout le programme</button></p>
    <//>
  `;
}

export function CampaignPicks({ s }) {
  if (s.camp) return null;
  // D'abord celles qui entraînent tes stats les plus basses, les terminées à la fin.
  const list = [...CAMPAIGNS].sort((a, b) => !!s.camps[a.id] - !!s.camps[b.id] || s.sx[a.stat] - s.sx[b.stat]).slice(0, 3);
  return html`
    <${Fen} title="Campagnes">
      <p class="fen-sub"><span>Des programmes guidés, une étape par semaine</span></p>
      <div class="picks">${list.map((c) => html`<${Pick} key=${c.id} c=${c} s=${s} />`)}</div>
      <div class="btns"><button type="button" class="btn" onClick=${() => openSheet('campaigns')}><${Icon} name="book" /> Voir les ${CAMPAIGNS.length} campagnes</button></div>
    <//>
  `;
}

const Pick = ({ c, s }) => html`
  <button type="button" onClick=${() => openSheet('campaign', { id: c.id })}>
    ${c.title}<small>${c.text}</small>
    <span class="q-meta"><${Stat} id=${c.stat} /><span>${lengthOf(c)}</span>${s.camps[c.id] && html`<span class="good">terminée</span>`}</span>
  </button>
`;

export const CampaignsSheet = ({ s }) => html`
  <${Sheet} title="Campagnes">
    <p class="hint">Une campagne à la fois. Chaque semaine, deux ou trois défis ; quand l’étape tient, la suivante monte d’un cran.</p>
    <div class="picks">${CAMPAIGNS.map((c) => html`<${Pick} key=${c.id} c=${c} s=${s} />`)}</div>
  <//>
`;

/* ----------------------------------------------------------- le programme */

export function CampaignSheet({ id, s }) {
  const c = campaignOf(id);
  const here = s.camp?.id === id;
  const [quitting, setQuitting] = useState(false);
  const start = () => {
    act((d, t) => E.startCampaign(d, id, t));
    play('notice');
    closeSheet();
    toast({ icon: 'flag', title: 'La campagne commence', text: `${c.stages[0].name}. Tes nouveaux défis sont dans tes quêtes du jour.`, stay: 5000 });
  };
  const stop = (keep) => () => {
    act((d) => E.stopCampaign(d, keep));
    closeSheet();
    toast({ icon: 'flag', title: 'Campagne arrêtée', text: keep ? 'Ses défis restent dans tes quêtes.' : 'Ses défis ont été retirés.' });
  };
  const foot = here
    ? quitting
      ? html`<p class="reward plainly">Que faire de ses défis ?</p>
          <button type="button" class="btn" onClick=${stop(true)}>Les garder</button>
          <button type="button" class="btn red" onClick=${stop(false)}>Les retirer</button>`
      : html`<button type="button" class="btn" onClick=${() => setQuitting(true)}>Arrêter la campagne</button>`
    : html`<button type="button" class="btn main" disabled=${!!s.camp} onClick=${start}><${Icon} name="flag" /> ${s.camp ? 'Une campagne est déjà en cours' : 'Commencer la campagne'}</button>`;
  return html`
    <${Sheet} title=${c.title} foot=${foot}>
      <p>${c.text}</p>
      <p class="q-meta gap"><${Stat} id=${c.stat} long /><span>${lengthOf(c)}</span><span class="xp">+${STAGE_XP * c.stages.length + CAMP_XP} XP</span></p>
      ${c.care && html`<p class="care">${c.care}</p>`}
      <ol class="stages">
        ${c.stages.map((e, i) => {
          const state = here ? (i < s.camp.stage ? 'on' : i === s.camp.stage ? 'now' : '') : '';
          return html`<li key=${i} class=${state}>
            <h3>${e.name}</h3>
            <p>${e.tip}</p>
            <ul>${e.quests.map((q) => html`<li key=${q.slot}><${Stat} id=${q.stat} /><span>${q.title}${goalOf(q) && html` <small>${goalOf(q)}</small>`}${q.days && html` <small>${plural(q.days.length, 'jour')} par semaine</small>`}</span></li>`)}</ul>
          </li>`;
        })}
      </ol>
      <p class="hint">Une étape dure sept jours et se valide à ${percent(STAGE_PASS)} de réussite. En dessous, on la refait, sans rien perdre.</p>
    <//>
  `;
}

/* --------------------------------------------------------------- annonces */

export function StageScene({ data }) {
  const c = campaignOf(data.id);
  const e = c.stages[data.stage];
  if (data.again) {
    return html`
      <${Window} title="Campagne" onCancel=${nextScene}>
        <p class="say">On refait cette étape</p>
        <p class="center">${percent(data.rate)} des défis réussis cette semaine, il en faut ${percent(STAGE_PASS)}. Rien n’est perdu : c’est comme ça que l’habitude prend.</p>
        <p class="tip">${data.tries > 1 ? 'Deux fois de suite, c’est que la marche est trop haute. Ouvre un défi et baisse sa cible : ça comptera pareil.' : e.tip}</p>
        <div class="btns col"><button type="button" class="btn main" onClick=${nextScene}>C’est reparti</button></div>
      <//>
    `;
  }
  return html`
    <${Window} title="Étape franchie" tone="gold" onCancel=${nextScene}>
      <p class="center">${percent(data.rate)} de réussite, <span class="xp">+${data.xp} XP</span></p>
      <${Track} c=${c} stage=${data.stage} />
      <p class="say">${e.name}</p>
      <p class="tip">${e.tip}</p>
      <ul class="stage-q">${e.quests.map((q) => html`<li key=${q.slot}><${Stat} id=${q.stat} /><span>${q.title}${goalOf(q) && html` <small>${goalOf(q)}</small>`}</span></li>`)}</ul>
      <div class="btns col"><button type="button" class="btn gold" onClick=${nextScene}>Commencer l’étape</button></div>
    <//>
  `;
}

export function CampaignEnd({ data, s }) {
  const c = campaignOf(data.id);
  const left = s.quests.filter((q) => data.quests.includes(q.id));
  const drop = () => {
    act((d) => data.quests.forEach((id) => E.removeQuest(d, id)));
    nextScene();
  };
  return html`
    <${Window} title="Campagne terminée" tone="gold" onCancel=${nextScene}>
      <p class="say">${c.title}</p>
      <p class="center">Toutes les étapes sont derrière toi. Butin : ${nf(data.xp)} XP.</p>
      ${left.length > 0 && html`<p class="hint center gap">Ses derniers défis restent dans tes quêtes : ${left.map((q) => q.title.toLowerCase()).join(', ')}.</p>`}
      <div class="btns col">
        <button type="button" class="btn gold" onClick=${nextScene}>Garder ces habitudes</button>
        ${left.length > 0 && html`<button type="button" class="link dim" onClick=${drop}>Retirer ces défis</button>`}
      </div>
    <//>
  `;
}
