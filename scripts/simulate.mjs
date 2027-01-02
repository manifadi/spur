// npm run simulate: 365 Tage mit verschiedenen Nutzern, prüft die Regeln des Fragensystems.
import { loadChapters, loadFacts, loadLeben } from './load-chapters.mjs';
import { buildIndex } from '../src/engine/content.js';
import { USERS, simulate } from '../src/engine/simulate.js';

const index = buildIndex(loadChapters(), loadFacts(), loadLeben());
let bad = 0;
for (const [name, user] of Object.entries(USERS)) {
  for (const seed of [1, 2, 3]) {
    const { errors, stats } = simulate(index, user, { seed, days: 365 });
    bad += errors.length;
    const avg = (stats.asked / stats.days).toFixed(1);
    console.log(`${errors.length ? 'FEHLER' : 'ok'}  ${name} #${seed}: ${stats.days} Tage, ${stats.asked} Fragen (Ø ${avg}, höchstens ${stats.maxDay}), ${stats.facts.size} verschiedene Merksachen, ${stats.empty} Tage ohne Frage, ${stats.secondTries} zweite Versuche beim Nacherzählen, ${stats.sameInRow}× gleiche Form hintereinander`);
    for (const e of errors.slice(0, 6)) console.log('   ', e);
    if (seed === 1) console.log('    Formen:', Object.entries(stats.forms).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  }
}
if (bad) { console.error(`${bad} Regelverstöße`); process.exit(1); }
