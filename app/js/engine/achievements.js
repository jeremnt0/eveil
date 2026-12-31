// Succès : chacun donne de l'or, certains débloquent un titre à afficher sous ton nom.

import { BOSSES } from '../data/bosses.js';
import { bestStreak, perfectDays } from './queries.js';
import { DOMAINS, levelOf, RANKS, STAT_IDS, STATS, statValue } from './rules.js';

const done = (n) => (c) => [c.done, n];
const streak = (n) => (c) => [c.streak, n];
const level = (n) => (c) => [c.level, n];
const top = (n) => (c) => [c.top, n];
const count = (key, n) => (c) => [c.count[key] || 0, n];

/** @type {{id: string, name: string, desc: string, gold: number, title?: string, get: (c: any) => number[]}[]} */
export const ACHIEVEMENTS = [
  { id: 'q1', name: 'Premier pas', desc: 'Réussir un premier défi', gold: 20, title: 'Âme éveillée', get: done(1) },
  { id: 'q10', name: 'Échauffement', desc: 'Réussir 10 défis', gold: 30, get: done(10) },
  { id: 'q50', name: 'En rythme', desc: 'Réussir 50 défis', gold: 60, get: done(50) },
  { id: 'q100', name: 'La centaine', desc: 'Réussir 100 défis', gold: 100, title: 'Cœur vaillant', get: done(100) },
  { id: 'q500', name: 'Machine de guerre', desc: 'Réussir 500 défis', gold: 250, title: 'Force tranquille', get: done(500) },
  { id: 'q1000', name: 'Le millier', desc: 'Réussir 1 000 défis', gold: 500, title: 'Légende vivante', get: done(1000) },

  { id: 'p1', name: 'Journée parfaite', desc: 'Réussir tous les défis d’une journée', gold: 30, get: (c) => [c.perfect, 1] },
  { id: 's3', name: 'Étincelle', desc: 'Enchaîner 3 journées parfaites', gold: 40, get: streak(3) },
  { id: 's7', name: 'Semaine sans faute', desc: 'Enchaîner 7 journées parfaites', gold: 80, title: 'Flamme constante', get: streak(7) },
  { id: 's21', name: 'Habitude ancrée', desc: 'Enchaîner 21 journées parfaites', gold: 150, title: 'Volonté de fer', get: streak(21) },
  { id: 's50', name: 'Rien ne m’arrête', desc: 'Enchaîner 50 journées parfaites', gold: 300, title: 'Esprit inébranlable', get: streak(50) },
  { id: 's100', name: 'Cent jours', desc: 'Enchaîner 100 journées parfaites', gold: 600, title: 'Force de la nature', get: streak(100) },

  { id: 'w10', name: 'Dix à la semaine', desc: 'Réussir 10 défis hebdomadaires', gold: 80, get: count('week', 10) },
  { id: 'm6', name: 'Vision longue', desc: 'Réussir 6 défis mensuels', gold: 120, get: count('month', 6) },
  { id: 'y1', name: 'Serment tenu', desc: 'Réussir un défi annuel', gold: 300, title: 'Maîtrise du temps', get: count('year', 1) },

  { id: 'l5', name: 'Montée en puissance', desc: 'Atteindre le niveau 5', gold: 40, get: level(5) },
  { id: 'rD', name: 'Rang D', desc: 'Atteindre le niveau 10', gold: 80, title: 'Recrue prometteuse', get: level(RANKS[1].from) },
  { id: 'rC', name: 'Rang C', desc: 'Atteindre le niveau 20', gold: 150, title: 'Fine lame', get: level(RANKS[2].from) },
  { id: 'rB', name: 'Rang B', desc: 'Atteindre le niveau 30', gold: 250, title: 'Élite', get: level(RANKS[3].from) },
  { id: 'rA', name: 'Rang A', desc: 'Atteindre le niveau 40', gold: 400, title: 'Terreur des donjons', get: level(RANKS[4].from) },
  { id: 'rS', name: 'Rang S', desc: 'Atteindre le niveau 50', gold: 1000, title: 'Puissance souveraine', get: level(RANKS[5].from) },

  { id: 't25', name: 'Spécialité', desc: 'Porter une stat à 25', gold: 60, get: top(25) },
  { id: 't50', name: 'Maîtrise', desc: 'Porter une stat à 50', gold: 150, title: 'Talent rare', get: top(50) },
  { id: 't100', name: 'Au sommet', desc: 'Porter une stat à 100', gold: 400, title: 'Prodige', get: top(100) },
  { id: 'bal', name: 'Équilibre', desc: 'Porter les 8 stats à 15', gold: 100, title: 'Équilibre parfait', get: (c) => [c.low, 15] },
  { id: 'all4', name: 'Sur tous les fronts', desc: 'Réussir un défi dans les 4 domaines le même jour', gold: 60, get: count('all4', 1) },

  { id: 'g1', name: 'Premier donjon', desc: 'Terminer un objectif', gold: 80, get: count('goal', 1) },
  { id: 'g5', name: 'Cinq donjons', desc: 'Terminer 5 objectifs', gold: 200, title: 'Fléau des donjons', get: count('goal', 5) },
  { id: 'g12', name: 'Un an de conquêtes', desc: 'Terminer 12 objectifs', gold: 500, title: 'Conquête éternelle', get: count('goal', 12) },

  { id: 'k1', name: 'Premier boss', desc: 'Vaincre un boss de la semaine', gold: 60, title: 'Lame levée', get: count('boss', 1) },
  { id: 'k5', name: 'Cinq têtes', desc: 'Vaincre 5 boss', gold: 150, title: 'Cauchemar des boss', get: count('boss', 5) },
  { id: 'k20', name: 'Saison de chasse', desc: 'Vaincre 20 boss', gold: 400, get: count('boss', 20) },
  { id: 'kall', name: 'Bestiaire complet', desc: 'Gagner les 16 reliques', gold: 800, title: 'Ombre souveraine', get: (c) => [c.relics, BOSSES.length] },
  { id: 'r3', name: 'Équipement complet', desc: 'Porter 3 reliques à la fois', gold: 80, get: (c) => [c.worn, 3] },

  { id: 'x1', name: 'Campagne menée', desc: 'Terminer une campagne', gold: 200, title: 'Stratège', get: count('camp', 1) },
  { id: 'x3', name: 'Trois campagnes', desc: 'Terminer 3 campagnes', gold: 400, title: 'Main de maître', get: count('camp', 3) },
  { id: 'c7', name: 'Première brèche', desc: 'Tenir 7 jours d’affilée contre une malédiction', gold: 60, get: count('hold', 7) },
  { id: 'v10', name: 'Non merci', desc: 'Repousser 10 envies', gold: 60, get: count('resist', 10) },
  { id: 'c1', name: 'Chaînes brisées', desc: 'Briser une malédiction', gold: 300, title: 'Liberté retrouvée', get: count('quit', 1) },

  { id: 'o10', name: 'Rien ne traîne', desc: 'Régler 10 quêtes secondaires', gold: 50, get: count('once', 10) },
  { id: 'o100', name: 'Liste vide', desc: 'Régler 100 quêtes secondaires', gold: 250, title: 'Efficacité redoutable', get: count('once', 100) },
  { id: 'f10', name: 'Montre en main', desc: 'Faire 10 séances au chrono', gold: 50, get: count('timer', 10) },
  { id: 'f600', name: 'Dix heures pleines', desc: 'Cumuler 10 heures au chrono', gold: 150, title: 'Calme olympien', get: (c) => [Math.floor(c.count.focus / 60), 10] },

  { id: 'h7', name: 'Introspection', desc: 'Noter ton humeur 7 jours', gold: 40, get: count('mood', 7) },
  { id: 'h30', name: 'Carnet de bord', desc: 'Noter ton humeur 30 jours', gold: 120, title: 'Regard lucide', get: count('mood', 30) },
  { id: 'h100', name: 'Cent pages', desc: 'Noter ton humeur 100 jours', gold: 300, title: 'Mémoire vive', get: count('mood', 100) },

  { id: 'w4', name: 'Regard en arrière', desc: 'Écrire 4 bilans de semaine', gold: 80, get: count('review', 4) },
  { id: 'n30', name: 'Les chiffres parlent', desc: 'Noter 30 mesures', gold: 60, get: count('meas', 30) },

  { id: 'b5', name: 'Curiosité', desc: 'Réussir 5 quêtes surprises', gold: 40, get: count('bonus', 5) },
  { id: 'b30', name: 'Goût du risque', desc: 'Réussir 30 quêtes surprises', gold: 150, title: 'Tête brûlée', get: count('bonus', 30) },
  { id: 'e10', name: 'Avant tout le monde', desc: 'Réussir 10 défis avant 8 h du matin', gold: 60, title: 'Première lueur', get: count('early', 10) },
  { id: 'ny', name: 'Bonne résolution', desc: 'Réussir un défi un 1er janvier', gold: 50, title: 'Nouveau départ', get: count('ny', 1) },
  { id: 'ko', name: 'Renaissance', desc: 'Se relever après être tombé à 0 PV', gold: 50, title: 'Phénix', get: count('ko', 1) },
  { id: 'buy', name: 'Bien mérité', desc: 'S’offrir une première récompense', gold: 10, get: count('buy', 1) },
  { id: 'au1', name: 'Coffre plein', desc: 'Gagner 1 000 pièces d’or au total', gold: 50, get: count('gold', 1000) },
  { id: 'au10', name: 'Trésor royal', desc: 'Gagner 10 000 pièces d’or au total', gold: 300, title: 'Mains d’or', get: count('gold', 10000) },
];

export const achievement = (id) => ACHIEVEMENTS.find((a) => a.id === id);

export const titleOf = (s) => (s.title && s.ach[s.title] && achievement(s.title)?.title) || null;

export function context(s, today) {
  const values = STAT_IDS.map((id) => statValue(s, id));
  return {
    done: s.count.done,
    count: s.count,
    perfect: perfectDays(s, today),
    streak: bestStreak(s, today),
    level: levelOf(s.xp),
    top: Math.max(...values),
    low: Math.min(...values),
    relics: Object.keys(s.relics).length,
    worn: s.worn.length,
  };
}

/** Les 4 domaines ont-ils tous reçu de l'XP ce jour-là ? */
export function allDomains(s, day) {
  const sx = s.days[day]?.sx || {};
  const hit = new Set(STAT_IDS.filter((id) => sx[id] > 0).map((id) => STATS[id].dom));
  return hit.size === Object.keys(DOMAINS).length;
}

/** Débloque ce qui doit l'être et renvoie les nouveaux succès. */
export function unlock(s, t) {
  const c = context(s, t.today);
  const fresh = ACHIEVEMENTS.filter((a) => {
    if (s.ach[a.id]) return false;
    const [n, goal] = a.get(c);
    return n >= goal;
  });
  for (const a of fresh) {
    s.ach[a.id] = t.now;
    s.gold += a.gold;
    if (a.title && !s.title) s.title = a.id;
  }
  return fresh;
}
