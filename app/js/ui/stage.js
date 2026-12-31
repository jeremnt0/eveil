// La mise en scène : onglet affiché, panneaux, notifications et grandes annonces.
// Le moteur renvoie des événements ; `present` décide comment les montrer.

import { bossOf } from '../data/bosses.js';
import { achievement } from '../engine/achievements.js';
import { recap } from '../engine/analytics.js';
import { play } from '../fx.js';
import { useEffect, useState } from '../lib/preact.js';
import { clock, getState } from '../store.js';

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
const held = []; // notifications en attente : elles passent après les grandes annonces

/** @param {{text: string, title?: string, icon?: string, tone?: string, action?: {label: string, run: () => void}, stay?: number}} data */
export function toast(data) {
  if (ui.scenes.length) {
    held.push(data);
    return null;
  }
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
  if (!ui.scenes.length) held.splice(0).forEach((d, i) => setTimeout(() => toast(d), 250 + i * 900));
  emit();
}

/* ----------------------------------------------------- gains qui montent */

/** « +15 XP » qui s'élève depuis le bouton touché. */
export function float(el, text, tone = '', delay = 0) {
  const box = el?.getBoundingClientRect?.();
  if (!box) return;
  const span = document.createElement('span');
  span.className = `float ${tone}`;
  span.textContent = text;
  span.setAttribute('aria-hidden', 'true');
  span.style.left = `${Math.min(innerWidth - 90, Math.max(12, box.left + box.width / 2 - 20))}px`;
  span.style.top = `${box.top - 6}px`;
  span.style.animationDelay = `${delay}ms`;
  (el.closest('dialog') || document.body).append(span);
  span.addEventListener('animationend', () => span.remove());
  setTimeout(() => span.remove(), 1600 + delay);
}

/* ---------------------------------------- des événements vers l'écran */

/** Le coup porté au boss, juste après l'XP. */
const blow = (el, hit) => hit && float(el, `−${hit} au boss`, 'foe', 170);

export function present(events, el) {
  if (!events?.length) return;
  let level = null;
  const notes = []; // affichées à la fin, une fois les grandes annonces lancées
  // Le bilan de la semaine passe avant ce qu'elle a déclenché.
  for (const e of [...events].sort((a, b) => (b.k === 'ended') - (a.k === 'ended'))) {
    if (e.k === 'done') {
      play(e.crit ? 'crit' : 'done');
      float(el, e.crit ? `Critique ! +${e.xp} XP` : `+${e.xp} XP`, e.crit ? 'crit' : '');
      blow(el, e.hit);
      if (e.perfect) notes.push({ icon: 'chest', title: 'Journée parfaite', text: 'Un coffre t’attend en haut de tes quêtes.', tone: 'gold' });
    } else if (e.k === 'mood') {
      play('done');
      float(el, `+${e.xp} XP`);
      blow(el, e.hit);
    } else if (e.k === 'boss') {
      play('level');
      notes.push({ icon: 'trophy', tone: 'gold', title: `${bossOf(e.id).name} est vaincu`, text: 'Son butin t’attend en haut de tes quêtes.', stay: 6000 });
    } else if (['loot', 'stage', 'camp', 'freed'].includes(e.k)) {
      if (e.k !== 'stage' || !e.again) play('level');
      scene({ type: e.k, ...e });
    } else if (e.k === 'held') {
      notes.push({ icon: 'shield', title: `${e.title} : ${e.n} ${e.n > 1 ? 'jours tenus' : 'jour tenu'}`, text: `La malédiction faiblit, +${e.xp} XP` });
    } else if (e.k === 'resist') {
      play('done');
      notes.push({ icon: 'shield', title: 'Envie repoussée', text: e.xp ? `Elle est passée, +${e.xp} XP` : `Elle est passée. C’est la ${e.n}e fois.` });
    } else if (e.k === 'ended') {
      // Pas de bilan pour une période à peine entamée.
      if (recap(getState(), e.cad, e.key, clock().today).active >= 3) scene({ type: 'recap', cad: e.cad, key: e.key });
    } else if (e.k === 'level') {
      level = { type: 'level', from: level ? level.from : e.from, to: e.to, rank: level?.rank };
    } else if (e.k === 'rank') {
      level = { ...level, rank: e.id };
    } else if (e.k === 'ach') {
      const a = achievement(e.id);
      notes.push({
        icon: 'trophy',
        tone: 'gold',
        title: `Succès : ${a.name}`,
        text: a.title ? `+${a.gold} or et le titre « ${a.title} »` : `+${a.gold} or`,
      });
    } else if (e.k === 'floor') {
      play('done');
      notes.push({ icon: 'goals', title: e.title, text: `Étage ${e.n} sur 4 franchi, +${e.xp} XP` });
    } else if (e.k === 'goal') {
      play('level');
      scene({ type: 'goal', title: e.title, xp: e.xp });
    } else if (e.k === 'buy') {
      play('coin');
      notes.push({ icon: 'shop', title: 'Récompense achetée', text: `${e.title}. Profites-en, c’est mérité.`, tone: 'gold' });
    } else if (e.k === 'up') {
      play('level');
      notes.push({ icon: 'heart', title: 'Tu te relèves', text: 'La moitié de tes PV est revenue et l’XP repart normalement.' });
    } else if (e.k === 'undo') {
      play('tap');
    }
  }
  if (level) {
    play('level');
    scene(level);
  }
  notes.forEach(toast);
}
