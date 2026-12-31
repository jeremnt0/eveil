// Un seul bandeau à la fois en haut des quêtes : stockage bloqué, installation, sauvegarde.

import { daysBetween } from '../engine/dates.js';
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

const Notice = ({ icon, children, action, onAction, onLater }) => html`
  <aside class="notice">
    <${Icon} name=${icon} />
    <p>${children}</p>
    <div>
      <button type="button" class="link" onClick=${onAction}>${action}</button>
      ${onLater && html`<button type="button" class="link dim" onClick=${onLater}>Plus tard</button>`}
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
