import test from 'node:test';
import assert from 'node:assert/strict';
import { popQuizError } from './content.js';

test('popQuizError: gültige Formen gehen durch', () => {
  assert.equal(popQuizError({ after: 'x', solution: 's', type: 'true_false', statement: 'Emre hat 40 Euro bezahlt.', correct: false }), null);
  assert.equal(popQuizError({ after: 'x', solution: 's', type: 'choice', prompt: 'Was?', options: ['A', 'B', 'C'], correct: ['A'] }), null);
  assert.equal(popQuizError({ after: 'x', solution: 's', type: 'choice', prompt: 'Was?', options: ['A', 'B', 'C', 'D'], correct: ['A', 'B'] }), null);
  assert.equal(popQuizError({ after: 'x', solution: 's', prompt: 'Was?', answers: ['a'] }), null);
});

test('popQuizError: findet kaputte Fragen', () => {
  assert.ok(popQuizError({ after: 'x', type: 'true_false', statement: 'S', correct: true }));
  assert.ok(popQuizError({ after: 'x', solution: 's', type: 'true_false', statement: 'S', correct: 'nein' }));
  assert.ok(popQuizError({ after: 'x', solution: 's', type: 'choice', prompt: 'P', options: ['A'], correct: ['A'] }));
  assert.ok(popQuizError({ after: 'x', solution: 's', type: 'choice', prompt: 'P', options: ['A', 'A'], correct: ['A'] }));
  assert.ok(popQuizError({ after: 'x', solution: 's', type: 'choice', prompt: 'P', options: ['A', 'B'], correct: ['C'] }));
  assert.ok(popQuizError({ after: 'x', solution: 's', type: 'choice', prompt: 'P', options: ['A', 'B'], correct: ['A', 'B'] }));
  assert.ok(popQuizError({ after: 'x', solution: 's', type: 'raten', prompt: 'P' }));
  assert.ok(popQuizError({ after: 'x', solution: 's', prompt: 'P' }));
});
