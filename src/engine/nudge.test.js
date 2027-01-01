import test from 'node:test';
import assert from 'node:assert/strict';
import { localParts, slotsFor, activeSlots, dueSlot, slotEnd, afterSend, credit, practisedAfterPush, candidates, choose, cleanRewrite } from './nudge.js';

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
  assert.equal(slotsFor('07:00')[0], 420, 'die selbst gewählte Zeit gilt immer');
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

test('dueSlot: verpasste Fenster bis 3 Stunden nachholen, nie doppelt, nie in die Ruhezeit', () => {
  const rec = { summary: { ...base, reminder: '14:00' } }; // Fenster 10:00, 14:00, 20:30
  assert.equal(dueSlot(rec, at('12:50')), 600, 'GitHub kam spät: nachgeholt');
  assert.equal(dueSlot(rec, at('13:10')), null, 'nach 3 Stunden nicht mehr');
  assert.equal(dueSlot(rec, at('21:20')), 1230);
  assert.equal(dueSlot(rec, at('21:40')), null, 'Ruhezeit');
  const late = { summary: { ...base, reminder: '21:00' } };
  assert.equal(dueSlot(late, at('21:40')), 1260, 'eigene Zeit darf kurz darüber');
  assert.equal(dueSlot(late, at('21:50')), null);
  // Zwei Fenster offen: nur das jüngste, und danach zwei Stunden Ruhe.
  const two = { summary: base }; // 12:30, 18:00, 20:30
  const sent = afterSend(two, { kind: 'gefragt' }, 1080, at('19:30'));
  assert.equal(dueSlot(sent, at('20:45')), null);
  assert.equal(dueSlot(sent, at('21:30')), 1230);
});

test('Drei Tage ohne Üben, Takt alle 15 Minuten: jeden Tag mindestens zwei Mitteilungen', () => {
  for (const reminder of ['08:00', '12:30', '14:00', '18:00', '19:30', '21:00']) {
    let rec = { summary: { ...base, reminder, lastActiveDay: '2026-12-08', doneToday: 0 } };
    const perDay = {};
    for (let t = at('00:00').getTime(); t < at('00:00').getTime() + 3 * 86400000; t += 15 * 60000) {
      const now = new Date(t);
      const slot = dueSlot(rec, now);
      if (slot === null) continue;
      rec = afterSend(rec, { kind: 'gefragt' }, slot, now);
      const { day } = localParts(now, base.tz);
      (perDay[day] ||= []).push(localParts(now, base.tz).min);
    }
    assert.equal(Object.keys(perDay).length, 3, reminder);
    for (const [day, mins] of Object.entries(perDay)) {
      assert.ok(mins.length >= 2 && mins.length <= 3, `${reminder} ${day}: ${mins}`);
      assert.ok(mins.every((m, i) => !i || m - mins[i - 1] >= 120), `${reminder} ${day}: Abstand`);
    }
  }
});

test('Rhythmus: eigene Zeiten statt fester, Wochenende getrennt', () => {
  const rhythm = { week: { from: 405, to: 1290, times: [420] }, weekend: { from: 570, to: 1350, times: [1320] } };
  assert.deepEqual(activeSlots({ ...base, rhythm }, '2026-12-09'), [420, 750, 1080]);
  const sat = { ...base, lastActiveDay: '2026-12-11', rhythm };
  assert.deepEqual(activeSlots(sat, '2026-12-12'), [750, 1080, 1320]);
  assert.equal(slotEnd(sat, '2026-12-12', 1320), 1350);
  // Unsinnige Werte vom Handy: Standard
  assert.deepEqual(activeSlots({ ...base, rhythm: { week: { from: 0, to: 9999, times: 'x' } } }, '2026-12-09'), [750, 1080, 1230]);
});

test('Tageszeit ohne jede Reaktion pausiert, Wirkung wird gutgeschrieben', () => {
  const slotStats = { 4: { sent: 8, opened: 0 } }; // 12:00–15:00
  const days = ['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'].map((d) => activeSlots({ ...base, lastActiveDay: d }, d, slotStats).includes(750));
  assert.equal(days.filter(Boolean).length, 1, 'nur jeder vierte Tag');
  let rec = afterSend({ summary: base }, { kind: 'gefragt' }, 1080, at('18:05'));
  const done = { ...base, doneToday: 1, doneTodayDay: '2026-12-09', lastActiveDay: '2026-12-09' };
  assert.equal(practisedAfterPush(rec, done, at('18:40')), true);
  assert.equal(practisedAfterPush(rec, done, at('21:00')), false);
  rec = credit(credit(rec));
  assert.deepEqual(rec.stats.gefragt, { sent: 1, opened: 1 });
  assert.deepEqual(rec.slotStats[6], { sent: 1, opened: 1 });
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
