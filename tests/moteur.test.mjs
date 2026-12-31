import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LIBRARY, RECOVERIES, SURPRISES } from '../app/js/data/library.js';
import { ACHIEVEMENTS, titleOf } from '../app/js/engine/achievements.js';
import { heat, moodAverage, moodPoints, records, spanRange, totals, weekdays, xpBars } from '../app/js/engine/analytics.js';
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

/** Partie neuve, sans bouclier ni bonus parasites, avec une graine fixe. */
function game(day = '2026-03-02', over = {}) {
  const s = E.newState(day);
  s.seed = 'graine';
  s.bag = { potion: 0, shield: 0, elixir: 0 };
  s.pts.cre = -10; // sous le départ en Créativité : aucun coup critique, les calculs restent lisibles
  return Object.assign(s, over);
}

const daily = (s, t, over = {}) => E.addQuest(s, { title: 'Test', cad: 'day', stat: 'for', diff: 2, ...over }, t);

/* ----------------------------------------------------------------- dates */

test('périodes : semaine à cheval sur deux années', () => {
  assert.equal(D.periodKey('week', '2026-12-31'), 'W2026-12-28');
  assert.equal(D.periodKey('week', '2027-01-03'), 'W2026-12-28');
  assert.equal(D.periodKey('week', '2027-01-04'), 'W2027-01-04');
  assert.deepEqual(D.periodRange('week', 'W2026-12-28'), { start: '2026-12-28', end: '2027-01-03' });
  assert.equal(D.shiftPeriod('month', 'M2026-12', 1), 'M2027-01');
  assert.equal(D.shiftPeriod('month', 'M2027-01', -1), 'M2026-12');
  assert.equal(D.shiftPeriod('year', 'Y2026', 1), 'Y2027');
  assert.deepEqual(D.periodRange('month', 'M2028-02'), { start: '2028-02-01', end: '2028-02-29' });
});

test('dates : changements d’heure sans effet', () => {
  assert.equal(D.addDays('2026-03-28', 1), '2026-03-29');
  assert.equal(D.addDays('2026-03-29', 1), '2026-03-30');
  assert.equal(D.daysBetween('2026-03-28', '2026-03-31'), 3);
  assert.equal(D.daysBetween('2026-10-24', '2026-10-27'), 3);
});

test('heure de fin de journée : à 1 h du matin, on est encore la veille', () => {
  const oneAm = new Date(2027, 0, 1, 1, 30).getTime();
  assert.equal(D.dayAt(oneAm, 0), '2027-01-01');
  assert.equal(D.dayAt(oneAm, 3), '2026-12-31');
  assert.equal(new Date(D.periodClose('year', 'Y2026', 3)).getHours(), 3);
  assert.equal(D.dayAt(D.periodClose('year', 'Y2026', 0), 0), '2027-01-01');
});

test('libellés français', () => {
  assert.equal(D.longDay('2027-01-01'), 'vendredi 1er janvier');
  assert.equal(D.longDay('2026-12-31'), 'jeudi 31 décembre');
  assert.equal(D.longDay('2026-12-21'), 'lundi 21 décembre');
  assert.equal(D.timeLeft(5 * 3600e3 + 12 * 60e3), '5 h 12');
  assert.equal(D.timeLeft(3600e3), '1 h');
  assert.equal(D.timeLeft(42 * 60e3), '42 min');
  assert.equal(D.timeLeft(12 * 86400e3), '12 jours');
});

/* --------------------------------------------------------------- niveaux */

test('niveaux : les seuils tombent juste', () => {
  assert.equal(R.levelOf(0), 1);
  for (let l = 1; l <= 120; l++) {
    assert.equal(R.levelOf(R.levelTotal(l)), l, `seuil du niveau ${l}`);
    assert.equal(R.levelOf(R.levelTotal(l + 1) - 1), l, `juste avant le niveau ${l + 1}`);
    assert.equal(R.levelTotal(l + 1) - R.levelTotal(l), R.levelNeed(l));
  }
  assert.equal(R.rankOf(9).id, 'E');
  assert.equal(R.rankOf(10).id, 'D');
  assert.equal(R.rankOf(99).id, 'S');
  assert.equal(R.nextRank(50), null);
});

test('stats : l’entraînement progresse par paliers', () => {
  const s = game();
  for (const [sx, want] of [[0, 0], [4, 0], [5, 1], [14, 1], [15, 2], [30, 3], [275, 10]]) {
    s.sx.int = sx;
    assert.equal(R.statInfo(s, 'int').trained, want, `${sx} XP`);
  }
  assert.equal(R.statInfo(s, 'int').into, 0);
  assert.equal(R.statInfo(s, 'int').need, 55);
});

/* ----------------------------------------------------------------- défis */

test('réussir puis annuler remet tout exactement comme avant', () => {
  const t = at('2026-03-02');
  const s = game();
  s.hp = 60;
  s.xp = 45; // le gain fait passer niveau 2 : +30 % de PV
  const q = daily(s, t, { target: 20, step: 5 });
  for (const a of ACHIEVEMENTS) s.ach[a.id] = 1; // on neutralise l'or des succès
  const before = structuredClone(s);

  assert.deepEqual(E.setProgress(s, q.id, t.day, 10, t), []);
  assert.equal(s.xp, 45);
  const ev = E.setProgress(s, q.id, t.day, 20, t);
  assert.deepEqual(ev.map((e) => e.k), ['done', 'level']);
  assert.ok(s.xp >= 60);
  assert.equal(s.hp, 60 + 3 + 30);
  assert.equal(s.count.done, 1);
  assert.equal(s.log.filter((l) => l.k === 'quest').length, 1);

  E.setProgress(s, q.id, t.day, 0, t);
  for (const k of ['xp', 'gold', 'hp', 'sx', 'count', 'rec']) assert.deepEqual(k === 'rec' ? s.rec[q.id] : s[k], k === 'rec' ? {} : before[k], k);
  assert.equal(s.days[t.day].xp, 0);
  assert.equal(s.days[t.day].n, 0);
});

test('refaire un défi annulé redonne le même gain (pas de tirage à volonté)', () => {
  const t = at('2026-03-02');
  const s = game('2026-03-02', {});
  s.pts.cre = 95; // 30 % de critique
  const got = new Set();
  const q = daily(s, t);
  for (let i = 0; i < 12; i++) {
    E.setProgress(s, q.id, t.day, 1, t);
    got.add(s.rec[q.id][t.day].xp);
    E.setProgress(s, q.id, t.day, 0, t);
  }
  assert.equal(got.size, 1);
});

test('annuler un compteur validé d’un coup ramène au compte précédent', () => {
  const t = at('2026-03-02');
  const s = game();
  const q = daily(s, t, { target: 20 });
  E.setProgress(s, q.id, t.day, 10, t);
  E.setProgress(s, q.id, t.day, 20, t);
  assert.equal(s.rec[q.id][t.day].was, 10);
  E.setProgress(s, q.id, t.day, s.rec[q.id][t.day].was, t);
  assert.deepEqual(s.rec[q.id][t.day], { n: 10 });
});

test('dépasser la cible ne paie qu’une fois', () => {
  const t = at('2026-03-02');
  const s = game();
  const q = daily(s, t, { target: 3 });
  E.setProgress(s, q.id, t.day, 3, t);
  const xp = s.xp;
  E.setProgress(s, q.id, t.day, 5, t);
  assert.equal(s.xp, xp);
  assert.equal(s.rec[q.id][t.day].n, 5);
});

test('modifier un défi : la cible peut le terminer, jamais le défaire', () => {
  const t = at('2026-03-02');
  const s = game();
  const q = daily(s, t, { target: 20 });
  E.setProgress(s, q.id, t.day, 10, t);
  E.editQuest(s, q.id, { ...q, target: 10 }, t);
  assert.ok(Q.isDone(s, q, t.day));
  E.editQuest(s, q.id, { ...q, target: 40 }, t);
  assert.ok(Q.isDone(s, q, t.day));
  assert.equal(E.setProgress(s, q.id, t.day, 41, t).length, 0);
});

test('jours choisis : un défi du lundi n’est pas dû le mardi', () => {
  const t = at('2026-03-02'); // lundi
  const s = game();
  const q = daily(s, t, { days: [1, 3] });
  assert.ok(Q.dueIn(q, 'day', '2026-03-02'));
  assert.ok(!Q.dueIn(q, 'day', '2026-03-03'));
  assert.ok(Q.dueIn(q, 'day', '2026-03-04'));
  assert.equal(Q.questsFor(s, 'day', '2026-03-03').rest.length, 1);
});

/* ------------------------------------------------------- passage de jour */

test('aucune pénalité le jour de la création, puis 12 PV par défi raté', () => {
  const s = game('2026-03-02');
  daily(s, at('2026-03-02'));
  daily(s, at('2026-03-02'));
  let r = E.startDay(s, at('2026-03-03', 8));
  assert.equal(s.hp, 100);
  assert.equal(r.sum.missed, 0);
  assert.equal(s.days['2026-03-02'].p, undefined, 'ni parfait ni raté');
  r = E.startDay(s, at('2026-03-04', 8));
  assert.equal(s.hp, 76);
  assert.equal(r.sum.missed, 2);
  assert.equal(s.days['2026-03-03'].p, 0);
});

test('un défi commencé fait moins mal', () => {
  const s = game('2026-03-02');
  const q = daily(s, at('2026-03-02'), { target: 10 });
  E.startDay(s, at('2026-03-03'));
  E.setProgress(s, q.id, '2026-03-03', 6, at('2026-03-03'));
  E.startDay(s, at('2026-03-04'));
  assert.equal(s.hp, 95);
});

test('une journée entièrement ratée coûte 40 PV, quel que soit le nombre de défis', () => {
  for (const n of [4, 5, 10]) {
    const s = game('2026-03-02');
    for (let i = 0; i < n; i++) daily(s, at('2026-03-02'));
    E.startDay(s, at('2026-03-03'));
    E.startDay(s, at('2026-03-04'));
    assert.equal(s.hp, 60, `${n} défis`);
  }
});

test('le bilan propose de cocher hier avant de compter les PV', () => {
  const s = game('2026-03-02');
  const q = daily(s, at('2026-03-02'));
  E.startDay(s, at('2026-03-03'));
  const r = E.pendingReport(s, '2026-03-04');
  assert.deepEqual(r.items, [{ id: q.id, cad: 'day', key: '2026-03-03', penal: true }]);
  const late = { ...at('2026-03-04', 8), day: '2026-03-03' };
  E.setProgress(s, q.id, '2026-03-03', 1, late);
  E.startDay(s, at('2026-03-04', 8));
  assert.equal(s.days['2026-03-03'].p, 1);
  assert.equal(s.days['2026-03-03'].n, 1);
  assert.equal(Q.streakAt(s, '2026-03-03'), 1);
  assert.equal(E.pendingReport(s, '2026-03-04'), null);
});

test('réveillon : semaine en cours épargnée, mois et année jugés', () => {
  const s = game('2026-12-01');
  const t = at('2026-12-01');
  E.addQuest(s, { title: 'semaine', cad: 'week', stat: 'for', diff: 1 }, t);
  E.addQuest(s, { title: 'mois', cad: 'month', stat: 'for', diff: 1 }, t);
  E.addQuest(s, { title: 'année', cad: 'year', stat: 'for', diff: 1 }, t);
  s.lastDay = '2026-12-31';
  const r = E.pendingReport(s, '2027-01-01');
  assert.deepEqual(r.items.map((i) => [i.cad, i.key, i.penal]), [['month', 'M2026-12', false], ['year', 'Y2026', false]]);
  E.startDay(s, at('2027-01-01'));
  assert.equal(s.hp, 100, 'créés en cours de période : gratuits');
  E.startDay(s, at('2027-01-04'));
  assert.equal(s.hp, 90, 'la semaine du 28 décembre est ratée');
  E.startDay(s, at('2027-02-01'));
  assert.ok(s.hp <= 90 - 15);
});

test('un défi annuel créé le 31 décembre peut commencer le 1er janvier', () => {
  const s = game('2026-12-31');
  const t = at('2026-12-31');
  const q = E.addQuest(s, { title: 'Lire', cad: 'year', stat: 'int', diff: 1, target: 12, start: '2027-01-01' }, t);
  assert.equal(Q.questsFor(s, 'year', '2026-12-31').due.length, 0);
  assert.equal(Q.questsFor(s, 'year', '2026-12-31').later.length, 1);
  assert.equal(E.pendingReport(s, '2027-01-01').items.length, 0);
  E.startDay(s, at('2027-01-01'));
  assert.equal(Q.questsFor(s, 'year', '2027-01-01').due.length, 1);
  assert.ok(Q.isPenal(q, 'year', 'Y2027'));
});

test('bouclier : protège PV et série, une journée à la fois', () => {
  const s = game('2026-03-01');
  s.bag.shield = 1;
  const q = daily(s, at('2026-03-01'));
  for (const d of ['2026-03-01', '2026-03-02']) {
    E.startDay(s, at(d));
    E.setProgress(s, q.id, d, 1, at(d));
  }
  const r = E.startDay(s, at('2026-03-04')); // le 3 est raté
  assert.equal(r.sum.shields, 1);
  assert.equal(s.bag.shield, 0);
  assert.equal(s.hp, R.maxHp(s));
  assert.equal(Q.streakAt(s, '2026-03-03'), 2);
  assert.equal(Q.questStreak(s, q, '2026-03-04'), 2);
  E.startDay(s, at('2026-03-05'));
  assert.equal(Q.streakAt(s, '2026-03-04'), 0);
  assert.equal(Q.questStreak(s, q, '2026-03-05'), 0);
  assert.equal(Q.bestStreak(s, '2026-03-05'), 2);
  assert.equal(Q.questBest(s, q), 2);
});

test('mode repos : ni dégâts ni série perdue', () => {
  const s = game('2026-03-01');
  const q = daily(s, at('2026-03-01'));
  E.setProgress(s, q.id, '2026-03-01', 1, at('2026-03-01'));
  E.startDay(s, at('2026-03-02'));
  s.rest = true;
  assert.equal(E.pendingReport(s, '2026-03-20').items.length, 0);
  E.startDay(s, at('2026-03-20'));
  assert.equal(s.hp, R.maxHp(s));
  assert.equal(Q.streakAt(s, '2026-03-19'), 1);
});

test('à 0 PV : rattrapage proposé, niveau conservé, puis moitié des PV', () => {
  const s = game('2026-03-01');
  s.xp = 1000;
  const lvl = R.levelOf(s.xp);
  for (let i = 0; i < 5; i++) daily(s, at('2026-03-01'));
  const r = E.startDay(s, at('2026-04-01'));
  assert.equal(r.sum.ko, true);
  assert.equal(r.sum.dmg, 100, 'on ne descend jamais sous 0');
  assert.equal(s.hp, 0);
  assert.equal(R.levelOf(s.xp), lvl);
  assert.equal(new Set(s.ko.opts).size, 3);
  assert.ok(s.ko.opts.every((o) => RECOVERIES.includes(o)));

  const t = at('2026-04-01');
  const q = s.quests[0];
  E.setProgress(s, q.id, t.day, 1, t);
  assert.equal(s.hp, 0, 'pas de soin à terre');
  assert.equal(s.rec[q.id][t.day].xp, 8, 'XP divisée par deux');
  assert.equal(E.useItem({ ...s, bag: { potion: 1 } }, 'potion', t), false);
  E.recover(s, s.ko.opts[0], t);
  assert.equal(s.ko, null);
  assert.equal(s.hp, Math.ceil(R.maxHp(s) / 2));
  assert.ok(s.ach.ko);
});

test('l’horloge qui recule ne casse rien', () => {
  const s = game('2026-03-10');
  daily(s, at('2026-03-10'));
  E.startDay(s, at('2026-03-12'));
  const hp = s.hp;
  assert.equal(E.pendingReport(s, '2026-03-11'), null);
  E.startDay(s, at('2026-03-11'));
  assert.equal(s.lastDay, '2026-03-12');
  assert.equal(s.hp, hp);
});

/* ------------------------------------------------------------- objectifs */

test('objectif chiffré : quatre étages payés une fois, repris si on corrige', () => {
  const t = at('2026-03-02');
  const s = game();
  for (const a of ACHIEVEMENTS) s.ach[a.id] = 1;
  const g = E.addGoal(s, { title: 'Épargner', kind: 'count', stat: 'ftn', diff: 2, from: 0, target: 1000 }, t);
  E.setGoalValue(s, g.id, 260, t);
  assert.equal(Object.keys(g.paid).length, 1);
  const xp1 = s.xp;
  E.setGoalValue(s, g.id, 300, t);
  assert.equal(s.xp, xp1);
  const ev = E.setGoalValue(s, g.id, 1000, t);
  assert.equal(ev[0].k, 'goal');
  assert.ok(g.done);
  assert.equal(s.count.goal, 1);
  E.setGoalValue(s, g.id, 260, t);
  assert.equal(s.xp, xp1);
  assert.equal(g.done, null);
  assert.equal(s.count.goal, 0);
  E.setGoalValue(s, g.id, 0, t);
  assert.equal(s.xp, 0);
  assert.equal(s.gold, 0);
});

test('objectif décroissant : de 10 à 0', () => {
  const s = game();
  const g = E.addGoal(s, { title: 'Cigarettes', kind: 'count', stat: 'vit', diff: 1, from: 10, target: 0 }, at('2026-03-02'));
  assert.equal(Q.goalPct(g), 0);
  E.setGoalValue(s, g.id, 4, at('2026-03-02'));
  assert.equal(Q.goalPct(g), 0.6);
});

test('objectif par étapes', () => {
  const t = at('2026-03-02');
  const s = game();
  const g = E.addGoal(s, { title: 'Courir', kind: 'steps', stat: 'for', diff: 1, steps: [{ title: 'a' }, { title: 'b' }] }, t);
  E.toggleStep(s, g.id, g.steps[0].id, t);
  assert.equal(Object.keys(g.paid).length, 2);
  E.editGoal(s, g.id, { ...g, steps: [g.steps[0]] }, t);
  assert.ok(g.done, 'retirer la dernière étape restante termine l’objectif');
  E.editGoal(s, g.id, { ...g, steps: [g.steps[0], { title: 'c' }] }, t);
  assert.equal(g.done, null);
});

test('un défi relié fait avancer son objectif, et recule si on annule', () => {
  const t = at('2026-03-02');
  const s = game();
  const g = E.addGoal(s, { title: 'Lire 100 pages', kind: 'count', stat: 'int', diff: 1, from: 0, target: 100 }, t);
  const q = daily(s, t, { target: 10, goal: g.id, amt: 1 });
  E.setProgress(s, q.id, t.day, 10, t);
  assert.equal(g.value, 10);
  E.setProgress(s, q.id, t.day, 4, t);
  assert.equal(g.value, 4);
  const box = daily(s, t, { goal: g.id, amt: 25 });
  E.setProgress(s, box.id, t.day, 1, t);
  assert.equal(g.value, 29);
  assert.ok(g.paid[0]);
  E.removeGoal(s, g.id);
  assert.equal(q.goal, null);
});

test('rythme : en avance, en retard, échéance dépassée', () => {
  const s = game('2026-03-01');
  const g = E.addGoal(s, { title: 'x', kind: 'count', stat: 'int', diff: 1, from: 0, target: 100, due: '2026-03-11' }, at('2026-03-01'));
  g.value = 50;
  assert.equal(Q.goalPace(g, '2026-03-06').state, 'ok');
  assert.equal(Q.goalPace(g, '2026-03-09').state, 'behind');
  assert.equal(Q.goalPace(g, '2026-03-12').state, 'late');
  assert.deepEqual(Q.goalPace(g, '2026-03-09').need, { amount: 50 / 3, per: 'jour' });
});

/* ------------------------------------------------ boutique, points, coffre */

test('boutique : prix, plafonds et effets', () => {
  const t = at('2026-03-02');
  const s = game();
  assert.equal(E.buyItem(s, 'potion', t), false);
  s.gold = 1000;
  assert.equal(E.buyItem(s, 'shield', t), true);
  assert.equal(s.gold, 1000 - Q.priceOf(s, 120));
  E.buyItem(s, 'shield', t);
  E.buyItem(s, 'shield', t);
  assert.equal(E.buyItem(s, 'shield', t), false, 'trois au maximum');
  s.bag.potion = 1;
  s.hp = 50;
  assert.equal(E.useItem(s, 'potion', t), true);
  assert.equal(s.hp, 90);
  s.bag.elixir = 2;
  assert.equal(E.useItem(s, 'elixir', t), true);
  assert.equal(E.useItem(s, 'elixir', t), false, 'un seul par jour');
  const q = daily(s, t);
  E.setProgress(s, q.id, t.day, 1, t);
  assert.equal(s.rec[q.id][t.day].xp, 23); // 15 × 1,5
  assert.equal(E.buyReward(s, s.rewards[0].id, t)[0].k, 'buy');
  assert.ok(s.ach.buy);
});

test('points : trois par niveau, jamais plus', () => {
  const s = game();
  s.pts.cre = 0;
  s.xp = R.levelTotal(3);
  assert.equal(Q.pointsLeft(s), 6);
  for (let i = 0; i < 6; i++) assert.ok(E.spendPoint(s, 'vit'));
  assert.equal(E.spendPoint(s, 'vit'), false);
  assert.equal(R.maxHp(s), 106);
  E.resetPoints(s);
  assert.equal(Q.pointsLeft(s), 6);
  assert.equal(s.hp, 100);
});

test('coffre : une seule fois par journée parfaite', () => {
  const t = at('2026-03-02');
  const s = game();
  const q = daily(s, t);
  assert.equal(E.openChest(s, t), null);
  E.setProgress(s, q.id, t.day, 1, t);
  assert.ok(E.chestReady(s, t.day));
  assert.ok(E.openChest(s, t).gold >= 5);
  assert.equal(E.openChest(s, t), null);
});

test('quête surprise : cible une stat faible, s’annule proprement', () => {
  const t = at('2026-03-02');
  const s = game();
  for (const id of R.STAT_IDS) s.sx[id] = 500;
  s.sx.sag = s.sx.cha = s.sx.ftn = 0;
  E.startDay(s, t);
  assert.ok(['sag', 'cha', 'ftn'].includes(s.bonus.stat));
  assert.ok(SURPRISES[s.bonus.stat].includes(s.bonus.title));
  for (const a of ACHIEVEMENTS) s.ach[a.id] = 1;
  const xp = s.xp;
  E.toggleBonus(s, t);
  assert.ok(s.xp > xp);
  E.toggleBonus(s, t);
  assert.equal(s.xp, xp);
  assert.equal(s.count.bonus, 0);
});

/* --------------------------------------------------- succès et contenu */

test('succès : identifiants uniques, premier titre porté tout seul', () => {
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  const t = at('2027-01-01');
  const s = game('2027-01-01');
  const q = daily(s, t);
  const ev = E.setProgress(s, q.id, t.day, 1, t);
  const got = ev.filter((e) => e.k === 'ach').map((e) => e.id);
  assert.ok(got.includes('q1') && got.includes('p1') && got.includes('ny'));
  assert.equal(titleOf(s), 'Âme éveillée');
});

test('bibliothèque : chaque stat a des idées pour chaque rythme', () => {
  for (const stat of R.STAT_IDS) {
    for (const cad of D.CADS) assert.ok(LIBRARY.filter((i) => i.stat === stat && i.cad === cad).length >= 3, `${stat}/${cad}`);
    assert.ok(SURPRISES[stat].length >= 7);
  }
  for (const i of LIBRARY) {
    assert.ok(i.diff >= 1 && i.diff <= 4 && i.target >= 1 && i.step > 0, i.title);
    assert.ok(i.target === 1 || i.unit, i.title);
  }
  const keys = LIBRARY.map((i) => i.cad + i.title);
  assert.equal(new Set(keys).size, keys.length, 'pas de doublon');
});

test('import : refuse n’importe quoi, complète une sauvegarde ancienne', () => {
  assert.equal(E.normalize(null, '2026-03-02'), null);
  assert.equal(E.normalize({ hello: 1 }, '2026-03-02'), null);
  assert.equal(E.normalize({ quests: [], xp: 5, v: 999 }, '2026-03-02'), null);
  const s = E.normalize({ quests: [{ id: 'a', title: 'x', cad: 'day', stat: 'for', diff: 1, start: '2026-01-01', born: '2026-01-01', grace: '2026-01-01' }], xp: 120, set: { sound: false } }, '2026-03-02');
  assert.equal(s.xp, 120);
  assert.equal(s.set.sound, false);
  assert.equal(s.set.dmg, 1);
  assert.deepEqual(s.quests[0].days, []);
  assert.equal(s.count.done, 0);
});

/* ------------------------------------------------- simulation d'un an */

function simulate(rate, days = 365) {
  let rnd = 7;
  const random = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;
  const start = '2027-01-01';
  const s = E.newState(start);
  s.seed = 'simulation';
  const t0 = at(start);
  const add = (cad, n) =>
    R.STAT_IDS.slice(0, n).forEach((stat) => {
      const idea = LIBRARY.find((i) => i.cad === cad && i.stat === stat);
      E.addQuest(s, idea, t0);
    });
  add('day', 5);
  add('week', 3);
  add('month', 2);
  add('year', 2);
  let ko = 0;
  for (let i = 0; i < days; i++) {
    const day = D.addDays(start, i);
    const t = at(day, 20);
    E.startDay(s, t);
    if (s.ko && random() < 0.7) {
      E.recover(s, s.ko.opts[0], t);
      ko++;
    }
    for (const cad of D.CADS) {
      const { due, key } = Q.questsFor(s, cad, day);
      for (const q of due) {
        if (Q.isDone(s, q, key)) continue;
        const chance = cad === 'day' ? rate : cad === 'week' ? rate / 4 : cad === 'month' ? rate / 12 : rate / 120;
        if (random() < chance) E.setProgress(s, q.id, key, q.target, t);
      }
    }
    if (random() < rate * 0.6) E.toggleBonus(s, t);
    if (E.chestReady(s, day)) E.openChest(s, t);
    while (Q.pointsLeft(s) > 0) E.spendPoint(s, R.STAT_IDS[Math.floor(random() * 8)]);
    assert.ok(s.hp >= 0 && s.hp <= R.maxHp(s), `PV hors bornes le ${day} : ${s.hp}`);
    assert.ok(Number.isFinite(s.xp) && Number.isInteger(s.gold), day);
  }
  return { s, ko, end: D.addDays(start, days - 1) };
}

test('une année simulée : équilibre, poids de la sauvegarde, bilan cohérent', () => {
  const rows = [];
  for (const rate of [0.5, 0.75, 0.9, 1]) {
    const { s, ko, end } = simulate(rate);
    rows.push({ 'réussite': rate, niveau: R.levelOf(s.xp), rang: R.rankOf(R.levelOf(s.xp)).id, or: s.gold, KO: ko, 'série max': Q.bestStreak(s, end), succès: Object.keys(s.ach).length, Ko: Math.round(JSON.stringify(s).length / 1024) });

    const { from, to } = spanRange(365, end);
    const sum = totals(s, from, to, end);
    const bars = xpBars(s, 365, end);
    assert.equal(bars.length, 12);
    assert.equal(bars.reduce((n, b) => n + b.xp, 0), sum.xp);
    assert.equal(sum.n, s.count.done);
    assert.equal(xpBars(s, 90, end).length, 13);
    assert.equal(xpBars(s, 7, end).length, 7);
    assert.equal(heat(s, end, 18).length, 18);
    assert.equal(weekdays(s, from, to, end).length, 7);
    assert.equal(records(s, end).done, s.count.done);
  }
  console.table(rows);
  assert.ok(rows[0].niveau >= 15, 'à 50 % on progresse quand même');
  assert.ok(rows[2].niveau >= 38 && rows[2].niveau <= 62, 'un an sérieux mène vers le rang S');
  assert.ok(rows[2].KO <= 2, 'à 90 % on ne tombe presque jamais');
  assert.ok(rows[0].KO >= 3, 'à 50 % les PV comptent vraiment');
  assert.ok(rows.every((r) => r.Ko < 400));
});

/* ------------------------------------------------------ journal d'humeur */

test('humeur : même récompense quelle que soit l’humeur, une seule fois, annulable', () => {
  const t = at('2026-03-02');
  const gains = [1, 3, 5].map((v) => {
    const s = game();
    E.setMood(s, { v }, t);
    return s.mood[t.day].gain.xp;
  });
  assert.deepEqual(gains, [10, 10, 10]);

  const s = game();
  for (const a of ACHIEVEMENTS) s.ach[a.id] = 1;
  s.hp = 50;
  E.setMood(s, { v: 2 }, t);
  assert.equal(s.hp, 53, 'prendre soin de soi rend quelques PV, même un mauvais jour');
  E.setMood(s, { v: 4, tags: ['Pris l’air'], note: 'Balade' }, t);
  assert.equal(s.xp, 10);
  assert.equal(s.count.mood, 1);
  E.setMood(s, { v: 5 }, t);
  assert.deepEqual([s.mood[t.day].v, s.mood[t.day].tags, s.mood[t.day].note], [5, ['Pris l’air'], 'Balade'], 'changer l’humeur garde la note');
  E.removeMood(s, t.day);
  assert.deepEqual([s.xp, s.gold, s.hp, s.count.mood, s.log.length, Object.keys(s.mood).length], [0, 0, 50, 0, 0, 0]);
});

test('une partie d’avant le journal se charge sans rien perdre', () => {
  const s = game();
  const q = daily(s, at('2026-03-02'));
  E.setProgress(s, q.id, '2026-03-02', 1, at('2026-03-02'));
  const old = JSON.parse(JSON.stringify(s));
  delete old.mood;
  delete old.tags;
  delete old.eased;
  delete old.count.mood;
  const next = E.normalize(old, '2026-03-05');
  assert.deepEqual(next.mood, {});
  assert.equal(next.tags.length, R.TAGS.length);
  assert.equal(next.count.mood, 0);
  for (const k of ['xp', 'gold', 'hp', 'quests', 'rec', 'days', 'ach', 'log', 'lastDay']) assert.deepEqual(next[k], old[k], k);
  E.setMood(next, { v: 4 }, at('2026-03-02'));
  assert.equal(next.count.mood, 1);
});

/** Partie avec deux défis et des humeurs fabriquées : `mood(i, sport, lit)` donne la note du jour. */
function diary(days, mood, seed = 5, extra = 1) {
  let rnd = seed;
  const random = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;
  const start = '2026-03-01';
  const s = game(start);
  const sport = daily(s, at(start), { title: 'Sport' });
  const bed = daily(s, at(start), { title: 'Au lit tôt' });
  let slept = false;
  for (let i = 0; i < days; i++) {
    const day = D.addDays(start, i);
    E.startDay(s, at(day));
    const moved = random() < 0.5;
    const early = random() < 0.5;
    if (moved) E.setProgress(s, sport.id, day, 1, at(day));
    if (early) E.setProgress(s, bed.id, day, 1, at(day));
    const tags = Array.from({ length: extra }, (_, k) => `Hasard ${k}`).filter(() => random() < 0.4);
    E.setMood(s, { v: Math.max(1, Math.min(5, Math.round(mood({ moved, slept, noise: random() * 2 - 1 })))), tags }, at(day));
    slept = early;
  }
  return { s, today: D.addDays(start, days - 1) };
}

test('ce qui fait du bien : attend assez de jours, trouve le vrai effet, même le lendemain', () => {
  const few = diary(6, () => 3);
  assert.equal(insights(few.s, few.today).need, 4);

  const a = diary(40, ({ moved, noise }) => 2.6 + (moved ? 1.4 : 0) + noise * 0.8);
  const found = insights(a.s, a.today);
  assert.equal(found.good[0].label, 'Sport');
  assert.equal(found.good[0].later, false);
  assert.ok(found.good[0].a > found.good[0].b);

  const b = diary(40, ({ slept, noise }) => 2.6 + (slept ? 1.4 : 0) + noise * 0.8);
  const late = insights(b.s, b.today);
  assert.equal(late.good[0].label, 'Au lit tôt');
  assert.equal(late.good[0].later, true, 'l’effet du coucher se voit le lendemain');
});

test('ce qui fait du bien : n’invente presque rien quand tout est dû au hasard', () => {
  for (const extra of [1, 12]) {
    let wrong = 0;
    const runs = 150;
    for (let i = 0; i < runs; i++) {
      const { s, today } = diary(45, ({ noise }) => 3 + noise * 1.8, 100 + i * 37, extra);
      const r = insights(s, today);
      wrong += r.good.length + r.bad.length;
    }
    console.log(`     ${extra} étiquette(s) au hasard : ${(wrong / runs).toFixed(2)} fausse piste par bilan`);
    assert.ok(wrong / runs < 0.45);
  }
});

test('courbe d’humeur et semaine difficile', () => {
  const { s, today } = diary(40, () => 4);
  assert.equal(moodPoints(s, 7, today).length, 7);
  assert.ok(moodPoints(s, 7, today).every((p) => p.v === 4));
  assert.equal(moodPoints(s, 365, today).filter((p) => p.v != null).length, 2);
  assert.deepEqual(moodAverage(s, '2020-01-01', '2020-02-01'), { avg: null, n: 0 });
  assert.equal(Q.hardWeek(s, today), false);
  for (let i = 0; i < 4; i++) s.mood[D.addDays(today, -i)].v = 1;
  for (let i = 4; i < 7; i++) delete s.mood[D.addDays(today, -i)];
  assert.equal(Q.hardWeek(s, today), true);
  delete s.mood[today];
  assert.equal(Q.hardWeek(s, today), false, 'trois jours ne suffisent pas pour conclure');
});
