import test from 'node:test';
import assert from 'node:assert/strict';
import { localParts, slotsFor, activeSlots, dueSlot, candidates, choose, cleanRewrite } from './nudge.js';

// 2026-12-09 in Wien (UTC+1): 18:10 Ortszeit = 17:10 UTC
const at = (hhmm, day = '2026-12-09') => new Date(`${day}T${hhmm}:00+01:00`);
const base = { tz: 'Europe/Vienna', reminder: '18:00', lastActiveDay: '2026-12-08', doneToday: 0, doneTodayDay: '2026-12-08', streak: 4, due: 3,
  people: [{ id: 'emre', name: 'Emre', place: 'Flohmarkt', due: '2026-12-09' }, { id: 'oma-ilse', name: 'Oma Ilse', place: 'Omas Garten', due: '2026-12-20' }] };

test('localParts rechnet in der Zeitzone des Nutzers', () => {
  assert.deepEqual(localParts(at('18:10'), 'Europe/Vienna'), { day: '2026-12-09', min: 18 * 60 + 10 });
  assert.equal(localParts(at('00:30'), 'Europe/London').day, '2026-12-08');
});

test('slotsFor: höchstens drei Fenster mit Abstand', () => {
  assert.deepEqual(slotsFor('18:00'), [750, 1080, 1230]);
  assert.deepEqual(slotsFor('14:00'), [600, 840, 1230]);
  assert.ok(slotsFor('07:00').every((s) => s >= 480));
});

test('activeSlots: lange Pause → seltener', () => {
  assert.equal(activeSlots({ ...base, reminder: '14:00' }, '2026-12-09').length, 3);
  assert.deepEqual(activeSlots({ ...base, lastActiveDay: '2026-12-05' }, '2026-12-09'), [1080]);
  assert.deepEqual(activeSlots({ ...base, lastActiveDay: '2026-11-30' }, '2026-12-09'), [1080]); // 9 Tage: jeder dritte
  assert.deepEqual(activeSlots({ ...base, lastActiveDay: '2026-12-01' }, '2026-12-09'), []);
});

test('dueSlot: im Fenster, einmal pro Fenster, nicht nach dem Üben', () => {
  const rec = { summary: base };
  assert.equal(dueSlot(rec, at('18:10')), 1080);
  assert.equal(dueSlot(rec, at('17:50')), null);
  assert.equal(dueSlot({ ...rec, sent: { day: '2026-12-09', slots: [1080] } }, at('18:20')), null);
  assert.equal(dueSlot({ summary: { ...base, doneToday: 2, doneTodayDay: '2026-12-09', lastActiveDay: '2026-12-09' } }, at('18:10')), null);
  assert.equal(dueSlot({ summary: { ...base, reminder: '23:30' } }, at('22:00')), null, 'nachts nie');
  assert.equal(dueSlot({ summary: { ...base, reminder: null } }, at('18:10')), null, 'ohne Erinnerung nichts');
});

test('candidates: Wiedersehen, gefragt, fällig, Serie', () => {
  const kinds = candidates(base, '2026-12-09', 1080, () => 0).map((c) => c.kind);
  assert.deepEqual(kinds, ['wiedersehen', 'gefragt', 'faellig', 'serie', 'neu']);
  const w = candidates(base, '2026-12-09', 1080, () => 0)[0];
  assert.equal(w.title, 'Wiedersehen mit Emre');
  const pause = candidates({ ...base, lastActiveDay: '2026-12-01' }, '2026-12-09', 1080, () => 0);
  assert.ok(pause.some((c) => c.kind === 'pause'));
  assert.ok(!pause.some((c) => c.kind === 'serie'));
});

test('choose: lernt aus geöffneten Nachrichten und wiederholt nicht', () => {
  const list = [{ kind: 'a' }, { kind: 'b' }];
  assert.equal(choose(list, {}, 'a', () => 0.99).kind, 'b');
  const stats = { a: { sent: 10, opened: 9 }, b: { sent: 10, opened: 0 } };
  let a = 0;
  for (let i = 0; i < 100; i++) if (choose(list, stats, null, () => i / 100).kind === 'a') a++;
  assert.ok(a > 80, `a=${a}`);
});

test('cleanRewrite: nur gültiges, kurzes JSON', () => {
  const fb = { kind: 'x', title: 'T', body: 'B' };
  assert.deepEqual(cleanRewrite('{"title":"Hallo","body":"Na du?"}', fb), { kind: 'x', title: 'Hallo', body: 'Na du?', ai: true });
  assert.equal(cleanRewrite('kein json', fb), fb);
  assert.equal(cleanRewrite(`{"title":"${'x'.repeat(80)}","body":"b"}`, fb), fb);
});
