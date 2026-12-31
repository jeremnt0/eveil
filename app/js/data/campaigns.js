// Les campagnes guidées : une semaine par étape, deux ou trois défis à la fois.
// `slot` relie un défi d'une étape à l'autre : même `slot`, même défi, cible plus haute.

const q = (slot, title, stat, diff, more = {}) => ({ slot, title, stat, diff, cad: 'day', ...more });
const min = (target, step = 5) => ({ target, unit: 'min', step });

export const CAMPAIGNS = [
  {
    id: 'sommeil',
    title: 'Retrouver le sommeil',
    stat: 'vit',
    text: 'Te coucher plus tôt sans te forcer, et te réveiller en forme.',
    care: 'Si tu dors mal depuis des mois, parles-en à un médecin.',
    stages: [
      {
        name: 'Une heure fixe',
        tip: 'Le corps aime la régularité. Choisis une heure de coucher réaliste et garde-la, à vingt minutes près.',
        quests: [q('coucher', 'Me coucher à l’heure choisie', 'vit', 2, { when: 'eve' }), q('ecran', 'Poser le téléphone 30 min avant de dormir', 'sag', 2, { when: 'eve' })],
      },
      {
        name: 'La lumière du matin',
        tip: 'La lumière du jour règle l’horloge interne. Dehors si possible, même sous les nuages.',
        quests: [
          q('lumiere', 'Prendre la lumière du jour', 'vit', 1, { ...min(10), when: 'am' }),
          q('coucher', 'Me coucher à l’heure choisie', 'vit', 2, { when: 'eve' }),
          q('ecran', 'Poser le téléphone 30 min avant de dormir', 'sag', 2, { when: 'eve' }),
        ],
      },
      {
        name: 'Un soir plus calme',
        tip: 'Le café met plusieurs heures à s’effacer. On l’arrête après le déjeuner.',
        quests: [
          q('cafe', 'Pas de café ni de thé après 14 h', 'vit', 1, { when: 'pm' }),
          q('coucher', 'Me coucher à l’heure choisie', 'vit', 2, { when: 'eve' }),
          q('ecran', 'Poser le téléphone 45 min avant de dormir', 'sag', 2, { when: 'eve' }),
        ],
      },
      {
        name: 'Le rythme',
        tip: 'Se lever à la même heure, week-end compris : c’est ce qui tient tout le reste.',
        quests: [
          q('lever', 'Me lever à la même heure', 'dis', 3, { when: 'am' }),
          q('coucher', 'Me coucher à l’heure choisie', 'vit', 2, { when: 'eve' }),
          q('ecran', 'Poser le téléphone une heure avant de dormir', 'sag', 3, { when: 'eve' }),
        ],
      },
    ],
  },
  {
    id: 'sport',
    title: 'Se remettre en mouvement',
    stat: 'for',
    text: 'De quinze à trente minutes d’effort par jour, sans se blesser.',
    care: 'Une douleur vive n’est pas une courbature : arrête-toi et demande un avis.',
    stages: [
      {
        name: 'Se remettre en route',
        tip: 'Marche à un rythme où tu peux encore parler. C’est tout ce qu’on demande cette semaine.',
        quests: [q('marche', 'Marcher', 'for', 1, min(15)), q('squats', 'Faire des squats', 'for', 1, { target: 10, unit: 'squats', step: 5, days: [1, 3, 5] })],
      },
      {
        name: 'Prendre le pli',
        tip: 'Les pompes contre un mur ou sur les genoux comptent autant que les autres.',
        quests: [
          q('marche', 'Marcher', 'for', 1, min(20)),
          q('squats', 'Faire des squats', 'for', 1, { target: 15, unit: 'squats', step: 5, days: [1, 3, 5] }),
          q('pompes', 'Faire des pompes, à ma façon', 'for', 2, { target: 5, unit: 'pompes', step: 1, days: [2, 4, 6] }),
        ],
      },
      {
        name: 'Monter d’un cran',
        tip: 'Marche assez vite pour avoir chaud. Si une séance saute, reprends le lendemain sans rattraper.',
        quests: [
          q('marche', 'Marcher vite', 'for', 2, min(25)),
          q('squats', 'Faire des squats', 'for', 2, { target: 20, unit: 'squats', step: 5, days: [1, 3, 5] }),
          q('pompes', 'Faire des pompes, à ma façon', 'for', 2, { target: 8, unit: 'pompes', step: 2, days: [2, 4, 6] }),
        ],
      },
      {
        name: 'Tenir la distance',
        tip: 'Alterne deux minutes de course et trois de marche si l’envie est là.',
        quests: [
          q('marche', 'Marcher vite ou courir', 'for', 2, min(30)),
          q('squats', 'Faire des squats', 'for', 2, { target: 25, unit: 'squats', step: 5, days: [1, 3, 5] }),
          q('pompes', 'Faire des pompes, à ma façon', 'for', 3, { target: 12, unit: 'pompes', step: 2, days: [2, 4, 6] }),
        ],
      },
    ],
  },
  {
    id: 'ecrans',
    title: 'Décrocher des écrans',
    stat: 'sag',
    text: 'Reprendre la main sur ton téléphone, une habitude à la fois.',
    stages: [
      {
        name: 'Voir clair',
        tip: 'On ne change que ce qu’on regarde en face. Ton téléphone affiche ton temps d’écran dans ses réglages.',
        quests: [q('repas', 'Manger sans téléphone', 'cha', 1), q('temps', 'Noter mon temps d’écran du jour', 'dis', 1, { when: 'eve' })],
      },
      {
        name: 'Couper court',
        tip: 'Le premier réflexe du matin et le dernier du soir sont les plus tenaces. On commence par eux.',
        quests: [
          q('matin', 'Pas de réseaux avant 10 h', 'sag', 2, { when: 'am' }),
          q('repas', 'Manger sans téléphone', 'cha', 1),
          q('nuit', 'Laisser le téléphone hors de la chambre', 'vit', 2, { when: 'eve' }),
        ],
      },
      {
        name: 'Remplacer',
        tip: 'Un vide se remplit tout seul. Décide à l’avance ce que tu feras de ce temps.',
        quests: [
          q('reseaux', 'Moins d’une heure de réseaux sociaux', 'sag', 3),
          q('heure', 'Faire autre chose qu’un écran', 'cre', 2, { ...min(45, 15), when: 'eve' }),
          q('nuit', 'Laisser le téléphone hors de la chambre', 'vit', 2, { when: 'eve' }),
        ],
      },
    ],
  },
  {
    id: 'budget',
    title: 'Remettre l’argent à plat',
    stat: 'ftn',
    text: 'Savoir où part ton argent, puis en garder une partie.',
    stages: [
      {
        name: 'Regarder',
        tip: 'Une semaine sans rien changer. On note, c’est tout.',
        quests: [q('noter', 'Noter mes dépenses', 'ftn', 1, { when: 'eve' })],
      },
      {
        name: 'Trier',
        tip: 'Relis ta semaine : qu’est-ce que tu n’as même pas savouré ? C’est par là qu’on coupe.',
        quests: [q('noter', 'Noter mes dépenses', 'ftn', 1, { when: 'eve' }), q('imprevu', 'Aucun achat imprévu', 'ftn', 2)],
      },
      {
        name: 'Attendre',
        tip: 'Une nuit de sommeil suffit à faire passer beaucoup d’envies.',
        quests: [
          q('midi', 'Préparer mon repas du midi', 'vit', 1, { when: 'am', days: [1, 2, 3, 4, 5] }),
          q('attente', 'Attendre le lendemain avant un achat plaisir', 'ftn', 2),
          q('noter', 'Noter mes dépenses', 'ftn', 1, { when: 'eve' }),
        ],
      },
      {
        name: 'Garder',
        tip: 'Même deux euros. C’est le geste qu’on installe, pas la somme.',
        quests: [
          q('epargne', 'Mettre deux euros de côté', 'ftn', 1),
          q('attente', 'Attendre le lendemain avant un achat plaisir', 'ftn', 2),
          q('noter', 'Noter mes dépenses', 'ftn', 1, { when: 'eve' }),
        ],
      },
    ],
  },
  {
    id: 'oser',
    title: 'Oser',
    stat: 'cha',
    text: 'Prendre ta place avec les autres, un petit pas après l’autre.',
    stages: [
      {
        name: 'Dire bonjour',
        tip: 'Tu regardes la personne, tu souris, tu dis bonjour. Rien de plus.',
        quests: [q('bonjour', 'Dire bonjour en souriant', 'cha', 1, { target: 3, unit: 'fois' })],
      },
      {
        name: 'Ouvrir la conversation',
        tip: 'Une question sincère vaut mieux qu’une phrase parfaite.',
        quests: [q('question', 'Poser une question à quelqu’un que je connais peu', 'cha', 2), q('merci', 'Faire un compliment ou remercier', 'cha', 1)],
      },
      {
        name: 'Donner son avis',
        tip: 'Commence par « pour moi… ». Tu n’as pas à convaincre, seulement à le dire.',
        quests: [
          q('avis', 'Donner mon avis à voix haute', 'cha', 2),
          q('lancer', 'Lancer une conversation', 'cha', 3, { days: [2, 4, 6] }),
          q('merci', 'Faire un compliment ou remercier', 'cha', 1),
        ],
      },
      {
        name: 'Dire non',
        tip: 'Dire non à une demande, c’est dire oui à autre chose. Sans te justifier plus d’une fois.',
        quests: [
          q('non', 'Dire non, ou demander ce dont j’ai besoin', 'cha', 3, { days: [1, 3, 5] }),
          q('avis', 'Donner mon avis à voix haute', 'cha', 2),
          q('lancer', 'Lancer une conversation', 'cha', 3, { days: [2, 4, 6] }),
        ],
      },
    ],
  },
  {
    id: 'calme',
    title: 'Calmer la tempête',
    stat: 'sag',
    text: 'Quelques minutes par jour pour faire redescendre la pression.',
    care: 'Si l’angoisse déborde ou dure, parles-en à un médecin ou à un psychologue.',
    stages: [
      {
        name: 'Respirer',
        tip: 'Cinq secondes pour inspirer, cinq pour expirer. Lance le chrono, il te guide.',
        quests: [q('souffle', 'Respirer lentement', 'sag', 1, min(3, 1))],
      },
      {
        name: 'Poser ce qui pèse',
        tip: 'Ce qui est écrit tourne moins dans la tête. Personne ne lira, pas même toi demain.',
        quests: [q('souffle', 'Respirer lentement', 'sag', 1, min(5, 1)), q('carnet', 'Écrire ce qui me pèse, puis fermer le carnet', 'sag', 1, { when: 'eve' })],
      },
      {
        name: 'S’asseoir',
        tip: 'Quand l’esprit s’échappe, on le ramène doucement. C’est ça, l’exercice.',
        quests: [
          q('souffle', 'Méditer', 'sag', 2, min(8, 2)),
          q('marche', 'Marcher sans téléphone', 'vit', 1, min(15)),
          q('carnet', 'Écrire ce qui me pèse, puis fermer le carnet', 'sag', 1, { when: 'eve' }),
        ],
      },
      {
        name: 'Garder le cap',
        tip: 'Les bons jours aussi. C’est l’entraînement des jours calmes qui sert les jours de tempête.',
        quests: [
          q('souffle', 'Méditer', 'sag', 2, min(10)),
          q('marche', 'Marcher sans téléphone', 'vit', 1, min(20)),
          q('positif', 'Écrire trois choses positives', 'sag', 1, { target: 3, unit: 'choses', when: 'eve' }),
        ],
      },
    ],
  },
  {
    id: 'lecture',
    title: 'Reprendre la lecture',
    stat: 'int',
    text: 'De cinq à vingt pages par jour, sans y penser.',
    stages: [
      {
        name: 'Cinq pages',
        tip: 'Même moment, même endroit. Prends un livre qui te fait envie, pas un livre important.',
        quests: [q('lire', 'Lire', 'int', 1, { target: 5, unit: 'pages', step: 5 })],
      },
      {
        name: 'Dix pages',
        tip: 'Le téléphone dans une autre pièce : c’est lui, le vrai adversaire.',
        quests: [q('lire', 'Lire', 'int', 1, { target: 10, unit: 'pages', step: 5 }), q('loin', 'Éloigner le téléphone pour lire', 'dis', 1)],
      },
      {
        name: 'Vingt pages',
        tip: 'Une idée notée est une idée gardée. Une phrase suffit.',
        quests: [
          q('lire', 'Lire', 'int', 2, { target: 20, unit: 'pages', step: 5 }),
          q('loin', 'Éloigner le téléphone pour lire', 'dis', 1),
          q('idee', 'Noter une idée de ma lecture', 'int', 1),
        ],
      },
    ],
  },
  {
    id: 'demain',
    title: 'En finir avec « demain »',
    stat: 'dis',
    text: 'Commencer plus vite, finir plus souvent.',
    stages: [
      {
        name: 'Deux minutes',
        tip: 'Tout ce qui prend moins de deux minutes se fait tout de suite, sans le noter nulle part.',
        quests: [q('lit', 'Faire mon lit', 'dis', 1, { when: 'am' }), q('petites', 'Régler tout de suite trois petites tâches', 'dis', 1, { target: 3, unit: 'tâches' })],
      },
      {
        name: 'Une priorité',
        tip: 'Une seule. Si tout est important, rien ne l’est.',
        quests: [
          q('priorite', 'Commencer par ma priorité', 'dis', 3, { when: 'am' }),
          q('petites', 'Régler tout de suite trois petites tâches', 'dis', 1, { target: 3, unit: 'tâches' }),
          q('choix', 'Choisir ma priorité de demain', 'dis', 1, { when: 'eve' }),
        ],
      },
      {
        name: 'Vingt-cinq minutes',
        tip: 'Un chrono, une tâche, aucune notification. À la fin, une vraie pause.',
        quests: [
          q('priorite', 'Commencer par ma priorité', 'dis', 3, { when: 'am' }),
          q('focus', 'Travail concentré, sans distraction', 'int', 2, min(25)),
          q('choix', 'Choisir ma priorité de demain', 'dis', 1, { when: 'eve' }),
        ],
      },
      {
        name: 'Le rythme',
        tip: 'Deux blocs dans la journée valent mieux qu’une nuit entière au dernier moment.',
        quests: [
          q('priorite', 'Commencer par ma priorité', 'dis', 3, { when: 'am' }),
          q('focus', 'Travail concentré, sans distraction', 'int', 3, min(50)),
          q('choix', 'Choisir ma priorité de demain', 'dis', 1, { when: 'eve' }),
        ],
      },
    ],
  },
  {
    id: 'creer',
    title: 'Créer tous les jours',
    stat: 'cre',
    text: 'Dessin, écriture, musique, bricolage : peu importe, du moment que tu fais.',
    stages: [
      {
        name: 'Dix minutes',
        tip: 'Le but n’est pas que ce soit bien. Le but est que ce soit fait.',
        quests: [q('creer', 'Créer quelque chose', 'cre', 1, min(10))],
      },
      {
        name: 'Finir petit',
        tip: 'Choisis quelque chose d’assez petit pour le finir dans la semaine.',
        quests: [q('creer', 'Créer quelque chose', 'cre', 2, min(15)), q('idees', 'Noter trois idées', 'cre', 1, { target: 3, unit: 'idées' })],
      },
      {
        name: 'Montrer',
        tip: 'Une personne de confiance suffit. Demande-lui ce qu’elle a aimé, pas ce qui manque.',
        quests: [
          q('creer', 'Créer quelque chose', 'cre', 2, min(20)),
          q('idees', 'Noter trois idées', 'cre', 1, { target: 3, unit: 'idées' }),
          q('montrer', 'Montrer un essai à quelqu’un', 'cha', 3, { days: [6] }),
        ],
      },
    ],
  },
];

export const campaignOf = (id) => CAMPAIGNS.find((c) => c.id === id);
