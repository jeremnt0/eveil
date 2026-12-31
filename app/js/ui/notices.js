// Un seul bandeau à la fois en haut des quêtes : stockage bloqué, repos, semaine dure, installation, sauvegarde.

import { daysBetween } from '../engine/dates.js';
import { hardWeek } from '../engine/queries.js';
import { html } from '../html.js';
import { useState } from '../lib/preact.js';
import { canInstall, exportGame, install, installed, isApple } from '../phone.js';
import { act, storageBroken } from '../store.js';
import { Icon } from './icons.js';
import { openSheet, toast } from './stage.js';

const LATER = 'eveil.installer-plus-tard';

const wasDismissed = () => {
  try {
    return Date.now() - Number(localStorage.getItem(LATER) || 0) < 7 * 86400000;
  } catch {
    return true;
  }
};

const Notice = ({ icon, children, action, onAction, onLater, later = 'Plus tard' }) => html`
  <aside class="notice">
    <${Icon} name=${icon} />
    <p>${children}</p>
    <div>
      <button type="button" class="link" onClick=${onAction}>${action}</button>
      ${onLater && html`<button type="button" class="link dim" onClick=${onLater}>${later}</button>`}
    </div>
  </aside>
`;

export async function backup(s) {
  const ok = await exportGame(s);
  if (!ok) return;
  act((d, t) => {
    d.saved = t.today;
    d.nagged = t.today;
  });
  toast({ icon: 'download', title: 'Sauvegarde prête', text: 'Range ce fichier dans ton Drive, tes mails ou ton PC.' });
}

export async function startInstall() {
  if (!canInstall()) return openSheet('install');
  if (await install()) toast({ icon: 'phone', text: 'Éveil est installé. Retrouve-le sur ton écran d’accueil.' });
}

export function Notices({ s, today }) {
  const [hidden, hide] = useState(wasDismissed);

  if (storageBroken()) {
    return html`<${Notice} icon="info" action="Que faire ?" onAction=${() => openSheet('storage')}>
      Ce navigateur refuse d’enregistrer ta progression.
    <//>`;
  }
  if (s.rest) {
    return html`<${Notice} icon="moon" action="Reprendre" onAction=${() => act((d) => void (d.rest = false))}>
      Mode repos : aucun PV perdu, tes séries sont gelées. Prends le temps qu’il faut.
    <//>`;
  }
  if (hardWeek(s, today) && (!s.eased || daysBetween(s.eased, today) >= 7)) {
    const rest = () => {
      act((d) => {
        d.rest = true;
        d.eased = today;
      });
      toast({ icon: 'moon', title: 'Mode repos activé', text: 'Tes défis t’attendront. Tu reprends quand tu veux.' });
    };
    return html`<${Notice} icon="moon" action="Passer en repos" onAction=${rest} later="Ça ira" onLater=${() => act((d) => void (d.eased = today))}>
      La semaine a l’air dure. En mode repos, tu ne perds plus de PV et tes séries sont gelées. Si ça dure, parles-en à quelqu’un de confiance ou à un médecin.
    <//>`;
  }
  if (!installed() && !hidden && (canInstall() || isApple())) {
    const later = () => {
      try {
        localStorage.setItem(LATER, String(Date.now()));
      } catch {
        // sans stockage, le bandeau reviendra simplement plus tôt
      }
      hide(true);
    };
    return html`<${Notice} icon="phone" action="Installer" onAction=${startInstall} onLater=${later}>
      Installe Éveil sur ton écran d’accueil pour jouer hors ligne.
    <//>`;
  }
  const quiet = daysBetween(s.saved || s.created, today) < 30 || daysBetween(s.nagged, today) < 14;
  if (!quiet) {
    return html`<${Notice} icon="download" action="Sauvegarder" onAction=${() => backup(s)} onLater=${() => act((d) => void (d.nagged = today))}>
      Ta progression n’existe que sur cet appareil. Garde une copie ailleurs.
    <//>`;
  }
  return null;
}
