// Merksachen: Die kleinste Einheit ist etwas, das man sich merkt ("Thomas kam erst um zehn"),
// nicht eine Frage. Jede Merksache ist eine Karte (id "gespräch:merksache", bestehende Fragen
// behalten ihre id und damit ihren Verlauf) und lässt sich in mehreren Formen abfragen.
//
// Angaben in src/content/facts/<kapitel>.json, je Gespräch/Text eine Liste:
//   { id, g: 'kern'|'detail'|'beiwerk',
//     satz: "Thomas kam heute erst {um zehn}.",   die Aussage, Antwort in geschweiften Klammern
//     falsch: ["um neun", …],                     passen grammatisch in dieselbe Lücke (mind. 3)
//     wer?: ["Wer kam erst um zehn?", "Thomas"], werFalsch?: [Namen]
//     ueberholtDurch?: "gespräch:merksache" }     sobald die neue bekannt ist, wird die alte nicht mehr gefragt
//   Neue Merksachen zusätzlich: frage, antworten [[…]] (wie answers), zitat (wörtlich aus dem Text).
//   Bei bestehenden Fragen kommen diese drei aus dem Kapitel; bei Auswahlfragen macht `antworten`
//   auch die Freitext-Formen möglich.
import { dayKey, daysBetween } from './dates.js';
import { gradeListen, normalize } from './answer.js';

export const WEIGHTS = { kern: 3, detail: 2, beiwerk: 1 };
/** Dieselbe Frage in derselben Form frühestens nach so vielen Tagen wieder. */
export const FORM_COOLDOWN = 30;

/** Formen und wie schwer sie sind: 1 wiedererkennen · 2 zuordnen · 3 erinnern · 4 erzählen · 5 anwenden */
export const FORM_LEVEL = {
  tf: 1, choice: 1, first: 1, last: 1,
  odd: 2, cloze: 2, who: 2, order: 2, next: 2,
  recall: 3, write: 3,
  retell: 4, meet: 5,
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function splitSatz(satz) {
  const m = /^([^{}]*)\{([^{}]+)\}([^{}]*)$/.exec(satz || '');
  return m ? { vor: m[1], slot: m[2], nach: m[3] } : null;
}
/** Aussage mit eingesetzter Antwort (am Satzanfang groß). */
export function fill(satz, value) {
  const { vor, nach } = splitSatz(satz);
  return `${vor}${vor.trim() ? value : cap(value)}${nach}`;
}

export function baseForm(ex) {
  if (ex.type === 'sequence_events') return 'order';
  if (ex.followUp) return 'meet';
  if (ex.type === 'detail_match') return 'choice';
  return ex.answers ? 'recall' : 'retell';
}

const KIND = { tf: 'tf', recall: 'recall', write: 'recall', order: 'sequence', retell: 'retell' };
/** Welche Art Übung zu einer Form gehört (tf, match, recall, sequence, retell). */
export function kindOf(card, key) {
  return KIND[card.forms.includes(key) ? key : card.forms[0]] || 'match';
}

/** Alle Formen, in denen eine Karte gefragt werden kann. siblings: andere Karten desselben Gesprächs mit `satz`. */
export function formsOf(card, siblings = []) {
  const { ex, fact } = card;
  const out = [baseForm(ex)];
  const add = (k) => { if (!out.includes(k)) out.push(k); };
  if (ex.type === 'sequence_events') ['first', 'last', 'next'].forEach(add);
  if (fact?.satz) {
    add('tf'); add('choice'); add('cloze');
    if (siblings.length >= 2) add('odd');
    if (fact.wer) add('who');
    if (fact.antworten || ex.answers) { add('recall'); add('write'); }
  }
  return out;
}

/** Genug Formen, damit die 30-Tage-Regel nicht das Wiederholen verhindert? Einzelformen (Wiedersehen, Nacherzählen, Reihenfolge) immer. */
export function isRich(card) {
  return card.forms.length >= 4 || ['meet', 'retell'].includes(card.forms[0]);
}

/** Tag, an dem die Karte zuletzt in dieser Form dran war. */
export function usedOn(rec, card, key) {
  return knownForms(rec, card)[key] || null;
}
export function isFresh(rec, card, key, today) {
  const d = usedOn(rec, card, key);
  return !d || daysBetween(d, today) >= FORM_COOLDOWN;
}
export function freshForms(rec, card, today) {
  return card.forms.filter((k) => isFresh(rec, card, k, today));
}

/** Wie schwer gefragt wird: wer sicher ist, bekommt schwerere Formen; nach einem Fehler leichter. */
export function targetLevel(rec) {
  if (!rec || rec.stage < 0) return 1.5;
  const base = [1.6, 2, 3][rec.stage] ?? 3;
  return rec.history?.at(-1)?.g === 'poor' ? Math.max(1, base - 1) : base;
}

/**
 * Form für den nächsten Auftritt: frisch (30 Tage), nicht dieselbe wie bei der Frage davor,
 * passend schwer. next: einzige Form, die für die Frage danach übrig ist, also hier lieber nicht.
 * Ist keine frisch, die am längsten nicht benutzte.
 */
export function pickForm(card, rec, today, { prev = null, next = null, avoid = null, easier = false, rng = Math.random } = {}) {
  let list = card.forms;
  if (avoid && list.length > 1) list = list.filter((k) => k !== avoid);
  const fresh = list.filter((k) => isFresh(rec, card, k, today));
  const target = Math.max(1, targetLevel(rec) - (easier ? 1 : 0));
  const score = (k) => {
    const last = usedOn(rec, card, k);
    const age = last ? Math.min(daysBetween(last, today), 400) : 400;
    return (k === prev ? 100 : 0) + (k === next ? 50 : 0) + Math.abs(FORM_LEVEL[k] - target) * 10 + (400 - age) * (fresh.length ? 0.01 : 10) + rng() * 14;
  };
  return (fresh.length ? fresh : list).map((k) => [score(k), k]).sort((a, b) => a[0] - b[0])[0][1];
}

/** n zufällige Einträge in zufälliger Reihenfolge. */
export function sample(list, n, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

/** Karte so, wie sie in einer bestimmten Form gezeigt wird: { …card, form, kind, ex, question }. */
export function viewOf(index, card, key, rng = Math.random) {
  const form = card.forms.includes(key) ? key : card.forms[0];
  const { ex, fact } = card;
  const quote = ex.quote || fact?.zitat;
  const prompt = fact?.frage || ex.prompt;
  const as = (kind, e, more = {}) => { const q = { id: ex.id, quote, ...e }; return { ...card, form, kind, ex: q, question: q, ...more }; };
  const match = (p, right, wrong, more) => as('match', { type: 'detail_match', prompt: p, options: [right, ...wrong], correct: [right], ...more });
  const wahr = fact?.satz && fill(fact.satz, splitSatz(fact.satz).slot);

  if (form === 'tf') {
    const correct = rng() < 0.5;
    return as('tf', { prompt, statement: correct ? wahr : fill(fact.satz, sample(fact.falsch, 1, rng)[0]), correct, solution: wahr });
  }
  if (form === 'choice' && fact?.satz && !(ex.correct?.length > 1)) {
    return match(prompt, cap(splitSatz(fact.satz).slot), sample(fact.falsch, 3, rng).map(cap), { ask: ex.ask });
  }
  if (form === 'cloze') {
    return match(fill(fact.satz, '_____'), splitSatz(fact.satz).slot, sample(fact.falsch, 3, rng), { lead: 'Was gehört in die Lücke?', solution: wahr });
  }
  if (form === 'who') {
    const [p, name] = fact.wer;
    return match(p, name, sample((fact.werFalsch || index.people?.get(card.chapter.id) || []).filter((n) => n !== name), 3, rng));
  }
  if (form === 'odd') {
    const others = sample((index.withSatz.get(card.item.id) || []).filter((id) => id !== card.id), 2, rng)
      .map((id) => { const s = index.cards.get(id).fact.satz; return fill(s, splitSatz(s).slot); });
    const lie = fill(fact.satz, sample(fact.falsch, 1, rng)[0]);
    return match('Eine Aussage ist falsch. Welche?', lie, others, { solution: wahr, solutionLabel: 'Richtig wäre:' });
  }
  if (form === 'recall' && !ex.answers) {
    return as('recall', { type: 'recall_text', prompt, answers: fact.antworten, solution: cap(splitSatz(fact.satz).slot) + '.', ask: ex.ask });
  }
  if (form === 'write') {
    return as('recall', { type: 'recall_text', prompt: fill(fact.satz, '_____'), answers: fact.antworten || ex.answers, solution: wahr, lead: 'Ergänze den Satz.' });
  }
  if (form === 'first') return match('Was kam zuerst?', ex.events[0], ex.events.slice(1));
  if (form === 'last') return match('Was kam zuletzt?', ex.events.at(-1), ex.events.slice(0, -1));
  if (form === 'next') {
    const i = Math.floor(rng() * (ex.events.length - 1));
    return match(`Was kam direkt nach „${ex.events[i]}“?`, ex.events[i + 1], ex.events.filter((_, k) => k !== i && k !== i + 1));
  }
  if (form === 'retell' && card.tell) return { ...card, form, item: { ...card.item, topic: card.item.title, keyPoints: card.tell } };
  return { ...card, form };
}

/** Wann welche Form dran war. Alte Spielstände: nur die Grundform, am Tag der letzten Antwort. */
export function knownForms(rec, card) {
  if (!rec) return {};
  return rec.forms || (rec.last && !Number.isNaN(Date.parse(rec.last)) ? { [card.forms[0]]: dayKey(new Date(rec.last)) } : {});
}
/** Verwendung einer Form vermerken. */
export function markForm(rec, card, key, today) {
  return rec && key ? { ...rec, forms: { ...knownForms(rec, card), [key]: today } } : rec;
}

/** Prüft die Merksachen gegen die Kapitel (npm run check:content). */
export function validateFacts(index, facts) {
  const errors = [];
  const text = (it) => normalize(it.type === 'text' ? it.paragraphs.join(' ') : it.text || it.lines.map((l) => l.text).join(' '));
  for (const [itemId, list] of Object.entries(facts)) {
    const info = index.items.get(itemId);
    if (!info) { errors.push(`Merksachen: Gespräch/Text "${itemId}" gibt es nicht`); continue; }
    const body = text(info.item);
    const ids = new Set();
    for (const f of list) {
      const where = `Merksache ${itemId}:${f.id}`;
      const err = (m) => errors.push(`${where}: ${m}`);
      if (ids.has(f.id)) err('doppelte id');
      ids.add(f.id);
      const card = index.cards.get(`${itemId}:${f.id}`);
      if (!WEIGHTS[f.g]) err('Gewicht g fehlt (kern, detail, beiwerk)');
      if (f.ueberholtDurch && !index.cards.has(f.ueberholtDurch)) err(`ueberholtDurch "${f.ueberholtDurch}" gibt es nicht`);
      if (card.extra && !(f.satz && f.frage && f.antworten && f.zitat)) { err('neue Merksache braucht satz, frage, antworten, zitat'); continue; }
      if (!f.satz) continue;
      const p = splitSatz(f.satz);
      if (!p) { err('satz braucht genau eine {Antwort}'); continue; }
      const wrong = f.falsch || [];
      if (wrong.length < 3) err('mindestens 3 falsche Antworten');
      if (new Set([p.slot, ...wrong].map((x) => x.toLowerCase())).size !== wrong.length + 1) err('doppelte Antworten');
      const answers = f.antworten || card.ex.answers;
      if (answers) {
        if (gradeListen(p.slot, answers).grade !== 'good') err(`"${p.slot}" wird nicht als richtig erkannt`);
        for (const w of wrong) if (gradeListen(w, answers).grade === 'good') err(`falsche Antwort "${w}" würde als richtig gelten`);
      }
      if (f.zitat) {
        const bits = f.zitat.replace(/[„“"]/g, '').split('…').map(normalize).filter(Boolean);
        if (!bits.length || bits.some((b) => !body.includes(b))) err(`zitat steht nicht im Text: ${f.zitat}`);
      }
      if (f.wer) {
        const names = (f.werFalsch || index.people.get(info.chapter.id) || []).filter((n) => n !== f.wer[1]);
        if (f.wer.length !== 2 || names.length < 3) err('wer braucht [Frage, Name] und mindestens 3 andere Namen');
      }
    }
  }
  return errors;
}
