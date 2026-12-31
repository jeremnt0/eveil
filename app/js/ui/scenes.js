// Les grandes annonces : rapport du matin, niveau supérieur, donjon terminé, coffre, nouveautés…

import { CADS, longDay, periodLabel } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { isDone, pointsLeft } from '../engine/queries.js';
import { AURAS, CLASS_LEVEL, classOf, ITEMS, LEVEL_HEAL, passives, POINTS_PER_LEVEL } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { act, clock, keepCopy } from '../store.js';
import { LootScene } from './boss.js';
import { CampaignEnd, StageScene } from './campaigns.js';
import { Icon } from './icons.js';
import { nf, plural, Window } from './kit.js';
import { MoodPick, noteMood } from './mood.js';
import { Row } from './quests.js';
import { RecapScene } from './recap.js';
import { Badge } from './status.js';
import { closeSheet, getTab, go, nextScene, present, toast } from './stage.js';

/* ---------------------------------------------------- annonces en file */

export function Scene({ data, s, today }) {
  if (data.type === 'loot') return html`<${LootScene} data=${data} />`;
  if (data.type === 'stage') return html`<${StageScene} data=${data} />`;
  if (data.type === 'camp') return html`<${CampaignEnd} data=${data} s=${s} />`;
  if (data.type === 'recap') return html`<${RecapScene} data=${data} s=${s} today=${today} />`;
  if (data.type === 'news') return html`<${News} />`;
  if (data.type === 'freed') {
    return html`
      <${Window} title="Malédiction brisée" tone="violet" onCancel=${nextScene}>
        <p class="say">${data.title}</p>
        <p class="center">${plural(data.n, 'jour tenu', 'jours tenus')}. Elle n’a plus de prise sur toi. Butin total : ${nf(data.xp)} XP.</p>
        <div class="btns col"><button type="button" class="btn main" onClick=${nextScene}>Continuer</button></div>
      <//>
    `;
  }
  if (data.type === 'level') {
    const left = pointsLeft(s);
    const reveal = data.from < CLASS_LEVEL && data.to >= CLASS_LEVEL && classOf(s);
    const aura = data.rank && Object.values(AURAS).find((a) => a.rank === data.rank);
    return html`
      <${Window} title="Notification" onCancel=${nextScene} tone=${data.rank ? 'gold' : ''}>
        ${data.rank
          ? html`<div class="rankup"><${Badge} rank=${data.rank} size=${120} /></div><p class="say">Promotion au rang ${data.rank}</p>`
          : html`<p class="say">Niveau supérieur</p>`}
        <p class="jump"><span>${data.from}</span><${Icon} name="right" size=${28} /><b>${data.to}</b></p>
        <p class="center">+${POINTS_PER_LEVEL * (data.to - data.from)} points de stat, et ${Math.round((LEVEL_HEAL + passives(s).levelHeal) * 100)} % de tes PV reviennent.</p>
        ${reveal && html`<p class="reveal"><small>Ta classe se révèle</small><b>${reveal}</b></p>`}
        ${aura && html`<p class="hint center gap">Nouvelle couleur du Système dans les Réglages : ${aura.name}.</p>`}
        <div class="btns col">
          ${left > 0 &&
          html`<button
            type="button"
            class="btn main"
            onClick=${() => {
              nextScene();
              closeSheet();
              go('statut');
            }}
          >Répartir mes points</button>`}
          <button type="button" class=${left > 0 ? 'link dim' : 'btn main'} onClick=${nextScene}>Continuer</button>
        </div>
      <//>
    `;
  }
  if (data.type === 'goal') {
    return html`
      <${Window} title="Donjon terminé" tone="gold" onCancel=${nextScene}>
        <p class="say">${data.title}</p>
        <p class="center">Les quatre étages sont tombés. Butin total : ${nf(data.xp)} XP. Prends une minute pour savourer.</p>
        <div class="btns col"><button type="button" class="btn gold" onClick=${nextScene}>Continuer</button></div>
      <//>
    `;
  }
  if (data.type === 'chest') {
    return html`
      <${Window} title="Coffre du jour" tone="gold" onCancel=${nextScene}>
        <ul class="loot">
          <li><${Icon} name="coin" size=${34} /><b>+${data.gold} or</b></li>
          ${data.item && html`<li><${Icon} name=${data.item} size=${34} /><b>${ITEMS[data.item].name}</b><small>${ITEMS[data.item].effect}</small></li>`}
        </ul>
        <div class="btns col"><button type="button" class="btn gold" onClick=${nextScene}>Prendre</button></div>
      <//>
    `;
  }
  return null;
}

/* ------------------------------------------------------------ nouveautés */

const NEWS = [
  ['trophy', 'Un boss par semaine', 'Chaque défi réussi le blesse. S’il tombe avant dimanche soir, tu prends sa relique.'],
  ['shield', 'Un équipement', 'Porte jusqu’à trois reliques, chacune avec son pouvoir, depuis ton Statut.'],
  ['check', 'Les quêtes secondaires', 'Ce qui se fait une seule fois : un appel, une facture, un rendez-vous.'],
  ['lock', 'Les malédictions', 'Ce que tu veux arrêter. Chaque jour tenu les affaiblit, craquer n’efface rien.'],
  ['flag', 'Neuf campagnes guidées', 'Sommeil, sport, écrans, budget… Une étape par semaine, à ton rythme.'],
  ['clock', 'Un chrono', 'Touche le triangle d’un défi en minutes : il se remplit tout seul.'],
  ['edit', 'Un oubli se corrige', 'Ouvre un défi et touche un des sept derniers jours.'],
  ['review', 'Des mesures', 'Poids, sommeil, épargne : la courbe est dans ton Bilan.'],
];

/** Montrées une seule fois, après une mise à jour. */
function News() {
  const done = () => {
    act((d) => void (d.news = E.NEWS));
    nextScene();
  };
  return html`
    <${Window} title="Mise à jour" cls="tall" onCancel=${done}>
      <p class="say">Le Système a évolué</p>
      <ul class="report news">${NEWS.map(([icon, name, text]) => html`<li key=${name}><${Icon} name=${icon} size=${22} /><span><b>${name}</b>${text}</span></li>`)}</ul>
      <div class="btns col"><button type="button" class="btn main" onClick=${done}>Voir mes quêtes</button></div>
    <//>
  `;
}

/* ------------------------------------------------------ rapport du matin */

/** Termine les journées écoulées et annonce ce qu'elles ont coûté ou rapporté. */
export function closeDays() {
  keepCopy();
  const { sum, events } = act((d, t) => E.startDay(d, t));
  if (sum.dmg) play('hurt');
  present(events);
  if (sum.ko) {
    toast({ icon: 'heart', tone: 'red', title: '0 PV : te voilà à terre', text: 'Une quête de rattrapage t’attend en haut de tes quêtes.', stay: 6000 });
  } else if (sum.dmg) {
    toast({ icon: 'heart', tone: 'red', title: `−${sum.dmg} PV`, text: `${plural(sum.missed, 'défi raté', 'défis ratés')}. Une bonne journée et ça repart.` });
  } else if (sum.perfect) {
    toast({ icon: 'flame', tone: 'gold', title: 'Hier était parfait', text: 'Ta série continue.' });
  }
  if (sum.shields) toast({ icon: 'shield', title: 'Bouclier utilisé', text: 'Il a protégé tes PV et ta série.' });
}

const ENDED = { week: 'Semaine terminée', month: 'Mois terminé', year: 'Année terminée' };

export function Report({ s, today, report }) {
  // La liste est figée à l'ouverture : un défi coché reste visible, coché.
  const [items] = useState(report.items);
  const [askMood] = useState(!s.mood[report.yesterday] && report.yesterday >= s.created);
  const start = () => {
    closeSheet();
    if (getTab() === 'quetes') scrollTo(0, 0);
    else go('quetes');
    closeDays();
  };
  const t = clock();
  const preview = E.startDay(structuredClone(s), t).sum;
  const groups = CADS.map((cad) => [cad, items.filter((i) => i.cad === cad)]).filter(([, list]) => list.length);
  const left = items.filter((i) => {
    const q = s.quests.find((x) => x.id === i.id);
    return q && !isDone(s, q, i.key);
  });

  return html`
    <${Window} title="Rapport du matin" cls="tall">
      <p class="center">
        ${report.away > 1 ? `${report.away} jours sans te voir. ` : ''}Ces défis n’étaient pas cochés. Si tu les as faits, valide-les maintenant.
      </p>
      <div class="report">
        ${groups.map(
          ([cad, list]) => html`
            <h3 key=${cad}>${cad === 'day' ? `Hier, ${longDay(report.yesterday)}` : `${ENDED[cad]} : ${periodLabel(cad, list[0].key)}`}</h3>
            <ul class="rows" key=${`${cad}l`}>
              ${list.map((i) => {
                const q = s.quests.find((x) => x.id === i.id);
                return q && html`<${Row} key=${i.id} s=${s} q=${q} qkey=${i.key} today=${today} day=${report.yesterday} plain />`;
              })}
            </ul>
          `
        )}
      </div>
      ${askMood &&
      html`<div class="report-mood">
        <h3>Et ton humeur, hier ?</h3>
        <${MoodPick} value=${s.mood[report.yesterday]?.v} label="Ton humeur hier" onPick=${noteMood(report.yesterday)} />
      </div>`}
      <p class=${`stakes ${preview.dmg ? 'risk' : 'ok'}`}>
        ${preview.dmg
          ? `Il en reste ${left.length} : −${preview.dmg} PV${preview.ko ? ', tu tombes à 0' : ''}.`
          : preview.shields
            ? 'Ton bouclier absorbera les défis restants.'
            : left.length
              ? 'Rien à perdre cette fois.'
              : 'Tout est validé, aucune perte.'}
      </p>
      <div class="btns col"><button type="button" class="btn main" onClick=${start}>Commencer la journée</button></div>
    <//>
  `;
}
