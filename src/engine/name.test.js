import test from 'node:test';
import assert from 'node:assert/strict';
import { withName, greeting, cleanName } from './name.js';

test('Name wird eingesetzt, ohne Namen bleibt ein sauberer Satz', () => {
  assert.equal(greeting(null, 'Kim'), 'Hey Kim, schön dich zu sehen!');
  assert.equal(greeting(null, ''), 'Hey, schön dich zu sehen!');
  assert.equal(withName('{name}, Emre hat nach dir gefragt', ''), 'Emre hat nach dir gefragt');
  assert.equal(withName('{name}, magst du kurz Hallo sagen?', null), 'Magst du kurz Hallo sagen?');
  assert.equal(withName('{name}, Emre hat nach dir gefragt', 'Kim'), 'Kim, Emre hat nach dir gefragt');
  assert.equal(cleanName('  {Kim}   Lee '), 'Kim Lee');
});
