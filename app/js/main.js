// Point d'entrée : charge la partie, affiche l'écran courant, installe le mode hors ligne.

import { bossOf } from './data/bosses.js';
import { bossNow, needsStart, NEWS, pendingReport, startDay } from './engine/engine.js';
import { liveStreak, pointsLeft, questsFor } from './engine/queries.js';
import { titleOf } from './engine/achievements.js';
import { levelNeed, levelOf, levelTotal, maxHp, rankOf } from './engine/rules.js';
import { html } from './html.js';
import { render, useEffect, useLayoutEffect, useRef, useState } from './lib/preact.js';
import { leaveNote, watchInstall } from './phone.js';
import { act, clock, getState, load, useGame } from './store.js';
import { BossSheet, RelicsSheet } from './ui/boss.js';
import { CampaignSheet, CampaignsSheet } from './ui/campaigns.js';
import { GoalForm, Goals, GoalSheet } from './ui/goals.js';
import { Icon } from './ui/icons.js';
import { Bar, nf } from './ui/kit.js';
import { MeasureForm, MeasureSheet } from './ui/measures.js';
import { Onboarding } from './ui/onboarding.js';
import { Library, QuestForm } from './ui/quest-form.js';
import { Quests, QuestSheet } from './ui/quests.js';
import { QuitForm, QuitSheet } from './ui/quits.js';
import { WeeksSheet } from './ui/recap.js';
import { Review } from './ui/review.js';
import { closeDays, Report, Scene } from './ui/scenes.js';
import { MoodListSheet, MoodSheet } from './ui/mood.js';
import { InstallSheet, RulesSheet, SettingsSheet, StorageSheet } from './ui/settings.js';
import { RewardSheet, Shop } from './ui/shop.js';
import { AchievementsSheet, Badge, StatSheet, Status, TitlesSheet } from './ui/status.js';
import { dismiss, go, openSheet, refresh, scene, toast, useStage, watchTabs } from './ui/stage.js';
import { finishTimer, TimerBar, TimerSheet } from './ui/timer.js';

const VIEWS = {
  quetes: { name: 'Quêtes', icon: 'quests', view: Quests },
  objectifs: { name: 'Objectifs', icon: 'goals', view: Goals },
  statut: { name: 'Statut', icon: 'status', view: Status },
  bilan: { name: 'Bilan', icon: 'review', view: Review },
  boutique: { name: 'Boutique', icon: 'shop', view: Shop },
};

const SHEETS = {
  quest: QuestSheet,
  form: QuestForm,
  library: Library,
  goal: GoalSheet,
  'goal-form': GoalForm,
  mood: MoodSheet,
  'mood-list': MoodListSheet,
  boss: BossSheet,
  relics: RelicsSheet,
  quit: QuitSheet,
  'quit-form': QuitForm,
  campaigns: CampaignsSheet,
  campaign: CampaignSheet,
  measure: MeasureSheet,
  'measure-form': MeasureForm,
  weeks: WeeksSheet,
  timer: TimerSheet,
  stat: StatSheet,
  titles: TitlesSheet,
  achievements: AchievementsSheet,
  reward: RewardSheet,
  settings: SettingsSheet,
  rules: RulesSheet,
  install: InstallSheet,
  storage: StorageSheet,
};

function Hud({ s, today, bars }) {
  const [stuck, setStuck] = useState(false);
  const top = useRef(null);
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting));
    see.observe(top.current);
    return () => see.disconnect();
  }, []);
  const lvl = levelOf(s.xp);
  const hp = maxHp(s);
  const into = s.xp - levelTotal(lvl);
  const run = liveStreak(s, today);
  return html`
    <header class="hud" ref=${top}>
      <button type="button" class="hud-id" onClick=${() => go('statut')} aria-label="Voir mon statut">
        <${Badge} rank=${rankOf(lvl).id} />
        <span><b>${s.name}</b><small>Niveau ${lvl}${titleOf(s) ? `, ${titleOf(s)}` : ''}</small></span>
      </button>
      <p class="hud-n">
        ${run > 0 && html`<span title="Journées parfaites d’affilée"><${Icon} name="flame" size=${18} label="Série" />${run}</span>`}
        <span title="Or"><${Icon} name="coin" size=${18} label="Or" />${nf(s.gold)}</span>
      </p>
      <button type="button" class="icon-btn" aria-label="Réglages" onClick=${() => openSheet('settings')}><${Icon} name="settings" size=${22} /></button>
    </header>
    <div class=${`hud-bars ${stuck ? 'stuck' : ''} ${bars ? '' : 'away'}`}>
      <div><p><span>PV</span><b>${nf(s.hp)} / ${nf(hp)}</b></p><${Bar} v=${s.hp / hp} tone=${`hp ${s.hp / hp < 0.3 ? 'low' : ''}`} label="Points de vie" /></div>
      <div><p><span>XP</span><b>${nf(into)} / ${nf(levelNeed(lvl))}</b></p><${Bar} v=${into / levelNeed(lvl)} label="Expérience" /></div>
    </div>
  `;
}

const Nav = ({ tab, dots }) => html`
  <nav class="nav" aria-label="Navigation">
    ${Object.entries(VIEWS).map(
      ([id, v]) => html`
        <button type="button" key=${id} aria-current=${id === tab ? 'page' : undefined} onClick=${() => go(id)}>
          <${Icon} name=${v.icon} size=${24} />${v.name}${dots[id] && html`<i class="dot"><span class="sr">à voir</span></i>`}
        </button>
      `
    )}
  </nav>
`;

/**
 * Les notifications ont leur propre coin de page, déplacé dans la fenêtre ouverte : tant qu'elle est là,
 * le navigateur rend inerte tout ce qui est en dehors, et « Annuler » ne répondrait plus.
 */
const dock = document.createElement('div');

/** `layer` change quand une fenêtre s'ouvre ou se ferme : les notifications la suivent. */
function Toasts({ list, layer, top }) {
  const ref = useRef(null);
  const any = list.length > 0;
  useEffect(() => {
    const el = ref.current;
    const host = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    if (dock.parentNode !== host) host.append(dock);
    if (!el.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (any) el.showPopover();
  }, [any, layer]);
  const run = (t) => () => {
    t.action.run();
    dismiss(t.id);
  };
  return html`
    <div class=${`toasts ${top ? 'top' : ''}`} role="status" aria-live="polite" popover="manual" ref=${ref}>
      ${list.map(
        (t) => html`
          <div key=${t.id} class=${`toast ${t.tone || ''}`}>
            <${Icon} name=${t.icon || 'info'} />
            <p>${t.title && html`<b>${t.title}</b>`}<span>${t.text}</span></p>
            ${t.action && html`<button type="button" class="link" onClick=${run(t)}>${t.action.label}</button>`}
          </div>
        `
      )}
    </div>
  `;
}

function App() {
  const g = useGame();
  const ui = useStage();
  const { s, today } = g;
  // Une séance de chrono en cours finit avant de tourner la page du jour.
  const turned = s.ready && today > s.lastDay;
  const late = turned && !s.timer;
  const report = late ? pendingReport(s, today) : null;
  const ask = !!report?.items.length;

  // Nouvelle journée : on règle les précédentes, sauf s'il y a un oubli à proposer d'abord.
  useEffect(() => {
    if (!s.ready) return;
    if (turned && s.timer && !s.timer.since) finishTimer(false); // en pause depuis hier
    else if (late && !ask) closeDays();
    else if (!turned && needsStart(s, today)) act((d, t) => void startDay(d, t));
  }, [s.ready, turned, late, ask, today, s.bonus?.day, s.boss?.week]);

  // Une partie d'avant la mise à jour découvre ce qui a changé, une seule fois.
  useEffect(() => {
    if (s.ready && !turned && s.news < NEWS) scene({ type: 'news' });
  }, [s.ready, turned]);

  // La couleur choisie dans les Réglages.
  useLayoutEffect(() => void (document.documentElement.dataset.aura = s.set.aura), [s.set.aura]);

  // Pastille sur l'icône de l'appli, et mot laissé aux rappels : défis du jour restants.
  const day = s.ready ? questsFor(s, 'day', today) : null;
  const todo = day ? day.due.length - day.done : 0;
  useEffect(() => {
    (todo ? navigator.setAppBadge?.(todo) : navigator.clearAppBadge?.())?.catch?.(() => {});
  }, [todo]);
  const foe = s.ready && bossNow(s, today);
  useEffect(() => {
    if (s.ready && s.set.notif) leaveNote({ day: today, left: todo, dayStart: s.set.dayStart, foe: foe?.hp > 0 ? `${bossOf(foe.id).name} a encore ${foe.hp} PV.` : '' });
  }, [s.ready, s.set.notif, s.set.dayStart, today, todo, foe?.id, foe?.hp]);

  const Sheet = ui.sheet && SHEETS[ui.sheet.name];
  const panel = Sheet && html`<${Sheet} key=${ui.sheet.id} ...${g} ...${ui.sheet.props} />`;

  const layer = `${ui.sheet?.id}/${ask}/${ui.scenes.length}`;
  const covered = !!ui.sheet || ask || ui.scenes.length > 0;

  useLayoutEffect(() => render(html`<${Toasts} list=${ui.toasts} layer=${layer} top=${covered} />`, dock));

  // Fin de l'éveil : on arrive en haut de la page des quêtes, sans la voir défiler.
  useLayoutEffect(() => scrollTo(0, 0), [s.ready]);

  if (!s.ready) return html`<${Onboarding} ...${g} />${panel}`;

  const View = VIEWS[ui.tab].view;
  return html`
    <div class="app">
      <div class="side">
        <${Hud} s=${s} today=${today} bars=${ui.tab !== 'statut'} />
        <${Nav} tab=${ui.tab} dots=${{ statut: pointsLeft(s) > 0 }} />
      </div>
      <main id="main"><${View} key=${ui.tab} ...${g} /></main>
      <${TimerBar} s=${s} open=${ui.sheet?.name === 'timer'} />
    </div>
    ${panel}
    ${ask ? html`<${Report} key=${today} s=${s} today=${today} report=${report} />` : ui.scenes[0] && html`<${Scene} key=${JSON.stringify(ui.scenes[0])} data=${ui.scenes[0]} s=${s} today=${today} />`}
  `;
}

/* ---------------------------------------------------------- hors ligne */

function offline() {
  if (!('serviceWorker' in navigator)) return;
  const fresh = !navigator.serviceWorker.controller;
  let asked = false;
  const offer = (worker) => {
    if (asked) return;
    asked = true;
    toast({ icon: 'download', title: 'Nouvelle version prête', text: 'Ta partie est conservée.', stay: 20000, action: { label: 'Mettre à jour', run: () => worker.postMessage('go') } });
  };
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (!reg) return;
    const follow = (w) => w?.addEventListener('statechange', () => w.state === 'installed' && navigator.serviceWorker.controller && offer(w));
    if (reg.waiting && !fresh) offer(reg.waiting);
    follow(reg.installing); // l'installation a pu commencer avant qu'on écoute
    reg.addEventListener('updatefound', () => follow(reg.installing));
    // Laissé à lui-même, le navigateur peut attendre longtemps avant de chercher une nouvelle version.
    const check = () => document.visibilityState === 'visible' && reg.update().catch(() => {});
    if (!fresh) check();
    document.addEventListener('visibilitychange', check);
  }, () => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (fresh || reloaded) return;
    reloaded = true;
    location.reload();
  });
}

load();
watchTabs();
watchInstall(refresh);
// Raccourci « Noter mon humeur » (appui long sur l'icône de l'appli).
if (new URLSearchParams(location.search).has('humeur')) {
  history.replaceState(null, '', location.pathname);
  if (getState().ready) openSheet('mood', { day: clock().today });
}
render(html`<${App} />`, document.getElementById('app'));
offline();
