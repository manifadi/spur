import test from 'node:test';
import assert from 'node:assert/strict';
import { loadChapters, loadFacts } from '../../scripts/load-chapters.mjs';
import { buildIndex } from './content.js';
import { fill, formsOf, freshForms, isFresh, kindOf, pickForm, splitSatz, validateFacts, viewOf } from './facts.js';
import { MAX_PER_DAY, arrange, isShelved, isSuperseded, planToday } from './plan.js';
import { addDays } from './dates.js';
import { buildReviewSession, commitAnswer, hydrate, initialState, lessonParts, retryEntry } from './game.js';
import { USERS, seeded, simulate } from './simulate.js';

const index = buildIndex(loadChapters(), loadFacts());
const day = (d, h = 10) => new Date(`${addDays('2026-09-23', d)}T${String(h).padStart(2, '0')}:00:00`);
const finish = (state, lessonId, now, grade = 'good') => {
  let s = state;
  for (const id of index.lessons.get(lessonId).requiredIds) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, grade, now).state;
  return s;
};

test('Aussage mit Lücke: einsetzen, am Satzanfang groß', () => {
  assert.deepEqual(splitSatz('Thomas kam {um zehn} an.'), { vor: 'Thomas kam ', slot: 'um zehn', nach: ' an.' });
  assert.equal(splitSatz('ohne Lücke'), null);
  assert.equal(fill('{ihr Bruder} half.', 'ihre Oma'), 'Ihre Oma half.');
});

test('Jede Form ergibt eine spielbare Karte, richtig und falsch sind sauber getrennt', () => {
  const rng = seeded(7);
  for (const card of index.cards.values()) {
    for (const key of card.forms) {
      for (let i = 0; i < 4; i++) {
        const v = viewOf(index, card, key, rng);
        const where = `${card.id} ${key}`;
        assert.equal(v.kind, kindOf(card, key), where);
        if (v.kind === 'match') {
          assert.equal(new Set(v.ex.options).size, v.ex.options.length, where);
          assert.ok(v.ex.options.length >= (key === 'next' ? 2 : 3), where);
          assert.ok(v.ex.correct.every((c) => v.ex.options.includes(c)), where);
          assert.ok(v.ex.prompt, where);
        } else if (v.kind === 'tf') {
          assert.equal(v.ex.statement === v.ex.solution, v.ex.correct, where);
        } else if (v.kind === 'recall') {
          assert.ok(v.question.prompt && v.question.answers.length && v.question.solution, where);
        } else if (v.kind === 'retell') {
          assert.ok(v.item.keyPoints.length >= 3 && v.item.topic, where);
        }
      }
    }
  }
});

test('Dieselbe Form frühestens nach 30 Tagen, alte Spielstände zählen mit der Grundform', () => {
  const card = index.cards.get('z1-kaffeekueche-d:q1');
  const old = { stage: 2, last: '2026-09-20T10:00:00', history: [] };
  assert.equal(isFresh(old, card, 'recall', '2026-09-23'), false);
  assert.equal(isFresh(old, card, 'recall', '2026-10-20'), true);
  assert.equal(isFresh(old, card, 'tf', '2026-09-23'), true);
  for (let i = 0; i < 30; i++) assert.notEqual(pickForm(card, old, '2026-09-23'), 'recall');
  for (let i = 0; i < 30; i++) assert.notEqual(pickForm(card, null, '2026-09-23', { prev: 'tf' }), 'tf');
  // Der zweite Versuch kommt in anderer Form
  const s = { ...initialState(), cards: { [card.id]: old } };
  for (let i = 0; i < 20; i++) assert.notEqual(retryEntry(index, s, { cardId: card.id, form: 'tf' }, day(0)).form, 'tf');
  assert.ok(!freshForms(old, card, '2026-09-23').includes('recall'));
  assert.deepEqual(formsOf({ ex: { type: 'sequence_events' } }), ['order', 'first', 'last', 'next']);
});

test('Sichere bekommen schwerere Formen, nach einem Fehler wird es leichter', () => {
  const card = index.cards.get('z1-kaffeekueche-d:q1');
  const share = (rec) => { let n = 0; const rng = seeded(3); for (let i = 0; i < 300; i++) n += ['recall', 'write'].includes(pickForm(card, rec, '2026-09-23', { rng })) ? 1 : 0; return n; };
  const sure = { stage: 4, forms: {}, history: [{ g: 'good' }] };
  const shaky = { stage: 4, forms: {}, history: [{ g: 'poor' }] };
  assert.ok(share(sure) > 200);
  assert.ok(share(shaky) < share(sure) / 2);
  assert.ok(share(null) < 60);
});

test('Höchstens 8 Fragen am Tag, auch nach langer Pause; der Rest wartet', () => {
  let s = initialState();
  for (const l of ['z1-buero', 'z1-umzug', 'z1-berger', 'l1-tiere']) s = finish(s, l, day(0));
  const now = day(180);
  assert.equal(planToday(index, s, now).length, MAX_PER_DAY);
  const session = buildReviewSession(index, s, now);
  assert.ok(session.entries.length <= MAX_PER_DAY);
  for (const e of session.entries) s = commitAnswer(index, s, e, 'good', now).state;
  assert.equal(planToday(index, s, now).length, 0);
  assert.equal(planToday(index, s, day(181)).length, MAX_PER_DAY);
  // Gewusst nach einem halben Jahr → Abstand springt auf 240 Tage
  const e = session.entries.find((x) => x.mode === 'review');
  assert.equal(s.cards[e.cardId].due, addDays('2026-09-23', 180 + 240));
});

test('Weitere Merksachen kommen erst, wenn das Gespräch geschafft ist, frühestens am nächsten Tag', () => {
  let s = initialState();
  s = commitAnswer(index, s, { cardId: 'z1-kaffeekueche-d:q1', mode: 'new' }, 'good', day(0)).state;
  const extra = (st, now) => planToday(index, st, now).filter((id) => index.cards.get(id).optional);
  assert.deepEqual(extra(s, day(5)), []);
  s = finish(initialState(), 'z1-buero', day(0));
  assert.deepEqual(extra(s, day(0)), []);
  assert.ok(extra(s, day(3)).length > 0);
  // „Teil geschafft“ und der Ring hängen nicht an ihnen
  assert.ok(lessonParts(index, 'z1-buero')[0].required.every((id) => !index.cards.get(id).optional));
});

test('Beiwerk wird nach 90 Tagen Überfälligkeit still abgelegt, Wichtiges nicht', () => {
  const rec = { stage: 1, due: '2026-09-23', history: [] };
  const beiwerk = [...index.cards.values()].find((c) => c.fact?.g === 'beiwerk');
  const kern = [...index.cards.values()].find((c) => c.fact?.g === 'kern');
  assert.equal(isShelved(beiwerk, rec, addDays('2026-09-23', 90)), false);
  assert.equal(isShelved(beiwerk, rec, addDays('2026-09-23', 91)), true);
  assert.equal(isShelved(kern, rec, addDays('2026-09-23', 400)), false);
});

test('Überholtes wird nicht mehr gefragt, sobald das neuere Gespräch gehört ist', () => {
  const old = index.cards.get('z1-kaffeekueche-d:m1');
  const parts = lessonParts(index, 'z1-buero');
  let s = initialState();
  for (const id of parts[0].required) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', day(0)).state;
  assert.equal(isSuperseded(index, s, old), false);
  for (const id of parts[1].required) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', day(0)).state;
  assert.equal(isSuperseded(index, s, old), true);
  for (let d = 1; d < 60; d++) assert.ok(!planToday(index, s, day(d)).includes(old.id));
});

test('Reihenfolge: höchstens zwei Fragen am Stück zu einer Person', () => {
  const ids = ['z1-umzug-d:q1', 'z1-umzug-d:q2', 'z1-umzug-d:q3', 'z1-umzug-d2:q1', 'z1-paket-d:q1', 'z1-paket-d:q2', 'z1-feierabend-d:q1'];
  const order = arrange(index, ids).map((id) => index.cards.get(id).item.characterId);
  assert.equal(order.length, ids.length);
  for (let i = 2; i < order.length; i++) assert.ok(!(order[i] === order[i - 1] && order[i] === order[i - 2]), order.join());
});

test('Bestehender Spielstand: alle Stufen und Termine bleiben, nichts geht verloren', () => {
  const cards = {};
  for (const [i, id] of index.lessons.get('z1-buero').requiredIds.entries()) cards[id] = { stage: i % 7, due: addDays('2026-09-23', i), first: '2026-08-01T10:00:00Z', last: '2026-09-20T10:00:00Z', reps: 4, lapses: 1, history: [{ at: '2026-09-20T10:00:00Z', g: 'good', m: 'review' }] };
  const old = { version: 2, onboarded: true, settings: { track: 'both' }, cards, progress: { xp: 900, streak: 5, lessonsDone: { 'z1-buero': 'x' } } };
  const h = hydrate(structuredClone(old), day(0));
  assert.deepEqual(h.cards, cards);
  assert.equal(h.progress.xp, 900);
  assert.equal(h.progress.lessonsDone['z1-buero'], 'x');
  const e = buildReviewSession(index, h, day(0)).entries[0];
  const after = commitAnswer(index, h, e, 'good', day(0)).state;
  for (const id of Object.keys(cards)) if (id !== e.cardId) assert.deepEqual(after.cards[id], cards[id]);
});

test('Merksachen sind vollständig und stimmen mit den Texten überein', () => {
  assert.deepEqual(validateFacts(index, loadFacts()), []);
});

test('Simulator: 200 Tage ohne Regelverstoß', () => {
  for (const [name, user] of Object.entries(USERS)) {
    const { errors, stats } = simulate(index, user, { days: 200, seed: 11 });
    assert.deepEqual(errors, [], name);
    assert.ok(stats.maxDay <= MAX_PER_DAY, name);
  }
});
