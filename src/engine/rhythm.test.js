import test from 'node:test';
import assert from 'node:assert/strict';
import { rhythmOf } from './rhythm.js';

const now = new Date(2027, 0, 31, 12); // Sonntag
/** Karten mit Antworten an den letzten n Tagen; times(date) → ['07:10', …] */
const cardsOf = (n, times) => {
  const history = [];
  for (let i = 1; i <= n; i++) {
    const d = new Date(2027, 0, 31 - i);
    for (const t of times(d) || []) { const [h, m] = t.split(':').map(Number); history.push({ at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).toISOString(), g: 'good' }); }
  }
  return { a: { history } };
};
const weekend = (d) => d.getDay() === 0 || d.getDay() === 6;

test('Zu wenig Daten: kein Rhythmus', () => {
  assert.equal(rhythmOf({}, now), null);
  assert.equal(rhythmOf(cardsOf(4, () => ['07:00']), now), null);
});

test('Frühaufsteher: Ruhezeit endet früher, Lieblingszeit wird erkannt', () => {
  const r = rhythmOf(cardsOf(14, () => ['06:40', '06:45', '18:05']), now);
  assert.equal(r.week.from, 6 * 60 + 45);
  assert.equal(r.week.to, 21 * 60 + 30);
  assert.deepEqual([...r.week.times].sort((a, b) => a - b), [18 * 60]);
});

test('Nachtmensch: abends länger, morgens später', () => {
  const r = rhythmOf(cardsOf(14, () => ['22:10']), now);
  assert.equal(r.week.from, 9 * 60 + 30);
  assert.equal(r.week.to, 22 * 60 + 15);
  assert.deepEqual(r.week.times, [22 * 60]);
});

test('Wochenende ist eigenständig, Ausreißer ändern nichts', () => {
  const r = rhythmOf(cardsOf(28, (d) => (weekend(d) ? ['10:35'] : ['07:30'])), now);
  assert.equal(r.week.from, 7 * 60 + 30);
  assert.ok(r.weekend.from >= 8 * 60);
  assert.deepEqual(r.weekend.times, [10 * 60 + 30]);
  const once = rhythmOf(cardsOf(9, (d) => (d.getDate() === 30 ? ['02:00', '23:50'] : ['18:00'])), now);
  assert.equal(once.week.from, 8 * 60);
  assert.equal(once.week.to, 21 * 60 + 30);
});

test('Alte Daten (über sechs Wochen) zählen nicht', () => {
  const c = cardsOf(10, () => ['18:00']);
  assert.equal(rhythmOf(c, new Date(2027, 3, 1)), null);
});
