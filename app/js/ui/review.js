// Onglet Bilan : ce que disent les chiffres, l'humeur, les mesures, puis l'historique.

import { bossOf } from '../data/bosses.js';
import { campaignOf } from '../data/campaigns.js';
import { achievement } from '../engine/achievements.js';
import { heat, previousTotals, records, spanRange, SPANS, totals, weekdays, xpBars } from '../engine/analytics.js';
import { dayAt, fullDay, longDay, midDay, shortMonth } from '../engine/dates.js';
import { questRate } from '../engine/queries.js';
import { CADENCES, ITEMS, STAT_IDS, STATS } from '../engine/rules.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { Icon } from './icons.js';
import { Empty, Fen, nf, percent, plural, Seg, Stat, useCursor } from './kit.js';
import { Measures } from './measures.js';
import { MoodReview } from './mood.js';
import { openSheet } from './stage.js';
import { focusText } from './timer.js';

export function Review({ s, today }) {
  const [span, setSpan] = useState('7');
  const { from, to } = spanRange(span, today);
  const now = totals(s, from, to, today);
  const past = previousTotals(s, from, to, today);

  return html`
    <h1 class="sr">Bilan</h1>
    <${Seg} label="Période" value=${span} onChange=${setSpan} options=${Object.entries(SPANS).map(([id, v]) => ({ id, label: v.label }))} />

    <${Fen} title="Bilan">
      <dl class="tiles">
        <${Tile} label="XP gagnée" value=${nf(now.xp)} delta=${past && change(now.xp, past.xp)} />
        <${Tile} label="Défis réussis" value=${nf(now.n)} delta=${past && change(now.n, past.n)} />
        <${Tile} label="Réussite des défis du jour" value=${now.rate == null ? '–' : percent(now.rate)} delta=${past?.rate != null && now.rate != null && points(now.rate, past.rate)} />
        <${Tile} label="Journées parfaites" value=${nf(now.perfect)} delta=${past && change(now.perfect, past.perfect, true)} />
      </dl>
      ${past && html`<p class="hint center">Comparé à la période précédente de même durée.</p>`}
      <${XpChart} key=${span} bars=${xpBars(s, span, today)} unit=${SPANS[span].unit} />
      ${Object.keys(s.weeks).length > 0 && html`<div class="btns"><button type="button" class="btn" onClick=${() => openSheet('weeks')}><${Icon} name="calendar" /> Relire mes semaines</button></div>`}
    <//>

    <${MoodReview} s=${s} span=${span} from=${from} to=${to} today=${today} />

    <${Measures} s=${s} today=${today} />

    <${Fen} title="Régularité">
      <${Heat} s=${s} today=${today} />
      <${Weekdays} data=${weekdays(s, from, to, today)} label=${SPANS[span].label} />
    <//>

    <${Fen} title="Ce que tu entraînes">
      <${ByStat} sx=${now.sx} />
      <${Solid} s=${s} />
    <//>

    <${Records} s=${s} today=${today} />
    <${History} s=${s} />
  `;
}

const change = (a, b, raw) => {
  if (a === b) return { text: 'stable', dir: 0 };
  if (raw || !b) return { text: `${a > b ? '+' : '−'}${nf(Math.abs(a - b))}`, dir: Math.sign(a - b) };
  return { text: `${a > b ? '+' : '−'}${Math.round((Math.abs(a - b) / b) * 100)} %`, dir: Math.sign(a - b) };
};
const points = (a, b) => {
  const d = Math.round((a - b) * 100);
  return d ? { text: `${d > 0 ? '+' : '−'}${Math.abs(d)} pt${Math.abs(d) > 1 ? 's' : ''}`, dir: Math.sign(d) } : { text: 'stable', dir: 0 };
};

const Tile = ({ label, value, delta }) => html`
  <div>
    <dt>${label}</dt>
    <dd>${value}${delta && html`<small class=${delta.dir > 0 ? 'up' : delta.dir < 0 ? 'down' : ''}>${delta.text}</small>`}</dd>
  </div>
`;

/* ----------------------------------------------------------- XP par jour */

/** Deux ou trois graduations rondes, et une échelle juste au-dessus de la plus haute barre. */
function scale(max) {
  const top = Math.max(20, max) * 1.06;
  const mag = 10 ** Math.floor(Math.log10(top / 3));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= top / 3.5);
  return { top, ticks: Array.from({ length: Math.floor(top / step) }, (_, i) => (i + 1) * step) };
}

function XpChart({ bars, unit }) {
  const { top, ticks } = scale(Math.max(...bars.map((x) => x.xp)));
  const W = 340;
  const H = 150;
  const pad = { l: 34, r: 14, t: 8, b: 20 };
  const { sel, slot, on } = useCursor(bars.length, W, pad);
  const b = bars[sel];
  const w = Math.min(22, Math.max(4, slot - (slot > 14 ? 6 : 2)));
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / top);
  const base = H - pad.b;
  const every = Math.ceil(bars.length / 7);
  // barre : coins arrondis en haut, posée sur la ligne de base
  const bar = (x, v) => {
    const h = base - y(v);
    const r = Math.min(3, w / 2, h);
    return `M${x} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${base}Z`;
  };
  return html`
    <figure class="chart">
      <figcaption>
        <span>XP par ${{ day: 'jour', week: 'semaine', month: 'mois' }[unit]}</span>
        <output aria-live="polite"><b>${nf(b.xp)} XP</b> ${b.long}, ${plural(b.n, 'défi réussi', 'défis réussis')}</output>
      </figcaption>
      <svg viewBox=${`0 0 ${W} ${H}`} role="img" aria-label="XP gagnée. Flèches gauche et droite pour parcourir." ...${on}>
        ${ticks.map((t) => html`<g key=${t}><path class="grid" d=${`M${pad.l} ${y(t)}H${W - pad.r}`} /><text class="dim num" x=${pad.l - 6} y=${y(t) + 4} text-anchor="end">${nf(t)}</text></g>`)}
        <path class="axis" d=${`M${pad.l} ${base}H${W - pad.r}`} />
        ${bars.map((x, i) => html`<path key=${x.key} class=${`bar-x ${i === sel ? 'on' : ''}`} d=${x.xp ? bar(pad.l + i * slot + (slot - w) / 2, x.xp) : ''} />`)}
        ${bars.map((x, i) => (bars.length - 1 - i) % every === 0 && html`<text key=${x.key} class="dim" x=${pad.l + i * slot + slot / 2} y=${H - 5} text-anchor="middle">${x.short}</text>`)}
      </svg>
      <details class="table">
        <summary>Voir les chiffres</summary>
        <table>
          <thead><tr><th scope="col">Période</th><th scope="col">XP</th><th scope="col">Défis</th></tr></thead>
          <tbody>${[...bars].reverse().map((x) => html`<tr key=${x.key}><th scope="row">${x.long}</th><td>${nf(x.xp)}</td><td>${nf(x.n)}</td></tr>`)}</tbody>
        </table>
      </details>
    </figure>
  `;
}

/* ------------------------------------------------------------ régularité */

function Heat({ s, today }) {
  const cols = heat(s, today, 17);
  const all = cols.flatMap((c) => c.cells);
  const [day, setDay] = useState(today);
  const c = all.find((x) => x.day === day) || all.find((x) => x.now);
  const label = c.due ? `${c.done} sur ${plural(c.due, 'défi du jour', 'défis du jour')}` : c.n ? plural(c.n, 'défi réussi', 'défis réussis') : 'aucun défi';
  return html`
    <figure class="chart">
      <figcaption><span>17 dernières semaines</span><output aria-live="polite"><b>${label}</b> ${longDay(c.day)}</output></figcaption>
      <div class="heat">
        <div class="heat-d" aria-hidden="true"><span>L</span><span></span><span>M</span><span></span><span>V</span><span></span><span>D</span></div>
        ${cols.map((w, i) => {
          const first = i === 0 || shortMonth(w.start) !== shortMonth(cols[i - 1].start);
          return html`<div key=${w.start} class="heat-w">
            <small>${first && i < cols.length - 1 ? shortMonth(w.start) : ''}</small>
            ${w.cells.map(
              (x) => html`<button
                type="button"
                key=${x.day}
                tabindex="-1"
                class=${`l${x.lvl} ${x.off ? 'off' : ''} ${x.day === c.day ? 'sel' : ''}`}
                disabled=${x.off}
                aria-label=${longDay(x.day)}
                onClick=${() => setDay(x.day)}
              ></button>`
            )}
          </div>`;
        })}
      </div>
      <p class="heat-k" aria-hidden="true">rien <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> journée parfaite</p>
    </figure>
  `;
}

function Weekdays({ data, label }) {
  if (data.every((d) => d.rate == null)) return null;
  const names = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  return html`
    <h3>Réussite selon le jour, sur ${label}</h3>
    <ul class="week">
      ${data.map(
        (d, i) => html`<li key=${i}>
          <b>${d.rate == null ? '–' : percent(d.rate)}</b>
          <i style=${`--v:${d.rate ?? 0}`}></i>
          <span>${names[i]}</span>
        </li>`
      )}
    </ul>
  `;
}

/* ------------------------------------------------- stats et défis solides */

function ByStat({ sx }) {
  const list = STAT_IDS.map((id) => ({ id, xp: sx[id] })).sort((a, b) => b.xp - a.xp);
  const max = Math.max(1, list[0].xp);
  if (!list[0].xp) return html`<${Empty}><p>Réussis un premier défi pour voir quelles stats tu entraînes.</p><//>`;
  return html`
    <ul class="ranks" aria-label="XP d’entraînement par stat">
      ${list.map((x) => html`<li key=${x.id}><${Stat} id=${x.id} long /><i style=${`--v:${x.xp / max}`}></i><b>${nf(x.xp)} XP</b></li>`)}
    </ul>
    ${list[7].xp === 0 && html`<p class="hint">Rien en ${STATS[list[7].id].name} sur cette période. La bibliothèque a des idées pour ça.</p>`}
  `;
}

function Solid({ s }) {
  const list = s.quests
    .filter((q) => !q.off)
    .map((q) => ({ q, rate: questRate(s, q) }))
    .filter((x) => x.rate != null)
    .sort((a, b) => a.rate - b.rate);
  if (!list.length) return null;
  const weak = list[0].rate < 0.5 ? list[0].q : null;
  return html`
    <h3>Taux de réussite de tes défis</h3>
    <ul class="ranks wide">
      ${list.slice(0, 8).map(
        ({ q, rate }) => html`<li key=${q.id}><button type="button" class="link" onClick=${() => openSheet('quest', { id: q.id })}>${q.title}</button><i style=${`--v:${rate}`}></i><b>${percent(rate)}</b></li>`
      )}
    </ul>
    ${weak && html`<p class="hint">« ${weak.title} » te résiste. Baisse la cible ou change de rythme : un petit défi tenu vaut mieux qu’un grand raté.</p>`}
  `;
}

/* --------------------------------------------------- records, historique */

function Records({ s, today }) {
  const r = records(s, today);
  return html`
    <${Fen} title="Records">
      <dl class="records">
        <div><dt>Plus longue série</dt><dd>${plural(r.streak, 'jour')}</dd></div>
        <div><dt>Meilleure journée</dt><dd>${r.day ? `${nf(r.day.xp)} XP` : '–'}${r.day && html`<small>${midDay(r.day.key)}</small>`}</dd></div>
        <div><dt>Défis réussis en tout</dt><dd>${nf(r.done)}</dd></div>
        <div><dt>Journées parfaites</dt><dd>${nf(r.perfect)}</dd></div>
        <div><dt>Objectifs terminés</dt><dd>${nf(r.goals)}</dd></div>
        <div><dt>Boss vaincus</dt><dd>${nf(r.boss)}${s.hunts.length > 0 && html`<small>sur ${nf(s.hunts.length)}</small>`}</dd></div>
        <div><dt>Temps au chrono</dt><dd>${focusText(r.focus)}</dd></div>
        <div><dt>Jours actifs</dt><dd>${nf(r.active)} sur ${nf(r.since)}<small>depuis le ${fullDay(s.created)}</small></dd></div>
      </dl>
    <//>
  `;
}

const LINES = {
  quest: (l) => [l.title, `+${l.xp} XP`],
  bonus: (l) => [`Quête surprise : ${l.title}`, `+${l.xp} XP`],
  level: (l) => [`Niveau ${l.n} atteint`],
  ach: (l) => [`Succès : ${achievement(l.id)?.name || ''}`],
  goal: (l) => [`Objectif terminé : ${l.title}`],
  miss: (l) => [l.n > 1 ? `${l.n} défis ${CADENCES[l.cad].adj}s ratés` : `1 défi ${CADENCES[l.cad].adj} raté`, l.hp ? `−${l.hp} PV` : ''],
  shield: () => ['Le bouclier a protégé ta série'],
  mood: (l) => ['Journal d’humeur complété', `+${l.xp} XP`],
  chest: (l) => [`Coffre du jour${l.item ? ` : ${ITEMS[l.item].name}` : ''}`, `+${l.gold} or`],
  up: (l) => [`Rattrapage accompli : ${l.title}`],
  item: (l) => [`Acheté : ${ITEMS[l.id].name}`, `−${l.gold} or`],
  use: (l) => [`Utilisé : ${ITEMS[l.id].name}`],
  buy: (l) => [`Récompense : ${l.title}`, `−${l.gold} or`],
  boss: (l) => [`${bossOf(l.id)?.name} : vaincu`, `+${l.xp} XP`],
  flee: (l) => [`${bossOf(l.id)?.name} : échappé`],
  quit: (l) => [`Malédiction brisée : ${l.title}`],
  fall: (l) => [`Écart : ${l.title}, après ${plural(l.n, 'jour')}`],
  timer: (l) => [`Chrono : ${l.title}`, l.n ? `${l.n} min` : `${l.s} s`],
  'camp-go': (l) => [`Campagne commencée : ${campaignOf(l.id)?.title}`],
  stage: (l) => [`Étape franchie : ${campaignOf(l.id)?.stages[l.n - 1]?.name}`, `+${l.xp} XP`],
  camp: (l) => [`Campagne terminée : ${campaignOf(l.id)?.title}`, `+${l.xp} XP`],
};

function History({ s }) {
  const [max, setMax] = useState(20);
  // Rangé par jour concerné : un oubli corrigé aujourd'hui s'écrit à sa vraie date.
  const byDay = new Map();
  for (const l of s.log) {
    const d = l.d || dayAt(l.t, s.set.dayStart);
    byDay.set(d, [...(byDay.get(d) || []), l]);
  }
  let room = max;
  const days = [];
  for (const d of [...byDay.keys()].sort().reverse()) {
    if (room <= 0) break;
    const list = byDay.get(d).slice(0, room);
    room -= list.length;
    days.push({ d, list });
  }
  return html`
    <${Fen} title="Historique">
      ${!days.length && html`<${Empty}><p>Tes exploits s’écriront ici.</p><//>`}
      ${days.map(
        ({ d, list }, i) => html`<div key=${d + i} class="log">
          <h3>${longDay(d)}</h3>
          <ul>
            ${list.map((l, j) => {
              const [text, right] = LINES[l.k]?.(l) || [''];
              return html`<li key=${j} class=${`k-${l.k}`}><span>${text}</span>${right && html`<b>${right}</b>`}</li>`;
            })}
          </ul>
        </div>`
      )}
      ${s.log.length > max && html`<div class="btns"><button type="button" class="btn" onClick=${() => setMax(max + 40)}>Voir plus</button></div>`}
    <//>
  `;
}
