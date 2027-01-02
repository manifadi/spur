import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadChapters, loadFacts, loadLeben } from '../../scripts/load-chapters.mjs';
import { buildIndex } from './content.js';
import { addDays, dayKey, daysBetween } from './dates.js';
import { buildReviewSession, commitAnswer, hydrate, initialState } from './game.js';
import { knownSince, planToday } from './plan.js';
import { seeded } from './simulate.js';
import { verstehe, tippFuer } from './rueckfrage.js';
import { PAUSEN, begruesst, besuch, frage, gefragt, gehoert, letztes, lebenVon, naechsterSchritt, pauseVon, straengeVon, tipp, unklar, validateLeben, weiter, wiedersehen } from './leben.js';
import { spaeter } from '../dev/zeitmaschine.js';

const TEST = JSON.parse(readFileSync(new URL('../dev/leben-test.json', import.meta.url), 'utf8'));
const index = buildIndex(loadChapters(), loadFacts(), [TEST]);
const emre = index.leben.get('emre');
const START = '2027-01-04';
const tag = (d, h = 18) => new Date(`${addDays(START, d)}T${String(h).padStart(2, '0')}:00:00`);

/** Emre schon kennen: das erste Gespräch am Flohmarkt geschafft. */
function kennt(d = -3) {
  let s = { ...initialState(), onboarded: true };
  for (const id of index.byItem.get('q1-flohmarkt-d').required) s = commitAnswer(index, s, { cardId: id, mode: 'new' }, 'good', tag(d)).state;
  return s;
}

/** Spielt ein ganzes Wiedersehen. sagt(schritt, m): Text der Rückfrage oder null (nichts eingefallen). */
function spiele(s, now, sagt = () => null) {
  let m = wiedersehen(emre, index, s, now);
  const log = [];
  for (let i = 0; i < 40; i++) {
    const schritt = naechsterSchritt(m);
    log.push(schritt);
    if (schritt.art === 'ende') return { s, log, pause: m.pause, arten: log.map((x) => x.art) };
    if (schritt.art === 'gruss') s = begruesst(s, m, now);
    if (schritt.art === 'szene') s = gehoert(s, 'emre', [schritt.station], 'voll', now, { extra: schritt.extra });
    if (schritt.art === 'punkte') s = gehoert(s, 'emre', schritt.stationen, 'kurz', now);
    if (schritt.art === 'frage') {
      const text = sagt(schritt, m);
      if (text) {
        const r = frage(m, text);
        schritt.ergebnis = r.ergebnis;
        s = gefragt(index, s, r.ergebnis, now).state;
        if (r.ergebnis.note) { m = r.m; continue; }
      }
    }
    m = weiter(m, schritt);
  }
  throw new Error('Wiedersehen endet nicht');
}

test('Inhalte: Testgeschichte und echte Stränge sind in Ordnung', () => {
  assert.deepEqual(validateLeben(index, [TEST]), []);
  const leben = loadLeben();
  assert.deepEqual(validateLeben(buildIndex(loadChapters(), loadFacts(), leben), leben), []);
});

test('Stationen stehen nicht im Pfad und zählen nirgends mit, bevor du sie hörst', () => {
  const ohne = buildIndex(loadChapters(), loadFacts());
  assert.equal(index.chapters.length, ohne.chapters.length);
  assert.equal(index.lessons.size, ohne.lessons.size);
  const s = kennt();
  for (let d = 0; d < 40; d++) assert.ok(planToday(index, s, tag(d)).every((id) => !index.cards.get(id).item.station));
});

test('Pausen: die Grenzen aus der Tabelle', () => {
  const erwartet = { 0: 'gleich', 1: 'tage', 2: 'tage', 6: 'tage', 7: 'wochen', 14: 'wochen', 34: 'wochen', 35: 'monate', 60: 'monate', 119: 'monate', 120: 'halbjahr', 182: 'halbjahr', 364: 'halbjahr', 365: 'jahr', 900: 'jahr' };
  for (const [d, id] of Object.entries(erwartet)) assert.equal(pauseVon(Number(d)).id, id, d);
});

test('Ein Strang beginnt mit der ersten Station und läuft dann nach dem Kalender', () => {
  let s = kennt();
  assert.equal(straengeVon(emre, s, dayKey(tag(200)))[0].stand, 'wartet'); // ohne Anfang vergeht nichts
  s = spiele(s, tag(0)).s;
  const stand = (d) => straengeVon(emre, s, dayKey(tag(d)))[0].stationen.map((x) => x.stand);
  assert.deepEqual(stand(8), ['gehoert', 'spaeter', 'spaeter', 'spaeter', 'spaeter']);
  assert.deepEqual(stand(9), ['gehoert', 'offen', 'spaeter', 'spaeter', 'spaeter']);
  assert.deepEqual(stand(19), ['gehoert', 'offen', 'offen', 'spaeter', 'spaeter']);
});

test('Jede Pause verläuft anders', () => {
  const s0 = spiele(kennt(), tag(0)).s;
  const nach = (d, sagt) => spiele(s0, tag(d), sagt);
  assert.deepEqual(nach(0).arten, ['gruss', 'plaudern', 'ende']);
  assert.deepEqual(nach(2).arten, ['gruss', 'frage', 'plaudern', 'ende']);
  assert.deepEqual(nach(10).arten, ['gruss', 'frage', 'frage', 'szene', 'ende']);
  assert.deepEqual(nach(20).arten, ['gruss', 'frage', 'frage', 'punkte', 'szene', 'ende']);
  assert.deepEqual(nach(61).arten, ['gruss', 'letztes', 'frage', 'punkte', 'szene', 'ende']);
  assert.deepEqual(nach(182).arten, ['gruss', 'auffrischen', 'frage', 'punkte', 'szene', 'ende']);
  assert.deepEqual(nach(400).arten, ['gruss', 'auffrischen', 'punkte', 'szene', 'ende']);
  assert.equal(nach(182).log.find((x) => x.art === 'frage').tipp, true);
  assert.equal(nach(61).log.find((x) => x.art === 'punkte').stationen.length, 3);
});

test('Wer nachfragt, hört davon sofort und mit Extra; was davor war, kommt als Nachtrag', () => {
  const s0 = spiele(kennt(), tag(0)).s;
  const r = spiele(s0, tag(20), (schritt, m) => (m.gestellt ? null : 'hey, wie war lissabon?'));
  const szene = r.log.find((x) => x.art === 'szene');
  assert.equal(szene.station.id, 'test-reise-3');
  assert.equal(szene.extra, true);
  const punkte = r.log.find((x) => x.art === 'punkte');
  assert.deepEqual(punkte.stationen.map((x) => x.id), ['test-reise-2']);
  assert.equal(punkte.nachtrag, true);
  assert.ok(r.log.indexOf(szene) < r.log.indexOf(punkte));
  const g = lebenVon(r.s, 'emre').straenge['test-reise'].gehoert;
  assert.deepEqual([g['test-reise-3'].wie, g['test-reise-3'].extra, g['test-reise-2'].wie], ['voll', true, 'kurz']);
  // Ohne Rückfrage: alles wird erzählt, nur das Extra bleibt zu.
  const stumm = lebenVon(spiele(s0, tag(20)).s, 'emre').straenge['test-reise'].gehoert;
  assert.deepEqual(Object.keys(stumm).sort(), Object.keys(g).sort());
  assert.ok(!stumm['test-reise-3'].extra);
});

test('Rückfragen verstehen: Treffer, Verwechslung, Altes, zu früh, allgemein, unklar', () => {
  const s0 = spiele(kennt(), tag(0)).s;
  const am = (d, text) => verstehe(text, wiedersehen(emre, index, s0, tag(d)).themen, 'Emre').art;
  for (const t of ['hey wie war lissabon', 'Wie wars in Lisabon??', 'na emre, wie war der Urlaub', 'wie war die reise mit elif']) assert.equal(am(20, t), 'treffer', t);
  for (const t of ['Wie war Porto?', 'und, wie wars in madrid', 'wie war die reise nach porto']) assert.equal(am(20, t), 'verwechselt', t);
  assert.equal(am(20, 'war es porto oder lissabon?'), 'treffer');
  assert.equal(am(20, 'läuft der plattenspieler noch'), 'alt');
  assert.equal(am(3, 'wie war die reise'), 'frueh');
  for (const t of ['Wie geht’s?', 'Wie geht\'s dir?', 'na, was gibts neues emre?', 'Alles klar bei dir?', 'hallo']) assert.equal(am(20, t), 'allgemein', t);
  for (const t of ['wie geht es deinem goldfisch', 'asdf']) assert.equal(am(20, t), 'unklar', t);
  assert.equal(am(20, '  '), 'leer');
});

test('Rückfragen werten: selbst = ganz, verwechselt oder mit Tipp = halb, sonst nie ein Fehler', () => {
  const s0 = spiele(kennt(), tag(0)).s;
  const m = weiter(wiedersehen(emre, index, s0, tag(20)));
  assert.deepEqual([frage(m, 'wie war lissabon').ergebnis.note, frage(m, 'wie war porto').ergebnis.note, frage(m, 'wie war lissabon', { mitTipp: true }).ergebnis.note], ['good', 'partial', 'partial']);
  assert.ok(!frage(m, 'wie war porto').m.jetzt.extra);
  assert.ok(!frage(m, 'wie war lissabon', { mitTipp: true }).m.jetzt.extra);
  for (const t of ['wie gehts', 'quatsch', '']) {
    const r = frage(m, t);
    assert.equal(r.ergebnis.note, null);
    assert.equal(r.m, m); // noch einmal versuchen
    assert.equal(gefragt(index, s0, r.ergebnis, tag(20)).state, s0);
  }
  const r = gefragt(index, s0, frage(m, 'wie war lissabon').ergebnis, tag(20));
  assert.ok(r.state.cards['test-reise-1:wohin'].stage >= 4); // nach 20 Tagen gewusst: großer Sprung
  assert.equal(r.events.streakUp, true);
  assert.deepEqual(lebenVon(unklar(s0, 'emre', 'quatsch', tag(20)), 'emre').unklar, [{ tag: dayKey(tag(20)), text: 'quatsch' }]);
});

test('Tipp-Knopf: drei Vorschläge, genau einer passt', () => {
  const s0 = spiele(kennt(), tag(0)).s;
  const m = wiedersehen(emre, index, s0, tag(20));
  for (let i = 0; i < 20; i++) {
    const t = tipp(m, seeded(i));
    assert.equal(new Set(t.optionen).size, 3);
    assert.deepEqual(t.optionen.filter((o) => verstehe(o, m.themen, 'Emre').art === 'treffer'), [t.richtig]);
  }
  assert.equal(tippFuer([]), null);
});

test('„Was ist das Letzte, das du weißt?“ zählt alles, was du kennst', () => {
  const m = weiter(wiedersehen(emre, index, spiele(kennt(), tag(0)).s, tag(61)));
  assert.equal(naechsterSchritt(m).art, 'letztes');
  assert.equal(letztes(m, 'du wolltest nach lissabon').ergebnis.note, 'good');
  assert.equal(letztes(m, 'du wolltest nach lissabon').ergebnis.merkt, 'test-reise-1:wohin');
  assert.equal(letztes(m, 'keine ahnung').ergebnis.note, null);
});

test('Nur kurz Gehörtes wird auch nur kurz abgefragt', () => {
  const s0 = spiele(kennt(), tag(0)).s;
  const s = spiele(s0, tag(20)).s; // test-reise-2 kurz, test-reise-3 voll
  const kann = (id) => !!knownSince(index, s, index.cards.get(id));
  assert.deepEqual(['test-reise-2:koffer', 'test-reise-2:buch', 'test-reise-3:brand'].map(kann), [true, false, true]);
  const fragen = new Set();
  let t = s;
  for (let d = 21; d < 60; d++) {
    for (const e of buildReviewSession(index, t, tag(d)).entries) { fragen.add(e.cardId); t = commitAnswer(index, t, e, 'good', tag(d)).state; }
  }
  assert.ok(fragen.has('test-reise-3:brand') && fragen.has('test-reise-2:koffer'));
  assert.ok(!fragen.has('test-reise-2:buch'));
  // Später in Ruhe nachgehört: jetzt ist alles bekannt, und „voll“ wird nie wieder „kurz“.
  const station = straengeVon(emre, s, dayKey(tag(20)))[0].stationen[1];
  const voll = gehoert(s, 'emre', [station], 'voll', tag(25));
  assert.equal(knownSince(index, voll, index.cards.get('test-reise-2:buch')), dayKey(tag(25)));
  assert.equal(lebenVon(gehoert(voll, 'emre', [station], 'kurz', tag(30)), 'emre').straenge['test-reise'].gehoert[station.id].wie, 'voll');
});

test('Nichts geht verloren: Wer auch immer wann kommt, hört am Ende alles, in der richtigen Reihenfolge', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = seeded(seed);
    let s = kennt();
    let d = 0;
    const gehoerte = [];
    while (d < 1500) {
      if (besuch(index, s, tag(d))) {
        const r = spiele(s, tag(d), () => { const x = rng(); return x < 0.3 ? 'wie war lissabon' : x < 0.5 ? 'was macht helga' : x < 0.6 ? 'wie gehts' : null; });
        const mehr = r.log.filter((x) => x.station || x.stationen).flatMap((x) => x.stationen || [x.station]);
        for (const st of mehr) assert.ok(st.nr === 0 || st.tag <= dayKey(tag(d)), `${seed}: ${st.id} zu früh`);
        gehoerte.push(...mehr.map((x) => x.id));
        s = r.s;
        assert.equal(besuch(index, s, tag(d)), null); // einmal am Tag reicht
        const laufend = straengeVon(emre, s, dayKey(tag(d))).filter((x) => x.stand === 'laeuft').length;
        assert.ok(laufend <= 2);
      }
      d += 1 + Math.floor(rng() ** 3 * 200);
    }
    assert.equal(new Set(gehoerte).size, gehoerte.length, `${seed}: doppelt erzählt`);
    assert.equal(gehoerte.length, 8, `${seed}: ${gehoerte}`);
  }
});

test('Besuch: nur wen du schon kennst, und niemand zweimal am Tag', () => {
  assert.equal(besuch(index, initialState(), tag(0)), null);
  const s = kennt();
  assert.equal(besuch(index, s, tag(0)).figur, 'emre');
  const s1 = spiele(s, tag(0)).s;
  assert.equal(besuch(index, s1, tag(0)), null);
  assert.equal(besuch(index, s1, tag(1)), null); // noch nichts Neues
  assert.equal(besuch(index, s1, tag(3)).figur, 'emre'); // zweiter Strang darf anfangen
});

test('Nach langer Pause meldet sich zuerst, wen du am besten kennst', () => {
  const zwei = { ...TEST, figur: 'sophie', themen: [], straenge: [{ id: 'sx', titel: 'x', stationen: TEST.straenge[1].stationen.map((x) => ({ ...x, id: `s-${x.id}` })) }] };
  const idx = buildIndex(loadChapters(), loadFacts(), [zwei, TEST]);
  let s = kennt();
  for (const id of idx.byItem.get('q1-flohmarkt-d2').required.slice(0, 1)) s = commitAnswer(idx, s, { cardId: id, mode: 'new' }, 'good', tag(0)).state;
  for (const f of idx.leben.values()) s = gehoert(s, f.figur, [{ ...f.straenge[0].stationen[0], strang: f.straenge[0].id }], 'voll', tag(0));
  const erste = besuch(idx, s, tag(200));
  assert.equal(erste.figur, 'emre');
  s = begruesst(s, wiedersehen(erste, idx, s, tag(200)), tag(200));
  assert.equal(besuch(idx, s, tag(200)), null);
  assert.equal(besuch(idx, s, tag(201)).figur, 'sophie');
});

test('Begrüßungen wechseln sich ab', () => {
  let s = spiele(kennt(), tag(0)).s;
  const a = wiedersehen(emre, index, s, tag(2));
  s = begruesst(s, a, tag(2));
  assert.notEqual(wiedersehen(emre, index, s, tag(4)).gruss.id, a.gruss.id);
});

test('Zeitmaschine: der ganze Stand wird älter, sonst ändert sich nichts', () => {
  const s = spiele(kennt(), tag(0)).s;
  const alt = spaeter(s, 14);
  assert.equal(daysBetween(alt.leben.emre.zuletzt, s.leben.emre.zuletzt), 14);
  assert.equal(daysBetween(alt.progress.lastActiveDay, s.progress.lastActiveDay), 14);
  assert.deepEqual(spaeter(alt, -14), s);
  assert.equal(wiedersehen(emre, index, alt, tag(0)).pause, 'wochen');
  assert.deepEqual(hydrate(JSON.parse(JSON.stringify(alt)), tag(0)).leben, alt.leben);
  for (const p of PAUSEN) assert.equal(wiedersehen(emre, index, spaeter(s, p.ab), tag(0)).pause, p.id);
});
