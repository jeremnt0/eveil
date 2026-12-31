# Éveil

Une appli de développement personnel en façon de jeu de rôle : défis du jour, de la semaine, du mois et de l'année, objectifs, stats, niveaux, rangs de E à S, et un journal d'humeur privé.

Elle s'installe sur le téléphone, marche sans connexion, et ta progression reste sur ton appareil.

**L'appli en ligne : https://jeremnt0.github.io/eveil/**

![Les écrans Quêtes, Statut, Objectifs et Bilan](apercu.jpg)

![Le journal d'humeur : noter sa journée, voir ce qui fait du bien, relire](apercu-journal.jpg)

## L'essayer sur le PC

```
npm start
```

Puis ouvre http://localhost:4173 dans ton navigateur.

## L'installer sur le téléphone

Ouvre https://jeremnt0.github.io/eveil/ sur le téléphone.

- **Android (Chrome)** : touche « Installer » dans le bandeau en haut des quêtes, ou le menu ⋮ puis « Installer l'application ».
- **iPhone (Safari)** : bouton Partager, puis « Sur l'écran d'accueil ». Fais-le avant de commencer ta partie : sur iPhone, l'appli installée ne reprend pas les données de Safari.

## Garder ta progression

Elle n'existe que sur ton téléphone. Dans Réglages, « Sauvegarder » crée un fichier à ranger ailleurs (Drive, mail, PC), et « Restaurer » le relit, par exemple sur un nouveau téléphone. Ce fichier contient aussi le journal d'humeur : ne le partage pas.

## La modifier

| Je veux… | Fichier |
| --- | --- |
| Ajouter des défis à la bibliothèque, des quêtes surprises, des récompenses | `app/js/data/library.js` |
| Changer l'XP, les PV perdus, les niveaux, les prix, les étiquettes du journal | `app/js/engine/rules.js` |
| Changer les succès et les titres | `app/js/engine/achievements.js` |
| Changer les couleurs et l'apparence | `app/css/style.css` (les couleurs sont tout en haut) |

Vérifie que les règles tiennent toujours avec `npm test`, puis envoie le changement sur GitHub (branche `main`). Le reste est automatique : les tests repassent, l'appli est mise en ligne en une ou deux minutes, et les téléphones proposent « Nouvelle version prête ». Ta partie est conservée.

## Ce qu'il y a dans le dossier

- `app/` : l'appli elle-même, le seul dossier mis en ligne.
- `tests/` : les tests des règles du jeu, dont une année entière simulée.
- `outils/` : le serveur local et l'outil de version.
- `.github/workflows/en-ligne.yml` : la mise en ligne automatique.
