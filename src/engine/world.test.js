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
  assert.equal(portraitOf(world.byId.get('thomas'), 'freut'), null);
  assert.equal(portraitOf(undefined), null);
});

test('sceneOf: Gespräch spielt am Ort der Hauptfigur', () => {
  const item = { characterId: 'emre', lines: [{ who: 'Emre' }, { who: 'Sophie' }, { who: 'Emre' }] };
  const s = sceneOf(world, item);
  assert.equal(s.place.id, 'flohmarkt');
  assert.equal(s.scene.front, 'scenes/flohmarkt-vorne.webp');
  assert.deepEqual(s.cast.map((c) => c.id), ['emre', 'sophie']);
  // Monolog an einem Ort ohne Bilder: Ort ja, Szene noch nicht
  const m = sceneOf(world, { characterId: 'frau-berger', text: '…' });
  assert.equal(m.place.id, 'treppenhaus');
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
  const items = [{ characterId: 'sophie' }, { characterId: 'emre' }];
  const r = reunionOf(world, items, () => '2026-12-09', '2026-12-05');
  assert.equal(r.characterId, 'emre');
  assert.equal(r.days, 4);
  assert.equal(r.place, 'Flohmarkt im Park');
  assert.equal(reunionOf(world, items, () => null, '2026-12-05'), null);
  assert.equal(reunionOf(world, [{ characterId: 'sophie' }], () => '2026-12-06', '2026-12-05'), null);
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
