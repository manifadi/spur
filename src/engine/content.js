import { fill, formsOf, splitSatz } from './facts.js';

// Content-Schema (erweiterbar: neues Kapitel = neue JSON-Datei in src/content/chapters/).
//
// Chapter  { id, order, title, track: 'listen'|'read'|'mixed', difficulty, lessons: Feld[] }
// Feld     { id, title, items: Item[] }  |  { id, type: 'checkpoint', title }
//          Ein Feld (Knoten im Pfad, "Level") besteht aus 3–4 Teilen. Jeder Teil ist ein
//          Item (ein Abschnitt der Geschichte bzw. ein Text) mit 3–4 Fragen und wird in
//          einer eigenen Session gespielt. Ein Ringsegment am Knoten = ein Teil.
// Item     Dialog { id, type: 'dialog', title, characterId, text | lines[{who,text,tone?}], tone?, popQuiz?, subExercises[], worldRefs }
//          tone: optionale Sprechanweisung ("seufzt, genervt"), für ausdrucksstärkere Vertonung.
//          popQuiz: Zwischenfragen beim ersten Hören. Drei Formen (alle mit `after`):
//            Freitext      { after, prompt, answers[[..]], solution }
//            Stimmt das?   { after, type: 'true_false', statement, correct: true|false, solution }
//            Kacheln       { after, type: 'choice', prompt, options[], correct[], solution }
//                          eine richtige = eine Antwort wählen, mehrere = „Wähle N“
//          "after" ist eine Textstelle, nach der das Audio anhält (bei lines: nach dieser Zeile,
//          beim Monolog: genau dort, die Stelle muss ein Satzende sein). Zählt nicht für Intervalle.
//          Text   { id, type: 'text', title, topic, paragraphs[], keyPoints[], subExercises[] }
// Übung    recall_text     { id, type, prompt, answers[[..]], solution, quote }   Freitext, automatisch geprüft
//          recall_text     { id: 'retell', type }                                 Text frei nacherzählen,
//                                                                                   Selbstbewertung über keyPoints
//          sequence_events { id, type, prompt, events[] (richtige Reihenfolge) }
//          detail_match    { id, type, prompt, options[], correct[], quote }
//          detail_match    { id: 'w1', type, followUp: true, prompt, options[], correct[1], quote }
//                          "Wiedersehen": Du triffst die Figur ein paar Tage später. Worauf sprichst
//                          du sie an? Genau eine Option greift auf, was sie wirklich erzählt hat.
//                          Nur bei Dialogen, immer als letzte Frage eines Teils, und optional:
//                          Für "Teil geschafft" zählt sie nicht mit.
//                          reply { right, wrong, hello? }: was die Figur im Chat antwortet (optional).
//          ask { by, text } an Freitext-/Auswahlfragen (optional): Eine Figur (id aus world.json)
//                          stellt die Frage in ihren eigenen Worten. Ohne ask fragt Miro mit prompt.
//
// Jede Teilübung ist eine eigene Karte (id "item:übung") mit eigenem Spaced-Repetition-Verlauf.

// Dazu kommen die Merksachen aus src/content/facts/*.json (siehe src/engine/facts.js): mehr Fragen
// pro Gespräch und mehrere Formen je Frage. Zusätzliche Merksachen sind optional ("extra"): Sie
// kommen erst bei späteren Wiederholungen dran und zählen nicht für "Teil geschafft".

export const EXERCISE_TYPES = ['recall_text', 'sequence_events', 'detail_match'];

/** UI-Art einer Teilübung: recall (Freitext) · retell (Nacherzählen + Kernpunkte) · sequence · match */
export function exerciseKind(ex) {
  if (ex.type === 'sequence_events') return 'sequence';
  if (ex.type === 'detail_match') return 'match';
  return ex.answers ? 'recall' : 'retell';
}

export function cardIdsOfItem(item) {
  return (item.subExercises || []).map((ex) => `${item.id}:${ex.id}`);
}

export function itemTrack(item) {
  return item.type === 'dialog' ? 'listen' : 'read';
}

export function lessonTrack(lesson, chapter) {
  // Checkpoints gehören zur Spur ihres Kapitels (Zuhören und Lesen laufen getrennt).
  if (lesson.type === 'checkpoint') return chapter?.track === 'read' || chapter?.track === 'listen' ? chapter.track : 'mixed';
  const tracks = new Set((lesson.items || []).map(itemTrack));
  if (tracks.size === 1) return [...tracks][0];
  return chapter?.track === 'mixed' || tracks.size > 1 ? 'mixed' : chapter.track;
}

const TELL_POINTS = 5;

/**
 * leben: Lebensstränge der engen Freunde (src/content/leben/*.json, siehe src/engine/leben.js).
 * Ihre Stationen sind Gespräche wie alle anderen, stehen aber in keinem Kapitel und damit nicht im Pfad.
 */
export function buildIndex(chapters, facts = {}, leben = []) {
  const sorted = [...chapters].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const lessons = new Map();
  const cards = new Map();
  const items = new Map();
  const byItem = new Map(); // Gespräch → { all, required } Karten-IDs
  const withSatz = new Map(); // Gespräch → Karten-IDs mit Aussagesatz
  const people = new Map(); // Kapitel → Namen für „Wer war’s?“
  const addItem = (item, lesson, chapter, own, cardIds = [], requiredIds = []) => {
    items.set(item.id, { item, lesson, chapter });
    const track = itemTrack(item);
    (item.subExercises || []).forEach((ex, qi) => {
      const id = `${item.id}:${ex.id}`;
      const optional = !!ex.followUp;
      const fact = own.find((f) => f.id === ex.id) || null;
      // "question" bleibt als Alias für die Übung (prompt/answers/solution/quote).
      cards.set(id, { id, track, item, ex, question: ex, kind: exerciseKind(ex), qIndex: qi, lesson, chapter, optional, fact });
      cardIds.push(id);
      if (!optional) requiredIds.push(id);
    });
    const fixed = new Set((item.subExercises || []).map((ex) => ex.id));
    const add = (id, card) => { cards.set(id, { id, track, item, question: card.ex, lesson, chapter, optional: true, extra: true, fact: null, ...card }); cardIds.push(id); };
    own.filter((f) => !fixed.has(f.id)).forEach((f, i) => add(`${item.id}:${f.id}`, {
      ex: { id: f.id, type: 'recall_text', prompt: f.frage, answers: f.antworten, solution: fill(f.satz, splitSatz(f.satz).slot), quote: f.zitat },
      kind: 'recall', qIndex: fixed.size + i, fact: f,
    }));
    const ids = cardIds.filter((id) => cards.get(id).item === item);
    const satz = ids.filter((id) => cards.get(id).fact?.satz);
    withSatz.set(item.id, satz);
    // „Erzähl mir“: freies Erzählen auch bei Gesprächen, verglichen mit den wichtigsten Aussagen.
    if (item.type === 'dialog' && satz.length >= 4) {
      const main = satz.map((id) => cards.get(id).fact).filter((f) => f.g !== 'beiwerk').sort((a, b) => (a.g === 'kern' ? 0 : 1) - (b.g === 'kern' ? 0 : 1)).slice(0, TELL_POINTS);
      add(`${item.id}:tell`, { ex: { id: 'tell', type: 'recall_text' }, kind: 'retell', qIndex: 99, tell: main.map((f) => fill(f.satz, splitSatz(f.satz).slot)) });
      ids.push(`${item.id}:tell`);
    }
    for (const id of ids) {
      const c = cards.get(id);
      // Stationen: vielleicht nur kurz gehört, also nie mit anderen Aussagen daraus vergleichen.
      c.forms = formsOf(c, item.station ? [] : satz.filter((x) => x !== id));
      if (c.fact?.wer) (people.get(chapter.id) || people.set(chapter.id, new Set()).get(chapter.id)).add(c.fact.wer[1]);
    }
    byItem.set(item.id, { all: ids, required: ids.filter((id) => !cards.get(id).optional) });
  };
  for (const chapter of sorted) {
    for (const lesson of chapter.lessons) {
      const cardIds = [];
      const requiredIds = [];
      for (const item of lesson.items || []) addItem(item, lesson, chapter, facts[item.id] || [], cardIds, requiredIds);
      // requiredIds: ohne die optionalen "Wiedersehen"-Fragen (zählen nicht für "geschafft").
      lessons.set(lesson.id, { lesson, chapter, cardIds, requiredIds, track: lessonTrack(lesson, chapter) });
    }
  }
  for (const figur of leben) {
    const home = { id: `leben-${figur.figur}`, title: 'Wiedersehen', track: 'listen', lessons: [] };
    for (const strang of figur.straenge) {
      for (const st of strang.stationen) {
        addItem({ id: st.id, type: 'dialog', title: st.titel, characterId: figur.figur, lines: st.zeilen, subExercises: [], worldRefs: {},
          station: { figur: figur.figur, strang: strang.id } }, home, home, st.merksachen);
      }
    }
  }
  for (const [id, set] of people) people.set(id, [...set]);
  return { chapters: sorted, lessons, cards, items, byItem, withSatz, people, leben: new Map(leben.map((f) => [f.figur, f])) };
}

/**
 * Kapitelreihenfolge für die gewählte Spur. Bei "Beides" werden Zuhören- und
 * Lesen-Kapitel abwechselnd verzahnt (Interleaving), gemischte Kapitel folgen
 * an ihrer Position in der Reihenfolge.
 */
export function pathChapters(index, track) {
  const listen = index.chapters.filter((c) => c.track === 'listen');
  const read = index.chapters.filter((c) => c.track === 'read');
  const mixed = index.chapters.filter((c) => c.track === 'mixed');
  if (track === 'listen') return listen;
  if (track === 'read') return read;
  const out = [];
  for (let i = 0; i < Math.max(listen.length, read.length); i++) {
    if (listen[i]) out.push(listen[i]);
    if (read[i]) out.push(read[i]);
  }
  return [...out, ...mixed];
}

export function pathLessons(index, track) {
  return pathChapters(index, track).flatMap((c) => c.lessons.map((l) => l.id));
}

/**
 * Freischalt-Reihenfolge einer Spur. Zuhören und Lesen haben jeweils eine eigene
 * Reihenfolge und einen eigenen "aktuellen" Knoten; sie blockieren sich nie gegenseitig.
 */
export function trackSequence(index, trackPref, lessonId) {
  const t = index.lessons.get(lessonId).track;
  return pathLessons(index, trackPref).filter((id) => index.lessons.get(id).track === t);
}

/** Geschätzte Lesedauer in Sekunden: aufmerksames Lesen zum Behalten, ca. 100 Wörter pro Minute, auf 10 s gerundet. */
export function readSeconds(item) {
  const words = item.paragraphs.join(' ').split(/\s+/).length;
  return Math.max(10, Math.round((words / 100) * 60 / 10) * 10);
}

export function dialogPlainText(item) {
  if (item.lines) return item.lines.map((l) => `${l.who}: ${l.text}`).join(' ');
  return item.text;
}

/**
 * Vorlese-Abschnitte eines Dialogs: [{ text, who, quiz? }]. Bei Zwischenfragen wird ein
 * Monolog an der Stelle geteilt; `quiz` am Abschnitt heißt "danach Frage Nr. quiz stellen".
 * Wird von der Vertonung (scripts/audio.mjs) und der Gerätestimme gleich genutzt.
 */
/** Prüft die Form einer Zwischenfrage; null, wenn alles passt. */
export function popQuizError(q) {
  if (!q.after || !q.solution) return 'after/solution fehlt';
  if (q.type === 'true_false') return typeof q.correct === 'boolean' && q.statement ? null : 'statement oder correct (true/false) fehlt';
  if (q.type === 'choice') {
    if (!q.prompt || !(q.options?.length >= 2) || !q.correct?.length) return 'prompt/options/correct fehlt';
    if (new Set(q.options).size !== q.options.length) return 'doppelte options';
    if (q.correct.some((c) => !q.options.includes(c))) return 'correct steht nicht in options';
    if (q.correct.length >= q.options.length) return 'mindestens eine Option muss falsch sein';
    return null;
  }
  if (q.type) return `unbekannter type "${q.type}"`;
  return q.prompt && q.answers?.length ? null : 'prompt/answers fehlt';
}

export function audioParts(item) {
  const quiz = item.popQuiz || [];
  if (item.lines) {
    const parts = item.lines.map((l) => ({ text: l.text, who: l.who }));
    quiz.forEach((q, qi) => { const i = item.lines.findIndex((l) => l.text.includes(q.after)); if (i >= 0) parts[i].quiz = qi; });
    return parts;
  }
  const parts = [];
  let rest = item.text;
  quiz.forEach((q, qi) => {
    const at = rest.indexOf(q.after);
    if (at < 0) return;
    const end = at + q.after.length;
    parts.push({ text: rest.slice(0, end).trim(), who: null, quiz: qi });
    rest = rest.slice(end);
  });
  if (rest.trim()) parts.push({ text: rest.trim(), who: null });
  return parts;
}

/** Prüft Inhalte auf Schemafehler (npm run check:content). */
export function validateChapters(chapters) {
  const errors = [];
  const ids = new Set();
  const seen = (id, where) => { if (ids.has(id)) errors.push(`Doppelte id "${id}" (${where})`); ids.add(id); };
  for (const c of chapters) {
    if (!c.id || !c.title || !['listen', 'read', 'mixed'].includes(c.track)) errors.push(`Kapitel ${c.id}: id/title/track fehlt`);
    seen(c.id, 'Kapitel');
    if (!Array.isArray(c.lessons) || !c.lessons.length) errors.push(`Kapitel ${c.id}: keine Lektionen`);
    for (const l of c.lessons || []) {
      seen(l.id, `Lektion in ${c.id}`);
      if (l.type === 'checkpoint') continue;
      if (!l.items?.length) errors.push(`Lektion ${l.id}: keine Items`);
      for (const it of l.items || []) {
        seen(it.id, `Item in ${l.id}`);
        if (it.type === 'dialog') {
          if (!it.text && !it.lines?.length) errors.push(`Dialog ${it.id}: text oder lines fehlt`);
          for (const [qi, q] of (it.popQuiz || []).entries()) {
            const where = `Zwischenfrage ${it.id}#${qi + 1}`;
            const shapeError = popQuizError(q);
            if (shapeError) errors.push(`${where}: ${shapeError}`);
            else if (!audioParts(it).some((p) => p.quiz === qi)) errors.push(`${where}: Textstelle "${q.after}" nicht gefunden`);
            else if (!it.lines && !/[.!?…]["“]?$/.test(q.after)) errors.push(`${where}: "${q.after}" endet nicht am Satzende`);
          }
        } else if (it.type === 'text') {
          if (!it.paragraphs?.length || !it.topic) errors.push(`Text ${it.id}: paragraphs/topic fehlt`);
        }
        if (it.type === 'dialog' || it.type === 'text') {
          if (!it.subExercises?.length) errors.push(`Item ${it.id}: keine subExercises`);
          for (const ex of it.subExercises || []) {
            const where = `Übung ${it.id}:${ex.id}`;
            if (!EXERCISE_TYPES.includes(ex.type)) errors.push(`${where}: unbekannter type "${ex.type}"`);
            const kind = exerciseKind(ex);
            if (kind === 'recall' && (!ex.prompt || !ex.solution)) errors.push(`${where}: prompt/solution fehlt`);
            if (kind === 'retell' && !it.keyPoints?.length) errors.push(`${where}: Nacherzählen braucht keyPoints am Text`);
            if (kind === 'sequence' && (!ex.prompt || !(ex.events?.length >= 3 && ex.events.length <= 4))) errors.push(`${where}: sequence_events braucht prompt und 3–4 events`);
            if (kind === 'match' && (!ex.prompt || !ex.options?.length || !ex.correct?.length || ex.correct.some((c) => !ex.options.includes(c)))) errors.push(`${where}: detail_match braucht options und correct ⊆ options`);
            if (ex.ask && (typeof ex.ask.by !== 'string' || !ex.ask.text)) errors.push(`${where}: ask braucht by und text`);
            if (ex.reply && (!ex.followUp || !ex.reply.right || !ex.reply.wrong)) errors.push(`${where}: reply nur bei Wiedersehen, mit right und wrong`);
            if (ex.followUp) {
              if (it.type !== 'dialog' || kind !== 'match') errors.push(`${where}: Wiedersehen-Frage nur als detail_match bei Dialogen`);
              else if (ex.correct.length !== 1 || ex.options.length < 3 || !ex.quote) errors.push(`${where}: Wiedersehen-Frage braucht genau eine richtige Option, mind. 3 Optionen und ein quote`);
              if (ex !== it.subExercises[it.subExercises.length - 1]) errors.push(`${where}: Wiedersehen-Frage muss die letzte Frage sein`);
            }
          }
        } else errors.push(`Item ${it.id}: unbekannter type "${it.type}"`);
      }
      const parts = (l.items || []).length;
      if (parts < 3 || parts > 4) errors.push(`Feld ${l.id}: ${parts} Teile (erlaubt 3–4)`);
      for (const it of l.items || []) {
        // Die optionale Wiedersehen-Frage kommt zu den 3–4 Fragen dazu.
        const n = (it.subExercises || []).filter((ex) => !ex.followUp).length;
        if (n < 3 || n > 4) errors.push(`Teil ${it.id}: ${n} Fragen (erlaubt 3–4, ohne Wiedersehen)`);
      }
    }
  }
  return errors;
}
