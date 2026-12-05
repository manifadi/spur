import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWorld, portraitOf, sceneOf, assetsOf, placeOfLesson, placesWithNodes } from './world.js';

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
