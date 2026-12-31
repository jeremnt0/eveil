// Onglet Boutique : objets du Système et récompenses personnelles, payés en or gagné.

import * as E from '../engine/engine.js';
import { priceOf } from '../engine/queries.js';
import { ELIXIR_MULT, ITEMS, maxHp, passives } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Empty, Fen, Field, nf, percent, Sheet, toNumber } from './kit.js';
import { closeSheet, openSheet, present, toast } from './stage.js';

export function Shop({ s, today }) {
  const off = passives(s).price;
  return html`
    <h1 class="sr">Boutique</h1>
    <p class="purse"><${Icon} name="coin" size=${26} /> <b>${nf(s.gold)}</b> pièces d’or</p>
    ${off > 0 && html`<p class="hint center">Ton Charisme fait baisser tous les prix de ${percent(off)}.</p>`}

    <${Fen} title="Tes récompenses" tone="gold">
      <p class="fen-sub"><span>Ce que tu t’offres dans la vraie vie, sans culpabiliser</span></p>
      ${s.rewards.length > 0
        ? html`<ul class="rows">
            ${s.rewards.map((r) => {
              const price = priceOf(s, r.price);
              return html`<li key=${r.id} class="q">
                <button type="button" class="q-main" onClick=${() => openSheet('reward', { id: r.id })} aria-label=${`Modifier « ${r.title} »`}><span class="q-title">${r.title}</span></button>
                <button type="button" class="price" disabled=${s.gold < price} aria-label=${`Acheter « ${r.title} » pour ${price} pièces d’or`} onClick=${() => present(act((d, t) => E.buyReward(d, r.id, t)))}>
                  <${Icon} name="coin" size=${16} /> ${nf(price)}
                </button>
              </li>`;
            })}
          </ul>`
        : html`<${Empty}><p>Ajoute ce qui te ferait vraiment plaisir, et donne-lui un prix.</p><//>`}
      <div class="btns"><button type="button" class="btn gold" onClick=${() => openSheet('reward')}><${Icon} name="plus" /> Ajouter une récompense</button></div>
    <//>

    <${Fen} title="Objets du Système">
      <ul class="rows">
        ${Object.entries(ITEMS).map(([id, i]) => html`<${Item} key=${id} s=${s} id=${id} i=${i} today=${today} />`)}
      </ul>
    <//>
  `;
}

function Item({ s, id, i, today }) {
  const price = priceOf(s, i.price);
  const own = s.bag[id];
  const usable = { potion: !s.ko && s.hp < maxHp(s), elixir: s.elixir !== today, shield: false }[id];
  const buy = () => {
    if (act((d, t) => E.buyItem(d, id, t))) play('coin');
  };
  const use = () => {
    if (!act((d, t) => E.useItem(d, id, t))) return;
    play('done');
    toast(id === 'potion' ? { icon: 'heart', text: `${E.potionHp(s)} PV rendus.` } : { icon: 'elixir', text: `XP ×${nf(ELIXIR_MULT + passives(s).elixir)} jusqu’à la fin de la journée.` });
  };
  return html`
    <li class="item">
      <span class="item-i" aria-hidden="true"><${Icon} name=${id} size=${24} /></span>
      <div class="item-t">
        <b>${i.name}</b>
        <span>${{ potion: `Rend ${E.potionHp(s)} PV.`, elixir: `XP ×${nf(ELIXIR_MULT + passives(s).elixir)} jusqu’à la fin de la journée.` }[id] || i.effect}</span>
        <small>${id === 'elixir' && s.elixir === today ? 'Actif aujourd’hui. ' : ''}Tu en as ${own} sur ${i.max}.</small>
      </div>
      <div class="item-b">
        ${own > 0 && id !== 'shield' && html`<button type="button" class="link" disabled=${!usable} onClick=${use}>Utiliser</button>`}
        <button type="button" class="price" disabled=${s.gold < price || own >= i.max} aria-label=${`Acheter ${i.name} pour ${price} pièces d’or`} onClick=${buy}><${Icon} name="coin" size=${16} /> ${nf(price)}</button>
      </div>
    </li>
  `;
}

export function RewardSheet({ id, s }) {
  const old = id && s.rewards.find((r) => r.id === id);
  const [title, setTitle] = useState(old?.title || '');
  const [price, setPrice] = useState(String(old?.price || 100));
  const [err, setErr] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const n = Math.round(toNumber(price));
    const bad = {};
    if (!title.trim()) bad.title = 'Donne un nom à cette récompense.';
    if (!(n > 0)) bad.price = 'Indique un prix plus grand que 0.';
    setErr(bad);
    if (Object.keys(bad).length) return;
    act((d) => E.saveReward(d, { id: old?.id, title, price: n }));
    closeSheet();
  };
  const remove = () => {
    act((d) => E.removeReward(d, old.id));
    closeSheet();
    toast({ icon: 'trash', text: 'Récompense supprimée.', action: { label: 'Annuler', run: () => act((d) => void d.rewards.push(old)) } });
  };
  return html`
    <${Sheet}
      title=${old ? 'Modifier la récompense' : 'Nouvelle récompense'}
      foot=${html`
        <button type="submit" form="reward-form" class="btn main">${old ? 'Enregistrer' : 'Ajouter'}</button>
        ${old && html`<button type="button" class="btn red" onClick=${remove}><${Icon} name="trash" /> Supprimer</button>`}
      `}
    >
      <form id="reward-form" onSubmit=${submit} novalidate>
        <${Field} label="Quelle récompense ?" id="r-title" error=${err.title}>
          <input id="r-title" type="text" maxlength="60" autocomplete="off" placeholder="Une soirée ciné" value=${title} onInput=${(e) => setTitle(e.currentTarget.value)} />
        <//>
        <${Field} label="Prix en or" id="r-price" error=${err.price} hint="Une bonne journée rapporte autour de 60 pièces d’or.">
          <input id="r-price" type="text" inputmode="numeric" value=${price} onInput=${(e) => setPrice(e.currentTarget.value)} />
        <//>
      </form>
    <//>
  `;
}
