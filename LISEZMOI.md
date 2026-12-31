# Éveil

Une appli de développement personnel en façon de jeu de rôle : défis du jour, de la semaine, du mois et de l'année, objectifs, stats, niveaux et rangs de E à S. Un boss à abattre chaque semaine, des reliques à porter, des campagnes guidées, et un journal d'humeur privé.

Elle s'installe sur le téléphone, marche sans connexion, et ta progression reste sur ton appareil.

**L'appli en ligne : https://jeremnt0.github.io/eveil/**

![Les écrans Quêtes, Statut, Objectifs et Bilan](apercu.jpg)

![Le boss de la semaine, une malédiction, le chrono et une campagne](apercu-aventure.jpg)

![Le journal d'humeur : noter sa journée, voir ce qui fait du bien, relire](apercu-journal.jpg)

## Ce qu'elle sait faire

| | |
| --- | --- |
| **Défis** | Du jour, de la semaine, du mois, de l'année. Rangés par moment de la journée, dans l'ordre que tu veux. |
| **Quêtes secondaires** | Ce qui ne se fait qu'une fois, avec ou sans date. Sans pénalité. |
| **Boss de la semaine** | Seize ennemis tirés de la vraie vie. Chaque défi les blesse, chacun laisse une relique. |
| **Objectifs** | Un chiffre ou des étapes, une échéance, et des défis qui les font avancer tout seuls. |
| **Malédictions** | Ce que tu veux arrêter : jours tenus, argent gardé, cinq minutes guidées pendant une envie. |
| **Campagnes** | Neuf programmes de trois ou quatre semaines, qui montent quand l'étape tient. |
| **Chrono** | Pour les défis en minutes, en heures ou en secondes. Il continue si tu quittes l'appli. |
| **Bilan** | XP, régularité, records, mesures (sommeil, poids…), humeur et ce qui te fait du bien. |
| **Un oubli ?** | Le rapport du matin le rattrape, et la fiche d'un défi corrige les sept derniers jours. |

## L'essayer sur le PC

```
npm start
```

Puis ouvre http://localhost:4173 dans ton navigateur.

## L'installer sur le téléphone

Ouvre https://jeremnt0.github.io/eveil/ sur le téléphone.

- **Android (Chrome)** : touche « Installer » dans le bandeau en haut des quêtes, ou le menu ⋮ puis « Installer l'application ».
- **iPhone (Safari)** : bouton Partager, puis « Sur l'écran d'accueil ». Fais-le avant de commencer ta partie : sur iPhone, l'appli installée ne reprend pas les données de Safari.

## Les rappels

Une appli web ne peut pas sonner à une heure précise toute seule. Dans Réglages, deux solutions :

- **Google Agenda ou un autre agenda** : un événement chaque jour, à l'heure de ton choix.
- **Notifications d'Éveil** (Android, appli installée) : le nombre de quêtes qu'il te reste. C'est Android qui choisit le moment, environ une fois par jour.

## Garder ta progression

Elle n'existe que sur ton téléphone. Dans Réglages, « Sauvegarder » crée un fichier à ranger ailleurs (Drive, mail, PC), et « Restaurer » le relit, par exemple sur un nouveau téléphone. Ce fichier contient aussi le journal d'humeur : ne le partage pas.

## La modifier

| Je veux… | Fichier |
| --- | --- |
| Ajouter des défis à la bibliothèque, des quêtes surprises, des récompenses | `app/js/data/library.js` |
| Changer les boss et leurs reliques | `app/js/data/bosses.js` |
| Changer les campagnes guidées | `app/js/data/campaigns.js` |
| Changer l'XP, les PV perdus, la force des boss, les niveaux, les prix, les étiquettes du journal | `app/js/engine/rules.js` |
| Changer les succès et les titres | `app/js/engine/achievements.js` |
| Changer les couleurs et l'apparence | `app/css/style.css` (les couleurs sont tout en haut) |

Vérifie que les règles tiennent toujours avec `npm test`, puis envoie le changement sur GitHub (branche `main`). Le reste est automatique : les tests repassent, l'appli est mise en ligne en une ou deux minutes, et les téléphones proposent « Nouvelle version prête ». Ta partie est conservée.

## Ce qu'il y a dans le dossier

- `app/` : l'appli elle-même, le seul dossier mis en ligne. `data` est le contenu, `engine` les règles, `ui` les écrans.
- `tests/` : les tests des règles du jeu, dont des années entières simulées.
- `outils/` : le serveur local et l'outil de version.
- `.github/workflows/en-ligne.yml` : la mise en ligne automatique.
