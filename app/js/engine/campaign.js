// Les campagnes : des programmes guidés, une semaine par étape. On passe à la suivante quand
// l'étape tient à 60 % ; sinon on la refait, sans rien perdre. Le programme suit ton rythme.

import { campaignOf } from '../data/campaigns.js';
import { award, log } from './core.js';
import { addDays, daysBetween } from './dates.js';
import { dueIn, isDone } from './queries.js';
import { addQuest, editQuest, removeQuest } from './quests.js';
import { CAMP_XP, STAGE_DAYS, STAGE_PASS, STAGE_XP } from './rules.js';

export const campQuests = (s) => s.quests.filter((q) => s.camp && q.camp === s.camp.id);

/** Un défi quitte la campagne. S'il était déjà à toi, il redevient comme avant ; sinon il part avec elle. */
function release(s, q, keep) {
  if (!keep && !q.mine) return removeQuest(s, q.id);
  if (!keep) Object.assign(q, q.mine);
  for (const k of ['camp', 'slot', 'mine']) delete q[k];
}

/** Met en place les défis de l'étape. Un défi qui revient garde son historique, sa cible monte. */
function setStage(s, t) {
  const { id, stages } = campaignOf(s.camp.id);
  const wanted = stages[s.camp.stage].quests;
  const running = campQuests(s);
  for (const q of running) if (!wanted.some((d) => d.slot === q.slot)) release(s, q);
  for (const d of wanted) {
    let q = running.find((x) => x.slot === d.slot);
    if (!q) {
      // Tu fais déjà ce défi chaque jour : la campagne l'adopte au lieu d'en ajouter un deuxième.
      q = s.quests.find((x) => !x.camp && x.cad === 'day' && x.title.toLowerCase() === d.title.toLowerCase());
      if (q) {
        const { target, unit, step, days, when, diff, stat } = q;
        Object.assign(q, { camp: id, slot: d.slot, mine: { target, unit, step, days, when, diff, stat }, off: false });
      }
    }
    if (!q) {
      addQuest(s, { ...d, camp: id }, t);
      continue;
    }
    const next = { ...q, target: 1, unit: '', step: 1, days: [], ...d };
    if (q.mine?.unit === next.unit) next.target = Math.max(q.mine.target, next.target); // jamais plus facile qu'avant
    editQuest(s, q.id, next, t);
  }
}

export function startCampaign(s, id, t) {
  if (s.camp || !campaignOf(id)) return false;
  s.camp = { id, stage: 0, from: t.today, tries: 0, born: t.today };
  setStage(s, t);
  log(s, t, 'camp-go', { id });
  return true;
}

/** Arrête la campagne. Ses défis restent si on veut les garder comme habitudes. */
export function stopCampaign(s, keep) {
  for (const q of campQuests(s)) release(s, q, keep);
  s.camp = null;
}

/** Réussite de l'étape en cours, jours jugés seulement (repos exclu). */
export function stageScore(s, today) {
  const out = { day: Math.min(STAGE_DAYS, daysBetween(s.camp.from, today) + 1), due: 0, done: 0 };
  const last = addDays(s.camp.from, STAGE_DAYS - 1);
  for (let day = s.camp.from; day <= last && day <= today; day = addDays(day, 1)) {
    for (const q of campQuests(s)) {
      if (!dueIn(q, 'day', day) || s.rec[q.id]?.[day]?.r) continue;
      const done = isDone(s, q, day);
      if (day === today && !done) continue; // la journée n'est pas finie
      out.due++;
      if (done) out.done++;
    }
  }
  return { ...out, rate: out.due ? out.done / out.due : null };
}

/** Au bout de sept jours : étape suivante, même étape, ou fin de la campagne. */
export function marchCampaign(s, t, ev) {
  const k = s.camp;
  if (!k || s.rest || daysBetween(k.from, t.today) < STAGE_DAYS) return;
  const c = campaignOf(k.id);
  const { rate } = stageScore(s, t.today);
  if ((rate ?? 0) < STAGE_PASS) {
    k.tries++;
    k.from = t.today;
    if (!campQuests(s).length) setStage(s, t); // tous ses défis avaient été supprimés
    ev.push({ k: 'stage', id: c.id, stage: k.stage, again: true, tries: k.tries, rate: rate ?? 0 });
    return;
  }
  const { xp } = award(s, t, { base: STAGE_XP, stat: c.stat }, ev);
  if (k.stage < c.stages.length - 1) {
    k.stage++;
    k.tries = 0;
    k.from = t.today;
    setStage(s, t);
    log(s, t, 'stage', { id: c.id, n: k.stage, xp });
    ev.push({ k: 'stage', id: c.id, stage: k.stage, rate, xp });
    return;
  }
  const end = award(s, t, { base: CAMP_XP, stat: c.stat }, ev);
  s.camps[c.id] = { day: t.today, n: (s.camps[c.id]?.n || 0) + 1 };
  s.count.camp++;
  const ids = campQuests(s).map((q) => q.id);
  stopCampaign(s, true);
  log(s, t, 'camp', { id: c.id, xp: xp + end.xp });
  ev.push({ k: 'camp', id: c.id, xp: xp + end.xp, quests: ids });
}
