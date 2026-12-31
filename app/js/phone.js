// Tout ce qui dépend du téléphone : installation, sauvegarde en fichier, notifications, rappel dans l'agenda.

import { clock } from './store.js';

/* ---------------------------------------------------------- installation */

let prompt = null;
let onChange = () => {};

export function watchInstall(f) {
  onChange = f;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
    onChange();
  });
  addEventListener('appinstalled', () => {
    prompt = null;
    onChange();
  });
}

export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isApple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isPhone = () => matchMedia('(pointer: coarse)').matches;
export const canInstall = () => !!prompt;

export async function install() {
  if (!prompt) return false;
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  prompt = null;
  onChange();
  return outcome === 'accepted';
}

/** Demande au navigateur de ne pas effacer la partie quand la place manque. */
export const askToKeep = () => navigator.storage?.persist?.().catch(() => {});

/* -------------------------------------------------------------- fichiers */

async function give(file, title) {
  if (isPhone() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
  return true;
}

export const exportGame = (s) =>
  give(new File([JSON.stringify(s)], `eveil-sauvegarde-${clock().today}.json`, { type: 'application/json' }), 'Sauvegarde Éveil');

/* --------------------------------------------------------- notifications */

const TAG = 'rappel';
const waker = async () => {
  const reg = await navigator.serviceWorker?.getRegistration();
  return reg?.periodicSync ? reg : null;
};

/** Demande l'accord, puis laisse Android réveiller l'appli de temps en temps. Renvoie « ok » ou ce qui bloque. */
export async function askNotices() {
  if (!('Notification' in window)) return 'absent';
  if (!installed()) return 'pas-installee';
  if ((await Notification.requestPermission()) !== 'granted') return 'refus';
  const reg = await waker();
  if (!reg) return 'absent';
  try {
    await reg.periodicSync.register(TAG, { minInterval: 8 * 3600e3 });
    return 'ok';
  } catch {
    return 'pas-installee';
  }
}

export const stopNotices = async () => (await waker())?.periodicSync.unregister(TAG).catch(() => {});

/** Laisse au rappel de quoi écrire son message : un nombre et le boss, jamais le nom de tes défis. */
export async function leaveNote(note) {
  try {
    await (await caches.open(TAG)).put('reste.json', new Response(JSON.stringify(note)));
  } catch {
    // sans ce mot, le rappel restera simplement muet
  }
}

/* ---------------------------------------------------- rappel quotidien */

// Une appli web ne peut pas programmer d'alarme seule : on passe par l'agenda du téléphone.

const pad = (n) => String(n).padStart(2, '0');

function slot(time) {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const end = (h * 60 + m + 10) % 1440;
  return { from: `${day}T${pad(h)}${pad(m)}00`, to: `${day}T${pad(Math.floor(end / 60))}${pad(end % 60)}00` };
}

export function reminderText(time, stamp = new Date()) {
  const { from, to } = slot(time);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eveil//Rappel//FR',
    'BEGIN:VEVENT',
    `UID:eveil-${stamp.getTime()}@eveil`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART:${from}`,
    `DTEND:${to}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:Éveil : tes quêtes du jour',
    'DESCRIPTION:Ouvre Éveil et coche tes défis avant la fin de la journée.',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Tes quêtes du jour t’attendent',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export const saveReminder = (time) => give(new File([reminderText(time)], 'eveil-rappel.ics', { type: 'text/calendar' }), 'Rappel Éveil');

export function googleReminder(time) {
  const { from, to } = slot(time);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Éveil : tes quêtes du jour',
    details: 'Ouvre Éveil et coche tes défis avant la fin de la journée.',
    dates: `${from}/${to}`,
    recur: 'RRULE:FREQ=DAILY',
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}
