// Onglet Statut : la fiche de personnage, son sceau, ses points à répartir, ses succès.

import { ACHIEVEMENTS, context, titleOf } from '../engine/achievements.js';
import * as E from '../engine/engine.js';
import { pointsLeft, pointsSpent } from '../engine/queries.js';
import { BASE_STAT, CLASS_LEVEL, classOf, levelNeed, levelOf, levelTotal, maxHp, nextRank, passives, PERKS, rankOf, RANKS, STAT_IDS, statInfo, STATS, statValue } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { act } from '../store.js';
import { Gear } from './boss.js';
import { Icon } from './icons.js';
import { Bar, Fen, nf, plural, Sheet, Stat } from './kit.js';
import { closeSheet, openSheet } from './stage.js';

/* ----------------------------------------------------------- insigne, sceau */

export const Badge = ({ rank, size = 44 }) => html`
  <svg class="badge" data-rank=${rank} width=${size} height=${size} viewBox="0 0 48 48" role="img" aria-label=${`Rang ${rank}`}>
    <path class="b-out" d="M24 2 43 13v22L24 46 5 35V13z" />
    <path class="b-in" d="M24 7.500 38.200 15.800v16.400L24 40.500 9.800 32.200V15.800z" />
    <text x="24" y="31.500" text-anchor="middle">${rank}</text>
  </svg>
`;

const C = { x: 160, y: 152 };
const R = 92;
const at = (i, r, n = 8, turn = 0) => {
  const a = (Math.PI * 2 * (i + turn)) / n - Math.PI / 2;
  return [C.x + r * Math.cos(a), C.y + r * Math.sin(a)];
};
const pt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const poly = (r, n = 8, turn = 0) => `M${Array.from({ length: n }, (_, i) => pt(at(i, r, n, turn))).join('L')}Z`;

/** Le sceau : tes 8 stats dessinent la forme, et chaque rang y ajoute un ornement. */
export function Sigil({ s, rank }) {
  const values = STAT_IDS.map((id) => statValue(s, id));
  const max = Math.max(10, Math.ceil(Math.max(...values) / 5) * 5);
  const tier = RANKS.findIndex((r) => r.id === rank);
  const shape = `M${values.map((v, i) => pt(at(i, (R * v) / max))).join('L')}Z`;
  return html`
    <svg class="sigil" data-rank=${rank} viewBox="0 0 320 304" role="img" aria-label=${`Tes stats : ${STAT_IDS.map((id, i) => `${STATS[id].name} ${values[i]}`).join(', ')}`}>
      <g class="s-orn">
        ${tier >= 1 && html`<circle cx=${C.x} cy=${C.y} r=${R + 9} />`}
        ${tier >= 2 && html`<path class="s-fill" d=${Array.from({ length: 8 }, (_, i) => { const [x, y] = at(i, R + 9); return `M${x} ${y - 4}l4 4-4 4-4-4z`; }).join('')} />`}
        ${tier >= 3 && html`<path d=${poly(R + 9, 8, 0.5)} />`}
        ${tier >= 4 && html`<path d=${Array.from({ length: 72 }, (_, i) => `M${pt(at(i, R + 13, 72))}L${pt(at(i, R + (i % 9 ? 16 : 20), 72))}`).join('')} />`}
        ${tier >= 5 && html`<path class="s-fill" d=${Array.from({ length: 8 }, (_, i) => `M${pt(at(i * 9 + 4.5 - 0.7, R + 11, 72))}L${pt(at(i * 9 + 4.5, R + 30, 72))}L${pt(at(i * 9 + 4.5 + 0.7, R + 11, 72))}Z`).join('')} />`}
      </g>
      <path class="s-grid" d=${[0.25, 0.5, 0.75].map((k) => poly(R * k)).join('') + values.map((_, i) => `M${C.x} ${C.y}L${pt(at(i, R))}`).join('')} />
      <path class="s-edge" d=${poly(R)} />
      <path class="s-shape" d=${shape} />
      ${values.map((v, i) => {
        const [x, y] = at(i, (R * v) / max);
        return html`<circle key=${i} class="s-dot" data-dom=${STATS[STAT_IDS[i]].dom} cx=${x} cy=${y} r="4" />`;
      })}
      ${STAT_IDS.map((id, i) => {
        const [x, y] = at(i, R + 38);
        return html`<g key=${id} class="s-label" transform=${`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
          <text class="s-ab" y="-3" text-anchor="middle">${STATS[id].ab}</text>
          <text class="s-v" y="14" text-anchor="middle">${values[i]}</text>
        </g>`;
      })}
    </svg>
  `;
}

/* ---------------------------------------------------------------- l'écran */

export function Status({ s, today }) {
  const lvl = levelOf(s.xp);
  const rank = rankOf(lvl);
  const next = nextRank(lvl);
  const into = s.xp - levelTotal(lvl);
  const hp = maxHp(s);
  const points = pointsLeft(s);
  const cls = classOf(s);
  const title = titleOf(s);
  const c = context(s, today);
  const got = ACHIEVEMENTS.filter((a) => s.ach[a.id]);
  const near = ACHIEVEMENTS.filter((a) => !s.ach[a.id])
    .map((a) => ({ a, p: a.get(c)[0] / a.get(c)[1] }))
    .sort((x, y) => y.p - x.p)
    .slice(0, 3);

  return html`
    <h1 class="sr">Statut</h1>
    <${Fen} title="Statut">
      <div class="sheet-hero">
        <p class="lvl"><b>${lvl}</b><span>Niveau</span></p>
        <dl>
          <div><dt>Nom</dt><dd>${s.name}</dd></div>
          <div><dt>Rang</dt><dd>${rank.id}${next && html`<small>, puis ${next.id} au niveau ${next.from}</small>`}</dd></div>
          <div><dt>Classe</dt><dd>${cls || html`<small>révélée au niveau ${CLASS_LEVEL}</small>`}</dd></div>
          <div><dt>Titre</dt><dd><button type="button" class="link" onClick=${() => openSheet('titles')}>${title || 'choisir'}</button></dd></div>
        </dl>
      </div>
      <div class="vitals">
        <p><span>PV</span><b>${nf(s.hp)} / ${nf(hp)}</b></p>
        <${Bar} v=${s.hp / hp} tone="hp" label="Points de vie" />
        <p><span>XP</span><b>${nf(into)} / ${nf(levelNeed(lvl))}</b></p>
        <${Bar} v=${into / levelNeed(lvl)} label="Expérience" />
      </div>

      <${Sigil} s=${s} rank=${rank.id} />

      ${points > 0 && html`<p class="points"><b>${points}</b> ${points > 1 ? 'points à répartir' : 'point à répartir'}</p>`}
      <ul class="cells">
        ${STAT_IDS.map((id) => {
          const i = statInfo(s, id);
          return html`<li key=${id} data-dom=${STATS[id].dom}>
            <button type="button" class="cell" onClick=${() => openSheet('stat', { id })} aria-label=${`${STATS[id].name} : ${i.value}. Voir le détail`}>
              <span><${Stat} id=${id} long /><b>${i.value}</b></span>
              <${Bar} v=${i.into / i.need} slim label="Vers le prochain point" />
            </button>
            ${points > 0 &&
            html`<button
              type="button"
              class="plus"
              aria-label=${`Ajouter un point en ${STATS[id].name}`}
              onClick=${() => {
                play('tap');
                act((d) => E.spendPoint(d, id));
              }}
            ><${Icon} name="plus" size=${16} /></button>`}
          </li>`;
        })}
      </ul>
      ${pointsSpent(s) > 0 && html`<p class="center"><button type="button" class="link dim" onClick=${() => act((d) => E.resetPoints(d))}>Reprendre mes ${plural(pointsSpent(s), 'point')} pour les répartir autrement</button></p>`}
    <//>

    <${Gear} s=${s} />

    <${Fen} title="Succès">
      <p class="fen-sub"><span>${got.length} sur ${ACHIEVEMENTS.length} débloqués</span></p>
      <${Bar} v=${got.length / ACHIEVEMENTS.length} label="Succès débloqués" tone="gold" />
      <h3>Les plus proches</h3>
      <ul class="rows">${near.map(({ a }) => html`<${Trophy} key=${a.id} a=${a} c=${c} />`)}</ul>
      <div class="btns"><button type="button" class="btn" onClick=${() => openSheet('achievements')}><${Icon} name="trophy" /> Tous les succès</button></div>
    <//>
  `;
}

function Trophy({ a, c, on }) {
  const [n, goal] = a.get(c);
  return html`
    <li class=${`trophy ${on ? 'on' : ''}`}>
      <${Icon} name=${on ? 'trophy' : 'lock'} />
      <div>
        <b>${a.name}</b>
        <span>${a.desc}</span>
        ${!on && goal > 1 && html`<span class="q-count"><${Bar} v=${n / goal} slim label=${a.name} /><span>${nf(Math.min(n, goal))} / ${nf(goal)}</span></span>`}
        <small>+${a.gold} or${a.title ? ` · titre « ${a.title} »` : ''}</small>
      </div>
    </li>
  `;
}

/* -------------------------------------------------------------- panneaux */

export function AchievementsSheet({ s, today }) {
  const c = context(s, today);
  const list = [...ACHIEVEMENTS].sort((a, b) => !!s.ach[b.id] - !!s.ach[a.id]);
  return html`
    <${Sheet} title="Succès">
      <ul class="rows">${list.map((a) => html`<${Trophy} key=${a.id} a=${a} c=${c} on=${!!s.ach[a.id]} />`)}</ul>
    <//>
  `;
}

export function TitlesSheet({ s }) {
  const titled = ACHIEVEMENTS.filter((a) => a.title);
  const wear = (id) => () => {
    play('tap');
    act((d) => void (d.title = id));
    closeSheet();
  };
  return html`
    <${Sheet} title="Titres">
      <p class="hint">Ton titre s’affiche sous ton nom. Chaque titre vient d’un succès.</p>
      <div class="picks">
        ${titled.filter((a) => s.ach[a.id]).map((a) => html`<button type="button" key=${a.id} aria-pressed=${s.title === a.id} onClick=${wear(a.id)}>${a.title}<small>${a.desc}</small></button>`)}
        ${titled.filter((a) => !s.ach[a.id]).map((a) => html`<button type="button" key=${a.id} disabled><span><${Icon} name="lock" size=${14} /> ${a.title}</span><small>${a.desc}</small></button>`)}
      </div>
    <//>
  `;
}

export function StatSheet({ id, s }) {
  const st = STATS[id];
  const i = statInfo(s, id);
  const quests = s.quests.filter((q) => q.stat === id && q.cad !== 'once' && !q.off);
  return html`
    <${Sheet} title=${st.name} foot=${html`<button type="button" class="btn" onClick=${() => openSheet('library', { dom: st.dom })}><${Icon} name="book" /> Trouver un défi</button>`}>
      <div class="stat-hero" data-dom=${st.dom}>
        <b>${i.value}</b>
        <p>${BASE_STAT} de départ, ${i.trained} par l’entraînement, ${i.points} en points répartis</p>
      </div>
      <dl class="perk"><dt>${PERKS[id].label}</dt><dd>${PERKS[id].get(passives(s))}</dd></dl>
      <h3>Prochain point</h3>
      <span class="q-count"><${Bar} v=${i.into / i.need} label="Vers le prochain point" /><span>${nf(i.into)} / ${nf(i.need)} XP</span></span>
      <p class="hint">${st.name} monte quand tu réussis des défis de ce type : ${st.what.toLowerCase()}.</p>
      ${quests.length > 0 &&
      html`<h3>Tes défis qui l’entraînent</h3>
        <ul class="plain">${quests.map((q) => html`<li key=${q.id}><button type="button" class="link" onClick=${() => openSheet('quest', { id: q.id })}>${q.title}</button></li>`)}</ul>`}
    <//>
  `;
}
