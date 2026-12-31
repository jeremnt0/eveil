// Réglages, sauvegarde, installation et règles du jeu.

import { dayAt, daysBetween, fullDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useRef, useState } from '../lib/preact.js';
import { googleReminder, installed, isApple, saveReminder } from '../phone.js';
import { act, getState, replaceState } from '../store.js';
import { Icon } from './icons.js';
import { Field, Seg, Sheet, Switch } from './kit.js';
import { backup, startInstall } from './notices.js';
import { closeSheet, go, openSheet, toast } from './stage.js';

const setOption = (patch) => act((d) => void Object.assign(d.set, patch));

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

      <h3>Rappel quotidien</h3>
      <p class="hint">Le rappel passe par l’agenda de ton téléphone : il sonnera même si Éveil est fermé.</p>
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
    <h3>Le rapport du matin</h3>
    <p>Tu as oublié de cocher hier soir ? Le lendemain, le Système te laisse rattraper l’oubli avant de compter les PV. C’est aussi là que se valident les défis de sommeil.</p>
    <h3>Le journal d’humeur</h3>
    <p>Noter sa journée rapporte 10 XP en Sagesse, que l’humeur soit bonne ou mauvaise. À partir de 10 jours, le Bilan compare tes journées et montre ce qui te fait du bien. Personne d’autre que toi ne peut le lire.</p>
    <h3>La série</h3>
    <p>Chaque journée parfaite d’affilée ajoute 1 % d’XP. Un bouclier protège ta série une fois, tout seul.</p>
    <h3>Les étages d’un objectif</h3>
    <p>Chaque quart franchi rapporte une part du trésor. Le dernier étage en vaut la moitié.</p>
  <//>
`;
