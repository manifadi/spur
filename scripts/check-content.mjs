// Prüft alle Kapitel auf Schemafehler: npm run check:content
import { loadChapters, loadFacts, loadLeben } from './load-chapters.mjs';
import { validateChapters, buildIndex } from '../src/engine/content.js';
import { validateFacts } from '../src/engine/facts.js';
import { validateLeben } from '../src/engine/leben.js';
import { gradeListen } from '../src/engine/answer.js';
import { buildWorld, assetsOf, MOODS } from '../src/engine/world.js';
import { readFileSync, existsSync } from 'node:fs';

const chapters = loadChapters();
const errors = validateChapters(chapters);
const facts = loadFacts();
const leben = loadLeben();
const index = buildIndex(chapters, facts, leben);
errors.push(...validateFacts(index, facts), ...validateLeben(index, leben));
// Jede Musterlösung muss von der eigenen Antwortprüfung als richtig erkannt werden.
for (const card of index.cards.values()) {
  if (card.kind !== 'recall') continue;
  const r = gradeListen(card.question.solution, card.question.answers);
  if (r.grade !== 'good') errors.push(`Musterlösung von ${card.id} wird nicht erkannt: "${card.question.solution}"`);
}
for (const { item } of index.items.values()) {
  for (const [qi, q] of (item.popQuiz || []).entries()) {
    if (q.answers && gradeListen(q.solution, q.answers).grade !== 'good') errors.push(`Musterlösung der Zwischenfrage ${item.id}#${qi + 1} wird nicht erkannt: "${q.solution}"`);
  }
}
// Welt: jede Figur mit gültigem Archetyp, jeder Dialog mit bekannter Figur/Orten.
const world = buildWorld(JSON.parse(readFileSync(new URL('../src/content/world.json', import.meta.url), 'utf8')));
for (const c of world.characters) if (!world.archetypes[c.personality]) errors.push(`Figur ${c.id}: unbekannter Archetyp "${c.personality}"`);
for (const { item } of index.items.values()) {
  if (item.type !== 'dialog') continue;
  if (!world.byId.has(item.characterId)) errors.push(`Dialog ${item.id}: characterId "${item.characterId}" fehlt in world.json`);
  for (const l of item.lines || []) if (!world.byName.has(l.who)) errors.push(`Dialog ${item.id}: Figur "${l.who}" fehlt in world.json`);
  for (const id of item.worldRefs?.charactersReferenced || []) if (!world.byId.has(id)) errors.push(`Dialog ${item.id}: worldRefs-Figur "${id}" unbekannt`);
  for (const id of item.worldRefs?.locationsReferenced || []) if (!world.locations.has(id)) errors.push(`Dialog ${item.id}: worldRefs-Ort "${id}" unbekannt`);
  for (const ex of item.subExercises || []) if (ex.ask && !world.byId.has(ex.ask.by)) errors.push(`Übung ${item.id}:${ex.id}: ask.by "${ex.ask.by}" fehlt in world.json`);
}
// Orte der Karte: jede Figur wohnt an höchstens einem Ort, jede Hauptfigur eines Gesprächs an
// genau einem, und alle Bilder (Szene, Porträts) liegen in public/assets.
const seenHome = new Map();
for (const p of world.places) for (const id of p.people) {
  if (!world.byId.has(id)) errors.push(`Ort ${p.id}: Figur "${id}" fehlt in world.json`);
  if (seenHome.has(id)) errors.push(`Figur ${id} wohnt an zwei Orten: ${seenHome.get(id)} und ${p.id}`);
  seenHome.set(id, p.id);
}
for (const { item } of index.items.values()) {
  if (item.type === 'dialog' && !world.homeOf.has(item.characterId)) errors.push(`Dialog ${item.id}: Hauptfigur "${item.characterId}" hat keinen Ort (locations[].people)`);
}
for (const c of world.characters) for (const m of c.portrait || []) if (!MOODS.includes(m)) errors.push(`Figur ${c.id}: unbekannte Mimik "${m}"`);
for (const p of world.places) {
  if (p.scene && !p.scene.stand) errors.push(`Ort ${p.id}: scene.stand fehlt`);
  for (const f of assetsOf(world, p)) if (!existsSync(new URL(`../public/assets/${f}`, import.meta.url))) errors.push(`Ort ${p.id}: Bild fehlt: public/assets/${f}`);
}
const rich = [...index.byItem].filter(([id]) => index.withSatz.get(id).length >= 4).length;
console.log(`Merksachen: ${[...index.cards.values()].filter((c) => !c.tell).length} · mit mehreren Formen: ${[...index.cards.values()].filter((c) => c.forms.length >= 4).length} · Gespräche und Texte aufgestockt: ${rich} von ${index.items.size}`);
const count = (f) => [...index.cards.values()].filter(f).length;
const felder = [...index.lessons.values()].filter((l) => l.lesson.type !== 'checkpoint');
const words = (it) => (it.type === 'text' ? it.paragraphs.join(' ') : it.text || it.lines.map((l) => l.text).join(' ')).split(/\s+/).length;
const tally = (list) => list.reduce((m, n) => ({ ...m, [n]: (m[n] || 0) + 1 }), {});
const perFeld = tally(felder.map((l) => l.lesson.items.length));
const perTeil = tally(felder.flatMap((l) => l.lesson.items.map((it) => it.subExercises.length)));
console.log(`${chapters.length} Kapitel · ${felder.length} Level · ${index.items.size} Teile · ${index.cards.size} Fragen`);
console.log(`  Typen: ${count((c) => c.kind === 'recall')} Freitext · ${count((c) => c.kind === 'retell')} Nacherzählen · ${count((c) => c.kind === 'sequence')} Reihenfolge · ${count((c) => c.kind === 'match')} Auswahl`);
console.log(`  Teile pro Level: ${Object.entries(perFeld).map(([k, v]) => `${k}×${v}`).join(', ')} · Fragen pro Teil: ${Object.entries(perTeil).map(([k, v]) => `${k}×${v}`).join(', ')}`);
const w = [...index.items.values()].map(({ item }) => words(item));
const dialogs = [...index.items.values()].filter(({ item }) => item.type === 'dialog');
console.log(`  Zwischenfragen: ${dialogs.reduce((n, { item }) => n + (item.popQuiz?.length || 0), 0)} in ${dialogs.filter(({ item }) => item.popQuiz?.length).length} von ${dialogs.length} Dialogen`);
const withScene = world.places.filter((p) => p.scene).length;
const withPortrait = world.characters.filter((c) => world.homeOf.has(c.id) && c.portrait?.length).length;
console.log(`  Viertel: ${world.places.length} Orte (${withScene} mit Szene) · ${seenHome.size} Bewohner (${withPortrait} mit Porträt)`);
console.log(`  Wörter pro Dialog/Text: ${Math.min(...w)}–${Math.max(...w)} (Schnitt ${Math.round(w.reduce((a, b) => a + b) / w.length)})`);
// Jede Musterreihenfolge/Auswahl muss konsistent sein
for (const c of index.cards.values()) {
  if (c.kind === 'sequence' && new Set(c.ex.events).size !== c.ex.events.length) errors.push(`${c.id}: doppelte events`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Inhalte ok.');
