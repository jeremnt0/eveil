// La mise en scène : onglet affiché, panneaux, notifications et grandes annonces.
// Le moteur renvoie des événements ; `present` décide comment les montrer.

import { achievement } from '../engine/achievements.js';
import { play } from '../fx.js';
import { useEffect, useState } from '../lib/preact.js';

const ui = { tab: 'quetes', sheet: null, toasts: [], scenes: [] };
const subs = new Set();
const emit = () => subs.forEach((f) => f());
export const refresh = emit;

export function useStage() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return ui;
}

/* --------------------------------------------------------------- onglets */

export const TABS = ['quetes', 'objectifs', 'statut', 'bilan', 'boutique'];

const fromHash = () => (TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'quetes');

export const getTab = () => ui.tab;

let deep = false; // un retour en arrière ramène-t-il aux quêtes ?

/** Le bouton Retour du téléphone ramène aux quêtes avant de quitter l'appli. */
export function go(tab) {
  if (tab === ui.tab) {
    scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (tab === 'quetes' && deep) {
    history.back(); // `popstate` fait le reste
    return;
  }
  const url = tab === 'quetes' ? location.pathname + location.search : `#${tab}`;
  if (ui.tab === 'quetes') {
    history.pushState(null, '', url);
    deep = true;
  } else {
    history.replaceState(null, '', url);
  }
  ui.tab = tab;
  emit();
  scrollTo(0, 0);
}

export function watchTabs() {
  ui.tab = fromHash();
  addEventListener('popstate', () => {
    deep = false;
    ui.tab = fromHash();
    ui.sheet = null;
    emit();
    scrollTo(0, 0);
  });
}

/* -------------------------------------------------------------- panneaux */

let sheetId = 0;

export function openSheet(name, props = {}) {
  ui.sheet = { id: ++sheetId, name, props };
  emit();
}

export function closeSheet() {
  ui.sheet = null;
  emit();
}

/* --------------------------------------------------------- notifications */

let toastId = 0;

/** @param {{text: string, title?: string, icon?: string, tone?: string, action?: {label: string, run: () => void}, stay?: number}} data */
export function toast(data) {
  const id = ++toastId;
  ui.toasts = [...ui.toasts.slice(-2), { id, ...data }];
  emit();
  setTimeout(() => dismiss(id), data.stay || (data.action ? 6500 : 3800));
  return id;
}

export function dismiss(id) {
  if (!ui.toasts.some((t) => t.id === id)) return;
  ui.toasts = ui.toasts.filter((t) => t.id !== id);
  emit();
}

/* ------------------------------------------------------ grandes annonces */

export function scene(data) {
  ui.scenes = [...ui.scenes, data];
  emit();
}

export function nextScene() {
  ui.scenes = ui.scenes.slice(1);
  emit();
}

/* ----------------------------------------------------- gains qui montent */

/** « +15 XP » qui s'élève depuis le bouton touché. */
export function float(el, text, tone = '') {
  const box = el?.getBoundingClientRect?.();
  if (!box) return;
  const span = document.createElement('span');
  span.className = `float ${tone}`;
  span.textContent = text;
  span.setAttribute('aria-hidden', 'true');
  span.style.left = `${Math.min(innerWidth - 90, Math.max(12, box.left + box.width / 2 - 20))}px`;
  span.style.top = `${box.top - 6}px`;
  (el.closest('dialog') || document.body).append(span);
  span.addEventListener('animationend', () => span.remove());
  setTimeout(() => span.remove(), 1600);
}

/* ---------------------------------------- des événements vers l'écran */

export function present(events, el) {
  if (!events?.length) return;
  let level = null;
  for (const e of events) {
    if (e.k === 'done') {
      play(e.crit ? 'crit' : 'done');
      float(el, e.crit ? `Critique ! +${e.xp} XP` : `+${e.xp} XP`, e.crit ? 'crit' : '');
      if (e.perfect) toast({ icon: 'chest', title: 'Journée parfaite', text: 'Un coffre t’attend en haut de tes quêtes.', tone: 'gold' });
    } else if (e.k === 'mood') {
      play('done');
      float(el, `+${e.xp} XP`);
    } else if (e.k === 'level') {
      level = { type: 'level', from: level ? level.from : e.from, to: e.to, rank: level?.rank };
    } else if (e.k === 'rank') {
      level = { ...level, rank: e.id };
    } else if (e.k === 'ach') {
      const a = achievement(e.id);
      toast({
        icon: 'trophy',
        tone: 'gold',
        title: `Succès : ${a.name}`,
        text: a.title ? `+${a.gold} or et le titre « ${a.title} »` : `+${a.gold} or`,
      });
    } else if (e.k === 'floor') {
      play('done');
      toast({ icon: 'goals', title: e.title, text: `Étage ${e.n} sur 4 franchi, +${e.xp} XP` });
    } else if (e.k === 'goal') {
      play('level');
      scene({ type: 'goal', title: e.title, xp: e.xp });
    } else if (e.k === 'buy') {
      play('coin');
      toast({ icon: 'shop', title: 'Récompense achetée', text: `${e.title}. Profites-en, c’est mérité.`, tone: 'gold' });
    } else if (e.k === 'up') {
      play('level');
      toast({ icon: 'heart', title: 'Tu te relèves', text: 'La moitié de tes PV est revenue et l’XP repart normalement.' });
    } else if (e.k === 'undo') {
      play('tap');
    }
  }
  if (level) {
    play('level');
    scene(level);
  }
}
