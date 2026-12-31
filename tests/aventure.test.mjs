// Boss, reliques, campagnes, malédictions, quêtes secondaires, chrono, mesures, corrections.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BOSSES, bossOf, relicText } from '../app/js/data/bosses.js';
import { CAMPAIGNS, campaignOf } from '../app/js/data/campaigns.js';
import { LIBRARY } from '../app/js/data/library.js';
import { ACHIEVEMENTS } from '../app/js/engine/achievements.js';
import { recap } from '../app/js/engine/analytics.js';
import * as D from '../app/js/engine/dates.js';
import * as E from '../app/js/engine/engine.js';
import { insights } from '../app/js/engine/insights.js';
import * as Q from '../app/js/engine/queries.js';
import * as R from '../app/js/engine/rules.js';

const at = (day, h = 12) => {
  const d = D.toDate(day);
  d.setHours(h);
  return { now: d.getTime(), today: day, day };
};

const MONDAY = '2026-03-02';

/** Partie neuve : ni bouclier, ni critique, ni or des succès. */
function game(day = MONDAY, over = {}) {
  const s = E.newState(day);
  s.seed = 'graine';
  s.bag = { potion: 0, shield: 0, elixir: 0 };
  s.pts.cre = -10;
  for (const a of ACHIEVEMENTS) s.ach[a.id] = 1;
  return Object.assign(s, over);
}

const add = (s, t, over = {}) => E.addQuest(s, { title: 'Test', cad: 'day', stat: 'for', diff: 2, ...over }, t);
const kinds = (ev) => ev.map((e) => e.k);

/* ------------------------------------------------------------------ boss */

test('boss : seize ennemis, deux par stat, chacun son effet', () => {
  assert.equal(BOSSES.length, 16);
  assert.equal(new Set(BOSSES.map((b) => b.id)).size, 16);
  assert.equal(new Set(BOSSES.map((b) => b.relic.power)).size, 16);
  for (const id of R.STAT_IDS) assert.equal(BOSSES.filter((b) => b.weak === id).length, 2, id);
  for (const b of BOSSES) {
    assert.equal(b.relic.by.length, 3);
    assert.ok(b.relic.by[0] < b.relic.by[1] && b.relic.by[1] < b.relic.by[2], b.id);
    assert.doesNotMatch(relicText(b.id, 1), /NaN|undefined/);
    assert.ok(b.art.b && b.line);
  }
});

test('boss : arrive le lundi, sa vie suit la semaine prévue', () => {
  const s = game();
  const t = at(MONDAY);
  for (let i = 0; i < 4; i++) add(s, t);
  add(s, t, { cad: 'week', diff: 2 });
  E.startDay(s, t);
  assert.equal(s.boss.week, 'W2026-03-02');
  // 4 défis × 15 XP × 7 jours + 60 pour l'hebdo = 480, dont 85 %
  assert.equal(s.boss.max, 410);
  assert.equal(s.boss.hp, 410);
  const same = s.boss.id;
  E.startDay(s, at('2026-03-03'));
  assert.equal(s.boss.id, same);

  const none = game();
  E.startDay(none, t);
  assert.equal(none.boss.id, null, 'aucun défi : personne ne vient');
  assert.equal(E.needsStart(none, MONDAY), false, 'et on ne redemande pas en boucle');

  const sunday = game('2026-03-08');
  add(sunday, at('2026-03-08'));
  E.startDay(sunday, at('2026-03-08'));
  assert.equal(sunday.boss.id, null, 'un dimanche, il attend le lendemain');
  E.startDay(sunday, at('2026-03-09'));
  assert.ok(sunday.boss.id);
});

test('boss : arrivé en cours de journée, il ne compte pas ce qui est déjà fait', () => {
  const s = game('2026-03-05'); // un jeudi
  const t = at('2026-03-05');
  const [a, b] = [add(s, t), add(s, t)];
  s.quests.forEach((q) => (q.diff = 4)); // 40 XP chacun
  E.setProgress(s, a.id, t.day, 1, t);
  E.startDay(s, t);
  assert.equal(s.boss.max, Math.round((40 * 7 * 0.85) / 10) * 10, 'b aujourd’hui, puis les deux pendant trois jours');
  E.setProgress(s, b.id, t.day, 1, t);
  assert.ok(s.boss.hp < s.boss.max);
});

test('boss : chaque défi le blesse, sa faiblesse compte double, annuler le soigne', () => {
  const s = game();
  const t = at(MONDAY);
  const force = add(s, t, { stat: 'for' });
  const calme = add(s, t, { stat: 'sag' });
  E.startDay(s, t);
  s.boss = { week: 'W2026-03-02', id: 'canape', max: 400, hp: 400, won: null, taken: 0 };
  E.setProgress(s, force.id, t.day, 1, t);
  assert.equal(s.boss.hp, 370, 'Force : 15 × 2');
  E.setProgress(s, calme.id, t.day, 1, t);
  assert.equal(s.boss.hp, 355, 'Sagesse : 15');
  E.setProgress(s, force.id, t.day, 0, t);
  assert.equal(s.boss.hp, 385);
  E.setMood(s, { v: 3 }, t);
  assert.equal(s.boss.hp, 375);
  // un exploit ne l'abat pas d'un coup
  const big = add(s, t, { cad: 'year', diff: 4 });
  E.setProgress(s, big.id, 'Y2026', 1, t);
  assert.equal(s.boss.hp, 275);
});

test('boss : vaincu, butin, relique portée ; annuler avant le butin le ranime', () => {
  const s = game();
  const t = at(MONDAY);
  const q = add(s, t, { stat: 'sag' });
  E.startDay(s, t);
  s.boss = { week: 'W2026-03-02', id: 'canape', max: 400, hp: 10, won: null, taken: 0 };
  let ev = E.setProgress(s, q.id, t.day, 1, t);
  assert.ok(kinds(ev).includes('boss'));
  assert.equal(s.boss.hp, 0);
  E.setProgress(s, q.id, t.day, 0, t);
  assert.equal(s.boss.hp, 10, 'le coup de grâce n’avait retiré que 10 PV');
  assert.equal(s.boss.won, null);
  assert.equal(E.takeLoot(s, t), null);

  E.setProgress(s, q.id, t.day, 1, t);
  const xp = s.xp;
  const loot = E.takeLoot(s, t);
  assert.equal(loot.level, 1);
  assert.equal(s.xp, xp + 60);
  assert.ok(loot.gold >= 80 && loot.gold <= 120);
  assert.deepEqual(s.worn, ['canape']);
  assert.ok(Math.abs(R.passives(s).armor - 0.04 - 0.003 * (R.statValue(s, 'for') - R.BASE_STAT)) < 1e-9, 'la relique s’ajoute à la stat');
  assert.equal(s.count.boss, 1);
  assert.equal(E.takeLoot(s, t), null, 'une seule fois');
  E.setProgress(s, q.id, t.day, 0, t);
  assert.equal(s.boss.hp, 0, 'une fois le butin pris, il reste vaincu');
});

test('boss : fin de semaine, il s’échappe sans dégâts, ou le butin oublié est ramassé', () => {
  const s = game();
  const q = add(s, at(MONDAY));
  E.startDay(s, at(MONDAY));
  const first = s.boss.id;
  for (let i = 0; i < 7; i++) {
    const t = at(D.addDays(MONDAY, i));
    E.startDay(s, t);
    if (i < 2) E.setProgress(s, q.id, t.day, 1, t);
    s.hp = 100;
  }
  const hp = s.hp;
  const { sum, events } = E.startDay(s, at('2026-03-09'));
  assert.equal(s.hp, hp - sum.dmg, 'seul le défi raté coûte des PV');
  assert.equal(s.hunts.length, 1);
  assert.deepEqual([s.hunts[0].id, s.hunts[0].won], [first, 0]);
  assert.ok(events.some((e) => e.k === 'ended' && e.cad === 'week' && e.key === 'W2026-03-02'));
  assert.notEqual(s.boss.id, first, 'un autre prend sa place');

  s.boss.hp = 0;
  s.boss.won = 1;
  const second = s.boss.id;
  const next = E.startDay(s, at('2026-03-16'));
  assert.ok(next.events.some((e) => e.k === 'loot' && e.id === second));
  assert.equal(s.relics[second], 1);
  assert.equal(s.hunts.length, 2);
});

test('boss : absent un mois, une seule chasse perdue et rien ne casse', () => {
  const s = game();
  add(s, at(MONDAY));
  E.startDay(s, at(MONDAY));
  E.startDay(s, at('2026-04-10'));
  assert.equal(s.hunts.length, 1);
  assert.equal(s.boss.week, 'W2026-04-06');
});

test('reliques : emplacements selon le rang, niveaux, effets et retrait', () => {
  const s = game();
  for (const b of BOSSES) s.relics[b.id] = 1;
  assert.ok(E.wear(s, 'nuit'));
  assert.equal(R.maxHp(s), 108);
  assert.ok(E.wear(s, 'scroll'), 'un seul emplacement : la nouvelle remplace l’ancienne');
  assert.deepEqual(s.worn, ['scroll']);
  assert.equal(R.maxHp(s), 100);
  s.xp = R.levelTotal(20);
  E.wear(s, 'nuit');
  E.wear(s, 'canape');
  assert.equal(E.wear(s, 'achat'), false, 'trois au maximum');
  s.relics.scroll = 3;
  assert.equal(R.passives(s).xp, 0.06);
  s.hp = R.maxHp(s);
  E.wear(s, 'nuit');
  assert.equal(s.hp, 100, 'retirer une relique de PV ne laisse pas de PV en trop');
  assert.equal(E.wear(game(), 'nuit'), false, 'on ne porte pas ce qu’on n’a pas');
});

test('reliques : chacune agit là où elle le promet', () => {
  const t = at(MONDAY);
  const wearing = (id, level = 1) => {
    const s = game();
    s.relics[id] = level;
    s.worn = [id];
    return s;
  };
  const base = game();
  const p0 = R.passives(base);
  const power = { canape: 'armor', nuit: 'maxHp', scroll: 'xp', page: 'crit', regard: 'price', tempete: 'heal', plustard: 'streakCap', achat: 'gold' };
  for (const [id, k] of Object.entries(power)) assert.ok(R.passives(wearing(id))[k] > p0[k], id);

  const side = wearing('silence');
  const q = add(side, t, { cad: 'once', diff: 2 });
  E.setProgress(side, q.id, 'once', 1, t);
  assert.equal(side.xp, 36, '30 × 1,2');

  const surprise = wearing('routine');
  E.rollBonus(surprise, t.today);
  E.toggleBonus(surprise, t);
  assert.equal(surprise.xp, 36);

  const diary = wearing('juge');
  E.setMood(diary, { v: 2 }, t);
  assert.equal(diary.xp, 15);

  const drink = wearing('grignoteur', 3);
  drink.bag.potion = 1;
  drink.hp = 10;
  E.useItem(drink, 'potion', t);
  assert.equal(drink.hp, 70);

  const strong = wearing('brouillard');
  strong.elixir = t.today;
  assert.ok(Math.abs(Q.xpFactor(strong, t.today) - 1.6) < 1e-9);

  const gold = (s) => {
    const x = add(s, t);
    E.setProgress(s, x.id, t.day, 1, t);
    return E.openChest(s, t).gold;
  };
  assert.ok(gold(wearing('trou', 3)) > gold(game()));

  const up = wearing('avalanche');
  up.hp = 10;
  up.xp = 49;
  const y = add(up, t);
  E.setProgress(up, y.id, t.day, 1, t);
  assert.equal(up.hp, 10 + Math.round(3 + 40), '30 % + 10 % des PV au niveau gagné');

  const hunter = wearing('flemme');
  hunter.boss = { week: 'W2026-03-02', id: 'juge', max: 400, hp: 400, won: null, taken: 0 };
  const z = add(hunter, t);
  E.setProgress(hunter, z.id, t.day, 1, t);
  assert.equal(hunter.boss.hp, 400 - 17, '15 × 1,1');
});

/* ---------------------------------------------------- quêtes secondaires */

test('quête secondaire : une fois, sans pénalité, triée par échéance, puis oubliée', () => {
  const s = game();
  const t = at(MONDAY);
  const late = add(s, t, { cad: 'once', title: 'Sans date' });
  const soon = add(s, t, { cad: 'once', title: 'Dentiste', due: '2026-03-04' });
  assert.deepEqual(Q.sideQuests(s, MONDAY).open.map((q) => q.title), ['Dentiste', 'Sans date']);
  E.startDay(s, at('2026-03-10'));
  assert.equal(s.hp, 100, 'en retard, mais sans dégâts');
  assert.equal(E.pendingReport(s, '2026-03-11').items.length, 0);

  const t2 = at('2026-03-10');
  E.setProgress(s, soon.id, 'once', 1, t2);
  assert.equal(s.xp, 30);
  assert.equal(s.count.once, 1);
  assert.equal(Q.sideQuests(s, '2026-03-10').done.length, 1);
  assert.equal(Q.sideQuests(s, '2026-03-11').done.length, 0);
  E.setProgress(s, soon.id, 'once', 0, t2);
  assert.equal(s.xp, 0);
  E.setProgress(s, soon.id, 'once', 1, t2);
  E.startDay(s, at('2026-04-20'));
  assert.deepEqual(s.quests.map((q) => q.id), [late.id], 'la réussie disparaît au bout d’un mois');
  assert.equal(s.count.done, 1, 'mais elle compte toujours');
});

test('quête secondaire : n’entre ni dans la journée parfaite ni dans les PV', () => {
  const s = game();
  const t = at(MONDAY);
  const q = add(s, t);
  add(s, t, { cad: 'once' });
  E.setProgress(s, q.id, t.day, 1, t);
  assert.ok(Q.isPerfect(s, MONDAY));
  assert.equal(Q.questStreak(s, s.quests[1], MONDAY), 0);
  assert.equal(Q.questRate(s, s.quests[1]), null);
});

/* ---------------------------------------------------------- malédictions */

const quit = (s, t, over = {}) => E.addGoal(s, { kind: 'quit', title: 'Fumer', stat: 'vit', target: 30, ...over }, t);

test('malédiction : un jour tenu, un point de vie de moins, des paliers payés une fois', () => {
  const s = game();
  const g = quit(s, at(MONDAY), { cost: 10 });
  assert.equal(g.value, 0);
  let r = E.startDay(s, at('2026-03-03'));
  assert.equal(g.value, 1);
  assert.equal(s.xp, 15);
  assert.ok(r.events.some((e) => e.k === 'held' && e.n === 1));
  E.startDay(s, at('2026-03-09'));
  assert.equal(g.value, 7);
  assert.equal(s.xp, 15 + 25 + 50);
  assert.equal(Q.quitRun(g, '2026-03-09'), 7);
  assert.equal(s.count.hold, 7);

  // un écart : la série repart, le chemin reste
  assert.ok(E.fall(s, g.id, at('2026-03-09')));
  assert.equal(E.fall(s, g.id, at('2026-03-09')), false, 'un seul par jour');
  assert.equal(g.value, 4);
  assert.equal(g.held, 7);
  assert.equal(Q.quitRun(g, '2026-03-09'), 0);
  assert.equal(Q.quitBest(g, '2026-03-09'), 7);
  E.startDay(s, at('2026-03-10'));
  assert.equal(g.value, 4, 'le jour de l’écart ne compte pas');
  E.startDay(s, at('2026-03-13'));
  assert.equal(g.value, 7);
  assert.equal(s.xp, 90, 'le palier de 7 jours n’est pas repayé');

  r = E.startDay(s, at('2026-04-05'));
  assert.equal(g.value, 30);
  assert.ok(g.done);
  assert.ok(r.events.some((e) => e.k === 'freed'));
  assert.equal(s.count.quit, 1);
  assert.equal(s.xp, 90 + 80 + 150);
  assert.equal(s.count.goal, 0, 'ce n’est pas un donjon');
  E.startDay(s, at('2026-04-10'));
  assert.equal(g.held, 7 + 3 + 23 + 5, 'le compteur continue après');
});

test('malédiction : annuler un écart remet tout comme avant', () => {
  const s = game();
  const g = quit(s, at(MONDAY));
  E.startDay(s, at('2026-03-12'));
  const before = structuredClone(s);
  const old = structuredClone(s.goals[0]);
  E.fall(s, g.id, at('2026-03-12'));
  E.undoFall(s, old);
  assert.deepEqual(s, before);
});

test('malédiction : déjà commencée avant l’appli, sans cadeau d’XP', () => {
  const s = game();
  const g = quit(s, at(MONDAY), { since: '2026-02-20', target: 60 });
  assert.equal(g.value, 10);
  assert.equal(s.xp, 0);
  E.startDay(s, at('2026-03-03'));
  assert.equal(s.xp, 0, 'les paliers 1, 3 et 7 étaient déjà passés');
  E.startDay(s, at('2026-03-06'));
  assert.equal(s.xp, 80, 'le palier de 14 jours, lui, est nouveau');
  const long = quit(s, at('2026-03-06'), { since: '2025-01-01', target: 30 });
  assert.equal(long.value, 29);
});

test('malédiction : une envie repoussée rapporte trois fois par jour au plus', () => {
  const s = game();
  const t = at(MONDAY);
  const g = quit(s, t);
  for (let i = 0; i < 5; i++) E.resist(s, g.id, t);
  assert.equal(s.xp, 15);
  assert.equal(g.resist, 5);
  E.resist(s, g.id, at('2026-03-03'));
  assert.equal(s.xp, 20);
});

/* ------------------------------------------------------------- campagnes */

test('campagnes : contenu cohérent', () => {
  assert.equal(new Set(CAMPAIGNS.map((c) => c.id)).size, CAMPAIGNS.length);
  for (const id of R.STAT_IDS) assert.ok(CAMPAIGNS.some((c) => c.stat === id), `rien pour ${id}`);
  for (const c of CAMPAIGNS) {
    assert.ok(c.stages.length >= 3 && c.stages.length <= 4, c.id);
    for (const e of c.stages) {
      assert.ok(e.name && e.tip && e.quests.length >= 1 && e.quests.length <= 3, `${c.id} ${e.name}`);
      assert.equal(new Set(e.quests.map((q) => q.slot)).size, e.quests.length);
      for (const q of e.quests) {
        assert.ok(R.STATS[q.stat] && q.diff >= 1 && q.diff <= 4 && q.cad === 'day', q.title);
        assert.ok(!(q.target > 1) || q.unit, q.title);
        assert.ok(!q.when || R.MOMENTS[q.when], q.title);
      }
    }
  }
});

function live(s, from, days, rate) {
  let due = 0;
  for (let i = 0; i < days; i++) {
    const t = at(D.addDays(from, i));
    const r = E.startDay(s, t);
    if (r.events.some((e) => ['stage', 'camp'].includes(e.k))) return { t, r };
    for (const q of E.campQuests(s)) {
      if (!Q.dueIn(q, 'day', t.day)) continue;
      due++;
      if ((due * rate) % 1 < rate) E.setProgress(s, q.id, t.day, q.target, t);
    }
  }
  return null;
}

test('campagne : étape tenue, la suivante monte ; ratée, on la refait sans rien perdre', () => {
  const s = game();
  assert.ok(E.startCampaign(s, 'sport', at(MONDAY)));
  assert.equal(E.startCampaign(s, 'oser', at(MONDAY)), false, 'une à la fois');
  const walk = E.campQuests(s).find((q) => q.slot === 'marche');
  assert.equal(walk.target, 15);

  let step = live(s, MONDAY, 10, 0.5);
  let e = step.r.events.find((x) => x.k === 'stage');
  assert.equal(step.t.today, '2026-03-09');
  assert.ok(e.again);
  assert.equal(s.camp.stage, 0);
  assert.equal(s.camp.from, '2026-03-09');

  step = live(s, '2026-03-09', 10, 1);
  e = step.r.events.find((x) => x.k === 'stage');
  assert.equal(e.stage, 1);
  assert.equal(walk.target, 20, 'même défi, cible plus haute');
  assert.equal(E.campQuests(s).length, 3);
  assert.ok(s.rec[walk.id]['2026-03-10'].done, 'son historique est gardé');

  live(s, '2026-03-16', 10, 1);
  live(s, '2026-03-23', 10, 1);
  assert.equal(s.camp.stage, 3);
  step = live(s, '2026-03-30', 10, 1);
  e = step.r.events.find((x) => x.k === 'camp');
  assert.ok(e.xp >= 330);
  assert.equal(e.quests.length, 3);
  assert.equal(s.camp, null);
  assert.equal(s.camps.sport.n, 1);
  assert.equal(s.count.camp, 1);
  assert.equal(s.quests.length, 3, 'les défis restent comme habitudes');
  assert.ok(s.quests.every((q) => !q.camp));
});

test('campagne : adopte un défi que je fais déjà, et me le rend si j’arrête', () => {
  const s = game();
  const t = at(MONDAY);
  const mine = add(s, t, { title: 'Lire', stat: 'int', target: 12, unit: 'pages', step: 3, days: [1, 2, 3], when: 'eve' });
  const before = structuredClone(mine);
  E.startCampaign(s, 'lecture', t);
  assert.equal(s.quests.length, 1, 'pas de doublon');
  assert.equal(mine.target, 12, 'jamais plus facile qu’avant');
  assert.deepEqual(mine.days, [], 'tous les jours pendant la campagne');
  live(s, MONDAY, 10, 1);
  assert.equal(s.camp.stage, 1);
  assert.equal(E.campQuests(s).length, 2);
  E.stopCampaign(s, false);
  assert.deepEqual(s.quests.map((q) => q.title), ['Lire']);
  assert.deepEqual(mine, before, 'exactement comme avant');
  assert.equal(s.camp, null);
});

test('campagne : tous ses défis supprimés, l’étape repart avec les siens', () => {
  const s = game();
  E.startCampaign(s, 'oser', at(MONDAY));
  for (const q of E.campQuests(s)) E.removeQuest(s, q.id);
  const { events } = E.startDay(s, at('2026-03-09'));
  const e = events.find((x) => x.k === 'stage');
  assert.deepEqual([e.again, e.tries, e.rate], [true, 1, 0]);
  assert.equal(E.campQuests(s).length, 1);
});

test('campagne : le repos la met en attente', () => {
  const s = game();
  E.startCampaign(s, 'calme', at(MONDAY));
  s.rest = true;
  E.startDay(s, at('2026-03-20'));
  assert.equal(s.camp.stage, 0);
  assert.equal(s.camp.tries, 0);
});

/* ---------------------------------------------------------------- chrono */

test('chrono : remplit le défi, même appli fermée, et s’arrête à la cible', () => {
  const s = game();
  const t = at(MONDAY);
  const q = add(s, t, { target: 30, unit: 'min', step: 10, stat: 'int' });
  assert.ok(E.timed(q));
  assert.ok(!E.timed({ ...q, unit: 'pages' }));
  E.startTimer(s, q, t);
  assert.equal(s.timer.total, 30 * 60e3);
  const later = (min) => ({ ...t, now: t.now + min * 60e3 });
  assert.equal(E.timerLeft(s.timer, later(10).now), 20 * 60e3);
  E.pauseTimer(s, later(10).now);
  assert.equal(E.timerLeft(s.timer, later(15).now), 20 * 60e3, 'en pause, rien ne bouge');
  E.pauseTimer(s, later(15).now);
  E.endTimer(s, later(17.5));
  assert.equal(s.rec[q.id][t.day].n, 12, 'minutes entières');
  assert.equal(s.timer, null);
  assert.equal(s.count.focus, 12.5);

  E.startTimer(s, q, later(20));
  assert.equal(s.timer.total, 18 * 60e3, 'on reprend où on en était');
  const ev = E.endTimer(s, later(500));
  assert.deepEqual([ev[0].k, ev.at(-1).k, ev.at(-1).add, ev.at(-1).full], ['done', 'timed', 18, true]);
  assert.equal(s.rec[q.id][t.day].n, 30, 'oublié huit heures : on s’arrête à la cible');
  assert.equal(s.count.timer, 2);
});

test('chrono : heures, secondes, et séance à cheval sur minuit', () => {
  const s = game();
  const t = at(MONDAY, 23);
  const week = add(s, t, { cad: 'week', target: 3, unit: 'h' });
  E.startTimer(s, week, t);
  E.endTimer(s, { ...t, now: t.now + 45 * 60e3 });
  assert.equal(s.rec[week.id]['W2026-03-02'].n, 0.75);
  const plank = add(s, t, { target: 60, unit: 's' });
  E.startTimer(s, plank, t);
  E.endTimer(s, { ...t, now: t.now + 60e3 });
  assert.ok(Q.isDone(s, plank, MONDAY));

  const night = add(s, t, { target: 120, unit: 'min' });
  E.startTimer(s, night, t);
  const next = at('2026-03-03', 1);
  E.endTimer(s, next);
  assert.ok(Q.isDone(s, night, MONDAY), 'compte pour la veille');
  assert.equal(s.rec[night.id][MONDAY].day, MONDAY);

  const g = quit(s, next);
  E.startUrge(s, g, next);
  assert.deepEqual(E.endTimer(s, { ...next, now: next.now + 60e3 }), [], 'interrompu : rien');
  E.startUrge(s, g, next);
  assert.equal(E.endTimer(s, { ...next, now: next.now + 5 * 60e3 })[0].k, 'resist');
});

test('chrono : moins d’une minute ne compte pas', () => {
  const s = game();
  const t = at(MONDAY);
  const q = add(s, t, { target: 30, unit: 'min' });
  E.startTimer(s, q, t);
  const ev = E.endTimer(s, { ...t, now: t.now + 40e3 });
  assert.deepEqual(ev.map((e) => [e.k, e.add]), [['timed', 0]]);
  assert.equal(s.rec[q.id]?.[t.day], undefined);
  assert.equal(s.count.timer, 0);
});

test('chrono : la cible change pendant la séance, seul le temps passé compte', () => {
  const s = game();
  const t = at(MONDAY);
  const q = add(s, t, { target: 30, unit: 'min' });
  E.startTimer(s, q, t);
  E.editQuest(s, q.id, { ...q, target: 40 }, t);
  E.endTimer(s, { ...t, now: t.now + 30 * 60e3 });
  assert.equal(s.rec[q.id][t.day].n, 30);
  assert.ok(!Q.isDone(s, q, t.day));
});

test('chrono : supprimer le défi arrête sa séance', () => {
  const s = game();
  const t = at(MONDAY);
  const q = add(s, t, { target: 30, unit: 'min' });
  E.startTimer(s, q, t);
  E.removeQuest(s, q.id);
  assert.equal(s.timer, null);
  assert.deepEqual(E.endTimer(s, t), []);
});

/* ------------------------------------------------------ corriger le passé */

test('corriger un oubli : PV rendus, journée parfaite, série recollée', () => {
  const s = game('2026-03-02');
  const a = add(s, at('2026-03-02'));
  const b = add(s, at('2026-03-02'));
  for (const d of ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05']) {
    E.startDay(s, at(d));
    E.setProgress(s, a.id, d, 1, at(d));
    if (d !== '2026-03-03') E.setProgress(s, b.id, d, 1, at(d));
  }
  E.startDay(s, at('2026-03-06'));
  assert.equal(s.days['2026-03-03'].p, 0);
  assert.equal(s.days['2026-03-03'].hp, 12);
  assert.equal(s.rec[b.id]['2026-03-03'].lost, 12);
  assert.equal(Q.streakAt(s, '2026-03-05'), 2);
  s.hp = 60;
  const t = at('2026-03-06');
  assert.ok(E.canFix(s, b, '2026-03-03', t.today));
  const xp = s.xp;
  E.fixPast(s, b.id, '2026-03-03', t);
  assert.equal(s.xp, xp + Math.round(15 * Q.xpFactor(s, '2026-03-03')));
  assert.equal(s.hp, 60 + 12 + 3, 'les 12 PV perdus, plus le soin du défi');
  assert.deepEqual([s.days['2026-03-03'].p, s.days['2026-03-03'].dd, s.days['2026-03-03'].ds], [1, 2, 2]);
  assert.equal(s.days['2026-03-03'].hp, 0);
  assert.equal(Q.streakAt(s, '2026-03-05'), 4);
  assert.equal(s.log.filter((l) => l.k === 'miss').length, 0, 'la ligne « raté » disparaît');
  assert.ok(!('x' in s.rec[b.id]['2026-03-03']));

  // et dans l'autre sens : coché par erreur
  E.fixPast(s, b.id, '2026-03-03', t);
  assert.equal(s.xp, xp);
  assert.equal(s.rec[b.id]['2026-03-03'].x, 1);
  assert.equal(s.days['2026-03-03'].p, 0);
  assert.equal(Q.streakAt(s, '2026-03-05'), 2);
});

test('corriger un oubli : bouclier rendu, chute effacée, limites respectées', () => {
  const s = game('2026-03-02');
  const q = add(s, at('2026-03-02'));
  E.startDay(s, at('2026-03-03'));
  s.bag.shield = 1;
  E.startDay(s, at('2026-03-04'));
  assert.equal(s.bag.shield, 0);
  E.fixPast(s, q.id, '2026-03-03', at('2026-03-04'));
  assert.equal(s.bag.shield, 1);
  assert.equal(s.days['2026-03-03'].p, 1);
  s.bag.shield = 0;

  s.hp = 5;
  E.startDay(s, at('2026-03-05'));
  assert.ok(s.ko, 'à terre');
  E.fixPast(s, q.id, '2026-03-04', at('2026-03-05'));
  assert.equal(s.ko, null, 'la chute venait de cet oubli');
  assert.ok(s.hp > 0);

  assert.equal(E.canFix(s, q, '2026-03-05', '2026-03-05'), false, 'pas aujourd’hui');
  assert.equal(E.canFix(s, q, '2026-03-01', '2026-03-05'), false, 'pas avant la création');
  assert.equal(E.canFix(s, q, '2026-03-02', '2026-03-12'), false, 'pas au-delà de 7 jours');
  assert.deepEqual(E.fixPast(s, q.id, '2026-02-20', at('2026-03-05')), []);
});

test('corriger la dernière semaine, et une partie d’avant cette version', () => {
  const s = game('2026-02-23', { xp: 5000 }); // loin d'un niveau : pas de soin parasite
  const w = add(s, at('2026-02-23'), { cad: 'week', target: 3, unit: 'fois' });
  const q = add(s, at('2026-02-23'));
  E.startDay(s, at('2026-03-02'));
  E.startDay(s, at('2026-03-09'));
  assert.equal(s.rec[w.id]['W2026-03-02'].x, 1);
  assert.ok(E.canFix(s, w, 'W2026-03-02', '2026-03-10'));
  assert.equal(E.canFix(s, w, 'W2026-02-23', '2026-03-10'), false);
  s.hp = 50;
  s.ko = null;
  const lost = s.rec[w.id]['W2026-03-02'].lost || 0;
  E.fixPast(s, w.id, 'W2026-03-02', at('2026-03-10'));
  assert.equal(s.hp, 50 + Math.round(lost) + 6);
  assert.equal(s.count.week, 1);

  // ancien format : pas de `lost` par défi, on répartit la perte du jour
  E.startDay(s, at('2026-03-10'));
  E.startDay(s, at('2026-03-11'));
  delete s.rec[q.id]['2026-03-10'].lost;
  s.hp = 50;
  const day = s.days['2026-03-10'].hp;
  E.fixPast(s, q.id, '2026-03-10', at('2026-03-11'));
  assert.equal(s.hp, 50 + day + 3);
});

test('un défi créé ce jour-là, puis coché après coup', () => {
  const s = game('2026-03-02');
  const q = add(s, at('2026-03-02'));
  E.startDay(s, at('2026-03-03'));
  assert.equal(s.days['2026-03-02'].p, undefined);
  E.fixPast(s, q.id, '2026-03-02', at('2026-03-03'));
  assert.deepEqual([s.days['2026-03-02'].p, s.days['2026-03-02'].dd, s.days['2026-03-02'].ds], [1, 1, 1]);
});

/* ------------------------------------------- ranger, mesures, semaines */

test('ranger : deux défis échangent leur place', () => {
  const s = game();
  const [a, b, c] = ['a', 'b', 'c'].map((title) => add(s, at(MONDAY), { title }));
  E.swapQuests(s, a.id, c.id);
  assert.deepEqual(s.quests.map((q) => q.title), ['c', 'b', 'a']);
  E.swapQuests(s, 'inconnu', b.id);
  assert.equal(s.quests.length, 3);
});

test('mesures : noter, corriger, effacer, et les relier à l’humeur', () => {
  const s = game();
  const m = E.saveMeasure(s, { name: ' Sommeil ', unit: 'h', aim: 'up' });
  assert.equal(m.name, 'Sommeil');
  E.setMeasure(s, m.id, MONDAY, 7.456, at(MONDAY));
  E.setMeasure(s, m.id, MONDAY, 7.5, at(MONDAY));
  assert.equal(s.count.meas, 1);
  assert.deepEqual(E.lastMeasure(m), { day: MONDAY, v: 7.5 });
  E.setMeasure(s, m.id, MONDAY, null, at(MONDAY));
  assert.equal(E.lastMeasure(m), null);
  E.saveMeasure(s, { id: m.id, name: 'Nuit', unit: 'h' });
  assert.equal(s.meas.length, 1);

  for (let i = 0; i < 30; i++) {
    const day = D.addDays(MONDAY, i);
    const long = i % 2 === 0;
    E.setMeasure(s, m.id, day, long ? 8 : 6, at(day));
    E.setMood(s, { v: long ? 4 + (i % 3 ? 0 : 1) : 2 }, at(day));
  }
  const why = insights(s, D.addDays(MONDAY, 29));
  assert.equal(why.good[0].label, 'Nuit : 8 h ou plus');
  E.removeMeasure(s, m.id);
  assert.equal(s.meas.length, 0);
});

test('bilan d’une semaine : chiffres, comparaison, mots', () => {
  const s = game();
  const q = add(s, at(MONDAY));
  for (let i = 0; i < 14; i++) {
    const day = D.addDays(MONDAY, i);
    E.startDay(s, at(day));
    if (i < 4 || i > 6) E.setProgress(s, q.id, day, 1, at(day));
    E.setMood(s, { v: i < 7 ? 2 : 4 }, at(day));
  }
  E.startDay(s, at('2026-03-16'));
  const first = recap(s, 'week', 'W2026-03-02', '2026-03-16');
  const second = recap(s, 'week', 'W2026-03-09', '2026-03-16');
  assert.equal(first.past, null);
  assert.equal(second.past.n, first.n);
  assert.deepEqual([first.n, second.n], [4, 7]);
  assert.equal(second.perfect, 7);
  assert.equal(second.mood.avg, 4);
  assert.equal(second.stat, 'for');
  assert.equal(second.hunts.length, 1);
  assert.ok(second.best.xp > 0);
  assert.equal(R.levelOf(first.xp + second.xp), 1 + first.levels + second.levels);

  E.setWeek(s, 'W2026-03-09', { win: ' Sept sur sept ', focus: '' }, at('2026-03-16'));
  assert.deepEqual(s.weeks['W2026-03-09'], { win: 'Sept sur sept', focus: '' });
  E.setWeek(s, 'W2026-03-09', { win: 'Sept', focus: 'Dormir' }, at('2026-03-16'));
  assert.equal(s.count.review, 1);
  E.setWeek(s, 'W2026-03-02', { win: ' ', focus: '' }, at('2026-03-16'));
  assert.equal(s.count.review, 1, 'rien d’écrit : rien d’enregistré');
});

test('changement d’année : on propose le bilan de l’année, pas celui du mois en plus', () => {
  const s = game('2026-12-30');
  add(s, at('2026-12-30'));
  E.startDay(s, at('2026-12-31'));
  const { events } = E.startDay(s, at('2027-01-01'));
  assert.deepEqual(events.filter((e) => e.k === 'ended').map((e) => e.cad), ['year']);
  assert.equal(s.boss.week, 'W2026-12-28', 'la semaine, elle, continue');
});

/* ------------------------------------------------ parties d'avant, équilibre */

test('une partie d’avant cette version se charge sans rien perdre', () => {
  const s = game();
  const q = add(s, at(MONDAY));
  E.setProgress(s, q.id, MONDAY, 1, at(MONDAY));
  const old = JSON.parse(JSON.stringify(s));
  for (const k of ['news', 'boss', 'hunts', 'relics', 'worn', 'camp', 'camps', 'timer', 'meas', 'weeks']) delete old[k];
  for (const k of ['once', 'boss', 'quit', 'hold', 'resist', 'camp', 'timer', 'focus', 'meas', 'review']) delete old.count[k];
  delete old.set.aura;
  for (const x of old.quests) for (const k of ['when', 'due']) delete x[k];
  const next = E.normalize(old, '2026-03-02');
  assert.equal(next.news, 1, 'elle découvrira les nouveautés');
  assert.equal(next.set.aura, 'bleu');
  assert.equal(next.count.boss, 0);
  for (const k of ['xp', 'gold', 'hp', 'rec', 'days', 'ach', 'log', 'lastDay']) assert.deepEqual(next[k], old[k], k);
  assert.ok(E.needsStart(next, MONDAY), 'le boss doit encore arriver');
  E.startDay(next, at(MONDAY));
  assert.ok(next.boss.id);
  assert.equal(next.hp, old.hp);
  assert.equal(next.xp, old.xp);
});

test('une sauvegarde qui parle d’un boss ou d’une campagne inconnus se charge quand même', () => {
  const raw = JSON.parse(JSON.stringify(game()));
  Object.assign(raw, { boss: { id: 'inconnu', week: 'W2026-03-02', hp: 5, max: 5 }, camp: { id: 'inconnue', stage: 0, from: MONDAY }, hunts: [{ id: 'inconnu', won: 1 }, { id: 'canape', won: 1 }], worn: ['inconnu', 'canape'], relics: { inconnu: 1, canape: 2 } });
  const s = E.normalize(raw, MONDAY);
  assert.deepEqual([s.boss, s.camp, s.hunts.length, s.worn, s.relics], [null, null, 1, ['canape'], { canape: 2 }]);
  E.startDay(s, at('2026-03-03'));
  assert.ok(R.maxHp(s) >= 100);
});

test('une année d’aventure : les boss tombent si on tient, et rien ne déraille', () => {
  const rows = [];
  for (const rate of [0.5, 0.65, 0.75, 0.9]) {
    let rnd = 7;
    const random = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;
    const start = '2027-01-04';
    const s = E.newState(start);
    s.seed = `simu${rate}`;
    const t0 = at(start);
    for (const [cad, n] of [['day', 5], ['week', 3], ['month', 2]]) {
      for (const stat of R.STAT_IDS.slice(0, n)) E.addQuest(s, LIBRARY.find((i) => i.cad === cad && i.stat === stat), t0);
    }
    quit(s, t0, { target: 90 });
    let camp = 0;
    for (let i = 0; i < 364; i++) {
      const day = D.addDays(start, i);
      const t = at(day, 20);
      const { events } = E.startDay(s, t);
      if (s.ko) E.recover(s, s.ko.opts[0], t);
      if (!s.camp && camp < CAMPAIGNS.length) E.startCampaign(s, CAMPAIGNS[camp++].id, t);
      if (events.some((e) => e.k === 'camp') && s.quests.length > 14) for (const q of s.quests.slice(10)) E.removeQuest(s, q.id);
      for (const cad of D.CADS) {
        const { due, key } = Q.questsFor(s, cad, day);
        for (const q of due) if (!Q.isDone(s, q, key) && random() < (cad === 'day' ? rate : cad === 'week' ? rate / 4 : rate / 12)) E.setProgress(s, q.id, key, q.target, t);
      }
      if (random() < rate) E.setMood(s, { v: 1 + Math.floor(random() * 5) }, t);
      if (random() < rate * 0.6) E.toggleBonus(s, t);
      if (random() < 0.3) E.setProgress(s, add(s, t, { cad: 'once', diff: 1 }).id, 'once', 1, t);
      if (random() < 0.02) E.fall(s, s.goals[0].id, t);
      E.takeLoot(s, t);
      if (E.chestReady(s, day)) E.openChest(s, t);
      while (Q.pointsLeft(s) > 0) E.spendPoint(s, R.STAT_IDS[Math.floor(random() * 8)]);
      for (const id of Object.keys(s.relics)) if (!s.worn.includes(id) && s.worn.length < R.slotsFor(R.levelOf(s.xp))) E.wear(s, id);
      assert.ok(s.hp >= 0 && s.hp <= R.maxHp(s), `PV hors bornes le ${day} : ${s.hp} sur ${R.maxHp(s)}`);
      assert.ok(Number.isInteger(s.xp) && Number.isInteger(s.gold), day);
      assert.ok(!s.boss.id || (s.boss.hp >= 0 && s.boss.hp <= s.boss.max));
    }
    const won = s.hunts.filter((h) => h.won).length;
    rows.push({ 'réussite': rate, 'boss vaincus': `${won}/${s.hunts.length}`, part: Math.round((100 * won) / s.hunts.length), reliques: Object.keys(s.relics).length, campagnes: s.count.camp, niveau: R.levelOf(s.xp), Ko: Math.round(JSON.stringify(s).length / 1024) });
  }
  console.table(rows);
  assert.ok(rows[3].part >= 95, 'à 90 %, presque toujours');
  assert.ok(rows[3].niveau >= 45 && rows[3].niveau <= 65, 'un an sérieux mène vers le rang S');
  assert.ok(rows.every((r) => r.Ko < 700));
});

test('difficulté du boss : à moitié du plan il s’échappe, à 80 % il tombe', () => {
  const share = (rate) => {
    let won = 0;
    let all = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let rnd = seed * 37;
      const random = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;
      const s = game(MONDAY, { seed: `d${seed}`, xp: 0 });
      s.pts.cre = 0;
      const t0 = at(MONDAY);
      for (const stat of R.STAT_IDS.slice(0, 5)) E.addQuest(s, LIBRARY.find((i) => i.cad === 'day' && i.stat === stat), t0);
      for (const stat of R.STAT_IDS.slice(0, 2)) E.addQuest(s, LIBRARY.find((i) => i.cad === 'week' && i.stat === stat), t0);
      for (let i = 0; i < 84; i++) {
        const t = at(D.addDays(MONDAY, i), 20);
        E.startDay(s, t);
        if (s.ko) E.recover(s, s.ko.opts[0], t);
        for (const cad of ['day', 'week']) {
          const { due, key } = Q.questsFor(s, cad, t.day);
          for (const q of due) if (!Q.isDone(s, q, key) && random() < (cad === 'day' ? rate : 1 - (1 - rate) ** (1 / 7))) E.setProgress(s, q.id, key, q.target, t);
        }
        E.takeLoot(s, t);
      }
      won += s.hunts.filter((h) => h.won).length;
      all += s.hunts.length;
    }
    return won / all;
  };
  const [half, most] = [share(0.5), share(0.8)];
  console.log(`     boss vaincus : ${Math.round(half * 100)} % à mi-régime, ${Math.round(most * 100)} % à 80 % de réussite`);
  assert.ok(half < 0.4);
  assert.ok(most > 0.75);
});

test('chaque relique et chaque étape ont un texte lisible', () => {
  for (const b of BOSSES) for (const l of [1, 2, 3]) assert.ok(relicText(b.id, l).length < 60, relicText(b.id, l));
  assert.equal(bossOf('canape').name, 'Le Canapé');
  assert.equal(campaignOf('sport').stages.length, 4);
  assert.equal(relicText('brouillard', 2), 'tes élixirs passent à ×1,65');
  assert.equal(relicText('canape', 1), '−4 % de dégâts subis');
});
