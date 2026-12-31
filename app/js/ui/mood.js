// Journal d'humeur : privé, il ne sort jamais du téléphone. Note du jour, courbe, et ce qui te fait du bien.

import { moodAverage, moodPoints, SPANS } from '../engine/analytics.js';
import { addDays, daysBetween, longDay, midDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { insights, MIN_DAYS } from '../engine/insights.js';
import { MOOD_XP, MOODS, passives } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useEffect, useRef, useState } from '../lib/preact.js';
import { act, getState } from '../store.js';
import { Icon } from './icons.js';
import { Bar, Empty, Fen, Field, plural, Sheet, Stat, useCursor } from './kit.js';
import { DayMeasures, saveDay } from './measures.js';
import { closeSheet, openSheet, present, toast } from './stage.js';

const one = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* -------------------------------------------------------------- visages */

const EYES = 'M9 9.300v1.800 M15 9.300v1.800';
const FACES = {
  1: 'M7.700 11l2.700-1.300 M16.300 11l-2.700-1.300 M8.200 17q3.800-3.800 7.600 0',
  2: `${EYES} M8.400 16.400q3.600-2.200 7.200 0`,
  3: `${EYES} M8.400 15.600h7.200`,
  4: `${EYES} M8.400 14.400q3.600 3 7.200 0`,
  5: 'M7.500 11q1.500-2 3 0 M13.500 11q1.500-2 3 0 M7.600 13.800h8.800q-1.200 4.200-4.400 4.200t-4.400-4.200z',
};

export const Face = ({ v, size = 24, label, ...at }) => html`
  <svg class="face" data-mood=${v} width=${size} height=${size} viewBox="0 0 24 24" ...${at} role=${label ? 'img' : undefined} aria-label=${label} aria-hidden=${label ? undefined : 'true'}>
    <path class="f-out" d="M12 1.800l8.900 5.100v10.200L12 22.200l-8.900-5.100V6.900z" />
    <path d=${FACES[v]} />
  </svg>
`;

export const MoodPick = ({ value, onPick, label }) => html`
  <div class="moods" role="group" aria-label=${label}>
    ${Object.entries(MOODS).map(
      ([k, name]) => html`
        <button type="button" key=${k} aria-pressed=${Number(k) === value} onClick=${(e) => onPick(Number(k), e.currentTarget)}>
          <${Face} v=${k} size=${38} /><span>${name}</span>
        </button>
      `
    )}
  </div>
`;

/** Enregistre l'humeur d'un jour dès qu'un visage est touché. */
export const noteMood = (day) => (v, el) => present(act((d, t) => E.setMood(d, { v }, { ...t, day })), el);

/* --------------------------------------------------- dans l'onglet Quêtes */

export function MoodCard({ s, today }) {
  const m = s.mood[today];
  const yesterday = addDays(today, -1);
  const pick = (v, el) => {
    noteMood(today)(v, el);
    openSheet('mood', { day: today });
  };
  return html`
    <${Fen} title="Humeur du jour">
      ${m
        ? html`<button type="button" class="mood-done" onClick=${() => openSheet('mood', { day: today })}>
            <${Face} v=${m.v} size=${46} />
            <span><b>${MOODS[m.v]}</b><small>Touche pour relire ou compléter</small></span>
            <${Icon} name="edit" />
          </button>`
        : html`<p class="center">Comment te sens-tu aujourd’hui ?</p>
            <${MoodPick} label="Ton humeur aujourd’hui" onPick=${pick} />`}
      ${yesterday >= s.created &&
      !s.mood[yesterday] &&
      html`<p class="center"><button type="button" class="link dim" onClick=${() => openSheet('mood', { day: yesterday })}>Noter aussi hier</button></p>`}
    <//>
  `;
}

/* ---------------------------------------------------- noter une journée */

const sameList = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export function MoodSheet({ day, s, today }) {
  const old = s.mood[day];
  const [v, setV] = useState(old?.v || null);
  const [tags, setTags] = useState(old?.tags || []);
  const [note, setNote] = useState(old?.note || '');
  const [values, setValues] = useState({});
  const [extra, setExtra] = useState('');
  const [sorting, setSorting] = useState(false);
  const live = useRef(null);
  live.current = { v, tags, note, values };

  const save = () => {
    const { values: typed, ...x } = live.current;
    saveDay(day, typed);
    const now = getState().mood[day];
    if (!x.v || (now && now.v === x.v && now.note === x.note && sameList(now.tags, x.tags))) return;
    present(act((d, t) => E.setMood(d, x, { ...t, day })));
  };
  // Fermer, revenir en arrière ou changer d'appli garde toujours ce qui est écrit.
  const close = () => {
    save();
    closeSheet();
  };
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);

  const flip = (tag) => () => {
    if (sorting) {
      act((d) => E.removeTag(d, tag));
      setTags(tags.filter((x) => x !== tag));
    } else setTags(tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag]);
  };
  const add = (e) => {
    e.preventDefault();
    const tag = extra.trim();
    if (!tag) return;
    act((d) => E.addTag(d, tag));
    const real = getState().tags.find((x) => x.toLowerCase() === tag.toLowerCase());
    if (!tags.includes(real)) setTags([...tags, real]);
    setExtra('');
  };
  const remove = () => {
    const kept = getState().mood[day];
    act((d) => E.removeMood(d, day));
    closeSheet();
    toast({ icon: 'trash', text: 'Journée effacée du journal.', action: { label: 'Annuler', run: () => act((d, t) => void E.setMood(d, kept, { ...t, day })) } });
  };

  const list = [...s.tags, ...tags.filter((x) => !s.tags.includes(x))];
  const when = day === today ? 'aujourd’hui' : day === addDays(today, -1) ? 'hier' : longDay(day);

  return html`
    <${Sheet}
      solid
      onClose=${close}
      title=${`Ton humeur ${when}`}
      foot=${html`
        ${!old && html`<p class="reward"><span class="xp">+${MOOD_XP + passives(s).mood} XP</span> <${Stat} id="sag" /></p>`}
        <button type="button" class="btn main" disabled=${!v} onClick=${close}>${v ? 'Enregistrer' : 'Choisis un visage'}</button>
        ${old && html`<button type="button" class="btn red only" aria-label="Effacer cette journée" title="Effacer" onClick=${remove}><${Icon} name="trash" /></button>`}
      `}
    >
      <${MoodPick} value=${v} label="Ton humeur" onPick=${(k) => {
        play('tap');
        setV(k);
      }} />
      <${Field} label="Qu’est-ce qui a compté ?" hint=${sorting ? 'Touche une étiquette pour la retirer de la liste.' : ''}>
        <div class="chips">
          ${list.map(
            (tag) => html`<button type="button" key=${tag} class=${sorting ? 'cut' : ''} aria-pressed=${tags.includes(tag)} aria-label=${sorting ? `Retirer « ${tag} »` : undefined} onClick=${flip(tag)}>
              ${tag}${sorting && html`<${Icon} name="close" size=${14} />`}
            </button>`
          )}
          <button type="button" class="tool" onClick=${() => setSorting(!sorting)}>
            <${Icon} name=${sorting ? 'check' : 'edit'} size=${15} /> ${sorting ? 'Terminé' : 'Autre'}
          </button>
        </div>
      <//>
      ${sorting &&
      html`<form class="inline tight" onSubmit=${add}>
        <input id="m-tag" type="text" maxlength="24" autocomplete="off" aria-label="Nouvelle étiquette" placeholder="Nouvelle étiquette" value=${extra} onInput=${(e) => setExtra(e.currentTarget.value)} />
        <button type="submit" class="btn" disabled=${!extra.trim()}>Ajouter</button>
      </form>`}
      <${DayMeasures} s=${s} day=${day} values=${values} onChange=${setValues} />
      <${Field} label="Quelques mots, si tu veux" id="m-note" hint="Ton journal reste sur ce téléphone. Rien n’est envoyé.">
        <textarea id="m-note" rows="4" maxlength="2000" value=${note} onInput=${(e) => setNote(e.currentTarget.value)}></textarea>
      <//>
    <//>
  `;
}

/* ----------------------------------------------------- dans l'onglet Bilan */

export function MoodReview({ s, span, from, to, today }) {
  const days = Object.keys(s.mood).sort().reverse();
  if (!days.length) {
    return html`<${Fen} title="Humeur">
      <${Empty}><p>Note ton humeur chaque jour dans l’onglet Quêtes. Au bout de ${MIN_DAYS} jours, le Système compare tes journées et te montre ce qui te fait du bien.</p><//>
    <//>`;
  }
  const now = moodAverage(s, from, to);
  const len = daysBetween(from, to) + 1;
  const past = moodAverage(s, addDays(from, -len), addDays(from, -1));
  const gap = now.n >= 3 && past.n >= 3 ? Math.round((now.avg - past.avg) * 10) / 10 : null;
  const told = days.filter((d) => s.mood[d].note || s.mood[d].tags.length);

  return html`
    <${Fen} title="Humeur">
      <p class="mood-avg">
        ${now.n
          ? html`<${Face} v=${Math.round(now.avg)} size=${46} /><span><b>${one(now.avg)}</b> sur 5<small>${plural(now.n, 'jour noté', 'jours notés')} sur ${SPANS[span].label}${gap ? `, ${gap > 0 ? '+' : '−'}${one(Math.abs(gap))} par rapport à avant` : ''}</small></span>`
          : html`<span>Rien de noté sur ${SPANS[span].label}.</span>`}
      </p>
      ${now.n > 0 && html`<${MoodChart} key=${span} points=${moodPoints(s, span, today)} unit=${SPANS[span].unit} />`}
      <${Why} i=${insights(s, today)} />
      ${told.length > 0 &&
      html`<h3>Tes dernières notes</h3>
        <ul class="notes">${told.slice(0, 3).map((d) => html`<${Note} key=${d} day=${d} m=${s.mood[d]} />`)}</ul>
        <div class="btns"><button type="button" class="btn" onClick=${() => openSheet('mood-list')}><${Icon} name="book" /> Relire tout mon journal</button></div>`}
    <//>
  `;
}

function Why({ i }) {
  if (i.need) {
    return html`
      <h3>Ce qui te fait du bien</h3>
      <span class="q-count"><${Bar} v=${i.days / MIN_DAYS} label="Jours notés" /><span>${i.days} / ${MIN_DAYS}</span></span>
      <p class="hint">Encore ${plural(i.need, 'jour noté', 'jours notés')} et le Système pourra comparer tes journées.</p>
    `;
  }
  if (!i.good.length && !i.bad.length) {
    return html`<h3>Ce qui te fait du bien</h3>
      <p class="hint">Rien ne ressort nettement pour l’instant, sur ${i.days} jours. Continue de noter, surtout les journées ordinaires : ce sont elles qui permettent de comparer.</p>`;
  }
  return html`
    ${i.good.length > 0 && html`<h3>Ce qui te fait du bien</h3><ul class="whys">${i.good.map((f) => html`<${Reason} key=${f.label} f=${f} />`)}</ul>`}
    ${i.bad.length > 0 && html`<h3>Ce qui va avec tes jours sans</h3><ul class="whys">${i.bad.map((f) => html`<${Reason} key=${f.label} f=${f} />`)}</ul>`}
    <p class="why-k" aria-hidden="true"><i class="a"></i> jours avec <i class="b"></i> jours sans</p>
    <p class="hint">Humeur moyenne comparée sur ${i.days} jours. Ça montre ce qui va ensemble, pas forcément la cause.</p>
  `;
}

const spot = (v) => `${((v - 1) / 4) * 100}%`;

const Reason = ({ f }) => html`
  <li>
    <p><b>${f.label}</b>${f.kind === 'quest' && html`<small>${f.later ? 'le lendemain' : 'le jour même'}</small>`}</p>
    <div class="dumb" aria-hidden="true">
      <${Face} v=${1} size=${16} />
      <div><i class="line" style=${`left:${spot(Math.min(f.a, f.b))};right:calc(100% - ${spot(Math.max(f.a, f.b))})`}></i><i class="b" style=${`left:${spot(f.b)}`}></i><i class="a" style=${`left:${spot(f.a)}`}></i></div>
      <${Face} v=${5} size=${16} />
    </div>
    <small>${one(f.a)} en moyenne avec (${plural(f.yes, 'jour')}), ${one(f.b)} sans (${plural(f.no, 'jour')})</small>
  </li>
`;

/* ------------------------------------------------------------- la courbe */

function MoodChart({ points, unit }) {
  const W = 340;
  const H = 158;
  const pad = { l: 34, r: 14, t: 12, b: 22 };
  const { sel, slot, on } = useCursor(points.length, W, pad);
  const x = (i) => pad.l + slot * (i + 0.5);
  const y = (v) => pad.t + ((H - pad.t - pad.b) * (5 - v)) / 4;
  const p = points[sel];
  const every = Math.ceil(points.length / 7);
  const r = points.length > 14 ? 3 : 4.5;
  let line = '';
  points.forEach((q, i) => {
    if (q.v != null) line += `${i && points[i - 1].v != null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.v).toFixed(1)}`;
  });
  const value = p.v == null ? 'pas noté' : unit === 'day' ? MOODS[p.v] : `${one(p.v)} sur 5`;
  return html`
    <figure class="chart">
      <figcaption>
        <span>${{ day: 'Jour par jour', week: 'Moyenne par semaine', month: 'Moyenne par mois' }[unit]}</span>
        <output aria-live="polite"><b>${value}</b> ${p.long}${unit !== 'day' && p.n ? `, ${plural(p.n, 'jour noté', 'jours notés')}` : ''}</output>
      </figcaption>
      <svg viewBox=${`0 0 ${W} ${H}`} role="img" aria-label="Courbe d’humeur. Flèches gauche et droite pour parcourir." ...${on}>
        ${[1, 2, 3, 4, 5].map((v) => html`<g key=${v}><path class="grid" d=${`M${pad.l} ${y(v)}H${W - pad.r}`} /><${Face} v=${v} size=${17} x="8" y=${y(v) - 8.5} /></g>`)}
        <path class="cursor" d=${`M${x(sel)} ${pad.t - 4}V${H - pad.b + 2}`} />
        <path class="mood-line" d=${line} />
        ${points.map((q, i) => q.v != null && html`<circle key=${q.key} class=${i === sel ? 'on' : ''} cx=${x(i)} cy=${y(q.v)} r=${i === sel ? r + 1.5 : r} />`)}
        ${points.map((q, i) => (points.length - 1 - i) % every === 0 && html`<text key=${q.key} class="dim" x=${x(i)} y=${H - 4} text-anchor="middle">${q.short}</text>`)}
      </svg>
    </figure>
  `;
}

/* --------------------------------------------------------- relire le journal */

const Note = ({ day, m }) => html`
  <li>
    <button type="button" onClick=${() => openSheet('mood', { day })}>
      <${Face} v=${m.v} size=${30} label=${MOODS[m.v]} />
      <span>
        <b>${longDay(day)}</b>
        ${m.tags.length > 0 && html`<small>${m.tags.join(', ')}</small>`}
        ${m.note && html`<span class="words">${m.note}</span>`}
      </span>
    </button>
  </li>
`;

export function MoodListSheet({ s }) {
  const [max, setMax] = useState(30);
  const days = Object.keys(s.mood).sort().reverse();
  return html`
    <${Sheet} title="Mon journal">
      <p class="hint">${plural(days.length, 'journée notée', 'journées notées')} depuis le ${midDay(days[days.length - 1] || s.created)}. Touche une journée pour la modifier.</p>
      <ul class="notes full">${days.slice(0, max).map((d) => html`<${Note} key=${d} day=${d} m=${s.mood[d]} />`)}</ul>
      ${days.length > max && html`<div class="btns"><button type="button" class="btn" onClick=${() => setMax(max + 60)}>Voir plus</button></div>`}
    <//>
  `;
}
