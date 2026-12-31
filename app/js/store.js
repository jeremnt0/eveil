// La partie vit dans le stockage du téléphone (localStorage). Rien n'est envoyé sur Internet.

import { dayAt } from './engine/dates.js';
import * as E from './engine/engine.js';
import { useEffect, useState } from './lib/preact.js';

const KEY = 'eveil.partie';
const COPY = 'eveil.copie'; // copie de la veille, si la partie devenait illisible
const RESCUE = 'eveil.secours'; // partie illisible, mise de côté au lieu d'être écrasée

let state;
let broken = false; // le stockage refuse d'écrire
const subs = new Set();
const emit = () => subs.forEach((f) => f());

const get = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const put = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};
const parse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export function load() {
  const today = dayAt(Date.now());
  const raw = get(KEY);
  state = raw && E.normalize(parse(raw), today);
  if (raw && !state) {
    put(RESCUE, raw);
    state = E.normalize(parse(get(COPY)), today);
  }
  state ||= E.newState(today);

  // L'appli ouverte dans deux onglets : le dernier qui écrit a raison.
  addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    const next = E.normalize(parse(e.newValue), dayAt(Date.now()));
    if (next) {
      state = next;
      emit();
    }
  });
}

function persist() {
  const ok = put(KEY, JSON.stringify(state));
  broken = !ok;
}

export const getState = () => state;
export const storageBroken = () => broken;

/** L'instant présent, vu par le jeu. */
export function clock() {
  const now = Date.now();
  const today = dayAt(now, state.set.dayStart);
  return { now, today, day: today };
}

/** Applique une action du moteur sur une copie, enregistre, puis redessine. */
export function act(fn) {
  const next = structuredClone(state);
  const out = fn(next, clock());
  state = next;
  persist();
  emit();
  return out;
}

/** À faire avant de changer de jour : garde la partie telle qu'elle était. */
export const keepCopy = () => put(COPY, JSON.stringify(state));

export function replaceState(next) {
  state = next;
  persist();
  emit();
}

/** Redessine à chaque action et toutes les 20 secondes (compte à rebours, changement de jour). */
export function useGame() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    subs.add(f);
    const timer = setInterval(f, 20000);
    const wake = () => document.visibilityState === 'visible' && f();
    document.addEventListener('visibilitychange', wake);
    return () => {
      subs.delete(f);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);
  return { s: state, ...clock() };
}
