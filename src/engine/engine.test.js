import test from 'node:test';
import assert from 'node:assert/strict';
import { loadChapters } from '../../scripts/load-chapters.mjs';
import { buildIndex, pathChapters } from './content.js';
import { applyGrade, nextStage, INTERVALS } from './srs.js';
import { gradeListen, gradeKeyPoints, normalize } from './answer.js';
import { addDays, dayKey } from './dates.js';
import {
  initialState, commitAnswer, buildLessonSession, buildDueSession, buildPath, tick, comesBack,
  MILESTONE_XP, dueCardIds, buildCheckpointSession, isLessonComplete, lessonSegments,
  schedulePopup, pickPopup, buildPopupSession, hydrate, markLessonDone, lessonParts, isPartDone, buildPartSession,
} from './game.js';
import { gradeMatch, gradeSequence } from './answer.js';
import { seedOptionalCards, groupByItem, buildReviewSession } from './game.js';

const index = buildIndex(loadChapters());
const at = (s) => new Date(s);

test('Intervalle: gut → eine Stufe weiter, kaum etwas → Stufe 0, neu startet bei -1', () => {
  assert.deepEqual(INTERVALS, [1, 2, 4, 8, 16, 30, 60]);
  assert.equal(nextStage(-1, 'good'), 0);
  assert.equal(nextStage(3, 'good'), 4);
  assert.equal(nextStage(6, 'good'), 6);
  assert.equal(nextStage(4, 'poor'), 0);
  assert.equal(nextStage(4, 'partial'), 4);
  const now = at('2026-09-23T10:00:00');
  const r1 = applyGrade(null, 'good', now);
  assert.equal(r1.stage, 0);
  assert.equal(r1.due, '2026-09-24');
  const r2 = applyGrade({ ...r1, stage: 2 }, 'good', now);
  assert.equal(r2.due, addDays('2026-09-23', 8));
});

test('Freiwilliges Üben verschiebt nichts – außer bei "kaum etwas"', () => {
  const now = at('2026-09-23T10:00:00');
  const rec = { stage: 3, due: '2026-10-01', first: 'x', last: 'x', reps: 3, lapses: 0, history: [] };
  assert.equal(applyGrade(rec, 'good', now, { reschedule: false }).stage, 3);
  assert.equal(applyGrade(rec, 'poor', now, { reschedule: false }).stage, 0);
});

test('Antwortprüfung: Umlaute, Tippfehler, Mehrfach-Details', () => {
  assert.equal(normalize('Ihr Bruder Jönas!'), 'ihr bruder joenas');
  assert.equal(gradeListen('ihr bruder jonas', [['Jonas', 'Bruder']]).grade, 'good');
  assert.equal(gradeListen('Jonsa', [['Jonas']]).grade, 'good');
  assert.equal(gradeListen('Ihre Schwester, glaube ich', [['Jonas', 'Bruder']]).grade, 'poor');
  assert.equal(gradeListen('40', [['30', 'dreißig']]).grade, 'poor');
  assert.equal(gradeListen('dreissig', [['30', 'dreißig']]).grade, 'good');
  assert.equal(gradeListen('Lindenweg', [['Lindenweg'], ['14']]).grade, 'partial');
  assert.equal(gradeListen('Lindenweg 14', [['Lindenweg'], ['14']]).grade, 'good');
  assert.equal(gradeKeyPoints(3, 4).grade, 'good');
  assert.equal(gradeKeyPoints(2, 4).grade, 'partial');
  assert.equal(gradeKeyPoints(1, 4).grade, 'poor');
});

test('Pfad: "Beides" verzahnt Zuhören und Lesen, erster Knoten ist current', () => {
  const chs = pathChapters(index, 'both').map((c) => c.track);
  assert.deepEqual(chs.slice(0, 4), ['listen', 'read', 'listen', 'read']);
  const s = initialState();
  const path = buildPath(index, s);
  assert.equal(path[0].nodes[0].status, 'current');
  assert.equal(path[0].nodes[1].status, 'locked');
  assert.equal(path[0].nodes[1].label, 'Bald');
  assert.equal(path[0].nodes[2].label, null);
});

test('Level-Session spielt genau einen Teil: Original zuerst, Zähler "Teil X · Frage Y von Z"', () => {
  const s = initialState();
  const session = buildLessonSession(index, s, 'z1-umzug');
  assert.equal(session.part, 1);
  assert.equal(session.parts, 3);
  assert.equal(session.entries[0].cardId, 'z1-umzug-d:q1');
  assert.equal(session.entries[0].showSource, true);
  assert.ok(session.entries.slice(1).every((e) => !e.showSource));
  assert.ok(session.entries.every((e) => e.cardId.startsWith('z1-umzug-d:')));
  // 4 Fragen + die optionale Wiedersehen-Frage als letzte
  assert.deepEqual(session.entries.map((e) => e.feld), [1, 2, 3, 4, 5].map((n) => ({ n, of: 5, part: 1, parts: 3 })));
  assert.equal(session.entries.at(-1).cardId, 'z1-umzug-d:w1');
});

test('Ringsegment = Teil: Teil geschafft füllt ein Segment, Level erst nach allen Teilen fertig', () => {
  const now = at('2026-09-23T10:00:00');
  let s = initialState();
  const parts = lessonParts(index, 'z1-buero');
  assert.equal(parts.length, 3);
  const [p1, p2] = parts;
  let r;
  const last = p1.required.at(-1);
  for (const id of p1.required.slice(0, -1)) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', now).state;
  s = commitAnswer(index, s, { cardId: last, mode: 'new' }, 'poor', now).state;
  // Die optionale Wiedersehen-Frage daneben zu tippen hält den Teil nicht auf.
  s = commitAnswer(index, s, { cardId: p1.cardIds.at(-1), mode: 'new' }, 'poor', now).state;
  assert.deepEqual(lessonSegments(index, s, 'z1-buero'), { total: 3, done: 0 });
  // Zweiter Versuch am Ende der Session meistert die Frage, ohne das Intervall zu ändern
  const before = s.cards[last].due;
  r = commitAnswer(index, s, { cardId: last, mode: 'retry' }, 'good', now);
  s = r.state;
  assert.equal(s.cards[last].due, before);
  assert.equal(isPartDone(s, p1), true);
  assert.deepEqual(lessonSegments(index, s, 'z1-buero'), { total: 3, done: 1 });
  assert.equal(isLessonComplete(index, s, 'z1-buero'), false);
  // Nächstes Tippen startet Teil 2 – wieder mit Original
  const next = buildLessonSession(index, s, 'z1-buero', now);
  assert.equal(next.part, 2);
  assert.equal(next.entries[0].cardId, p2.cardIds[0]);
  assert.equal(next.entries[0].showSource, true);
});

test('Nicht geschaffter Teil startet komplett neu; Gemeistertes läuft als Übung ohne neue Intervalle', () => {
  const now = at('2026-09-23T10:00:00');
  let s = initialState();
  const [p1] = lessonParts(index, 'z1-buero');
  s = commitAnswer(index, s, { cardId: p1.cardIds[0], mode: 'new' }, 'good', now).state;
  s = commitAnswer(index, s, { cardId: p1.cardIds[1], mode: 'new' }, 'poor', now).state;
  const again = buildLessonSession(index, s, 'z1-buero', now);
  assert.equal(again.part, 1);
  assert.equal(again.entries.filter((e) => e.feld).length, p1.cardIds.length);
  assert.equal(again.entries[0].showSource, true);
  assert.equal(again.entries[0].mode, 'practice');
  assert.equal(again.entries[1].mode, 'new');
});

test('Auswahl und Reihenfolge werden bewertet', () => {
  assert.equal(gradeMatch(['a'], ['a']).grade, 'good');
  assert.equal(gradeMatch(['a', 'x'], ['a', 'b']).grade, 'poor');
  assert.equal(gradeMatch(['a'], ['a', 'b']).grade, 'partial');
  assert.equal(gradeSequence(['a', 'b', 'c'], ['a', 'b', 'c']).grade, 'good');
  assert.equal(gradeSequence(['a', 'c', 'b', 'd'], ['a', 'b', 'c', 'd']).grade, 'partial');
  assert.equal(gradeSequence(['c', 'a', 'b'], ['a', 'b', 'c']).grade, 'poor');
});

test('Pop-ups: ~60 % Chance, 3–5 Tage, höchstens eines pro Tag, Rest verschiebt sich', () => {
  const now = at('2026-09-23T10:00:00');
  const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
  assert.deepEqual(schedulePopup({}, 'lesen-1', now, seq(0.7)), {}); // 40 %: bewusst kein Pop-up
  const p = schedulePopup({}, 'lesen-1', now, seq(0.1, 0.5));
  const due = new Date(p['lesen-1'].dueAt) - now;
  assert.ok(due >= 3 * 86400000 && due <= 5 * 86400000);
  // Zwei fällige Geschichten am selben Tag: eine wird gezeigt, die andere wandert 3–5 Tage weiter
  let s = initialState();
  for (const id of index.lessons.get('l1-tiere').cardIds) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', now).state;
  for (const id of index.lessons.get('z1-umzug').cardIds) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', now).state;
  const past = new Date(now.getTime() - 1000).toISOString();
  s = { ...s, progress: { ...s.progress, popups: { 'lesen-1': { dueAt: past }, 'zuhoeren-1': { dueAt: past } } } };
  const r = pickPopup(index, s, now, seq(0, 0.5));
  assert.equal(r.chapterId, 'lesen-1');
  assert.ok(new Date(r.state.progress.popups['zuhoeren-1'].dueAt) - now >= 3 * 86400000);
  assert.equal(pickPopup(index, r.state, now).chapterId, null); // nicht zweimal am selben Tag
  // Kurztest: höchstens 3 Übungen aus der Geschichte, beeinflusst keine Intervalle
  const test = buildPopupSession(index, r.state, 'lesen-1', seq(0.3));
  assert.ok(test.entries.length >= 1 && test.entries.length <= 3);
  const card = test.entries[0].cardId;
  const after = commitAnswer(index, r.state, test.entries[0], 'good', now).state;
  assert.equal(after.cards[card].due, r.state.cards[card].due);
  assert.equal(after.progress.streak, r.state.progress.streak);
  assert.equal(after.progress.xp, r.state.progress.xp + 10);
});

test('Kapitelabschluss plant Pop-up; Migration alter Karten-IDs verliert nichts', () => {
  const now = at('2026-09-23T10:00:00');
  let s = initialState();
  for (const l of index.chapters.find((c) => c.id === 'lesen-1').lessons) s = { ...s, progress: { ...s.progress, lessonsDone: { ...s.progress.lessonsDone, [l.id]: 'x' } } };
  const ev = {};
  s = markLessonDone(index, s, 'l1-kueche', now, ev, () => 0.1);
  assert.equal(ev.chapterDone, 'lesen-1');
  assert.ok(s.progress.popups['lesen-1']);
  const old = { version: 1, onboarded: true, settings: {}, progress: {}, cards: { 'l1-kraehen-t': { stage: 3, due: '2026-10-01', history: [{ g: 'good' }] } } };
  const h = hydrate(old, now, { 'l1-kraehen-t': 'l1-kraehen-t:retell' });
  assert.equal(h.cards['l1-kraehen-t:retell'].stage, 3);
  assert.equal(h.version, 2);
});

test('Herzen sind abgeschafft: alte Spielstände verlieren nur die Herz-Felder', () => {
  const old = { version: 2, onboarded: true, settings: {}, cards: {}, progress: { xp: 120, streak: 3, lastActiveDay: '2026-09-22', hearts: 2, heartsRefillAt: 'x', infiniteUntil: 'x' } };
  const h = hydrate(old, at('2026-09-23T10:00:00'));
  assert.equal(h.progress.xp, 120);
  assert.equal(h.progress.streak, 3);
  for (const k of ['hearts', 'heartsRefillAt', 'infiniteUntil']) assert.ok(!(k in h.progress), k);
});

test('Falsches kommt am Ende der Runde wieder, aber nicht endlos und nicht im Kurztest', () => {
  const q = index.cards.get('z1-umzug-d:q1');
  const retell = [...index.cards.values()].find((c) => c.kind === 'retell');
  for (const mode of ['new', 'review', 'practice', 'replay']) assert.equal(comesBack({ mode }, q), true, mode);
  for (const mode of ['retry', 'popup', 'source']) assert.equal(comesBack({ mode }, q), false, mode);
  assert.equal(comesBack({ mode: 'new' }, retell), true);
  assert.equal(comesBack({ mode: 'review' }, retell), false);
});

test('Federn und Streak', () => {
  const d1 = at('2026-09-23T10:00:00');
  let s = initialState();
  let r = commitAnswer(index, s, { cardId: 'z1-umzug-d:q1', mode: 'new' }, 'good', d1);
  assert.equal(r.state.progress.xp, 10);
  assert.equal(r.state.progress.streak, 1);
  r = commitAnswer(index, r.state, { cardId: 'z1-umzug-d:q2', mode: 'new' }, 'partial', d1);
  assert.equal(r.state.progress.xp, 15);
  assert.equal(r.state.progress.streak, 1);
  r = commitAnswer(index, r.state, { cardId: 'z1-umzug-d:q3', mode: 'new' }, 'poor', at('2026-09-24T09:00:00'));
  assert.equal(r.state.progress.xp, 17);
  assert.equal(r.state.progress.streak, 2);
  // Lücke → Streak-Pause wird erkannt, längster Streak bleibt
  const later = tick(r.state, at('2026-09-27T09:00:00'));
  assert.equal(later.progress.streak, 0);
  assert.equal(later.progress.longestStreak, 2);
  assert.deepEqual(later.progress.pendingStreakBroken, { was: 2, longest: 2 });
});

test('7-Tage-Serie bringt 50 Federn und einen Ruhetag, der eine Lücke auffängt', () => {
  let s = initialState();
  let events;
  const answer = (d, h = 12) => { ({ state: s, events } = commitAnswer(index, s, { cardId: 'z1-umzug-d:q1', mode: 'review' }, 'good', new Date(2026, 8, d, h))); };
  for (let d = 1; d <= 7; d++) answer(d);
  assert.equal(events.milestone, 7);
  assert.equal(s.progress.restDays, 1);
  assert.equal(s.progress.xp, 7 * 10 + MILESTONE_XP);
  // 8. verpasst, am 9. geöffnet: Ruhetag eingesetzt, Serie lebt. Auch mehrfaches tick() kostet nur einen.
  s = tick(tick(s, new Date(2026, 8, 9, 9)), new Date(2026, 8, 9, 10));
  assert.equal(s.progress.streak, 7);
  assert.equal(s.progress.restDays, 0);
  assert.deepEqual(s.progress.restedDays, ['2026-09-08']);
  assert.equal(s.progress.pendingStreakBroken, null);
  answer(9);
  assert.equal(s.progress.streak, 8);
  // Ohne Ruhetag reißt die Serie, und ein zu kleiner Vorrat wird nicht verbraucht.
  const gone = tick({ ...s, progress: { ...s.progress, restDays: 1 } }, new Date(2026, 8, 12, 9));
  assert.equal(gone.progress.streak, 0);
  assert.equal(gone.progress.restDays, 1);
});

test('Ruhetag greift auch, wenn die App über Nacht offen blieb (ohne tick)', () => {
  let s = { ...initialState() };
  s = { ...s, progress: { ...s.progress, streak: 4, longestStreak: 4, lastActiveDay: '2026-09-01', restDays: 1 } };
  s = commitAnswer(index, s, { cardId: 'z1-umzug-d:q1', mode: 'review' }, 'good', at('2026-09-03T08:00:00')).state;
  assert.equal(s.progress.streak, 5);
  assert.equal(s.progress.restDays, 0);
});

test('Lektion fertig → nächster Knoten current, Karten werden fällig und erscheinen als due', () => {
  const d1 = at('2026-09-23T10:00:00');
  let s = initialState();
  let done = null;
  for (const id of index.lessons.get('z1-buero').cardIds) {
    const r = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', d1);
    s = r.state;
    done = done || r.events.lessonDone;
  }
  assert.equal(done, 'z1-buero');
  let path = buildPath(index, s, d1);
  assert.equal(path[0].nodes[0].status, 'done');
  assert.equal(path[0].nodes[1].status, 'current');
  const d2 = at('2026-09-24T10:00:00');
  path = buildPath(index, s, d2);
  assert.equal(path[0].nodes[0].status, 'due');
  assert.equal(dueCardIds(index, s, d2).length, index.lessons.get('z1-buero').cardIds.length);
  const due = buildDueSession(index, s, 'z1-buero', d2);
  assert.ok(due.entries.every((e) => e.mode === 'review' && !e.showSource));
  // Neue Lektion mischt fällige Wiederholungen ein (Interleaving)
  const next = buildLessonSession(index, s, 'z1-umzug', d2);
  assert.ok(next.entries.some((e) => e.mode === 'review'));
  assert.equal(dayKey(d2), '2026-09-24');
});

test('Checkpoint wählt bereits gelernte Karten', () => {
  const d1 = at('2026-09-23T10:00:00');
  let s = { ...initialState(), settings: { ...initialState().settings, track: 'listen' } };
  for (const q of ['q1', 'q2', 'q3']) s = commitAnswer(index, s, { cardId: `z1-kaffeekueche-d:${q}`, mode: 'new' }, 'good', d1).state;
  const cp = buildCheckpointSession(index, s, 'z3-checkpoint', d1);
  assert.equal(cp.entries.length, 3);
  assert.ok(cp.entries.every((e) => !e.showSource));
});

test('Getrenntes Scheduling: Zuhören und Lesen haben je einen eigenen aktuellen Knoten', () => {
  const d1 = at('2026-09-23T10:00:00');
  let s = initialState();
  let path = buildPath(index, s, d1);
  const current = path.flatMap((g) => g.nodes).filter((n) => n.status === 'current').map((n) => `${n.track}:${n.id}`);
  assert.deepEqual(current, ['listen:z1-buero', 'read:l1-tiere']);
  // Zwei Zuhör-Lektionen erledigen: Lesen bleibt unberührt bei der ersten Lektion.
  for (const l of ['z1-buero', 'z1-umzug']) for (const id of index.lessons.get(l).cardIds) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', d1).state;
  path = buildPath(index, s, d1);
  const cur = Object.fromEntries(path.flatMap((g) => g.nodes).filter((n) => n.status === 'current').map((n) => [n.track, n.id]));
  assert.deepEqual(cur, { listen: 'z1-berger', read: 'l1-tiere' });
  // Checkpoints gehören zur Spur ihres Kapitels
  assert.equal(index.lessons.get('z3-checkpoint').track, 'listen');
  assert.equal(index.lessons.get('l3-checkpoint').track, 'read');
});

test('Erledigter Teil frei gewählt: alles, nur Fragen (aus dem Gedächtnis), nur hören', () => {
  const now = at('2026-09-23T10:00:00');
  const lessonId = 'z3-porto';
  const parts = lessonParts(index, lessonId);
  let s = initialState();
  // Teil 2 kennen, eine Karte ist heute fällig.
  for (const id of parts[1].cardIds) s.cards[id] = { stage: 2, due: id.endsWith('q1') ? '2026-09-23' : '2026-10-10', first: 'x', last: '2026-09-20T10:00:00Z', reps: 3, lapses: 0, history: [] };

  const full = buildPartSession(index, s, lessonId, 2, 'full', now);
  assert.equal(full.kind, 'replay');
  assert.equal(full.part, 2);
  assert.ok(full.entries[0].showSource);

  const quiz = buildPartSession(index, s, lessonId, 2, 'quiz', now);
  assert.equal(quiz.kind, 'quiz');
  assert.deepEqual(quiz.entries.map((e) => e.cardId), parts[1].cardIds);
  assert.ok(quiz.entries.every((e) => e.fromMemory && !e.showSource));
  assert.deepEqual(quiz.entries.map((e) => e.mode), parts[1].cardIds.map((id) => (id.endsWith('q1') ? 'review' : 'practice')));

  const src = buildPartSession(index, s, lessonId, 2, 'source', now);
  assert.equal(src.entries.length, 1);
  assert.equal(src.entries[0].mode, 'source');

  // Fällige Wiederholungen und Pop-up-Tests kommen ebenfalls aus dem Gedächtnis.
  assert.ok(buildDueSession(index, s, lessonId, now).entries.every((e) => e.fromMemory));
});

test('Wiedersehen-Fragen: optional, zählen nicht für "Teil geschafft"', () => {
  const card = index.cards.get('z1-kaffeekueche-d:w1');
  assert.equal(card.optional, true);
  assert.equal(card.kind, 'match');
  assert.equal(card.ex.correct.length, 1);
  const info = index.lessons.get('z1-buero');
  assert.ok(info.cardIds.includes('z1-kaffeekueche-d:w1'));
  assert.ok(!info.requiredIds.includes('z1-kaffeekueche-d:w1'));
});

test('Neue Wiedersehen-Fragen in geschafften Teilen werden verteilt fällig, offene Teile bleiben unberührt', () => {
  const d1 = at('2026-09-01T10:00:00');
  let s = initialState();
  // Alle Pflichtfragen von z1-buero gemeistert (wie vor der Einführung der Wiedersehen-Fragen)
  for (const id of index.lessons.get('z1-buero').requiredIds) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', d1).state;
  // Von z1-umzug nur Teil 1 halb
  s = commitAnswer(index, s, { cardId: 'z1-umzug-d:q1', mode: 'new' }, 'good', d1).state;
  const now = at('2026-10-17T09:00:00');
  const seeded = seedOptionalCards(index, s, now);
  const w = ['z1-kaffeekueche-d:w1', 'z1-buero-d2:w1', 'z1-feierabend-d:w1'];
  assert.ok(w.every((id) => seeded.cards[id] && seeded.cards[id].stage === 0));
  // höchstens 2 pro Tag: zwei heute, eine morgen
  assert.deepEqual(w.map((id) => seeded.cards[id].due).sort(), ['2026-10-17', '2026-10-17', '2026-10-18']);
  assert.equal(seeded.cards['z1-umzug-d:w1'], undefined);
  // Das Level bleibt geschafft, der Teil geht nicht wieder auf
  assert.equal(isLessonComplete(index, seeded, 'z1-buero'), true);
  assert.equal(lessonSegments(index, seeded, 'z1-buero').done, 3);
  // Kein zweites Mal
  assert.equal(seedOptionalCards(index, seeded, now), seeded);
  // Die fälligen erscheinen als Wiederholung mit Zwischenscreen ("aus dem Gedächtnis")
  const session = buildReviewSession(index, seeded, now);
  assert.ok(session.entries.some((e) => e.cardId === 'z1-kaffeekueche-d:w1' && e.mode === 'review' && e.fromMemory));
});

test('Wiederholungen bündeln die Fragen einer Geschichte (ein Zwischenscreen pro Geschichte)', () => {
  const ids = ['z1-umzug-d:q2', 'z1-paket-d:m1', 'z1-umzug-d:q1', 'z1-paket-d:q1', 'z1-umzug-d:w1'];
  assert.deepEqual(groupByItem(index, ids), [['z1-umzug-d:q1', 'z1-umzug-d:q2', 'z1-umzug-d:w1'], ['z1-paket-d:q1', 'z1-paket-d:m1']]);
  const d1 = at('2026-09-23T10:00:00');
  let s = initialState();
  for (const id of index.lessons.get('z1-buero').cardIds) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', d1).state;
  const due = buildDueSession(index, s, 'z1-buero', at('2026-09-24T10:00:00'));
  const items = due.entries.map((e) => index.cards.get(e.cardId).item.id);
  // Jede Geschichte kommt genau einmal als zusammenhängender Block
  const blocks = items.filter((id, i) => id !== items[i - 1]);
  assert.equal(new Set(blocks).size, blocks.length);
  // Runden bleiben kurz: ganze Geschichten, höchstens etwa 10 Fragen (13 fällig → 2 Geschichten)
  assert.ok(due.entries.length <= 10 && due.entries.length >= 8);
});
