// Réglages, sauvegarde, installation et règles du jeu.

import { dayAt, daysBetween, fullDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { AURAS, auraOpen } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useRef, useState } from '../lib/preact.js';
import { askNotices, googleReminder, installed, isApple, saveReminder, stopNotices } from '../phone.js';
import { act, getState, replaceState } from '../store.js';
import { Icon } from './icons.js';
import { Field, Seg, Sheet, Switch } from './kit.js';
import { backup, startInstall } from './notices.js';
import { closeSheet, go, openSheet, toast } from './stage.js';

const setOption = (patch) => act((d) => void Object.assign(d.set, patch));

const BLOCKED = {
  refus: ['Notifications bloquées', 'Autorise-les pour Éveil dans les réglages du téléphone, puis réessaie.'],
  absent: ['Pas disponible ici', 'Il faut Chrome sur Android. Passe par l’agenda, juste en dessous.'],
  'pas-installee': ['Installe d’abord Éveil', 'Android réserve ces rappels aux applis installées. Ouvre-la depuis ton écran d’accueil, puis réessaie.'],
};

async function setNotices(on) {
  if (!on) {
    setOption({ notif: false });
    return stopNotices();
  }
  const got = await askNotices();
  if (got === 'ok') {
    setOption({ notif: true });
    toast({ icon: 'bell', text: 'Rappels activés. Éveil te dira ce qu’il te reste à faire.' });
  } else toast({ icon: 'bell', title: BLOCKED[got][0], text: BLOCKED[got][1], stay: 7000 });
}

export function SettingsSheet({ s }) {
  const [wipe, setWipe] = useState(false);
  return html`
    <${Sheet} title="Réglages">
      <${Field} label="Ton nom" id="s-name">
        <input id="s-name" type="text" maxlength="24" autocomplete="off" value=${s.name} onChange=${(e) => {
          const name = e.currentTarget.value.trim();
          if (name) act((d) => void (d.name = name));
          else e.currentTarget.value = s.name;
        }} />
      <//>

      <h3>Le jeu</h3>
      <${Switch}
        label="Mode repos"
        hint="Vacances, maladie, coup dur : aucun PV perdu, séries gelées."
        on=${s.rest}
        onChange=${(rest) => act((d) => void (d.rest = rest))}
      />
      <${Field} label="PV perdus par défi raté">
        <${Seg}
          label="Dégâts"
          value=${s.set.dmg}
          onChange=${(dmg) => setOption({ dmg })}
          options=${[
            { id: 0, label: 'Aucun' },
            { id: 1, label: 'Normal' },
            { id: 2, label: 'Doublés' },
          ]}
        />
      <//>
      <${Field} label="Fin de la journée" id="s-end" hint="Tu te couches tard ? Repousse le moment où les défis du jour sont comptés.">
        <select id="s-end" value=${String(s.set.dayStart)} onChange=${(e) => setOption({ dayStart: Number(e.currentTarget.value) })}>
          ${[0, 1, 2, 3, 4, 5].map((h) => html`<option key=${h} value=${String(h)} selected=${h === s.set.dayStart}>${h ? `${h} h du matin` : 'Minuit'}</option>`)}
        </select>
      <//>
      <${Switch} label="Sons" on=${s.set.sound} onChange=${(sound) => { setOption({ sound }); if (sound) play('done'); }} />
      ${'vibrate' in navigator && html`<${Switch} label="Vibrations" on=${s.set.vib} onChange=${(vib) => { setOption({ vib }); if (vib) play('tap'); }} />`}

      <${Field} label="Couleur du Système" hint="Chaque rang en débloque une nouvelle.">
        <div class="auras" role="group" aria-label="Couleur du Système">
          ${Object.entries(AURAS).map(([id, a]) => {
            const open = auraOpen(s, id);
            return html`<button type="button" key=${id} data-aura=${id} disabled=${!open} aria-pressed=${s.set.aura === id} onClick=${() => { setOption({ aura: id }); play('tap'); }}>
              <i aria-hidden="true">${!open && html`<${Icon} name="lock" size=${15} />`}</i><span>${a.name}</span>${!open && html`<small>rang ${a.rank}</small>`}
            </button>`;
          })}
        </div>
      <//>

      <h3>Rappels</h3>
      ${!isApple() && html`<${Switch} label="Notifications d’Éveil" hint="Le nombre de quêtes qu’il te reste. Android choisit l’heure, environ une fois par jour, jamais la nuit." on=${s.set.notif} onChange=${setNotices} />`}
      <p class="hint gap">Pour une heure précise, passe par l’agenda de ton téléphone : il sonne même si Éveil est fermé.</p>
      <div class="inline">
        <label for="s-time">Heure</label>
        <input id="s-time" type="time" value=${s.set.remind} onChange=${(e) => e.currentTarget.value && setOption({ remind: e.currentTarget.value })} />
      </div>
      <div class="btns left">
        <a class="btn" href=${googleReminder(s.set.remind)} target="_blank" rel="noopener"><${Icon} name="calendar" /> Google Agenda</a>
        <button type="button" class="btn" onClick=${() => saveReminder(s.set.remind)}><${Icon} name="bell" /> ${isApple() ? 'Agenda de l’iPhone' : 'Autre agenda'}</button>
      </div>

      <h3>Ta progression</h3>
      <p class="hint">
        Elle reste sur cet appareil et n’est envoyée nulle part. Le fichier de sauvegarde contient aussi ton journal d’humeur : garde-le pour toi. ${s.saved ? `Dernière sauvegarde le ${fullDay(s.saved)}.` : 'Aucune sauvegarde pour l’instant.'}
      </p>
      <div class="btns left">
        <button type="button" class="btn main" onClick=${() => backup(s)}><${Icon} name="download" /> Sauvegarder</button>
        <${Restore} />
      </div>

      <h3>L’appli</h3>
      <div class="btns left">
        ${!installed() && html`<button type="button" class="btn" onClick=${startInstall}><${Icon} name="phone" /> Installer sur le téléphone</button>`}
        <button type="button" class="btn" onClick=${() => openSheet('rules')}><${Icon} name="info" /> Règles du jeu</button>
      </div>
      ${wipe
        ? html`<div class="danger">
            <p>Tout sera effacé : niveau, défis, objectifs, statistiques. Impossible de revenir en arrière sans sauvegarde.</p>
            <div class="btns left">
              <button type="button" class="btn red" onClick=${() => {
                closeSheet();
                go('quetes');
                replaceState(E.newState(dayAt(Date.now())));
              }}>Effacer ma partie</button>
              <button type="button" class="btn" onClick=${() => setWipe(false)}>Garder ma partie</button>
            </div>
          </div>`
        : html`<button type="button" class="link dim" onClick=${() => setWipe(true)}>Recommencer à zéro</button>`}
    <//>
  `;
}

export function Restore({ label = 'Restaurer', cls = 'btn' }) {
  const file = useRef(null);
  const [err, setErr] = useState('');
  const read = async (e) => {
    const f = e.currentTarget.files[0];
    e.currentTarget.value = '';
    if (!f) return;
    let next = null;
    try {
      next = E.normalize(JSON.parse(await f.text()), dayAt(Date.now()));
    } catch {
      next = null;
    }
    if (!next?.ready) {
      setErr('Ce fichier n’est pas une sauvegarde d’Éveil.');
      return;
    }
    // Une vieille sauvegarde ne doit pas coûter tous les jours passés sans l'appli.
    const today = dayAt(Date.now(), next.set.dayStart);
    if (daysBetween(next.lastDay, today) > 1) next.lastDay = today;
    const before = getState();
    closeSheet();
    replaceState(next);
    toast({
      icon: 'upload',
      title: 'Partie restaurée',
      text: `Te revoilà, ${next.name}.`,
      ...(before.ready && { action: { label: 'Annuler', run: () => replaceState(before) } }),
    });
  };
  return html`
    <button type="button" class=${cls} onClick=${() => file.current.click()}><${Icon} name="upload" /> ${label}</button>
    <input ref=${file} type="file" accept=".json,application/json" class="sr" tabindex="-1" aria-label="Fichier de sauvegarde" onChange=${read} />
    ${err && html`<p class="err" role="alert">${err}</p>`}
  `;
}

export function InstallSheet() {
  const steps = isApple()
    ? ['Ouvre cette page dans Safari.', 'Touche le bouton Partager, le carré avec une flèche vers le haut.', 'Choisis « Sur l’écran d’accueil », puis « Ajouter ».']
    : ['Ouvre cette page dans Chrome sur ton téléphone.', 'Touche le menu ⋮ en haut à droite.', 'Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».'];
  return html`
    <${Sheet} title="Installer Éveil">
      <ol class="how">${steps.map((x) => html`<li key=${x}>${x}</li>`)}</ol>
      <p class="hint">Une fois installée, l’appli s’ouvre en plein écran et marche sans connexion. Si tu as déjà commencé une partie ici, sauvegarde-la d’abord puis restaure-la dans l’appli installée : sur iPhone, les deux ne partagent pas leurs données.</p>
    <//>
  `;
}

export const StorageSheet = () => html`
  <${Sheet} title="Progression non enregistrée">
    <p>Ton navigateur bloque l’enregistrement sur cet appareil. C’est le cas en navigation privée, ou quand le stockage est plein.</p>
    <p>Ouvre Éveil dans une fenêtre normale, ou libère un peu de place, puis recharge la page.</p>
  <//>
`;

export const RulesSheet = () => html`
  <${Sheet} title="Règles du jeu">
    <h3>Gagner de l’XP</h3>
    <p>Chaque défi réussi donne de l’XP, de l’or et entraîne une stat. Plus il est long et difficile, plus il rapporte : de 10 XP pour un défi du jour facile à 2 500 XP pour un défi annuel extrême.</p>
    <h3>Niveaux et rangs</h3>
    <p>Passer au niveau suivant coûte 50 XP × ton niveau. Chaque niveau donne 3 points à répartir et rend 30 % des PV. Les rangs D, C, B, A et S arrivent aux niveaux 10, 20, 30, 40 et 50.</p>
    <h3>Perdre des PV</h3>
    <p>Une journée entièrement ratée coûte 40 PV, partagés entre tes défis du jour. Un défi de la semaine raté coûte 10 PV, un défi du mois 15, un défi de l’année 25. Un défi commencé fait moins mal, et un défi tout juste créé ne coûte rien.</p>
    <p>À 0 PV, tu ne perds pas de niveau : une quête de rattrapage te relève avec la moitié de tes PV.</p>
    <h3>Un oubli</h3>
    <p>Tu n’as pas coché hier soir ? Le lendemain, le rapport du matin te laisse rattraper l’oubli avant de compter les PV. C’est aussi là que se valident les défis de sommeil. Plus tard, ouvre le défi et touche un des sept derniers jours : l’XP et les PV perdus te sont rendus.</p>
    <h3>Le boss de la semaine</h3>
    <p>Sa vie dépend de ta semaine prévue : tiens environ trois défis sur quatre et il tombe. Les défis de la stat qu’il craint comptent double, les quêtes secondaires et l’humeur l’atteignent aussi. Vaincu, il laisse 60 XP, de l’or et sa relique. S’il s’échappe dimanche soir, tu ne perds rien.</p>
    <h3>Les reliques</h3>
    <p>Tu en portes une, puis deux au rang D et trois au rang C. Revaincre un boss renforce sa relique, jusqu’au niveau III.</p>
    <h3>Les quêtes secondaires</h3>
    <p>Pour ce qui ne se fait qu’une fois. Elles rapportent de 15 à 120 XP et ne coûtent jamais de PV, même en retard.</p>
    <h3>Les malédictions</h3>
    <p>Chaque jour sans craquer enlève un PV à la malédiction, et des paliers rapportent de l’XP. Un écart lui en rend trois et remet la série à zéro, mais tes jours tenus restent acquis. Pendant une envie, lance les cinq minutes : tenir rapporte 5 XP, trois fois par jour au plus.</p>
    <h3>Les campagnes</h3>
    <p>Une étape dure sept jours. À 60 % de réussite, tu passes à la suivante ; en dessous, tu la refais sans rien perdre. À la fin, ses défis restent chez toi.</p>
    <h3>Le journal d’humeur</h3>
    <p>Noter sa journée rapporte 10 XP en Sagesse, que l’humeur soit bonne ou mauvaise. À partir de 10 jours, le Bilan compare tes journées et tes mesures, et montre ce qui te fait du bien. Personne d’autre que toi ne peut le lire.</p>
    <h3>La série</h3>
    <p>Chaque journée parfaite d’affilée ajoute 1 % d’XP. Un bouclier protège ta série une fois, tout seul.</p>
    <h3>Les étages d’un objectif</h3>
    <p>Chaque quart franchi rapporte une part du trésor. Le dernier étage en vaut la moitié.</p>
  <//>
`;
