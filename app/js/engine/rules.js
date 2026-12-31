// Les règles du jeu. Tous les réglages d'équilibrage sont ici : change un chiffre, l'appli suit.

import { bossOf } from '../data/bosses.js';

/* ----------------------------------------------------------- statistiques */

export const DOMAINS = {
  corps: { name: 'Corps', stats: ['for', 'vit'] },
  esprit: { name: 'Esprit', stats: ['int', 'cre'] },
  social: { name: 'Social et bien-être', stats: ['cha', 'sag'] },
  travail: { name: 'Travail et argent', stats: ['dis', 'ftn'] },
};

export const STATS = {
  for: { ab: 'FOR', name: 'Force', dom: 'corps', what: 'Sport, muscles, endurance' },
  vit: { ab: 'VIT', name: 'Vitalité', dom: 'corps', what: 'Sommeil, alimentation, santé' },
  int: { ab: 'INT', name: 'Intelligence', dom: 'esprit', what: 'Lecture, études, compétences' },
  cre: { ab: 'CRÉ', name: 'Créativité', dom: 'esprit', what: 'Création, projets, curiosité' },
  cha: { ab: 'CHA', name: 'Charisme', dom: 'social', what: 'Proches, rencontres, confiance' },
  sag: { ab: 'SAG', name: 'Sagesse', dom: 'social', what: 'Calme, recul, gestion du stress' },
  dis: { ab: 'DIS', name: 'Discipline', dom: 'travail', what: 'Travail, organisation, rigueur' },
  ftn: { ab: 'FTN', name: 'Fortune', dom: 'travail', what: 'Budget, épargne, revenus' },
};

export const STAT_IDS = Object.keys(STATS);

export const zeroStats = () => Object.fromEntries(STAT_IDS.map((id) => [id, 0]));

/** Valeur de départ de chaque stat. */
export const BASE_STAT = 5;

/** Entraînement : passer de n à n+1 coûte 5 × (n+1) XP gagnée dans cette stat. */
export const trainedFrom = (sx) => Math.floor((Math.sqrt(1 + (8 * Math.max(0, sx)) / 5) - 1) / 2);
const trainedCost = (n) => (5 * n * (n + 1)) / 2;

export function statInfo(s, id) {
  const sx = Math.max(0, s.sx[id]);
  const t = trainedFrom(sx);
  return {
    value: BASE_STAT + t + s.pts[id],
    trained: t,
    points: s.pts[id],
    into: Math.round(sx - trainedCost(t)),
    need: 5 * (t + 1),
  };
}

export const statValue = (s, id) => BASE_STAT + trainedFrom(s.sx[id]) + s.pts[id];

/* ------------------------------------------------------- niveaux et rangs */

/** XP pour passer du niveau L au suivant : 50 × L. */
export const levelNeed = (lvl) => 50 * lvl;
export const levelTotal = (lvl) => 25 * lvl * (lvl - 1);
export const levelOf = (xp) => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 25)) / 2);

export const POINTS_PER_LEVEL = 3;

export const RANKS = [
  { id: 'E', from: 1 },
  { id: 'D', from: 10 },
  { id: 'C', from: 20 },
  { id: 'B', from: 30 },
  { id: 'A', from: 40 },
  { id: 'S', from: 50 },
];

export const rankOf = (lvl) => RANKS.findLast((r) => lvl >= r.from) || RANKS[0];
export const nextRank = (lvl) => RANKS.find((r) => r.from > lvl) || null;

/** La classe se révèle au rang D : elle dépend de ta stat la plus haute. */
export const CLASS_LEVEL = 10;
export const CLASSES = {
  for: 'Berserk',
  vit: 'Colosse',
  int: 'Mage',
  cre: 'Arcaniste',
  cha: 'Barde',
  sag: 'Oracle',
  dis: 'Samouraï',
  ftn: 'Alchimiste',
};

export function classOf(s) {
  if (levelOf(s.xp) < CLASS_LEVEL) return null;
  return CLASSES[STAT_IDS.reduce((a, b) => (statValue(s, b) > statValue(s, a) ? b : a))];
}

/* ----------------------------------------------------------------- défis */

export const CADENCES = {
  day: { name: 'Jour', adj: 'quotidien', title: 'Quêtes du jour', this: 'aujourd’hui' },
  week: { name: 'Semaine', adj: 'hebdomadaire', title: 'Quêtes de la semaine', this: 'cette semaine' },
  month: { name: 'Mois', adj: 'mensuel', title: 'Quêtes du mois', this: 'ce mois-ci' },
  year: { name: 'Année', adj: 'annuel', title: 'Quêtes de l’année', this: 'cette année' },
  once: { name: 'Une fois', adj: 'à faire une fois', title: 'Quêtes secondaires', this: '' },
};

/** Moments de la journée, pour ranger les défis quotidiens. */
export const MOMENTS = { am: 'Matin', pm: 'Après-midi', eve: 'Soir' };

export const DIFFS = { 1: 'Facile', 2: 'Normal', 3: 'Difficile', 4: 'Extrême' };

export const QUEST_XP = {
  day: { 1: 10, 2: 15, 3: 25, 4: 40 },
  week: { 1: 40, 2: 60, 3: 100, 4: 160 },
  month: { 1: 120, 2: 200, 3: 320, 4: 500 },
  year: { 1: 600, 2: 1000, 3: 1600, 4: 2500 },
  once: { 1: 15, 2: 30, 3: 60, 4: 120 },
};

export const GOLD_RATE = 0.4;

/**
 * PV perdus par un défi raté, PV rendus par un défi réussi.
 * Pour les défis du jour, le total se partage : une journée entièrement ratée coûte 40 PV et une
 * journée parfaite en rend 15, que tu aies 3 défis ou 10. Au-dessus de 2 défis sur 3, on remonte.
 */
export const DAMAGE = { week: 10, month: 15, year: 25 };
export const HEAL = { week: 6, month: 12, year: 30, once: 3 };
export const damageOf = (cad, dailies) => (cad === 'day' ? Math.min(12, 40 / Math.max(1, dailies)) : DAMAGE[cad]);
export const healOf = (cad, dailies) => (cad === 'day' ? Math.max(1, Math.round(Math.min(3, 15 / Math.max(1, dailies)))) : HEAL[cad]);

/** Jours passés qu'on peut encore corriger depuis la fiche d'un défi. */
export const FIX_DAYS = 7;

/** Un niveau gagné rend 30 % des PV. */
export const LEVEL_HEAL = 0.3;

export const BONUS_XP = 30;
export const PERFECT_GOLD = 5; // or du coffre, par défi quotidien réussi

/* ------------------------------------------------------- journal d'humeur */

export const MOODS = { 1: 'À plat', 2: 'Pas top', 3: 'Moyen', 4: 'Bien', 5: 'Au top' };

/** Noter sa journée rapporte toujours pareil : une mauvaise humeur ne coûte jamais rien. */
export const MOOD_XP = 10;

/** Ce qui a pu compter dans la journée. Chacun peut en ajouter ou en retirer. */
export const TAGS = ['Bien dormi', 'Mal dormi', 'Pris l’air', 'Vu des proches', 'Temps pour moi', 'Grosse journée', 'Stress', 'Dispute', 'Malade', 'Bonne nouvelle'];

/* -------------------------------------------------------------- objectifs */

export const GOAL_XP = { 1: 150, 2: 300, 3: 600, 4: 1200 };
export const FLOORS = [
  { at: 0.25, share: 0.15 },
  { at: 0.5, share: 0.15 },
  { at: 0.75, share: 0.2 },
  { at: 1, share: 0.5 },
];

/* ----------------------------------------------------------- malédictions */

/** Jours tenus au total, et l'XP de chaque palier. La malédiction se brise au dernier : 30, 60 ou 90. */
export const QUIT_STEPS = [[1, 15], [3, 25], [7, 50], [14, 80], [30, 150], [60, 250], [90, 400]];
export const QUIT_TARGETS = [30, 60, 90];

/** Craquer rend quelques jours de vie à la malédiction, sans jamais effacer le chemin parcouru. */
export const FALL_COST = 3;

/** Une envie repoussée : quelques XP, trois fois par jour au plus. */
export const RESIST_XP = 5;
export const RESIST_MAX = 3;
export const RESIST_MIN = 5; // minutes à laisser passer

/* ------------------------------------------------------- boss, campagnes */

export const BOSS_XP = 60;
export const BOSS_GOLD = 80; // plus un petit hasard
export const BOSS_SHARE = 0.85; // sa vie, en part de l'XP prévue cette semaine (sa faiblesse et les à-côtés aident)

/** Emplacements de reliques : un de plus au rang D, puis au rang C. */
export const SLOTS = [1, 10, 20];
export const slotsFor = (lvl) => SLOTS.filter((from) => lvl >= from).length;

export const STAGE_DAYS = 7; // durée d'une étape de campagne
export const STAGE_PASS = 0.6; // réussite demandée pour passer à la suivante
export const STAGE_XP = 80;
export const CAMP_XP = 250;

/* --------------------------------------------------------- effets passifs */

const upTo = (max, v) => Math.max(0, Math.min(max, v));

/** Force d'une relique portée, ou 0. */
function relics(s) {
  const out = {};
  for (const id of s.worn || []) {
    const level = s.relics?.[id];
    if (!level) continue;
    const { power, by } = bossOf(id).relic;
    out[power] = (out[power] || 0) + by[level - 1];
  }
  return (power) => out[power] || 0;
}

/** Rien au départ : seul compte ce que tu as entraîné, réparti ou gagné sur les boss. */
export function passives(s) {
  const v = (id) => statValue(s, id) - BASE_STAT;
  const r = relics(s);
  return {
    armor: upTo(0.3, v('for') * 0.003) + r('armor'),
    maxHp: 100 + v('vit') + r('hp'),
    xp: upTo(0.5, v('int') * 0.004) + r('xp'),
    crit: upTo(0.3, 0.03 + v('cre') * 0.003) + r('crit'),
    price: upTo(0.4, Math.floor(v('cha') * 0.4) / 100) + r('price'),
    heal: upTo(0.5, v('sag') * 0.005) + r('heal'),
    streakCap: upTo(0.5, 0.1 + v('dis') * 0.004) + r('streakCap'),
    gold: upTo(1, v('ftn') * 0.008) + r('gold'),
    // reliques seulement
    boss: r('boss'),
    bonus: r('bonus'),
    side: r('side'),
    mood: r('mood'),
    potion: r('potion'),
    elixir: r('elixir'),
    chest: r('chest'),
    levelHeal: r('levelHeal'),
  };
}

export const maxHp = (s) => passives(s).maxHp;

const pct = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('fr-FR')} %`;

/** Ce que chaque stat apporte en jeu, avec sa valeur actuelle. */
export const PERKS = {
  for: { label: 'Dégâts subis', get: (p) => `−${pct(p.armor)}` },
  vit: { label: 'PV maximum', get: (p) => `${p.maxHp}` },
  int: { label: 'XP gagnée', get: (p) => `+${pct(p.xp)}` },
  cre: { label: 'Chance de critique (XP ×2)', get: (p) => pct(p.crit) },
  cha: { label: 'Prix de la boutique', get: (p) => `−${pct(p.price)}` },
  sag: { label: 'PV rendus par défi', get: (p) => `+${pct(p.heal)}` },
  dis: { label: 'Bonus de série maximum', get: (p) => `+${pct(p.streakCap)}` },
  ftn: { label: 'Or gagné', get: (p) => `+${pct(p.gold)}` },
};

/* --------------------------------------------------------------- boutique */

export const ITEMS = {
  potion: { name: 'Potion de soin', price: 60, max: 9, effect: 'Rend 40 PV.' },
  shield: {
    name: 'Bouclier de série',
    price: 120,
    max: 3,
    effect: 'S’active tout seul : un jour raté ne coûte ni PV ni série.',
  },
  elixir: { name: 'Élixir d’XP', price: 150, max: 3, effect: 'XP ×1,5 jusqu’à la fin de la journée.' },
};

export const POTION_HP = 40;
export const ELIXIR_MULT = 1.5;

/* ---------------------------------------------------------------- auras */

/** La couleur du Système. Chaque rang en débloque une. */
export const AURAS = {
  bleu: { name: 'Bleu', rank: 'E' },
  jade: { name: 'Jade', rank: 'D' },
  violet: { name: 'Violet', rank: 'C' },
  rose: { name: 'Néon', rank: 'B' },
  braise: { name: 'Braise', rank: 'A' },
  or: { name: 'Or', rank: 'S' },
};
export const auraOpen = (s, id) => levelOf(s.xp) >= RANKS.find((r) => r.id === AURAS[id].rank).from;
