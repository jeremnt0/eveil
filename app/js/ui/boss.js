// Le boss de la semaine, son butin, et les reliques qu'on porte.

import { BOSSES, bossOf, RELIC_MAX, relicText, ROMAN } from '../data/bosses.js';
import { periodClose, timeLeft } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { BOSS_GOLD, BOSS_XP, levelOf, RANKS, SLOTS, slotsFor, STATS } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useEffect, useRef, useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Bar, Fen, nf, percent, plural, Sheet, Stat, Window } from './kit.js';
import { nextScene, openSheet, present, scene, toast } from './stage.js';

/* ----------------------------------------------------------- les dessins */

const MIRROR = 'translate(100 0) scale(-1 1)';
const Half = ({ d, cls }) => d && html`<path class=${cls} d=${d} /><path class=${cls} d=${d} transform=${MIRROR} />`;

/** Portrait d'un boss. `look` : vide, « relic » (doré), « dark » (pas encore rencontré). */
export function Beast({ id, size = 60, look = '', label }) {
  const { b, e, l, c } = bossOf(id).art;
  return html`
    <svg class=${`beast ${look}`} width=${size} height=${size} viewBox="0 0 100 100" role=${label ? 'img' : undefined} aria-label=${label} aria-hidden=${label ? undefined : 'true'}>
      <${Half} d=${b} cls="b" /><${Half} d=${l} cls="l" /><${Half} d=${e} cls="e" />${c && html`<path class="e" d=${c} />`}
    </svg>
  `;
}

/* ------------------------------------------------- en haut des quêtes */

export function BossStrip({ s, today, now }) {
  const b = E.bossNow(s, today);
  const last = useRef(null);
  const hurt = b && last.current?.id === b.id && b.hp < last.current.hp;
  useEffect(() => {
    last.current = b && { id: b.id, hp: b.hp };
  });
  if (!b) return null;
  const foe = bossOf(b.id);

  if (b.taken) {
    return html`<button type="button" class="boss done" onClick=${() => openSheet('boss')}>
      <${Beast} id=${b.id} size=${36} look="relic" />
      <span class="boss-b"><b>${foe.name} : vaincu</b><small>Le prochain boss arrive lundi.</small></span>
    </button>`;
  }
  if (b.hp <= 0) {
    const take = () => {
      const loot = act((d, t) => E.takeLoot(d, t));
      if (!loot) return;
      play('level');
      scene({ type: 'loot', ...loot, events: undefined });
      present(loot.events);
    };
    return html`<${Fen} title="Boss vaincu" tone="gold">
      <div class="fallen"><${Beast} id=${b.id} size=${84} look="relic" /><p>${foe.name} est tombé. Son butin est à toi.</p></div>
      <div class="btns"><button type="button" class="btn gold" onClick=${take}><${Icon} name="chest" /> Prendre le butin</button></div>
    <//>`;
  }
  const left = periodClose('week', b.week, s.set.dayStart) - now;
  return html`
    <button type="button" class="boss" onClick=${() => openSheet('boss')}>
      <span key=${b.hp} class=${`boss-i ${hurt ? 'hit' : ''}`}><${Beast} id=${b.id} size=${62} /></span>
      <span class="boss-b">
        <span class="boss-t"><b>${foe.name}</b><small>craint <${Stat} id=${foe.weak} /></small></span>
        <${Bar} v=${b.hp / b.max} tone="foe" label=${`Vie de ${foe.name}`} />
        <span class="boss-m"><span>${nf(b.hp)} / ${nf(b.max)} PV</span><span>encore ${timeLeft(left)}</span></span>
      </span>
    </button>
  `;
}

/* -------------------------------------------------------------- sa fiche */

export function BossSheet({ s, today }) {
  const b = E.bossNow(s, today);
  const [seen, setSeen] = useState(null);
  if (!b) return null;
  const foe = bossOf(b.id);
  const weak = STATS[foe.weak];
  const own = s.relics[b.id] || 0;
  const level = Math.min(RELIC_MAX, own + 1);
  const gold = BOSS_GOLD * (own === RELIC_MAX ? 2 : 1);
  const sharp = s.quests.filter((q) => q.stat === foe.weak && !q.off && !(q.cad === 'once' && s.rec[q.id]?.once?.done));
  const picked = seen && bossOf(seen);
  const wins = s.hunts.filter((h) => h.won).length;
  return html`
    <${Sheet} title="Boss de la semaine">
      <div class="lair">
        <${Beast} id=${b.id} size=${156} look=${b.hp <= 0 ? 'relic' : ''} label=${foe.name} />
        <p class="say">${foe.name}</p>
        <p class="hint">${foe.line}</p>
      </div>
      <span class="q-count big"><${Bar} v=${b.hp / b.max} tone="foe" label="Vie du boss" /><span>${nf(b.hp)} / ${nf(b.max)} PV</span></span>
      <dl class="perk"><dt>Son point faible</dt><dd>${weak.name} ×2</dd></dl>
      <p class="gap">Chaque défi réussi le blesse : plus il rapporte d’XP, plus il frappe fort. Les défis de ${weak.name} comptent double.</p>
      <h3>À gagner avant dimanche soir</h3>
      <ul class="prize">
        <li><${Beast} id=${b.id} size=${34} look="relic" /><span><b>${foe.relic.name} ${ROMAN[level]}</b><small>${own === RELIC_MAX ? 'déjà au maximum : l’or est doublé' : relicText(b.id, level)}</small></span></li>
        <li><${Icon} name="coin" size=${26} /><span><b>au moins ${gold} or</b><small>et ${BOSS_XP} XP en ${weak.name}</small></span></li>
      </ul>
      <p class="hint">S’il s’échappe, tu ne perds rien. Il reviendra un autre jour.</p>

      <h3>${sharp.length ? 'Tes défis qui lui font le plus mal' : `Aucun de tes défis n’entraîne ta ${weak.name}`}</h3>
      ${sharp.length > 0 && html`<ul class="plain">${sharp.slice(0, 6).map((q) => html`<li key=${q.id}><button type="button" class="link" onClick=${() => openSheet('quest', { id: q.id })}>${q.title}</button></li>`)}</ul>`}
      <button type="button" class="btn" onClick=${() => openSheet('library', { dom: weak.dom })}><${Icon} name="book" /> Trouver un défi de ${weak.name}</button>

      <h3>Bestiaire</h3>
      <p class="hint" aria-live="polite">
        ${picked ? html`<b class="lit">${picked.name}</b> : ${s.relics[seen] ? `${picked.relic.name} ${ROMAN[s.relics[seen]]}, ${relicText(seen, s.relics[seen])}.` : `pas encore vaincu. Il craint la stat ${STATS[picked.weak].name}.`}` : `${Object.keys(s.relics).length} sur ${BOSSES.length} vaincus, ${plural(wins, 'victoire')} en tout.`}
      </p>
      <div class="beasts">
        ${BOSSES.map((x) => {
          const met = s.relics[x.id] || x.id === b.id || s.hunts.some((h) => h.id === x.id);
          return html`<button type="button" key=${x.id} aria-pressed=${seen === x.id} aria-label=${met ? x.name : 'Boss inconnu'} disabled=${!met} onClick=${() => setSeen(x.id)}>
            <${Beast} id=${x.id} size=${46} look=${s.relics[x.id] ? 'relic' : met ? '' : 'dark'} />
            <small>${s.relics[x.id] ? ROMAN[s.relics[x.id]] : met ? '–' : '?'}</small>
          </button>`;
        })}
      </div>
    <//>
  `;
}

/* -------------------------------------------------------------- le butin */

export function LootScene({ data }) {
  const foe = bossOf(data.id);
  const up = data.old > 0 && data.level > data.old;
  return html`
    <${Window} title="Butin" tone="gold" onCancel=${nextScene}>
      <div class="lair"><${Beast} id=${data.id} size=${128} look="relic" label=${foe.name} /></div>
      <p class="say">${foe.relic.name} ${ROMAN[data.level]}</p>
      <p class="center">${relicText(data.id, data.level)}</p>
      ${data.old === RELIC_MAX && html`<p class="hint center">Relique déjà au maximum : l’or est doublé.</p>`}
      ${up && html`<p class="hint center">Ta relique passe au niveau ${ROMAN[data.level]}.</p>`}
      <p class="spoils"><span class="xp">+${data.xp} XP</span><span><${Icon} name="coin" size=${18} /> +${data.gold} or</span></p>
      <p class="hint center">${data.worn ? 'Tu la portes déjà.' : 'Tu peux la porter depuis ton Statut.'}</p>
      <div class="btns col"><button type="button" class="btn gold" onClick=${nextScene}>Prendre</button></div>
    <//>
  `;
}

/* ------------------------------------------------ équipement, au Statut */

const slotRank = (i) => RANKS.findLast((r) => SLOTS[i] >= r.from).id;

export function Gear({ s }) {
  const open = slotsFor(levelOf(s.xp));
  const owned = Object.keys(s.relics).length;
  return html`
    <${Fen} title="Équipement">
      <ul class="gear">
        ${SLOTS.map((_, i) => {
          const id = s.worn[i];
          if (id) {
            return html`<li key=${i}><button type="button" onClick=${() => openSheet('relics')}><${Beast} id=${id} size=${56} look="relic" /><b>${bossOf(id).relic.name} ${ROMAN[s.relics[id]]}</b><small>${relicText(id, s.relics[id])}</small></button></li>`;
          }
          return html`<li key=${i} class="void"><button type="button" disabled=${i >= open} onClick=${() => openSheet('relics')}><i aria-hidden="true"><${Icon} name=${i < open ? 'plus' : 'lock'} /></i><b>${i < open ? 'Libre' : `Rang ${slotRank(i)}`}</b></button></li>`;
        })}
      </ul>
      ${owned
        ? html`<div class="btns"><button type="button" class="btn" onClick=${() => openSheet('relics')}><${Icon} name="shield" /> Mes reliques, ${owned} sur ${BOSSES.length}</button></div>`
        : html`<p class="hint center gap">Chaque boss de la semaine laisse une relique. La première se portera toute seule.</p>`}
    <//>
  `;
}

export function RelicsSheet({ s }) {
  const slots = slotsFor(levelOf(s.xp));
  const mine = BOSSES.filter((b) => s.relics[b.id]).sort((a, b) => s.worn.includes(b.id) - s.worn.includes(a.id));
  const rest = BOSSES.filter((b) => !s.relics[b.id]);
  const flip = (id) => () => {
    if (act((d) => E.wear(d, id))) play('tap');
    else toast({ icon: 'info', text: `Tes ${slots} emplacements sont pris. Retire d’abord une relique.` });
  };
  return html`
    <${Sheet} title="Reliques">
      <p class="hint">Tu en portes ${s.worn.length} sur ${slots}. Revaincre un boss renforce sa relique, jusqu’au niveau III.</p>
      <ul class="rows">
        ${mine.map((b) => {
          const on = s.worn.includes(b.id);
          return html`<li key=${b.id} class="relic">
            <${Beast} id=${b.id} size=${44} look="relic" />
            <span><b>${b.relic.name} ${ROMAN[s.relics[b.id]]}</b><small>${relicText(b.id, s.relics[b.id])}</small></span>
            <button type="button" class=${on ? 'link dim' : 'link'} aria-pressed=${on} onClick=${flip(b.id)}>${on ? 'Retirer' : 'Porter'}</button>
          </li>`;
        })}
        ${rest.map((b) => html`<li key=${b.id} class="relic off"><${Beast} id=${b.id} size=${44} look="dark" /><span><b>${b.relic.name}</b><small>${b.name} la garde</small></span></li>`)}
      </ul>
    <//>
  `;
}

/** Ce que la semaine a donné côté chasse, pour les bilans. */
export function huntText(hunts) {
  if (!hunts.length) return null;
  if (hunts.length === 1) {
    const [h] = hunts;
    return h.won ? `${bossOf(h.id).name} est tombé.` : `${bossOf(h.id).name} s’est échappé avec ${percent(h.left / h.max)} de sa vie.`;
  }
  return `${plural(hunts.filter((h) => h.won).length, 'boss vaincu', 'boss vaincus')} sur ${hunts.length}.`;
}
