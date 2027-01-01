import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, codeProblem, describe, fingerprint, newCode, pack, packProblem, seal, showCode, unpack, unseal, vaultId } from './backup.js';
import { MAX_DATA, memoryStore, vault } from './vault.js';
import { hydrate, initialState } from './game.js';
import { buildIndex } from './content.js';
import { USERS, simulate } from './simulate.js';
import { loadChapters, loadFacts } from '../../scripts/load-chapters.mjs';

const played = (() => simulate(buildIndex(loadChapters(), loadFacts()), USERS.täglich, { days: 120, seed: 3 }).state)();
played.settings = { ...played.settings, name: 'Testname', dailyGoal: 5 };

test('Code: lesbar, verzeiht Schreibweise, erkennt Tippfehler', () => {
  for (let i = 0; i < 200; i++) {
    const c = newCode();
    assert.equal(c.length, 20);
    assert.equal(codeProblem(c), null);
    assert.equal(cleanCode(` ${showCode(c).toLowerCase().replaceAll('0', 'o').replaceAll('1', 'l')} `), c);
    const at = i % 20; // ein falsches Zeichen fällt immer auf
    const wrong = c.slice(0, at) + (c[at] === 'A' ? 'B' : 'A') + c.slice(at + 1);
    assert.equal(codeProblem(wrong), 'falsch');
  }
  assert.match(showCode(newCode()), /^(.{5}-){3}.{5}$/);
  assert.equal(codeProblem('ABC'), 'kurz');
  assert.equal(codeProblem(newCode() + 'A'), 'lang');
});

test('Verschlüsselt: mit Code alles zurück, ohne Code nichts lesbar', async () => {
  const code = newCode();
  const a = await seal(code, pack(played));
  const b = await seal(code, pack(played));
  assert.equal(a.id, await vaultId(code));
  assert.notEqual(a.data, b.data); // jedes Mal anders verschlüsselt
  assert.ok(!code.toLowerCase().includes(a.id.slice(0, 8)));
  assert.ok(!atob(a.data).includes('streak'));
  const back = await unseal(code, a.data);
  assert.deepEqual(back.state.cards, played.cards);
  await assert.rejects(unseal(newCode(), a.data));
  const mid = Math.floor(a.data.length / 2);
  await assert.rejects(unseal(code, a.data.slice(0, mid) + (a.data[mid] === 'A' ? 'B' : 'A') + a.data.slice(mid + 1)));
  assert.ok(a.data.length < MAX_DATA / 4, `${a.data.length} Zeichen`);
});

test('Löschen, neu installieren, Code eingeben: alles wieder da, nur der Name bleibt am Gerät', async () => {
  const store = memoryStore();
  const code = newCode();
  const s = await seal(code, pack(played));
  const [st] = await vault(store, { op: 'put', ...s });
  assert.equal(st, 200);
  assert.ok(!JSON.stringify([...store.m]).includes('Testname'));

  const [, got] = await vault(store, { op: 'get', id: await vaultId(code) });
  const p = await unseal(code, got.data);
  assert.equal(packProblem(p), null);
  assert.equal(p.named, true);
  const end = new Date(`${played.progress.lastActiveDay}T20:00:00`);
  const neu = hydrate(unpack(p, initialState()), end);
  const alt = hydrate(played, end);
  assert.deepEqual(neu.cards, alt.cards);
  assert.deepEqual(neu.progress, alt.progress);
  assert.deepEqual(neu.settings, { ...alt.settings, name: '' });
  assert.equal(neu.onboarded, true);
  assert.equal(unpack(p, { settings: { name: 'Hier' } }).settings.name, 'Hier');
});

test('Datei: mit Namen, kaputte und fremde Dateien werden abgelehnt', () => {
  const p = JSON.parse(JSON.stringify(pack(played, { withName: true })));
  assert.equal(packProblem(p), null);
  assert.equal(unpack(p).settings.name, 'Testname');
  for (const bad of [null, [], 'x', {}, { app: 'spur' }, { ...p, app: 'andere' }, { ...p, state: { ...p.state, cards: [] } },
    { ...p, state: { ...p.state, cards: { a: 1 } } }, { ...p, state: { ...p.state, cards: { a: { stage: 'x' } } } }, { ...p, state: { ...p.state, progress: {} } }]) {
    assert.equal(packProblem(bad), 'kaputt');
  }
  assert.equal(packProblem({ ...p, format: 99 }), 'neuer');
  assert.equal(packProblem({ ...p, state: { ...p.state, version: 99 } }), 'neuer');
  assert.equal(describe(p.state).xp, played.progress.xp);
});

test('Ablage: fremder Stand wird nie still überschrieben, ältere Fassung bleibt', async () => {
  const store = memoryStore();
  const id = 'a'.repeat(32);
  const at = (d) => ({ from: 'x', now: new Date(`2027-01-${d}T12:00:00Z`) });
  assert.deepEqual(await vault(store, { op: 'put', id, data: 'QUFB' }, at('01')), [200, { rev: 1, at: '2027-01-01T12:00:00.000Z' }]);
  assert.equal((await vault(store, { op: 'put', id, data: 'QkJC' }, at('02')))[0], 409); // ohne gesehene Fassung
  assert.equal((await vault(store, { op: 'put', id, data: 'QkJC', base: 1 }, at('02')))[1].rev, 2);
  assert.equal((await vault(store, { op: 'put', id, data: 'Q0ND', base: 1 }, at('03')))[0], 409);
  assert.equal((await vault(store, { op: 'put', id, data: 'Q0ND', base: 2 }, at('03')))[1].rev, 3);
  const [, cur] = await vault(store, { op: 'get', id }, at('03'));
  assert.equal(cur.data, 'Q0ND');
  assert.equal(cur.oldAt, '2027-01-01T12:00:00.000Z');
  assert.equal((await vault(store, { op: 'get', id, old: true }, at('03')))[1].data, 'QUFB');
  await vault(store, { op: 'put', id, data: 'REREREQ=', base: 3 }, at('12')); // nach einer Woche rückt sie nach
  assert.equal((await vault(store, { op: 'get', id, old: true }, at('12')))[1].data, 'Q0ND');
  assert.equal((await vault(store, { op: 'delete', id }, at('12')))[0], 200);
  assert.equal((await vault(store, { op: 'get', id }, at('12')))[0], 404);
  assert.equal((await vault(store, { op: 'get', id, old: true }, at('12')))[0], 404);
});

test('Ablage: prüft Eingaben und begrenzt neue Sicherungen', async () => {
  const store = memoryStore();
  const id = (n) => n.toString(16).padStart(32, '0');
  assert.equal((await vault(store, { op: 'put', id: '../x', data: 'QUFB' }))[0], 400);
  assert.equal((await vault(store, null))[0], 400);
  assert.equal((await vault(store, { op: 'put', id: id(1), data: '{"a":1}' }))[0], 400);
  assert.equal((await vault(store, { op: 'put', id: id(1), data: 'A'.repeat(MAX_DATA + 1) }))[0], 413);
  assert.equal((await vault(store, { op: 'quatsch', id: id(1) }))[0], 400);
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await vault(store, { op: 'put', id: id(i), data: 'QUFB' }, { from: 'x' }))[0]);
  assert.deepEqual(codes, [...Array(10).fill(200), 429, 429]);
});

test('Fingerabdruck erkennt unveränderte Stände', () => {
  const more = { ...played, progress: { ...played.progress, xp: played.progress.xp + 10 } };
  assert.equal(fingerprint(played), fingerprint(structuredClone(played)));
  assert.notEqual(fingerprint(played), fingerprint(more));
});
