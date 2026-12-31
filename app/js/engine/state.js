// La partie : son état de départ, et la relecture d'une partie enregistrée.

import { bossOf } from '../data/bosses.js';
import { campaignOf } from '../data/campaigns.js';
import { REWARDS } from '../data/library.js';
import { uid } from './core.js';
import { TAGS, zeroStats } from './rules.js';

export const VERSION = 1;

/** Numéro des dernières nouveautés. Une partie commencée avant les découvre à l'ouverture. */
export const NEWS = 2;

export function newState(today) {
  return {
    v: VERSION,
    news: NEWS,
    seed: uid(),
    created: today,
    ready: false,
    name: '',
    title: null,
    xp: 0,
    gold: 0,
    hp: 100,
    sx: zeroStats(),
    pts: zeroStats(),
    quests: [],
    rec: {},
    goals: [],
    rewards: REWARDS.map(([title, price]) => ({ id: uid(), title, price })),
    bag: { potion: 1, shield: 1, elixir: 0 },
    days: {},
    log: [],
    ach: {},
    count: {
      done: 0, day: 0, week: 0, month: 0, year: 0, once: 0, bonus: 0, goal: 0, gold: 0, ko: 0, buy: 0, early: 0, ny: 0, all4: 0, chest: 0, mood: 0,
      boss: 0, quit: 0, hold: 0, resist: 0, camp: 0, timer: 0, focus: 0, meas: 0, review: 0,
    },
    mood: {},
    tags: [...TAGS],
    eased: null,
    ko: null,
    bonus: null,
    seen: [],
    boss: null, // celui de la semaine
    hunts: [], // les semaines passées
    relics: {}, // relique gagnée : niveau
    worn: [], // reliques portées
    camp: null, // campagne en cours
    camps: {}, // campagnes terminées
    timer: null,
    meas: [],
    weeks: {}, // tes mots au rapport de la semaine
    elixir: null,
    rest: false,
    lastDay: today,
    set: { sound: true, vib: true, dayStart: 0, dmg: 1, remind: '20:00', aura: 'bleu', notif: false },
    saved: null,
    nagged: today,
  };
}

/** Relit une partie enregistrée ou importée, en complétant ce qui manque. */
export function normalize(raw, today) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.quests) || typeof raw.xp !== 'number') return null;
  if (raw.v > VERSION) return null;
  const base = newState(today);
  const s = { ...base, ...raw, v: VERSION, news: raw.news || 1 };
  for (const k of ['sx', 'pts', 'bag', 'count', 'set']) s[k] = { ...base[k], ...raw[k] };
  for (const k of ['quests', 'goals', 'rewards', 'log', 'seen', 'tags', 'hunts', 'worn', 'meas']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['rec', 'days', 'ach', 'mood', 'relics', 'camps', 'weeks']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  if (s.boss?.id && !bossOf(s.boss.id)) s.boss = null;
  if (s.camp && !campaignOf(s.camp.id)) s.camp = null;
  s.hunts = s.hunts.filter((h) => bossOf(h.id));
  s.worn = s.worn.filter((id) => bossOf(id));
  s.relics = Object.fromEntries(Object.entries(s.relics).filter(([id]) => bossOf(id)));
  s.quests = s.quests.map((q) => ({ days: [], unit: '', step: 1, target: 1, amt: 1, goal: null, note: '', off: false, when: '', due: null, ...q }));
  return s;
}
