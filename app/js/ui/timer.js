// Le chrono : une séance plein cadre, et une barre discrète quand on navigue ailleurs.

import * as E from '../engine/engine.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useEffect, useRef, useState } from '../lib/preact.js';
import { act, getState } from '../store.js';
import { Icon } from './icons.js';
import { plural, Window } from './kit.js';
import { closeSheet, openSheet, present, toast } from './stage.js';

const pad = (n) => String(n).padStart(2, '0');

const clockText = (ms) => {
  const s = Math.ceil(ms / 1000);
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

const lengthText = (ms) => {
  const s = Math.round(ms / 1000);
  if (s < 90) return `${s} s`;
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${pad(min % 60)}` : ''}`;
};

export const focusText = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${pad(Math.floor(min % 60))}` : plural(Math.floor(min), 'minute'));

const nameOf = (s, x) => (x.g ? s.goals.find((g) => g.id === x.g) : s.quests.find((q) => q.id === x.q))?.title || '';

/* ---------------------------------------------------- démarrer, terminer */

/** Une séance à la fois : celle en cours est enregistrée avant d'en lancer une autre. */
function begin(start) {
  finishTimer(false);
  act(start);
  play('tap');
  openSheet('timer');
}

export function runQuest(q) {
  if (getState().timer?.q === q.id) openSheet('timer');
  else begin((d, t) => E.startTimer(d, d.quests.find((x) => x.id === q.id), t));
}

export function runUrge(g) {
  if (getState().timer?.g === g.id) openSheet('timer');
  else begin((d, t) => E.startUrge(d, d.goals.find((x) => x.id === g.id), t));
}

/** Enregistre la séance. `ring` : elle vient d'aller au bout, on sonne. */
export function finishTimer(ring) {
  if (!getState().timer) return;
  const events = act((d, t) => E.endTimer(d, t));
  if (ring) play('alarm');
  const done = events.find((e) => e.k === 'timed');
  if (done?.add) toast({ icon: 'clock', title: done.full ? 'Séance terminée' : 'Séance enregistrée', text: `${done.title}, ${lengthText(done.ms)}` });
  else if (done) toast({ icon: 'clock', text: `${done.title} : trop court pour compter.` });
  present(events);
}

/* --------------------------------------------------------- petits outils */

/** L'écran reste allumé pendant la séance : un téléphone verrouillé ne sonne pas. */
function useAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock = null;
    let gone = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (gone) l.release();
          else lock = l;
        },
        () => {}
      );
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, [on]);
}

/** Redessine quatre fois par seconde tant qu'une séance tourne. */
function useTick(on) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [on]);
}

/* ------------------------------------------------------------- la barre */

/** Présente pendant toute la séance : c'est elle qui sonne la fin, même quand le chrono est replié. */
export function TimerBar({ s, open }) {
  const x = s.timer;
  useTick(!!x?.since);
  useAwake(!!x?.since);
  const left = x ? E.timerLeft(x, Date.now()) : 0;
  const over = !!x && left <= 0;
  useEffect(() => {
    if (!over) return;
    // L'appli était fermée quand la séance s'est terminée : on la compte, sans sonner après coup.
    const late = Date.now() - x.since - (x.total - x.acc) > 5000;
    if (open) closeSheet();
    finishTimer(!late);
  }, [over]);
  if (!x || open) return null;
  return html`
    <button type="button" class="timer-bar" onClick=${() => openSheet('timer')} style=${`--v:${1 - left / x.total}`}>
      <${Icon} name=${x.since ? 'clock' : 'pause'} /><span>${x.g ? 'Laisser passer l’envie' : nameOf(s, x)}</span><b>${clockText(left)}</b>
    </button>
  `;
}

/* -------------------------------------------------------------- la séance */

const R = 108;
const TURN = 2 * Math.PI * R;
const BREATH = 10; // secondes : cinq pour inspirer, cinq pour expirer

export function TimerSheet({ s }) {
  const x = s.timer;
  const title = x ? nameOf(s, x) : '';
  const [breath, setBreath] = useState(!!x?.g || /respir|médit/i.test(title));
  const lung = useRef({});
  useTick(!!x?.since);
  if (!x) return null;
  const left = E.timerLeft(x, Date.now());
  const spent = x.total - left;
  // Le rond gonfle et se vide en CSS ; on le recale quand la séance reprend.
  if (lung.current.since !== x.since || lung.current.breath !== breath) lung.current = { since: x.since, breath, at: (spent / 1000) % BREATH };
  const inhale = (spent / 1000) % BREATH < BREATH / 2;

  const stop = () => {
    closeSheet();
    finishTimer(false);
  };
  const drop = () => {
    act((d) => void (d.timer = null));
    closeSheet();
    toast({ icon: 'close', text: x.g ? 'Chrono arrêté.' : 'Séance abandonnée, rien n’est compté.' });
  };
  const flip = () => {
    play('tap');
    act((d, t) => E.pauseTimer(d, t.now));
  };

  return html`
    <${Window} title=${x.g ? 'Tiens bon' : 'Séance'} tone=${x.g ? 'violet' : ''} onCancel=${closeSheet}>
      <p class="say">${x.g ? 'L’envie monte, puis elle redescend.' : title}</p>
      <div class="dial">
        <svg viewBox="0 0 240 240" aria-hidden="true">
          ${breath && html`<circle key=${`${x.since}`} class=${`d-lung ${x.since ? '' : 'still'}`} cx="120" cy="120" r=${R - 6} style=${`animation-delay:-${lung.current.at.toFixed(2)}s`} />`}
          <circle class="d-track" cx="120" cy="120" r=${R} />
          <circle class="d-run" cx="120" cy="120" r=${R} stroke-dasharray=${`${((TURN * spent) / x.total).toFixed(1)} ${TURN.toFixed(1)}`} transform="rotate(-90 120 120)" />
        </svg>
        <p role="timer"><b>${clockText(left)}</b><span>${!x.since ? 'en pause' : breath ? (inhale ? 'inspire' : 'expire') : `sur ${lengthText(x.total)}`}</span></p>
      </div>
      ${x.g && html`<p class="center">${s.goals.find((g) => g.id === x.g)?.why || 'Bois un verre d’eau, change de pièce, respire avec le rond.'}</p>`}
      <div class="btns">
        <button type="button" class="btn main" onClick=${flip}><${Icon} name=${x.since ? 'pause' : 'play'} /> ${x.since ? 'Pause' : 'Reprendre'}</button>
        ${!x.g && html`<button type="button" class="btn" disabled=${spent < 1000} onClick=${stop}><${Icon} name="check" /> Terminer</button>`}
      </div>
      <p class="links">
        <button type="button" class="link dim" onClick=${() => setBreath(!breath)}>${breath ? 'Sans le souffle' : 'Guider mon souffle'}</button>
        <button type="button" class="link dim" onClick=${closeSheet}>Réduire</button>
        <button type="button" class="link dim" onClick=${drop}>Abandonner</button>
      </p>
      <p class="hint center">L’écran reste allumé. Si tu quittes l’appli, le temps compte quand même.</p>
    <//>
  `;
}
