// Onglet Objectifs : les buts de long terme, présentés comme des donjons à quatre étages.

import { GOAL_IDEAS } from '../data/library.js';
import { addDays, daysBetween, fullDay, midDay, shortDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { goalPace, goalPct } from '../engine/queries.js';
import { DIFFS, FLOORS, GOAL_XP } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useRef, useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Bar, Empty, Fen, Field, nf, percent, plural, Seg, Sheet, Stat, StatPicker, toNumber } from './kit.js';
import { closeSheet, openSheet, present, toast } from './stage.js';

const MARKS = FLOORS.slice(0, -1).map((f) => f.at);
const PACE = { ok: 'dans les temps', behind: 'en retard', late: 'échéance dépassée' };

const amountOf = (g) => {
  if (g.kind === 'steps') return `${g.steps.filter((x) => x.done).length} / ${plural(g.steps.length, 'étape')}`;
  return `${nf(g.value)} / ${nf(g.target)} ${g.unit}`;
};

const Pace = ({ g, today }) => {
  const p = goalPace(g, today);
  if (!p) return null;
  return html`<span class=${`pace ${p.state}`}>${PACE[p.state]}</span>`;
};

/* ---------------------------------------------------------------- l'écran */

export function Goals({ s, today }) {
  const open = s.goals.filter((g) => !g.done);
  const closed = s.goals.filter((g) => g.done).sort((a, b) => b.done - a.done);
  return html`
    <h1 class="sr">Objectifs</h1>
    <${Fen} title="Objectifs">
      <p class="fen-sub"><span>${open.length ? plural(open.length, 'donjon en cours', 'donjons en cours') : 'Tes projets de long terme'}</span></p>
      ${open.length > 0 && html`<ul class="rows">${open.map((g) => html`<${GoalRow} key=${g.id} g=${g} today=${today} />`)}</ul>`}
      ${!open.length &&
      html`<${Empty}>
        <p>Un objectif est un donjon à quatre étages : chaque quart franchi rapporte de l’XP, et le dernier étage vaut la moitié du trésor.</p>
        <p class="hint">Pars d’un exemple, ou crée le tien.</p>
        <div class="picks">
          ${GOAL_IDEAS.map((i) => html`<button type="button" key=${i.title} onClick=${() => openSheet('goal-form', { preset: i })}>${i.title}</button>`)}
        </div>
      <//>`}
      <div class="btns">
        <button type="button" class="btn main" onClick=${() => openSheet('goal-form')}><${Icon} name="plus" /> Nouvel objectif</button>
      </div>
    <//>
    ${closed.length > 0 &&
    html`<details class="group">
      <summary>Donjons terminés <small>${closed.length}</small></summary>
      <ul class="rows">
        ${closed.map(
          (g) => html`<li key=${g.id} class="q idle">
            <button type="button" class="q-main" onClick=${() => openSheet('goal', { id: g.id })}>
              <span class="q-title">${g.title}</span>
              <span class="q-meta"><${Stat} id=${g.stat} /><span>terminé le ${shortDay(dayOf(g.done))}</span></span>
            </button>
          </li>`
        )}
      </ul>
    </details>`}
  `;
}

const dayOf = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function GoalRow({ g, today }) {
  const pct = goalPct(g);
  const pace = goalPace(g, today);
  const next = g.kind === 'steps' && g.steps.find((x) => !x.done);
  const dir = g.target >= g.from ? 1 : -1;
  return html`
    <li class="goal">
      <button type="button" class="goal-main" onClick=${() => openSheet('goal', { id: g.id })}>
        <span class="goal-t">${g.title}</span>
        <span class="goal-n"><b>${percent(pct)}</b><span>${amountOf(g)}</span></span>
        <${Bar} v=${pct} marks=${MARKS} label=${`Avancement : ${g.title}`} />
        <span class="q-meta">
          <${Stat} id=${g.stat} />
          <${Pace} g=${g} today=${today} />
          ${pace && pace.left >= 0 && html`<span>${pace.left === 0 ? 'dernier jour' : `encore ${plural(pace.left, 'jour')}`}</span>`}
        </span>
      </button>
      ${g.kind === 'count' &&
      html`<button
        type="button"
        class="plus"
        aria-label=${`Avancer de ${nf(g.step)} ${g.unit}`}
        onClick=${(e) => {
          play('tap');
          present(act((d, t) => E.setGoalValue(d, g.id, g.value + dir * g.step, t)), e.currentTarget);
        }}
      >${dir > 0 ? '+' : '−'}${nf(g.step)}</button>`}
      ${next &&
      html`<button type="button" class="next" onClick=${(e) => present(act((d, t) => E.toggleStep(d, g.id, next.id, t)), e.currentTarget)}>
        <i class="box"></i><span><small>Prochaine étape</small>${next.title}</span>
      </button>`}
    </li>
  `;
}

/* ------------------------------------------------------ fiche d'objectif */

export function GoalSheet({ id, s, today }) {
  const g = s.goals.find((x) => x.id === id);
  const [total, setTotal] = useState('');
  if (!g) return null;
  const pct = goalPct(g);
  const pace = goalPace(g, today);
  const dir = g.target >= g.from ? 1 : -1;
  const linked = s.quests.filter((q) => q.goal === g.id);
  const move = (value) => (e) => present(act((d, t) => E.setGoalValue(d, g.id, value, t)), e?.currentTarget);

  const remove = () => {
    const index = s.goals.indexOf(g);
    act((d) => E.removeGoal(d, g.id));
    closeSheet();
    toast({
      icon: 'trash',
      title: 'Objectif supprimé',
      text: 'L’XP déjà gagnée reste acquise.',
      action: { label: 'Annuler', run: () => act((d) => E.restoreGoal(d, structuredClone(g), index, linked.map((q) => q.id))) },
    });
  };

  return html`
    <${Sheet}
      title=${g.title}
      foot=${html`
        <button type="button" class="btn main" onClick=${() => openSheet('goal-form', { id: g.id })}><${Icon} name="edit" /> Modifier</button>
        <button type="button" class="btn red only" aria-label="Supprimer cet objectif" title="Supprimer" onClick=${remove}><${Icon} name="trash" /></button>
      `}
    >
      ${g.why && html`<p class="note">${g.why}</p>`}
      <div class="goal-hero">
        <p><b>${percent(pct)}</b><span>${amountOf(g)}</span></p>
        <${Bar} v=${pct} marks=${MARKS} label="Avancement" />
        <ol class="floors">
          ${FLOORS.map((f, i) => html`<li key=${i} class=${g.paid[i] ? 'on' : ''}><span>Étage ${i + 1}</span><small>+${Math.round(GOAL_XP[g.diff] * f.share)} XP</small></li>`)}
        </ol>
      </div>
      ${g.done && html`<p class="stakes ok">Donjon terminé le ${fullDay(dayOf(g.done))}.</p>`}
      ${pace && html`<${PaceText} g=${g} pace=${pace} />`}

      ${g.kind === 'count' &&
      html`
        <div class="stepper">
          <button type="button" class="icon-btn" aria-label=${`Reculer de ${nf(g.step)}`} onClick=${move(g.value - dir * g.step)}><${Icon} name="minus" /></button>
          <p><b>${nf(g.value)}</b> ${g.unit}</p>
          <button type="button" class="icon-btn" aria-label=${`Avancer de ${nf(g.step)}`} onClick=${move(g.value + dir * g.step)}><${Icon} name="plus" /></button>
        </div>
        <form
          class="inline"
          onSubmit=${(e) => {
            e.preventDefault();
            const v = toNumber(total);
            if (Number.isNaN(v)) return;
            move(v)();
            setTotal('');
          }}
        >
          <label for="goal-total">Où en es-tu exactement ?</label>
          <input id="goal-total" type="text" inputmode="decimal" placeholder=${nf(g.value)} value=${total} onInput=${(e) => setTotal(e.currentTarget.value)} />
          <button type="submit" class="btn" disabled=${Number.isNaN(toNumber(total))}>Mettre à jour</button>
        </form>
      `}
      ${g.kind === 'steps' &&
      html`<ul class="steps">
        ${g.steps.map(
          (x) => html`<li key=${x.id}>
            <button type="button" aria-pressed=${!!x.done} onClick=${(e) => present(act((d, t) => E.toggleStep(d, g.id, x.id, t)), e.currentTarget)}>
              <i class="box"><${Icon} name="check" size=${14} /></i><span>${x.title}</span>
              ${x.done && html`<small>${shortDay(dayOf(x.done))}</small>`}
            </button>
          </li>`
        )}
      </ul>`}

      <${Curve} g=${g} />

      ${g.kind === 'count' &&
      !g.done &&
      dir > 0 &&
      html`
        <h3>Défis reliés</h3>
        ${linked.length > 0
          ? html`<ul class="plain">${linked.map((q) => html`<li key=${q.id}><button type="button" class="link" onClick=${() => openSheet('quest', { id: q.id })}>${q.title}</button> <small>+${nf(q.amt)} ${g.unit}</small></li>`)}</ul>`
          : html`<p class="hint">Relie un défi pour que chaque réussite fasse avancer cet objectif tout seul.</p>`}
        <button type="button" class="btn" onClick=${() => openSheet('form', { cad: 'week', preset: { goal: g.id, stat: g.stat, amt: g.step } })}>
          <${Icon} name="link" /> Créer un défi relié
        </button>
      `}
    <//>
  `;
}

function PaceText({ g, pace }) {
  if (pace.state === 'late') return html`<p class="stakes risk">L’échéance du ${midDay(g.due)} est passée. Tu peux la repousser avec Modifier.</p>`;
  const need = pace.need && Math.ceil(pace.need.amount * 10) / 10;
  const todo = pace.need ? ` Il faut ${need >= 10 ? nf(Math.ceil(need)) : nf(need)} ${g.unit} par ${pace.need.per} pour y arriver.` : '';
  return html`<p class=${`stakes ${pace.state === 'ok' ? 'ok' : 'risk'}`}>
    ${pace.state === 'ok' ? 'Tu es dans les temps' : `En retard : tu devrais être à ${percent(pace.ideal)}`}, échéance le ${fullDay(g.due)}.${todo}
  </p>`;
}

/** Courbe de progression : une seule série, le titre dit ce qu'elle montre. */
function Curve({ g }) {
  const pts = g.hist;
  if (pts.length < 3) return null;
  const W = 320;
  const H = 96;
  const pad = { l: 4, r: 46, t: 12, b: 20 };
  const span = Math.max(1, daysBetween(pts[0][0], pts[pts.length - 1][0]));
  const vals = pts.map((p) => p[1]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const x = (d) => pad.l + ((W - pad.l - pad.r) * daysBetween(pts[0][0], d)) / span;
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (hi === lo ? 0.5 : (v - lo) / (hi - lo)));
  const line = pts.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const [ld, lv] = pts[pts.length - 1];
  return html`
    <h3>Progression</h3>
    <svg class="curve" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${`De ${nf(vals[0])} à ${nf(lv)} ${g.unit}`}>
      <path class="grid" d=${`M${pad.l} ${H - pad.b}H${W - pad.r}`} />
      <path class="area" d=${`${line}V${H - pad.b}H${x(pts[0][0])}Z`} />
      <path class="line" d=${line} />
      <circle cx=${x(ld)} cy=${y(lv)} r="4.5" />
      <text x=${x(ld) + 9} y=${y(lv) + 4}>${nf(lv)}</text>
      <text class="dim" x=${pad.l} y=${H - 5}>${shortDay(pts[0][0])}</text>
      <text class="dim" x=${x(ld)} y=${H - 5} text-anchor="end">${shortDay(ld)}</text>
    </svg>
  `;
}

/* ------------------------------------------------------------ formulaire */

const str = (n) => String(n ?? '').replace('.', ',');

export function GoalForm({ id, preset, s, today }) {
  const old = id && s.goals.find((g) => g.id === id);
  const list = useRef(null);
  const [d, setD] = useState(() => {
    const from = { title: '', kind: 'count', stat: 'dis', diff: 2, from: 0, target: '', unit: '', step: 1, due: '', why: '', ...preset, ...old };
    const steps = (from.steps || []).map((x) => (typeof x === 'string' ? { title: x } : { id: x.id, title: x.title }));
    return { ...from, from: str(from.from), target: str(from.target), step: str(from.step), due: from.due || '', steps: steps.length ? steps : [{ title: '' }, { title: '' }] };
  });
  const [err, setErr] = useState({});
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const setStep = (i, title) => set({ steps: d.steps.map((x, j) => (j === i ? { ...x, title } : x)) });
  const addStep = () => {
    set({ steps: [...d.steps, { title: '' }] });
    setTimeout(() => list.current?.querySelector('li:last-child input')?.focus());
  };

  const submit = (e) => {
    e.preventDefault();
    const data = { ...d, from: toNumber(d.from || '0'), target: toNumber(d.target), step: toNumber(d.step), steps: d.steps.filter((x) => x.title.trim()), why: d.why.trim(), unit: d.unit.trim() };
    const bad = {};
    if (!d.title.trim()) bad.title = 'Donne un nom à cet objectif.';
    if (d.kind === 'count') {
      if (Number.isNaN(data.from)) bad.from = 'Indique un nombre.';
      if (Number.isNaN(data.target)) bad.target = 'Indique un nombre.';
      else if (data.target === data.from) bad.target = 'L’arrivée doit être différente du départ.';
      if (!(data.step > 0)) bad.step = 'Plus grand que 0.';
    } else if (!data.steps.length) bad.steps = 'Ajoute au moins une étape.';
    setErr(bad);
    if (Object.keys(bad).length) {
      document.getElementById(`g-${Object.keys(bad)[0]}`)?.focus();
      return;
    }
    if (old) {
      present(act((x, t) => E.editGoal(x, old.id, data, t)));
      openSheet('goal', { id: old.id });
      toast({ icon: 'check', text: 'Objectif modifié.' });
    } else {
      act((x, t) => void E.addGoal(x, data, t));
      play('notice');
      closeSheet();
      toast({ icon: 'goals', title: 'Un nouveau donjon s’ouvre', text: data.title.trim() });
    }
  };

  return html`
    <${Sheet}
      solid
      title=${old ? 'Modifier l’objectif' : 'Nouvel objectif'}
      foot=${html`
        <p class="reward"><span class="xp">+${GOAL_XP[d.diff]} XP au total</span> <${Stat} id=${d.stat} /></p>
        <button type="submit" form="goal-form" class="btn main">${old ? 'Enregistrer' : 'Créer l’objectif'}</button>
      `}
    >
      <form id="goal-form" onSubmit=${submit} novalidate>
        <${Field} label="Quel objectif ?" id="g-title" error=${err.title}>
          <input id="g-title" type="text" maxlength="80" autocomplete="off" placeholder="Partir en voyage au Japon" value=${d.title} aria-invalid=${!!err.title} onInput=${(e) => set({ title: e.currentTarget.value })} />
        <//>
        ${!old &&
        html`<${Field} label="Comment le mesurer ?">
          <${Seg}
            label="Type d’objectif"
            value=${d.kind}
            onChange=${(kind) => set({ kind })}
            options=${[
              { id: 'count', label: 'Un chiffre' },
              { id: 'steps', label: 'Des étapes' },
            ]}
          />
        <//>`}
        ${d.kind === 'count' &&
        html`
          <div class="cols">
            <${Field} label="Départ" id="g-from" error=${err.from}>
              <input id="g-from" type="text" inputmode="decimal" value=${d.from} aria-invalid=${!!err.from} onInput=${(e) => set({ from: e.currentTarget.value })} />
            <//>
            <${Field} label="Arrivée" id="g-target" error=${err.target}>
              <input id="g-target" type="text" inputmode="decimal" placeholder="1000" value=${d.target} aria-invalid=${!!err.target} onInput=${(e) => set({ target: e.currentTarget.value })} />
            <//>
            <${Field} label="Unité" id="g-unit">
              <input id="g-unit" type="text" maxlength="14" placeholder="€" autocomplete="off" value=${d.unit} onInput=${(e) => set({ unit: e.currentTarget.value })} />
            <//>
            <${Field} label="Bouton +" id="g-step" error=${err.step}>
              <input id="g-step" type="text" inputmode="decimal" value=${d.step} aria-invalid=${!!err.step} onInput=${(e) => set({ step: e.currentTarget.value })} />
            <//>
          </div>
          <p class="hint">Ça marche aussi à la baisse : de 10 à 0, par exemple.</p>
        `}
        ${d.kind === 'steps' &&
        html`<${Field} label="Étapes" error=${err.steps}>
          <ul class="step-edit" ref=${list}>
            ${d.steps.map(
              (x, i) => html`<li key=${i}>
                <input
                  id=${i ? `g-step-${i}` : 'g-steps'}
                  type="text"
                  maxlength="80"
                  autocomplete="off"
                  aria-label=${`Étape ${i + 1}`}
                  placeholder=${`Étape ${i + 1}`}
                  value=${x.title}
                  onInput=${(e) => setStep(i, e.currentTarget.value)}
                  onKeyDown=${(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    addStep();
                  }}
                />
                <button type="button" class="icon-btn" aria-label=${`Retirer l’étape ${i + 1}`} disabled=${d.steps.length === 1} onClick=${() => set({ steps: d.steps.filter((_, j) => j !== i) })}>
                  <${Icon} name="close" size=${16} />
                </button>
              </li>`
            )}
          </ul>
          <button type="button" class="link" onClick=${addStep}>Ajouter une étape</button>
        <//>`}
        <${Field} label="Échéance (facultatif)" id="g-due">
          <input id="g-due" type="date" min=${addDays(today, 1)} value=${d.due} onInput=${(e) => set({ due: e.currentTarget.value })} />
        <//>
        <${Field} label="Difficulté">
          <${Seg}
            label="Difficulté"
            value=${d.diff}
            onChange=${(diff) => set({ diff })}
            options=${Object.entries(DIFFS).map(([k, name]) => ({ id: Number(k), label: name, sub: `${nf(GOAL_XP[k])} XP` }))}
          />
        <//>
        <${Field} label="Quelle stat entraîne-t-il ?">
          <${StatPicker} value=${d.stat} onChange=${(stat) => set({ stat })} />
        <//>
        <${Field} label="Pourquoi c’est important pour toi ? (facultatif)" id="g-why" hint="Tu le reliras les jours où la motivation manque.">
          <textarea id="g-why" rows="2" maxlength="300" value=${d.why} onInput=${(e) => set({ why: e.currentTarget.value })}></textarea>
        <//>
      </form>
    <//>
  `;
}
