import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWorld, portraitOf, sceneOf, assetsOf, placeOfLesson, placesWithNodes, reunionOf } from './world.js';
import { reunionWhen } from '../lib/format.js';

const world = buildWorld(JSON.parse(readFileSync(new URL('../content/world.json', import.meta.url), 'utf8')));

test('Orte der Karte sind nur Orte mit Bewohnern', () => {
  assert.ok(world.places.every((p) => p.people.length > 0));
  assert.ok(world.locations.has('bahnhof'), 'erwähnte Orte bleiben für worldRefs erhalten');
  assert.ok(!world.places.some((p) => p.id === 'bahnhof'));
});

test('jede Figur hat höchstens einen Ort', () => {
  const all = world.places.flatMap((p) => p.people);
  assert.equal(all.length, new Set(all).size);
});

test('portraitOf: Mimik, Rückfall auf neutral, null ohne Bild', () => {
  const emre = world.byId.get('emre');
  assert.equal(portraitOf(emre, 'freut'), 'people/emre/emre-freut.webp');
  assert.equal(portraitOf(emre, 'enttaeuscht'), 'people/emre/emre-neutral.webp');
  assert.equal(portraitOf(emre), 'people/emre/emre-neutral.webp');
  const ohne = world.characters.find((c) => !c.portrait?.length);
  assert.equal(portraitOf(ohne, 'freut'), null);
  assert.equal(portraitOf(undefined), null);
});

test('sceneOf: Gespräch spielt am Ort der Hauptfigur', () => {
  const item = { characterId: 'emre', lines: [{ who: 'Emre' }, { who: 'Sophie' }, { who: 'Emre' }] };
  const s = sceneOf(world, item);
  assert.equal(s.place.id, 'flohmarkt');
  assert.equal(s.scene.front, 'scenes/flohmarkt-vorne.webp');
  assert.deepEqual(s.cast.map((c) => c.id), ['emre', 'sophie']);
  // Monolog an einem Ort ohne Bilder: Ort ja, Szene noch nicht
  const kahl = world.places.find((p) => !p.scene);
  const m = sceneOf(world, { characterId: kahl.people[0], text: '…' });
  assert.equal(m.place.id, kahl.id);
  assert.equal(m.scene, null);
  assert.equal(sceneOf(world, { characterId: 'niemand', text: '' }), null);
});

test('assetsOf listet Szene und Porträts', () => {
  const files = assetsOf(world, world.homeOf.get('emre'));
  assert.ok(files.includes('scenes/flohmarkt-hinten.webp'));
  assert.ok(files.includes('people/emre/emre-spricht.webp'));
});

test('placesWithNodes: Fälliges vor Aktuellem, Gesperrtes startet nichts', () => {
  const lesson = (id, who) => ({ id, items: [{ characterId: who }] });
  const nodes = [
    { n: 0, status: 'done', lesson: lesson('a', 'emre') },
    { n: 1, status: 'current', lesson: lesson('b', 'sophie') },
    { n: 2, status: 'due', lesson: lesson('c', 'emre') },
    { n: 3, status: 'locked', lesson: lesson('d', 'frau-berger') },
    { n: 4, status: 'current', lesson: { id: 'lesen', items: [{ type: 'text' }] } },
  ];
  const by = Object.fromEntries(placesWithNodes(world, nodes).map((p) => [p.place.id, p]));
  assert.equal(by.flohmarkt.next.lesson.id, 'c');
  assert.equal(by.flohmarkt.total, 3);
  assert.equal(by.flohmarkt.done, 2);
  assert.equal(by.treppenhaus.next, null);
  assert.equal(placeOfLesson(world, nodes[4].lesson), null);
});

test('reunionOf: erste Figur mit Porträt, Tage bis zur Fälligkeit', () => {
  // Irgendeine Figur ohne Porträt (die Liste wächst mit jedem Gemini-Tag).
  const ohne = world.characters.find((c) => !c.portrait?.length).id;
  const items = [{ characterId: ohne }, { characterId: 'emre' }];
  const r = reunionOf(world, items, () => '2026-12-09', '2026-12-05');
  assert.equal(r.characterId, 'emre');
  assert.equal(r.days, 4);
  assert.equal(r.place, 'Flohmarkt im Park');
  assert.equal(reunionOf(world, items, () => null, '2026-12-05'), null);
  assert.equal(reunionOf(world, [{ characterId: ohne }], () => '2026-12-06', '2026-12-05'), null);
});

test('reunionWhen', () => {
  assert.equal(reunionWhen(1), 'Morgen');
  assert.equal(reunionWhen(2), 'Übermorgen');
  assert.equal(reunionWhen(4), 'In vier Tagen');
  assert.equal(reunionWhen(7), 'In einer Woche');
  assert.equal(reunionWhen(16), 'In 16 Tagen');
  assert.equal(reunionWhen(30), 'In einem Monat');
});

test('placesWithNodes perPlace: jeder Ort schaltet sein erstes offenes Gespräch selbst frei', () => {
  const lesson = (id, who) => ({ id, items: [{ characterId: who }] });
  const nodes = [
    { n: 5, status: 'locked', lesson: lesson('x2', 'emre') },
    { n: 4, status: 'locked', lesson: lesson('x1', 'emre') },
    { n: 6, status: 'locked', lesson: lesson('y', 'frau-berger') },
  ];
  const strict = Object.fromEntries(placesWithNodes(world, nodes).map((p) => [p.place.id, p]));
  assert.equal(strict.flohmarkt.next, null);
  const open = Object.fromEntries(placesWithNodes(world, nodes, { perPlace: true }).map((p) => [p.place.id, p]));
  assert.equal(open.flohmarkt.next.lesson.id, 'x1');
  assert.equal(open.flohmarkt.next.status, 'current');
  assert.equal(open.treppenhaus.next.lesson.id, 'y');
});

import { worldStages, PER_PLACE } from './world.js';

const E = (id, stage, done, total = 3) => ({ place: { id, stage }, next: { id: `${id}-n` }, done, total });

test('worldStages: Stufe 1 offen, erster Ort offen, weitere kommen alle 2 Level dazu', () => {
  const r = worldStages([E('a', 1, 0), E('b', 1, 0), E('c', 2, 0)]);
  assert.equal(r.stage, 1);
  assert.equal(r.entries[0].lock, null);
  assert.deepEqual(r.entries[1].lock, { reason: 'soon', left: PER_PLACE });
  assert.deepEqual(r.entries[2].lock, { reason: 'stage', stage: 2 });
  assert.equal(r.entries[2].next, null);
});

test('worldStages: nach 2 Leveln kommt der nächste Ort dazu', () => {
  const r = worldStages([E('a', 1, 2), E('b', 1, 0), E('c', 2, 0)]);
  assert.equal(r.entries[1].lock, null);
  assert.equal(r.stage, 1);
});

test('worldStages: Stufe voll → nächste Stufe offen; kleine Orte zählen mit allen Leveln', () => {
  const r = worldStages([E('a', 1, 2), E('b', 1, 1, 1), E('c', 2, 0), E('d', 3, 0)]);
  assert.equal(r.stage, 2);
  assert.equal(r.entries[2].lock, null);
  assert.deepEqual(r.entries[3].lock, { reason: 'stage', stage: 3 });
});

test('worldStages: Ort mit Fortschritt bleibt offen (auch in späterer Stufe), Reihenfolge bleibt', () => {
  const r = worldStages([E('x', 2, 1), E('a', 1, 0)]);
  assert.deepEqual(r.entries.map((e) => e.place.id), ['x', 'a']);
  assert.equal(r.entries[0].lock, null);
  assert.equal(r.stage, 1);
});

test('worldStages: Ort mit nur einem Level zählt voll, sobald es geschafft ist', () => {
  const r = worldStages([E('a', 1, 1, 1), E('b', 1, 0), E('c', 1, 0)]);
  assert.equal(r.entries[1].lock, null);
  assert.deepEqual(r.entries[2].lock, { reason: 'soon', left: 2 });
});

test('world.json: jeder Ort der Karte hat eine Stufe 1–4, Stufe 1 hat einen Ort mit Szene', () => {
  assert.ok(world.places.every((p) => [1, 2, 3, 4].includes(p.stage)), 'stage fehlt');
  assert.ok(world.places.some((p) => p.stage === 1 && p.scene));
});

import { contactsOf } from './world.js';

test('contactsOf: nur getroffene Figuren, gezählt und nach Fälligkeit sortiert', () => {
  const index = { cards: new Map([
    ['a:1', { item: { characterId: 'emre' } }],
    ['a:2', { item: { characterId: 'emre' } }],
    ['a:3', { item: { characterId: 'emre' }, optional: true }],
    ['b:1', { item: { characterId: 'frau-berger' } }],
    ['c:1', { item: { characterId: 'thomas' } }],
    ['d:1', { item: { characterId: 'niemand' } }],
  ]) };
  const cards = { 'a:1': { stage: 1, due: '2026-12-09' }, 'b:1': { stage: 0, due: '2026-12-07' }, 'd:1': { stage: 1, due: '2026-12-01' } };
  const r = contactsOf(world, index, cards);
  assert.deepEqual(r.map((c) => c.character.id), ['frau-berger', 'emre']);
  assert.equal(r[1].known, 1);
  assert.equal(r[1].total, 2);
  assert.equal(r[1].place.id, 'flohmarkt');
});

import { pauseDays, recapsOf } from './world.js';

test('pauseDays: ab 7 Tagen Pause, sonst 0', () => {
  assert.equal(pauseDays({ lastActiveDay: '2026-12-01' }, '2026-12-07'), 0);
  assert.equal(pauseDays({ lastActiveDay: '2026-11-24' }, '2026-12-06'), 12);
  assert.equal(pauseDays({ lastActiveDay: null }, '2026-12-06'), 0);
});

test('recapsOf: ein Eintrag pro Gespräch, recap oder Ersatztext ohne Details', () => {
  const a = { id: 'a', characterId: 'emre', title: 'Flohmarkt', recap: 'Emre war auf dem Flohmarkt.' };
  const b = { id: 'b', characterId: 'frau-berger', title: 'Der Keller' };
  const index = { cards: new Map([['a:1', { item: a }], ['a:2', { item: a }], ['b:1', { item: b }]]) };
  const r = recapsOf(world, index, ['a:1', 'a:2', 'b:1', 'x:1']);
  assert.equal(r.length, 2);
  assert.equal(r[0].text, 'Emre war auf dem Flohmarkt.');
  assert.equal(r[0].place.id, 'flohmarkt');
  assert.equal(r[1].text, 'Du warst bei Frau Berger (Treppenhaus). Es ging um „Der Keller“.');
});
