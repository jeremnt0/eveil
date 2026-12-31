// Tout ce qui modifie la partie, au même endroit pour l'interface.

import { award, celebrate, dayStat, dice, log, revoke, uid, unlog } from './core.js';
import { dueIn, isPerfect, pointsLeft, priceOf } from './queries.js';
import { healOf, ITEMS, maxHp, MOOD_XP, passives, PERFECT_GOLD, POTION_HP, zeroStats } from './rules.js';

export * from './boss.js';
export * from './campaign.js';
export { dice, uid } from './core.js';
export * from './day.js';
export * from './goals.js';
export * from './measures.js';
export * from './quests.js';
export * from './state.js';
export * from './timer.js';

/* ------------------------------------------------------- journal d'humeur */

/** Note la journée `t.day`, ou la corrige. La récompense n'est donnée qu'une fois. */
export function setMood(s, { v, tags, note }, t) {
  const ev = [];
  const old = s.mood[t.day];
  const entry = { v, tags: tags ?? old?.tags ?? [], note: note ?? old?.note ?? '', gain: old?.gain };
  if (!old) {
    entry.gain = award(s, t, { base: MOOD_XP + passives(s).mood, stat: 'sag', heal: healOf('day', 1) }, ev);
    s.count.mood++;
    log(s, t, 'mood', { d: t.day, xp: entry.gain.xp });
    ev.unshift({ k: 'mood', xp: entry.gain.xp, hit: entry.gain.hit });
  }
  s.mood[t.day] = entry;
  return celebrate(s, t, ev);
}

export function removeMood(s, day) {
  const m = s.mood[day];
  if (!m) return;
  if (m.gain) revoke(s, m.gain);
  s.count.mood--;
  unlog(s, 'mood', (l) => l.d === day);
  delete s.mood[day];
}

export function addTag(s, name) {
  const tag = name.trim();
  if (tag && !s.tags.some((x) => x.toLowerCase() === tag.toLowerCase())) s.tags.push(tag);
}

/** Retire l'étiquette de la liste. Les journées déjà notées la gardent. */
export const removeTag = (s, tag) => void (s.tags = s.tags.filter((x) => x !== tag));

/* ------------------------------------------------- rapport de la semaine */

/** Tes mots sur une semaine : une victoire, et la priorité de la suivante. */
export function setWeek(s, key, { win, focus }, t) {
  const words = { win: win.trim(), focus: focus.trim() };
  if (!words.win && !words.focus) return [];
  if (!s.weeks[key]) s.count.review++;
  s.weeks[key] = words;
  return celebrate(s, t, []);
}

/* --------------------------------------------------------- coffre du jour */

export const chestReady = (s, today) => isPerfect(s, today) && !s.days[today]?.chest;

export function openChest(s, t) {
  if (!chestReady(s, t.today)) return null;
  const quests = s.quests.filter((q) => dueIn(q, 'day', t.today)).length;
  const seed = `${s.seed}${t.today}chest`;
  const gold = Math.round((PERFECT_GOLD * quests + Math.floor(dice(seed) * 16)) * (1 + passives(s).chest));
  const roll = dice(seed + 'item');
  let item = roll < 0.18 ? 'potion' : roll < 0.28 ? 'shield' : roll < 0.36 ? 'elixir' : null;
  if (item && s.bag[item] >= ITEMS[item].max) item = null;
  s.gold += gold;
  s.count.gold += gold;
  s.count.chest++;
  if (item) s.bag[item]++;
  dayStat(s, t.today).chest = 1;
  log(s, t, 'chest', { gold, item });
  return { gold, item, events: celebrate(s, t, []) };
}

/* ------------------------------------------------------------- personnage */

export function spendPoint(s, stat) {
  if (pointsLeft(s) < 1) return false;
  const before = maxHp(s);
  s.pts[stat]++;
  if (!s.ko) s.hp += maxHp(s) - before;
  return true;
}

export function resetPoints(s) {
  s.pts = zeroStats();
  s.hp = Math.min(s.hp, maxHp(s));
}

export function recover(s, title, t) {
  if (!s.ko) return [];
  s.ko = null;
  s.hp = Math.ceil(maxHp(s) / 2);
  s.count.ko++;
  log(s, t, 'up', { title });
  return celebrate(s, t, [{ k: 'up' }]);
}

/* --------------------------------------------------------------- boutique */

export const potionHp = (s) => POTION_HP + passives(s).potion;

export function buyItem(s, id, t) {
  const price = priceOf(s, ITEMS[id].price);
  if (s.gold < price || s.bag[id] >= ITEMS[id].max) return false;
  s.gold -= price;
  s.bag[id]++;
  log(s, t, 'item', { id, gold: price });
  return true;
}

export function useItem(s, id, t) {
  if (!s.bag[id]) return false;
  if (id === 'potion') {
    if (s.ko || s.hp >= maxHp(s)) return false;
    s.hp = Math.min(maxHp(s), s.hp + potionHp(s));
  } else if (id === 'elixir') {
    if (s.elixir === t.today) return false;
    s.elixir = t.today;
  } else return false;
  s.bag[id]--;
  log(s, t, 'use', { id });
  return true;
}

export function buyReward(s, id, t) {
  const r = s.rewards.find((x) => x.id === id);
  if (!r) return null;
  const price = priceOf(s, r.price);
  if (s.gold < price) return null;
  s.gold -= price;
  s.count.buy++;
  log(s, t, 'buy', { title: r.title, gold: price });
  return celebrate(s, t, [{ k: 'buy', title: r.title }]);
}

export function saveReward(s, d) {
  const r = d.id && s.rewards.find((x) => x.id === d.id);
  if (r) Object.assign(r, { title: d.title.trim(), price: d.price });
  else s.rewards.push({ id: uid(), title: d.title.trim(), price: d.price });
}

export function removeReward(s, id) {
  s.rewards = s.rewards.filter((r) => r.id !== id);
}
