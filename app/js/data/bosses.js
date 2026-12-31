// Les boss de la semaine : chacun est un obstacle de la vraie vie, avec la stat qui le met en
// difficulté et la relique qu'il laisse. `by` donne la force de la relique aux niveaux I, II et III.
//
// Dessins sur 100 × 100. On trace la moitié gauche, l'autre est son reflet :
//   b : le corps     e : les yeux     l : les traits     c : ce qui reste au centre, sans reflet

const pct = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('fr-FR')} %`;

export const BOSSES = [
  {
    id: 'canape',
    name: 'Le Canapé',
    weak: 'for',
    line: 'Il te garde au chaud. Trop longtemps.',
    relic: { name: 'Ressort d’acier', power: 'armor', by: [0.04, 0.06, 0.08], text: (x) => `−${pct(x)} de dégâts subis` },
    art: {
      b: 'M50 24H28q-8 0-8 8v14h-7q-8 0-8 8v20q0 5 5 5h4l-3 10h9l4-10h26',
      e: 'M28 35l15 6v7l-12-4z',
      l: 'M20 46v14 M20 60l7 9 7-9 8 9 8-9',
    },
  },
  {
    id: 'flemme',
    name: 'La Flemme',
    weak: 'for',
    line: 'Elle commence toujours par « cinq minutes ».',
    relic: { name: 'Gantelet de l’élan', power: 'boss', by: [0.1, 0.15, 0.2], text: (x) => `+${pct(x)} de dégâts aux boss` },
    art: {
      b: 'M50 16C33 16 22 28 20 47 18 62 8 66 6 80c-1 9 8 11 14 5 4-4 9-2 10 3 2 7 12 7 14 0 1-3 3-4 6-4',
      e: 'M26 46l18 3v5c-6 5-15 2-18-8z',
      l: 'M24 44l22 4 M40 69q5-4 10-4',
    },
  },
  {
    id: 'nuit',
    name: 'La Nuit blanche',
    weak: 'vit',
    line: 'Elle te vole tes heures de sommeil, une par une.',
    relic: { name: 'Lanterne du dormeur', power: 'hp', by: [8, 12, 16], text: (x) => `+${x} PV maximum` },
    art: {
      b: 'M50 36q-8-6-16-6C30 18 20 9 6 8c8 9 10 19 9 31-3 16 2 34 14 44 7 6 14 9 21 9',
      e: 'M23 54a10 10 0 1 0 20 0 10 10 0 1 0-20 0zM30 54a3 3 0 1 1 6 0 3 3 0 1 1-6 0z',
      l: 'M24 69q9 5 18 0 M40 81q5-3 10-3',
    },
  },
  {
    id: 'grignoteur',
    name: 'Le Grignoteur',
    weak: 'vit',
    line: 'Il vit au fond du placard, et il a toujours faim.',
    relic: { name: 'Gourde sans fond', power: 'potion', by: [10, 15, 20], text: (x) => `tes potions rendent ${x} PV de plus` },
    art: {
      b: 'M50 16h-6L36 7l-4 12C17 25 8 38 7 55c0 22 18 36 43 36',
      e: 'M31 32l13 5v6l-10-4z',
      l: 'M12 52q38 4 38 4 M14 53l8 13 7-11 8 14 6-13 7 13 M18 70l7-7 7 13 8-9 10 14',
    },
  },
  {
    id: 'scroll',
    name: 'Le Scroll sans fin',
    weak: 'int',
    line: 'Encore une vidéo. Encore une. Encore une.',
    relic: { name: 'Loupe du veilleur', power: 'xp', by: [0.03, 0.045, 0.06], text: (x) => `+${pct(x)} d’XP` },
    art: {
      b: 'M50 5H30q-9 0-9 9v72q0 9 9 9h20',
      c: 'M28 40q22-20 44 0-22 20-44 0zM43 40a7 7 0 1 0 14 0 7 7 0 1 0-14 0z',
      l: 'M21 34C12 34 13 46 4 43 M21 60C11 60 13 74 5 72 M30 67h20 M30 75h20 M30 83h20 M44 12h6',
    },
  },
  {
    id: 'brouillard',
    name: 'Le Brouillard',
    weak: 'int',
    line: 'Il efface ce que tu viens de lire.',
    relic: { name: 'Boussole claire', power: 'elixir', by: [0.1, 0.15, 0.2], text: (x) => `tes élixirs passent à ×${(1.5 + x).toLocaleString('fr-FR')}` },
    art: {
      b: 'M50 20c-7-10-24-9-27 5C10 23 2 37 9 49c-8 9-1 23 11 21 5 12 21 14 30 5',
      e: 'M28 38l15 6v7l-12-4z M17 51l7 3v4l-6-2z M36 58l7 3v4l-6-2z',
      l: 'M12 82h22 M28 90h22 M42 82h8',
    },
  },
  {
    id: 'page',
    name: 'La Page blanche',
    weak: 'cre',
    line: 'Plus tu la fixes, plus elle grandit.',
    relic: { name: 'Plume noire', power: 'crit', by: [0.02, 0.03, 0.04], text: (x) => `+${pct(x)} de chances de critique` },
    art: {
      b: 'M50 7H31L18 20v73l7-7 7 8 7-8 6 8 5-6',
      e: 'M28 42a6 9 0 1 0 12 0 6 9 0 1 0-12 0z',
      l: 'M31 7v13H18 M44 66q0-5 6-5 M44 66q0 5 6 5',
    },
  },
  {
    id: 'routine',
    name: 'La Routine grise',
    weak: 'cre',
    line: 'Lundi ressemble à mardi, qui ressemble à mercredi.',
    relic: { name: 'Prisme', power: 'bonus', by: [0.2, 0.3, 0.4], text: (x) => `+${pct(x)} d’XP sur les quêtes surprises` },
    art: {
      b: 'M50 5L11 27v46l39 22',
      e: 'M18 43l22 12v8L18 51z',
      l: 'M11 27l39 22 M50 49v46 M18 61l22 12 M18 68l22 12 M31 16l19 11',
    },
  },
  {
    id: 'regard',
    name: 'La Peur du regard',
    weak: 'cha',
    line: 'Elle pense à la place des autres.',
    relic: { name: 'Masque fendu', power: 'price', by: [0.04, 0.06, 0.08], text: (x) => `−${pct(x)} sur les prix de la boutique` },
    art: {
      b: 'M50 24C32 24 15 34 3 51c12 17 29 27 47 27',
      c: 'M50 33q11 18 0 36-11-18 0-36z',
      l: 'M50 31a20 20 0 0 0 0 40 M40 24L36 9 M50 23V5 M27 29L18 15 M15 39L4 29 M40 78l-3 13 M27 73l-7 11',
    },
  },
  {
    id: 'silence',
    name: 'Le Silence radio',
    weak: 'cha',
    line: 'Trois mois sans nouvelles, déjà.',
    relic: { name: 'Grelot d’argent', power: 'side', by: [0.2, 0.3, 0.4], text: (x) => `+${pct(x)} d’XP sur les quêtes secondaires` },
    art: {
      b: 'M50 22c-20 0-32 11-32 28 0 11 5 18 11 22v17h21',
      e: 'M18 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0z',
      l: 'M23 12l9 15 M27 43l15 14 M42 43L27 57 M36 72v17 M43 72v17 M50 72v17',
    },
  },
  {
    id: 'tempete',
    name: 'La Tempête',
    weak: 'sag',
    line: 'Tout est urgent. Rien n’est important.',
    relic: { name: 'Galet tiède', power: 'heal', by: [0.1, 0.15, 0.2], text: (x) => `+${pct(x)} de PV rendus par tes défis` },
    art: {
      b: 'M50 6L40 23 23 12l5 20L5 34l17 14L4 63l23 1-4 22 17-11 10 19',
      e: 'M28 40l16 7-5 4 6 7-15-6 4-4z',
      l: 'M36 68l7-5 7 6',
    },
  },
  {
    id: 'juge',
    name: 'Le Juge intérieur',
    weak: 'sag',
    line: 'Il ne note que tes erreurs.',
    relic: { name: 'Miroir doux', power: 'mood', by: [5, 8, 10], text: (x) => `+${x} XP quand tu notes ton humeur` },
    art: {
      b: 'M50 9C35 9 24 15 21 28c-10 3-12 14-5 20-8 6-7 18 2 22-3 9 4 17 13 15 5 5 12 7 19 7',
      e: 'M30 47l14 6v6l-12-4z',
      l: 'M26 38l20 9 M21 28c8 3 8 15-5 20 M16 48c10 2 13 16 2 22 M38 76q6-5 12-5',
    },
  },
  {
    id: 'plustard',
    name: 'Le Plus Tard',
    weak: 'dis',
    line: 'Il promet toujours demain.',
    relic: { name: 'Sablier fêlé', power: 'streakCap', by: [0.05, 0.075, 0.1], text: (x) => `+${pct(x)} au bonus de série maximum` },
    art: {
      b: 'M50 5H17v9c0 19 17 25 23 36-6 11-23 17-23 36v9h33',
      e: 'M26 20l17 7v7l-13-5z',
      l: 'M17 14h33 M17 86h33 M50 50v18 M50 70L33 86',
    },
  },
  {
    id: 'avalanche',
    name: 'L’Avalanche',
    weak: 'dis',
    line: 'Une pile, puis deux, puis une montagne.',
    relic: { name: 'Clé de voûte', power: 'levelHeal', by: [0.1, 0.15, 0.2], text: (x) => `+${pct(x)} de PV rendus à chaque niveau` },
    art: {
      b: 'M50 6L36 25l-6-4L4 85l12-5 8 11 9-9 9 11 8-7',
      e: 'M30 49l14 6v7l-12-5z',
      l: 'M36 25l7 9 7-7 M22 73l9-7 8 9 11-8',
    },
  },
  {
    id: 'achat',
    name: 'L’Achat impulsif',
    weak: 'ftn',
    line: 'En promo. Dernière pièce. Vite.',
    relic: { name: 'Bourse nouée', power: 'gold', by: [0.08, 0.12, 0.16], text: (x) => `+${pct(x)} d’or gagné` },
    art: {
      b: 'M50 36H15L8 93h42',
      e: 'M24 51l18 7v7l-14-5z',
      l: 'M29 36C22 20 28 9 42 6 34 14 35 26 40 36 M23 79l7-7 7 9 7-9 6 7',
    },
  },
  {
    id: 'trou',
    name: 'Le Trou sans fond',
    weak: 'ftn',
    line: 'Deux euros par-ci, trois euros par-là.',
    relic: { name: 'Aimant noir', power: 'chest', by: [0.25, 0.375, 0.5], text: (x) => `+${pct(x)} d’or dans les coffres du jour` },
    art: {
      b: 'M50 9a41 41 0 0 0 0 82',
      c: 'M35 50a15 15 0 1 0 30 0 15 15 0 1 0-30 0zM41 50a9 9 0 1 1 18 0 9 9 0 1 1-18 0z',
      l: 'M50 9v14 M27 17l8 11 M12 34l12 6 M10 58l13-4 M21 79l9-10 M41 90l3-13 M2 62C2 74 24 72 50 62',
    },
  },
];

const byId = Object.fromEntries(BOSSES.map((b) => [b.id, b]));
export const bossOf = (id) => byId[id];

/** Niveaux d'une relique : il faut revaincre son boss pour la renforcer. */
export const RELIC_MAX = 3;
export const ROMAN = ['', 'I', 'II', 'III'];
export const relicText = (id, level) => byId[id].relic.text(byId[id].relic.by[level - 1]);
