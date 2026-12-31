// Le boss de la semaine : un obstacle à abattre avant dimanche soir, à coups de défis réussis.
// S'il tombe, il laisse de l'XP, de l'or et sa relique. S'il s'échappe, on ne perd rien.

import { BOSSES, bossOf, RELIC_MAX } from '../data/bosses.js';
import { award, celebrate, dice, log, pick } from './core.js';
import { addDays, daysBetween, periodKey, periodRange } from './dates.js';
import { dueIn, isDone } from './queries.js';
import { BOSS_GOLD, BOSS_SHARE, BOSS_XP, levelOf, maxHp, QUEST_XP, slotsFor } from './rules.js';

export const bossNow = (s, today) => (s.boss?.id && s.boss.week === periodKey('week', today) ? s.boss : null);

/** Sa vie se règle sur ce qu'il te reste à faire cette semaine : trois défis ou dix, l'effort est le même. */
function lifeOf(s, from, to) {
  let plan = 0;
  const add = (cad, key) => {
    for (const q of s.quests) if (dueIn(q, cad, key) && !isDone(s, q, key)) plan += QUEST_XP[cad][q.diff];
  };
  add('week', periodKey('week', from));
  for (let day = from; day <= to; day = addDays(day, 1)) add('day', day);
  return plan && Math.max(60, Math.round((plan * BOSS_SHARE) / 10) * 10);
}

/** Fait apparaître le boss de la semaine s'il n'est pas déjà là. */
export function callBoss(s, today) {
  const week = periodKey('week', today);
  if (s.boss?.week === week && s.boss.id) return;
  const { end } = periodRange('week', week);
  // Trop tard dans la semaine, ou aucun défi : le prochain arrivera lundi.
  const max = daysBetween(today, end) >= 1 ? lifeOf(s, today, end) : 0;
  if (!max) {
    s.boss = { week, id: null };
    return;
  }
  const recent = s.hunts.slice(-8).map((h) => h.id);
  const rested = BOSSES.filter((b) => !recent.includes(b.id));
  const fresh = rested.filter((b) => !s.relics[b.id]);
  s.boss = { week, id: pick(fresh.length ? fresh : rested, `${s.seed}${week}boss`).id, max, hp: max, won: null, taken: 0 };
}

/** Prend le butin d'un boss vaincu. La première relique se porte toute seule. */
export function takeLoot(s, t) {
  const b = s.boss;
  if (!b?.id || b.hp > 0 || b.taken) return null;
  const ev = [];
  const old = s.relics[b.id] || 0;
  const level = Math.min(RELIC_MAX, old + 1);
  let gold = BOSS_GOLD + Math.floor(dice(`${s.seed}${b.week}loot`) * 41);
  if (old === level) gold *= 2; // relique déjà au maximum
  const { xp } = award(s, t, { base: BOSS_XP, stat: bossOf(b.id).weak }, ev);
  b.taken = 1;
  s.gold += gold;
  s.count.gold += gold;
  s.count.boss++;
  s.relics[b.id] = level;
  if (!old && s.worn.length < slotsFor(levelOf(s.xp))) s.worn.push(b.id);
  s.hunts = [...s.hunts, { week: b.week, id: b.id, won: 1, left: 0, max: b.max }].slice(-120);
  log(s, t, 'boss', { id: b.id, xp, ...(t.day !== t.today && { d: t.day }) });
  return { id: b.id, gold, xp, level, old, worn: s.worn.includes(b.id), events: celebrate(s, t, ev) };
}

/** Dimanche soir : le butin oublié est ramassé, et un boss encore debout s'en va. */
export function closeWeek(s, day, t, ev) {
  const b = s.boss;
  if (!b?.id || b.taken || b.week !== periodKey('week', day)) return;
  if (b.hp <= 0) {
    const loot = takeLoot(s, { ...t, day });
    ev.push(...loot.events, { k: 'loot', ...loot, events: [] });
    return;
  }
  s.hunts = [...s.hunts, { week: b.week, id: b.id, won: 0, left: b.hp, max: b.max }].slice(-120);
  if (!s.rest) log(s, { ...t, day }, 'flee', { id: b.id, d: day });
}

/** Porte ou retire une relique. Faux s'il n'y a plus de place. */
export function wear(s, id) {
  if (!s.relics[id]) return false;
  const slots = slotsFor(levelOf(s.xp));
  if (s.worn.includes(id)) s.worn = s.worn.filter((x) => x !== id);
  else if (s.worn.length < slots) s.worn.push(id);
  else if (slots === 1) s.worn = [id];
  else return false;
  s.hp = Math.min(s.hp, maxHp(s));
  return true;
}
