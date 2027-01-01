import test from 'node:test';
import assert from 'node:assert/strict';
import { freshOrder } from './shuffle.js';

test('freshOrder: jedes Mal anders, richtige Antwort wandert', () => {
  let last = null;
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const o = freshOrder(4, { last, correct: [0] });
    assert.deepEqual([...o].sort(), [0, 1, 2, 3]);
    if (last) { assert.notDeepEqual(o, last); assert.notEqual(o.indexOf(0), last.indexOf(0)); }
    seen.add(o.indexOf(0));
    last = o;
  }
  assert.equal(seen.size, 4, 'die richtige Antwort kommt an jeder Stelle vor');
});

test('freshOrder: Reihenfolge-Fragen zeigen nie schon die Lösung', () => {
  let last = null;
  for (let i = 0; i < 300; i++) {
    const o = freshOrder(3, { last, avoid: [0, 1, 2] });
    assert.notDeepEqual(o, [0, 1, 2]);
    if (last) assert.notDeepEqual(o, last);
    last = o;
  }
});

test('freshOrder: geänderte Anzahl und alles richtig sind kein Problem', () => {
  assert.equal(freshOrder(3, { last: [1, 0], correct: [0] }).length, 3);
  assert.equal(freshOrder(2, { last: [0, 1], correct: [0, 1] }).length, 2);
});
