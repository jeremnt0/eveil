// Le contenu du jeu : bibliothèque de défis, quêtes surprises, rattrapages, récompenses.
// Pour ajouter une idée, copie une ligne : [titre, difficulté 1-4, cible, unité, pas du bouton +].
// Sans cible, le défi est une simple case à cocher.

const IDEAS = {
  for: {
    day: [
      ['Faire des pompes', 2, 20, 'pompes', 5],
      ['Faire des squats', 1, 30, 'squats', 10],
      ['Bouger au moins 30 minutes', 2, 30, 'min', 10],
      ['Tenir la planche', 2, 60, 's', 15],
      ['Prendre les escaliers plutôt que l’ascenseur', 1],
      ['Faire des abdos', 2, 20, 'abdos', 5],
      ['Mobilité au réveil', 1, 5, 'min', 5],
    ],
    week: [
      ['Séances de sport', 3, 3, 'séances'],
      ['Courir', 3, 10, 'km'],
      ['Séances d’étirements', 1, 3, 'séances'],
      ['Essayer un exercice que je n’ai jamais fait', 1],
      ['Sortie à vélo ou à la piscine', 2],
      ['Marcher dans la semaine', 2, 20, 'km', 2],
    ],
    month: [
      ['Séances de sport du mois', 3, 12, 'séances'],
      ['Battre un de mes records', 3],
      ['Marcher ou courir 60 km', 2, 60, 'km', 5],
      ['Participer à une séance collective', 2],
    ],
    year: [
      ['Séances de sport de l’année', 4, 150, 'séances'],
      ['Courir 10 km sans m’arrêter', 3],
      ['Enchaîner 50 pompes d’affilée', 4],
      ['Finir une course ou un défi sportif', 4],
    ],
  },
  vit: {
    day: [
      ['Boire assez d’eau', 1, 8, 'verres'],
      ['Me coucher avant 23 h', 2],
      ['Dormir au moins 7 heures', 2],
      ['Manger des fruits et légumes', 2, 5, 'portions'],
      ['Marcher', 2, 8000, 'pas', 1000],
      ['Pas de sucre ajouté', 3],
      ['Prendre un vrai petit-déjeuner', 1],
      ['Pas d’alcool aujourd’hui', 2],
      ['Prendre mon traitement ou mes vitamines', 1],
      ['Prendre la lumière du jour', 1, 10, 'min', 5],
    ],
    week: [
      ['Cuisiner maison', 2, 4, 'repas'],
      ['Nuits d’au moins 7 heures', 3, 5, 'nuits'],
      ['Soirs sans écran au lit', 2, 4, 'soirs'],
      ['Semaine sans fast-food', 2],
      ['Repas préparés à l’avance', 2, 3, 'repas'],
      ['Repas sans viande', 1, 3, 'repas'],
    ],
    month: [
      ['Tester de nouvelles recettes équilibrées', 2, 4, 'recettes'],
      ['Jours sans alcool', 2, 25, 'jours'],
      ['Prendre le rendez-vous santé que je repousse', 2],
      ['Grasse matinée sans réveil', 1],
    ],
    year: [
      ['Faire un bilan de santé complet', 2],
      ['Nuits d’au moins 7 heures dans l’année', 4, 250, 'nuits'],
      ['Garder un rythme de sommeil régulier pendant 6 mois', 3, 6, 'mois'],
      ['Visites de suivi : dentiste, vue, généraliste', 2, 3, 'visites'],
    ],
  },
  int: {
    day: [
      ['Lire', 1, 10, 'pages', 5],
      ['Étudier ou me former', 2, 30, 'min', 10],
      ['Pratiquer une langue', 2, 15, 'min', 5],
      ['Apprendre des mots nouveaux', 1, 5, 'mots'],
      ['Remplacer une série par un documentaire', 1],
      ['Écouter un podcast instructif', 1, 20, 'min', 10],
      ['Résoudre un problème de logique', 2],
    ],
    week: [
      ['Lire dans la semaine', 2, 70, 'pages', 10],
      ['Sessions d’étude sans téléphone', 3, 3, 'sessions'],
      ['Écrire un résumé de ce que j’ai appris', 2],
      ['Finir un chapitre ou un module de cours', 2],
      ['Voir un film en version originale', 1],
      ['Réviser mes fiches', 2, 3, 'sessions'],
    ],
    month: [
      ['Finir un livre', 2],
      ['Terminer une formation en ligne', 3],
      ['Retenir 100 mots d’une langue', 3, 100, 'mots', 10],
      ['Visiter un musée ou un lieu chargé d’histoire', 1],
    ],
    year: [
      ['Lire des livres', 3, 12, 'livres'],
      ['Obtenir une certification ou un diplôme', 4],
      ['Tenir une vraie conversation dans une autre langue', 4],
      ['Suivre une formation du début à la fin', 3],
    ],
  },
  cre: {
    day: [
      ['Dessiner, écrire ou jouer de la musique', 2, 15, 'min', 5],
      ['Noter trois idées', 1, 3, 'idées'],
      ['Prendre une photo qui raconte ma journée', 1],
      ['Avancer un projet perso, même un peu', 2, 20, 'min', 10],
      ['Jouer d’un instrument', 2, 15, 'min', 5],
      ['Cuisiner sans recette', 1],
    ],
    week: [
      ['Heures sur mon projet perso', 3, 3, 'h'],
      ['Montrer une création à quelqu’un', 3],
      ['Tester une technique ou un outil nouveau', 1],
      ['Écrire une page, sur n’importe quoi', 2],
      ['Faire une balade photo', 1],
      ['Réparer ou fabriquer quelque chose', 2],
    ],
    month: [
      ['Terminer une création de A à Z', 3],
      ['Voir une expo, un concert ou un spectacle', 1],
      ['Suivre un tutoriel jusqu’au bout', 2],
      ['Réaménager un coin de chez moi', 2],
    ],
    year: [
      ['Terminer mon grand projet créatif', 4],
      ['Créer une chose par semaine', 4, 52, 'créations'],
      ['Apprendre un nouvel art ou un instrument', 3],
      ['Publier ou exposer une création', 4],
    ],
  },
  cha: {
    day: [
      ['Prendre des nouvelles d’un proche', 1],
      ['Faire un compliment sincère', 1],
      ['Manger sans regarder mon téléphone', 1],
      ['Lancer une conversation avec quelqu’un', 3],
      ['Écouter quelqu’un sans l’interrompre', 2],
      ['Remercier sincèrement', 1, 3, 'fois'],
      ['Du temps en famille, sans écran', 2, 30, 'min', 10],
    ],
    week: [
      ['Voir un ami ou la famille', 2],
      ['Appeler des proches', 1, 2, 'appels'],
      ['Sortir une fois de ma zone de confort', 3],
      ['Dire non quand je pense non', 3],
      ['Proposer une activité à quelqu’un', 2],
      ['Un moment à deux, sans téléphone', 2],
    ],
    month: [
      ['Organiser une sortie ou un repas', 2],
      ['Faire la connaissance de quelqu’un', 3],
      ['Participer à un club, un cours ou un événement', 2],
      ['Écrire une vraie lettre', 2],
    ],
    year: [
      ['Prendre la parole en public', 4],
      ['Partir en week-end avec des proches', 2],
      ['Donner du temps à une association', 3, 10, 'h'],
      ['Retrouver un ami perdu de vue', 3],
    ],
  },
  sag: {
    day: [
      ['Méditer', 2, 10, 'min', 5],
      ['Écrire trois choses positives', 1, 3, 'choses'],
      ['Tenir mon journal du soir', 1],
      ['Moins d’une heure de réseaux sociaux', 3],
      ['Respirer cinq minutes au calme', 1, 5, 'min'],
      ['Marcher dehors sans téléphone', 1, 15, 'min', 5],
      ['Couper les notifications pendant deux heures', 2],
    ],
    week: [
      ['Marcher dans la nature', 1],
      ['Une demi-journée sans écran', 3],
      ['Faire le bilan de ma semaine', 2],
      ['Séances de méditation', 2, 4, 'séances'],
      ['Un moment rien que pour moi', 1],
      ['Une soirée entière sans téléphone', 3],
    ],
    month: [
      ['Jours sans réseaux sociaux', 3, 4, 'jours'],
      ['Faire le point sur mes objectifs', 1],
      ['Régler une chose qui me pèse', 4],
      ['Passer une journée dans la nature', 2],
    ],
    year: [
      ['Méditer tout au long de l’année', 4, 200, 'séances'],
      ['Prendre une vraie semaine de repos', 2],
      ['Écrire une lettre à mon moi de l’an prochain', 1],
      ['Un week-end complètement déconnecté', 3],
    ],
  },
  dis: {
    day: [
      ['Faire mon lit', 1],
      ['Commencer par la tâche la plus importante', 3],
      ['Travail concentré, sans distraction', 2, 60, 'min', 15],
      ['Me lever au premier réveil', 2],
      ['Préparer la journée de demain', 1],
      ['Ranger pendant dix minutes', 1, 10, 'min', 5],
      ['Vider l’évier avant de dormir', 1],
      ['Arriver à l’heure partout', 2],
      ['Traiter mes mails en une seule fois', 2],
    ],
    week: [
      ['Planifier ma semaine', 1],
      ['Grand ménage', 2],
      ['Vider ma boîte mail', 2],
      ['Sessions de travail concentré', 3, 5, 'sessions'],
      ['Faire les courses avec une liste', 1],
      ['Me séparer d’objets inutiles', 1, 10, 'objets', 2],
    ],
    month: [
      ['Finir une tâche que je repousse', 3],
      ['Trier une pièce ou un placard', 2],
      ['Mettre mes papiers à jour', 2],
      ['Sauvegarder mes photos et mes fichiers', 1],
    ],
    year: [
      ['Mener un projet important jusqu’au bout', 4],
      ['Tenir une même habitude 200 jours', 4, 200, 'jours'],
      ['Faire évoluer ma situation professionnelle', 4],
      ['Mettre tous mes papiers en ordre', 3],
    ],
  },
  ftn: {
    day: [
      ['Noter mes dépenses', 1],
      ['Aucun achat impulsif', 2],
      ['Préparer mon repas du midi', 1],
      ['Mettre une pièce de côté', 1],
      ['Comparer avant d’acheter', 1],
      ['Chercher une piste de revenu', 3, 20, 'min', 10],
    ],
    week: [
      ['Faire le point sur mon budget', 1],
      ['Mettre de l’argent de côté', 2, 20, '€', 5],
      ['Jours sans rien dépenser', 2, 3, 'jours'],
      ['Travailler sur une source de revenus', 3, 2, 'h'],
      ['Cuisiner plutôt que commander', 2, 3, 'repas'],
    ],
    month: [
      ['Épargner', 3, 100, '€', 10],
      ['Résilier un abonnement inutile', 1],
      ['Vendre un objet qui ne me sert plus', 2],
      ['Comparer une assurance ou un forfait', 2],
    ],
    year: [
      ['Épargner dans l’année', 4, 1000, '€', 50],
      ['Constituer un mois de dépenses d’avance', 4],
      ['Négocier mon salaire ou mes tarifs', 4],
      ['Rembourser une dette', 4],
    ],
  },
};

export const LIBRARY = Object.entries(IDEAS).flatMap(([stat, byCad]) =>
  Object.entries(byCad).flatMap(([cad, list]) =>
    list.map(([title, diff, target = 1, unit = '', step = 1]) => ({ stat, cad, title, diff, target, unit, step }))
  )
);

/** Quêtes surprises : le Système en propose une par jour, dans ta stat la moins entraînée. */
export const SURPRISES = {
  for: [
    'Faire 50 jumping jacks d’une traite',
    'Tenir la chaise contre un mur pendant 1 minute',
    'Descendre un arrêt plus tôt et finir à pied',
    'Faire 10 squats à chaque passage dans la cuisine',
    'Étirer tout le corps pendant 8 minutes',
    'Porter les courses sans chariot, ou monter 5 étages',
    'Danser sur trois morceaux, à fond',
    'Faire dix pompes à trois moments de la journée',
    'Marcher une demi-heure en téléphonant',
    'Tenir en équilibre une minute sur chaque pied',
  ],
  vit: [
    'Finir la douche par 30 secondes d’eau froide',
    'Manger un fruit ou un légume jamais goûté',
    'Aucun écran pendant la dernière heure de la journée',
    'Marcher 15 minutes juste après un repas',
    'Remplacer toutes les boissons sucrées par de l’eau',
    'Se coucher 30 minutes plus tôt que d’habitude',
    'Prendre la lumière du jour 10 minutes le matin',
    'Préparer un repas avec cinq légumes différents',
    'Boire un grand verre d’eau à chaque repas',
    'Faire une sieste de 20 minutes, pas une de plus',
  ],
  int: [
    'Expliquer à voix haute une notion apprise récemment',
    'Apprendre à situer 5 pays sur une carte',
    'Lire un article long jusqu’au bout, sans zapper',
    'Retenir un numéro de téléphone par cœur',
    'Chercher l’origine de trois mots du quotidien',
    'Résoudre un sudoku ou un problème de logique',
    'Regarder une conférence et en noter trois idées',
    'Apprendre un poème ou une citation par cœur',
    'Calculer de tête le total des courses',
    'Se renseigner sur un pays dont tu ne sais rien',
  ],
  cre: [
    'Dessiner l’objet posé devant toi, en 5 minutes',
    'Écrire une histoire en six mots',
    'Photographier la même chose sous cinq angles',
    'Inventer une recette avec ce qu’il reste au frigo',
    'Réorganiser un coin de la pièce autrement',
    'Lister dix usages d’une cuillère',
    'Fredonner une mélodie inventée et l’enregistrer',
    'Écrire la première phrase d’un roman',
    'Prendre un chemin jamais emprunté et noter trois détails',
    'Inventer un nouveau nom pour cinq objets',
  ],
  cha: [
    'Écrire à une personne perdue de vue',
    'Remercier quelqu’un pour une chose précise',
    'Sourire et dire bonjour à cinq personnes',
    'Demander « et toi, comment ça va vraiment ? »',
    'Rendre un service sans qu’on te le demande',
    'Appeler au lieu d’envoyer un message',
    'Poser trois questions sincères dans une conversation',
    'Envoyer une vieille photo à la personne qui est dessus',
    'Demander un conseil à quelqu’un que tu admires',
    'Inviter quelqu’un à boire un café cette semaine',
  ],
  sag: [
    'Rester 10 minutes sans rien faire, sans téléphone',
    'Noter ce qui t’a énervé, puis le relativiser en une phrase',
    'Pardonner une petite erreur, la tienne ou celle d’un autre',
    'Regarder le ciel pendant 5 minutes',
    'Faire une seule chose à la fois pendant une heure',
    'Écrire trois réussites de la semaine',
    'Couper les notifications jusqu’à ce soir',
    'Manger un repas entier en silence, lentement',
    'Dire à voix haute trois qualités que tu as',
    'Écouter un album en entier, sans rien faire d’autre',
  ],
  dis: [
    'Faire tout de suite une tâche de moins de deux minutes',
    'Vider le sac, les poches ou le bureau du téléphone',
    'Travailler 25 minutes montre en main',
    'Supprimer 20 photos ou fichiers inutiles',
    'Répondre au message en attente depuis trop longtemps',
    'Préparer les vêtements de demain dès ce soir',
    'Ranger un tiroir de fond en comble',
    'Se désabonner de cinq newsletters',
    'Finir une chose commencée avant d’en ouvrir une autre',
    'Nettoyer son téléphone, dedans et dehors',
  ],
  ftn: [
    'Passer une journée entière sans rien acheter',
    'Comparer le prix d’un abonnement et tenter mieux',
    'Vérifier les trois derniers relevés de compte',
    'Mettre un objet en vente',
    'Attendre 24 heures avant le prochain achat plaisir',
    'Calculer combien coûte une heure de ton travail',
    'Mettre de côté le prix d’un café',
    'Résilier un essai gratuit avant qu’il devienne payant',
    'Faire la liste de tes abonnements et de leur prix',
    'Cuisiner avec ce qu’il y a déjà dans les placards',
  ],
};

/** À 0 PV, le Système propose trois de ces quêtes de rattrapage. */
export const RECOVERIES = [
  'Marcher 15 minutes dehors, téléphone en poche',
  'Ranger une pièce pendant 20 minutes',
  'Appeler un proche et prendre de ses nouvelles',
  'Faire 30 squats puis 1 minute de planche',
  'Écrire ce qui t’a fait décrocher, et une chose à changer',
  'Lire 15 pages d’une traite',
  'Faire la tâche que tu repousses depuis le plus longtemps',
  'Se coucher une heure plus tôt ce soir',
  'Méditer ou respirer au calme pendant 10 minutes',
  'Prendre une douche, s’habiller et sortir 10 minutes',
  'Préparer un vrai repas et le manger assis, sans écran',
  'Écrire trois choses qui vont bien malgré tout',
];

/** Récompenses de départ dans la boutique : à remplacer par les tiennes. */
export const REWARDS = [
  ['Un épisode de série', 40],
  ['Une heure de jeu vidéo', 60],
  ['Commander à manger', 350],
  ['Un petit plaisir à 20 €', 800],
  ['Une journée off sans culpabiliser', 1000],
];

/** Idées de quêtes secondaires, pour amorcer la liste. */
export const SIDE_IDEAS = ['Prendre un rendez-vous', 'Payer une facture', 'Répondre à un message', 'Réparer quelque chose'];

/** Ce qu'on veut souvent arrêter, avec la stat que ça entraîne. */
export const QUIT_IDEAS = [
  ['Fumer', 'vit'],
  ['Boire en semaine', 'vit'],
  ['Grignoter le soir', 'vit'],
  ['Scroller au lit', 'sag'],
  ['Me ronger les ongles', 'dis'],
  ['Achats impulsifs', 'ftn'],
];

/** Mesures courantes : nom, unité, et le sens qui fait plaisir quand il y en a un. */
export const MEASURE_IDEAS = [
  ['Sommeil', 'h', 'up'],
  ['Poids', 'kg', ''],
  ['Temps d’écran', 'h', 'down'],
  ['Pas', 'pas', 'up'],
  ['Épargne', '€', 'up'],
  ['Tour de taille', 'cm', ''],
];

/** Modèles d'objectifs proposés quand la liste est vide. */
export const GOAL_IDEAS = [
  { title: 'Épargner 1 000 €', kind: 'count', stat: 'ftn', diff: 3, from: 0, target: 1000, unit: '€', step: 50 },
  { title: 'Lire 12 livres', kind: 'count', stat: 'int', diff: 2, from: 0, target: 12, unit: 'livres', step: 1 },
  {
    title: 'Courir un 10 km',
    kind: 'steps',
    stat: 'for',
    diff: 3,
    steps: ['Courir 20 min sans pause', 'Courir 5 km', 'Courir 8 km', 'M’inscrire à une course', 'Finir le 10 km'],
  },
];
