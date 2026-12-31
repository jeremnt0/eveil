// L'éveil : nom, domaines, intensité, puis les premières quêtes proposées par le Système.

import { LIBRARY } from '../data/library.js';
import { CADS, midDay } from '../engine/dates.js';
import * as E from '../engine/engine.js';
import { CADENCES, DOMAINS, QUEST_XP, STATS } from '../engine/rules.js';
import { play } from '../fx.js';
import { html } from '../html.js';
import { useEffect, useRef, useState } from '../lib/preact.js';
import { askToKeep, canInstall, installed, isApple, isPhone } from '../phone.js';
import { act } from '../store.js';
import { Icon } from './icons.js';
import { Fen, Field, nf, plural, Stat } from './kit.js';
import { startInstall } from './notices.js';
import { startFor } from './quest-form.js';
import { Restore } from './settings.js';
import { present, toast } from './stage.js';

const PACES = [
  { id: 'soft', name: 'Léger', day: 3, week: 1, month: 1, year: 1, text: 'Pour installer l’habitude en douceur' },
  { id: 'mid', name: 'Équilibré', day: 5, week: 2, month: 2, year: 2, text: 'Un vrai rythme, tenable sur la durée' },
  { id: 'hard', name: 'Intense', day: 7, week: 4, month: 3, year: 3, text: 'Pour ceux qui savent déjà tenir' },
];

/** Répartit les premières quêtes entre les domaines choisis, en alternant leurs deux stats. */
function propose(doms, pace) {
  const stats = [0, 1].flatMap((i) => doms.map((d) => DOMAINS[d].stats[i]));
  const out = [];
  CADS.forEach((cad, shift) => {
    const used = new Set();
    for (let i = 0; i < pace[cad]; i++) {
      const stat = stats[(i + shift) % stats.length];
      const idea = LIBRARY.find((x) => x.cad === cad && x.stat === stat && !used.has(x));
      if (idea) {
        used.add(idea);
        out.push(idea);
      }
    }
  });
  return out;
}

export function Onboarding({ today }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [doms, setDoms] = useState(Object.keys(DOMAINS));
  const [pace, setPace] = useState('mid');
  const [ideas, setIdeas] = useState([]);
  const [off, setOff] = useState(new Set());
  const top = useRef(null);
  const next = () => {
    play('tap');
    setStep((n) => n + 1);
  };
  useEffect(() => {
    scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [step]);

  const finish = () => {
    askToKeep();
    const events = act((s, t) => {
      s.name = name.trim();
      s.ready = true;
      s.news = E.NEWS; // rien de « nouveau » pour qui commence aujourd'hui
      s.created = t.today;
      s.lastDay = t.today;
      for (const i of ideas) if (!off.has(i)) E.addQuest(s, { ...i, start: startFor(i.cad, t.today).start }, t);
      return E.startDay(s, t).events;
    });
    play('level');
    present(events);
    toast({ icon: 'quests', title: `Te voilà Joueur, ${name.trim()}`, text: 'Niveau 1, rang E. Coche ton premier défi dès qu’il est fait.', stay: 6000 });
  };

  const kept = ideas.filter((i) => !off.has(i));
  const steps = [
    () => html`
      <${Fen} title="Notification" cls="big">
        <p class="say">Tu remplis toutes les conditions pour devenir <b>Joueur</b>.</p>
        <p class="center">Ici, ta vie a des stats. Chaque défi tenu te fait gagner de l’XP, chaque défi raté te coûte des PV.</p>
        <div class="btns col">
          <button type="button" class="btn main" onClick=${next}>Accepter</button>
          <${Restore} label="J’ai déjà une sauvegarde" cls="link dim" />
        </div>
      <//>
      ${isPhone() &&
      !installed() &&
      (canInstall() || isApple()) &&
      html`<aside class="notice">
        <${Icon} name="phone" />
        <p>${isApple() ? 'Sur iPhone, installe Éveil avant de commencer : ta partie vivra dans l’appli installée.' : 'Installe Éveil sur ton écran d’accueil pour jouer hors ligne.'}</p>
        <div><button type="button" class="link" onClick=${startInstall}>Installer</button></div>
      </aside>`}
    `,
    () => html`
      <${Fen} title="Identification" cls="big">
        <form
          onSubmit=${(e) => {
            e.preventDefault();
            if (name.trim()) next();
          }}
        >
          <${Field} label="Comment le Système doit-il t’appeler ?" id="o-name">
            <input id="o-name" type="text" maxlength="24" autocomplete="nickname" placeholder="Ton prénom ou un pseudo" value=${name} onInput=${(e) => setName(e.currentTarget.value)} />
          <//>
          <div class="btns col"><button type="submit" class="btn main" disabled=${!name.trim()}>Continuer</button></div>
        </form>
      <//>
    `,
    () => html`
      <${Fen} title="Tes domaines" cls="big">
        <p class="center">Lesquels veux-tu faire monter ? Tu pourras changer d’avis.</p>
        <div class="picks">
          ${Object.entries(DOMAINS).map(([id, d]) => {
            const on = doms.includes(id);
            return html`<button
              type="button"
              key=${id}
              data-dom=${id}
              aria-pressed=${on}
              onClick=${() => setDoms(Object.keys(DOMAINS).filter((x) => (x === id ? !on : doms.includes(x))))}
            >${d.name}<small>${d.stats.map((x) => STATS[x].what).join(', ').toLowerCase()}</small></button>`;
          })}
        </div>
        <div class="btns col"><button type="button" class="btn main" disabled=${!doms.length} onClick=${next}>Continuer</button></div>
      <//>
    `,
    () => html`
      <${Fen} title="Intensité" cls="big">
        <p class="center">Vise ce que tu peux tenir un mauvais jour.</p>
        <div class="picks">
          ${PACES.map((p) => html`<button type="button" key=${p.id} aria-pressed=${pace === p.id} onClick=${() => setPace(p.id)}>${p.name}, ${p.day} défis par jour<small>${p.text}</small></button>`)}
        </div>
        <div class="btns col">
          <button
            type="button"
            class="btn main"
            onClick=${() => {
              setIdeas(propose(doms, PACES.find((p) => p.id === pace)));
              setOff(new Set());
              next();
            }}
          >
            Recevoir mes quêtes
          </button>
        </div>
      <//>
    `,
    () => html`
      <${Fen} title="Tes premières quêtes" cls="big">
        <p class="center">Décoche celles qui ne te parlent pas. Tout se modifie ensuite.</p>
        ${CADS.map((cad) => {
          const list = ideas.filter((i) => i.cad === cad);
          const { start, late } = startFor(cad, today);
          return (
            list.length > 0 &&
            html`<div key=${cad} class="offer">
              <h3>${CADENCES[cad].title}${late && html` <small>à partir du ${midDay(start)}</small>`}</h3>
              <ul class="rows">
                ${list.map((i) => {
                  const on = !off.has(i);
                  const flip = () => {
                    const n = new Set(off);
                    if (on) n.add(i);
                    else n.delete(i);
                    setOff(n);
                  };
                  return html`<li key=${i.title} class=${`q ${on ? 'on' : 'out'}`}>
                    <button type="button" class="tick" aria-pressed=${on} aria-label=${`Garder « ${i.title} »`} onClick=${flip}><i><${Icon} name="check" size=${16} /></i></button>
                    <div class="q-main" onClick=${flip}>
                      <span class="q-title">${i.title}</span>
                      <span class="q-meta"><${Stat} id=${i.stat} />${i.target > 1 && html`<span>${nf(i.target)} ${i.unit}</span>`}<span class="xp">+${QUEST_XP[i.cad][i.diff]} XP</span></span>
                    </div>
                  </li>`;
                })}
              </ul>
            </div>`
          );
        })}
        <div class="btns col"><button type="button" class="btn main" onClick=${finish}>${kept.length ? `Commencer avec ${plural(kept.length, 'défi')}` : 'Commencer sans défi'}</button></div>
      <//>
    `,
  ];

  return html`
    <main class="awake" ref=${top} tabindex="-1">
      <h1 class="brand">Éveil</h1>
      ${steps[step]()}
      ${step > 0 &&
      html`<div class="awake-nav">
        <button type="button" class="link dim" onClick=${() => setStep(step - 1)}>Retour</button>
        <span>${step} sur ${steps.length - 1}</span>
      </div>`}
    </main>
  `;
}
