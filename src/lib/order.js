// Gemischte Antworten in den Übungen: steht während eines Versuchs fest, ist beim nächsten
// Auftritt aber anders. Die letzte Anordnung je Frage liegt in localStorage (nur Komfort:
// geht sie verloren, wird einfach neu gemischt).
import { useEffect, useState } from 'react';
import { freshOrder } from '../engine/shuffle.js';

const KEY = 'spur-order';

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}

/** list in neuer Reihenfolge. correct: richtige Einträge; avoidSolution: nie in Originalreihenfolge. */
export function useFreshOrder(id, list, { correct = [], avoidSolution = false } = {}) {
  const [order] = useState(() => freshOrder(list.length, {
    last: readAll()[id] || null,
    correct: correct.map((c) => list.indexOf(c)).filter((i) => i >= 0),
    avoid: avoidSolution ? list.map((_, i) => i) : null,
  }));
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [id]: order })); } catch { /* egal */ }
  }, [id, order]);
  return order.map((i) => list[i]);
}
