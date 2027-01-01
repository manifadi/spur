// Reihenfolge der Antworten: bei jedem Auftritt neu, und nie so wie beim letzten Mal.
// Reine Logik; gemerkt wird die letzte Anordnung in src/lib/order.js.

function shuffled(n, rng) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const same = (a, b) => !!b && a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Neue Anordnung als Liste von Positionen (Indizes in der Originalliste).
 *  last     Anordnung vom letzten Mal: kommt nicht noch einmal, und die richtige(n)
 *           Antwort(en) stehen diesmal an anderer Stelle
 *  correct  Indizes der richtigen Antworten
 *  avoid    Anordnung, die nie gezeigt wird (bei Reihenfolge-Fragen die Lösung)
 */
export function freshOrder(n, { last = null, correct = [], avoid = null, rng = Math.random } = {}) {
  const spots = (o) => correct.map((c) => o.indexOf(c)).sort((a, b) => a - b);
  const usable = last?.length === n ? last : null;
  let fallback = null;
  for (let i = 0; i < 60; i++) {
    const o = shuffled(n, rng);
    if (same(o, avoid)) continue;
    if (!usable) return o;
    if (same(o, usable)) continue;
    fallback = fallback || o;
    if (correct.length && correct.length < n && same(spots(o), spots(usable))) continue;
    return o;
  }
  return fallback || shuffled(n, rng);
}
