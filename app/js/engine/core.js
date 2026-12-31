// Le cœur du moteur : hasard reproductible, historique, gains et annulations.
//
// Chaque action reçoit l'état `s` (déjà copié par le store) et l'instant `t` :
//   t.now   : horodatage     t.today : jour en cours     t.day : jour auquel l'action est comptée
// et renvoie une liste d'événements que l'interface met en scène (gain, niveau, succès…).

import { bossOf } from '../data/bosses.js';
import { unlock } from './achievements.js';
import { periodKey } from './dates.js';
import { xpFactor } from './queries.js';
import { GOLD_RATE, LEVEL_HEAL, levelOf, maxHp, passives, rankOf } from './rules.js';

const LOG_MAX = 300;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Hasard reproductible : la même graine donne toujours le même tirage, entre 0 et 1. */
export function dice(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export const pick = (list, seed) => list[Math.floor(dice(seed) * list.length)];
export const tidy = (n) => Math.round(n * 100) / 100;

export const dayStat = (s, day) => (s.days[day] ||= { xp: 0, n: 0, sx: {} });

export function log(s, t, k, data = {}) {
  s.log.unshift({ t: t.now, k, ...data });
  if (s.log.length > LOG_MAX) s.log.length = LOG_MAX;
}

/** Retire de l'historique ce qui vient d'être annulé. */
export const unlog = (s, k, same) => void (s.log = s.log.filter((l) => !(l.k === k && same(l))));

/* --------------------------------------------------------- coups au boss */

/** Chaque gain blesse le boss de la semaine, deux fois plus s'il craint cette stat. Renvoie les PV retirés. */
function strike(s, t, base, stat, ev) {
  const b = s.boss;
  if (!b?.id || b.hp <= 0 || b.week !== periodKey('week', t.day)) return 0;
  const force = base * (bossOf(b.id).weak === stat ? 2 : 1) * (1 + passives(s).boss);
  const hit = Math.min(b.hp, Math.round(Math.min(force, b.max / 4))); // un exploit ne l'abat pas d'un coup
  b.hp -= hit;
  if (!b.hp) {
    b.won = t.now;
    ev.push({ k: 'boss', id: b.id });
  }
  return hit;
}

/* ----------------------------------------------------- gains et retraits */

/** Donne XP, or, stat et soin. Le reçu renvoyé permet d'annuler au point près. */
export function award(s, t, { base, stat, heal = 0, roll = 1, kind }, ev) {
  const p = passives(s);
  const crit = roll < p.crit;
  const xp = Math.round(base * xpFactor(s, t.day, kind) * (crit ? 2 : 1));
  const gold = Math.round(base * GOLD_RATE * (1 + p.gold));
  const from = levelOf(s.xp);
  const hp = s.hp;
  s.xp += xp;
  s.gold += gold;
  s.count.gold += gold;
  s.sx[stat] += base;
  const to = levelOf(s.xp);
  if (!s.ko) {
    const care = Math.round(heal * (1 + p.heal) + (to > from ? maxHp(s) * (LEVEL_HEAL + p.levelHeal) : 0));
    s.hp = Math.max(hp, Math.min(maxHp(s), hp + care));
  }

  const d = dayStat(s, t.day);
  d.xp += xp;
  d.sx[stat] = (d.sx[stat] || 0) + base;

  if (to > from) {
    log(s, t, 'level', { n: to });
    ev.push({ k: 'level', from, to });
    if (rankOf(to).id !== rankOf(from).id) ev.push({ k: 'rank', id: rankOf(to).id });
  }
  const hit = strike(s, t, base * (crit ? 2 : 1), stat, ev);
  return { day: t.day, xp, gold, base, stat, hp: s.hp - hp, ...(crit && { crit: 1 }), ...(hit && { hit, boss: s.boss.week }) };
}

export function revoke(s, r) {
  s.xp = Math.max(0, s.xp - r.xp);
  s.gold -= r.gold;
  s.count.gold -= r.gold;
  s.sx[r.stat] = Math.max(0, s.sx[r.stat] - r.base);
  if (!s.ko) s.hp = Math.min(maxHp(s), Math.max(1, s.hp - r.hp));
  const d = dayStat(s, r.day);
  d.xp = Math.max(0, d.xp - r.xp);
  d.sx[r.stat] = Math.max(0, (d.sx[r.stat] || 0) - r.base);
  const b = s.boss;
  if (r.hit && b?.week === r.boss && !b.taken) {
    b.hp = Math.min(b.max, b.hp + r.hit);
    b.won = null;
  }
}

export function celebrate(s, t, ev) {
  for (const a of unlock(s, t)) {
    log(s, t, 'ach', { id: a.id });
    ev.push({ k: 'ach', id: a.id });
  }
  return ev;
}
