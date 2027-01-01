import { addDays, dayKey, daysBetween } from './dates.js';
import { applyGrade, isDue, XP } from './srs.js';
import { itemTrack, pathChapters, pathLessons, trackSequence } from './content.js';

export const STREAK_MILESTONES = [7, 14, 30, 50, 100, 150, 200, 365];
/** Belohnung für einen Serien-Meilenstein: Federn und ein Ruhetag, der einen verpassten Tag auffängt. */
export const MILESTONE_XP = 50;
export const MAX_REST_DAYS = 3;
const REVIEWS_PER_LESSON = 3;
const CHECKPOINT_SIZE = 6;
const PRACTICE_SIZE = 5;
/** Nachträglich hinzugekommene Wiedersehen-Fragen in geschafften Teilen: so viele pro Tag fällig. */
const SEED_PER_DAY = 2;
/** Eine Wiederholungsrunde bleibt kurz (ganze Geschichten, etwa so viele Fragen). Der Rest kommt in der nächsten Runde. */
const ROUND_SIZE = 10;

/** Ganze Gruppen (Geschichten) aufnehmen, bis die Runde voll ist; die erste immer. */
function takeGroups(groups, max) {
  const out = [];
  let n = 0;
  for (const g of groups) {
    if (out.length && n + g.length > max) break;
    out.push(g);
    n += g.length;
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* Zustand                                                                   */
/* ------------------------------------------------------------------------ */

export function defaultSettings() {
  return { track: 'both', frequency: 'daily', reminder: null, tts: true, sounds: true, theme: 'light', dailyGoal: 3, viertel: false, name: '' };
}

export function freshProgress() {
  return {
    xp: 0, streak: 0, longestStreak: 0, lastActiveDay: null, practicedDays: [],
    restDays: 0, restedDays: [],
    doneToday: 0, doneTodayDay: null, xpToday: 0,
    lessonsDone: {}, chaptersDone: {},
    pendingStreakBroken: null, worldStage: 1,
    popups: {}, lastPopupDay: null,
  };
}

export const STATE_VERSION = 2;

export function initialState() {
  return { version: STATE_VERSION, onboarded: false, settings: defaultSettings(), progress: freshProgress(), cards: {} };
}

/**
 * Karten-IDs umbenennen, wenn sich der Content umbaut (z. B. Lesetext → "text:retell",
 * geteilte Gespräche). Verlauf und Intervalle wandern mit — nichts geht verloren.
 */
export function migrateCards(cards, renames = {}) {
  let changed = false;
  const out = {};
  for (const [id, rec] of Object.entries(cards)) {
    const to = renames[id];
    if (to && !cards[to]) { out[to] = rec; changed = true; } else out[id] = rec;
  }
  return changed ? out : cards;
}

/**
 * Nachträglich hinzugekommene optionale Fragen (Wiedersehen) in schon geschafften Teilen.
 * Solche Teile sollen nicht wieder aufgehen und samt Original neu gespielt werden. Die neuen
 * Fragen kommen stattdessen als fällige Wiederholungen dazu – wie ein Wiedersehen ein paar
 * Tage später –, verteilt auf die nächsten Tage (älteste Geschichten zuerst).
 */
export function seedOptionalCards(index, state, now = new Date()) {
  const today = dayKey(now);
  const todo = [];
  for (const lessonId of index.lessons.keys()) {
    for (const part of lessonParts(index, lessonId)) {
      const open = part.cardIds.filter((id) => index.cards.get(id).optional && !state.cards[id]);
      if (!open.length || !part.required.length || !isPartDone(state, part)) continue;
      const first = part.required.map((id) => state.cards[id]?.first).filter(Boolean).sort()[0] || now.toISOString();
      for (const id of open) todo.push({ id, first });
    }
  }
  if (!todo.length) return state;
  todo.sort((a, b) => (a.first < b.first ? -1 : a.first > b.first ? 1 : 0));
  const cards = { ...state.cards };
  todo.forEach(({ id, first }, i) => {
    cards[id] = { stage: 0, due: addDays(today, Math.floor(i / SEED_PER_DAY)), first, last: null, reps: 0, lapses: 0, history: [] };
  });
  return { ...state, cards };
}

/** Normalisiert geladenen Zustand und holt Zeitabhängiges nach (Tageswechsel, Streak-Lücke). */
export function hydrate(saved, now = new Date(), renames = {}) {
  const base = initialState();
  const s = saved && saved.version >= 1 ? {
    ...base, ...saved,
    version: STATE_VERSION,
    settings: { ...base.settings, ...saved.settings },
    progress: { ...base.progress, ...saved.progress },
    cards: migrateCards(saved.cards || {}, renames),
  } : base;
  // Herzen gibt es seit 2027 nicht mehr: alte Felder aus dem Spielstand entfernen.
  for (const k of ['hearts', 'heartsRefillAt', 'infiniteUntil', 'infiniteSeenDay']) delete s.progress[k];
  return tick(s, now);
}

/** Letzter Tag, bis zu dem die Serie gedeckt ist: geübt oder durch einen Ruhetag aufgefangen. */
function coveredUntil(p) {
  const rested = (p.restedDays || []).at(-1);
  return rested && rested > (p.lastActiveDay || '') ? rested : p.lastActiveDay;
}

/** Verpasste Tage mit Ruhetagen auffangen, wenn sie dafür ganz reichen (sonst bleiben sie liegen). */
function spendRestDays(p, today) {
  const last = coveredUntil(p);
  if (!(p.streak > 0) || !last) return p;
  const missed = daysBetween(last, today) - 1;
  if (missed < 1 || missed > (p.restDays || 0)) return p;
  const days = Array.from({ length: missed }, (_, i) => addDays(last, i + 1));
  return { ...p, restDays: p.restDays - missed, restedDays: [...(p.restedDays || []), ...days].slice(-21) };
}

/** Zeitabhängige Updates: Tageszähler zurücksetzen, Ruhetage einsetzen, Streak-Lücke erkennen. */
export function tick(state, now = new Date()) {
  const today = dayKey(now);
  let p = spendRestDays(state.progress, today);
  if (p.doneTodayDay !== today && (p.doneToday || p.xpToday)) p = { ...p, doneToday: 0, xpToday: 0, doneTodayDay: today };
  if (p.streak > 0 && p.lastActiveDay && daysBetween(coveredUntil(p), today) > 1) {
    p = { ...p, pendingStreakBroken: { was: p.streak, longest: p.longestStreak }, streak: 0 };
  }
  return p === state.progress ? state : { ...state, progress: p };
}

export function doneTodayCount(p, now = new Date()) {
  return p.doneTodayDay === dayKey(now) ? p.doneToday : 0;
}

/** Heute gesammelte Federn (zählt am selben Tag wie doneToday). */
export function xpTodayCount(p, now = new Date()) {
  return p.doneTodayDay === dayKey(now) ? p.xpToday || 0 : 0;
}

/** Wie viele Karten im Gedächtnis sind, und wie viele schon im Langzeitgedächtnis (ab 16 Tagen Abstand). */
export function memoryStats(index, state) {
  let known = 0;
  let longTerm = 0;
  for (const [id, r] of Object.entries(state.cards)) {
    if (!index.cards.has(id) || r.stage < 0 || !isMastered(r)) continue;
    known++;
    if (r.stage >= 4) longTerm++;
  }
  return { known, longTerm };
}

/* ------------------------------------------------------------------------ */
/* Pfad                                                                      */
/* ------------------------------------------------------------------------ */

export function dueCardIds(index, state, now = new Date()) {
  const today = dayKey(now);
  return Object.entries(state.cards)
    .filter(([id, r]) => index.cards.has(id) && r.stage >= 0 && isDue(r, today))
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : a[1].stage - b[1].stage))
    .map(([id]) => id);
}

export function daysSinceFirstSeen(state, cardIds, now = new Date()) {
  const firsts = cardIds.map((id) => state.cards[id]?.first).filter(Boolean).sort();
  if (!firsts.length) return 0;
  return daysBetween(dayKey(new Date(firsts[0])), dayKey(now));
}

/** Eine Teilübung gilt als gemeistert, sobald sie einmal (teilweise) richtig beantwortet wurde. */
export function isMastered(rec) {
  return !!rec && (rec.history || []).some((h) => h.g !== 'poor');
}

/** Ein Feld ist erst abgeschlossen, wenn ALLE seine Teilübungen gemeistert sind (ohne die optionalen Wiedersehen-Fragen). */
export function isLessonComplete(index, state, lessonId) {
  if (state.progress.lessonsDone[lessonId]) return true;
  const l = index.lessons.get(lessonId);
  if (!l || l.lesson.type === 'checkpoint') return false;
  return l.requiredIds.every((id) => isMastered(state.cards[id]));
}

/**
 * Teile eines Feldes: Jedes Item (ein Gesprächsabschnitt oder Text) ist ein Teil mit
 * eigenen 3–4 Fragen. Ein Teil wird in einer eigenen Session gespielt.
 */
export function lessonParts(index, lessonId) {
  const l = index.lessons.get(lessonId);
  if (!l || l.lesson.type === 'checkpoint') return [];
  return (l.lesson.items || []).map((item, i) => {
    const cardIds = cardIdsOfItemIn(l, item);
    return { n: i + 1, item, cardIds, required: cardIds.filter((id) => !index.cards.get(id).optional) };
  });
}

/** Ein Teil ist geschafft, wenn alle seine Fragen gemeistert sind (die Wiedersehen-Frage zählt nicht mit). */
export function isPartDone(state, part) {
  return (part.required || part.cardIds).every((id) => isMastered(state.cards[id]));
}

export function nextOpenPart(index, state, lessonId) {
  return lessonParts(index, lessonId).find((p) => !isPartDone(state, p)) || null;
}

/** Segmente für den Ring am Knoten: ein Segment pro Teil, gefüllt = Teil geschafft. */
export function lessonSegments(index, state, lessonId) {
  const l = index.lessons.get(lessonId);
  if (!l || l.lesson.type === 'checkpoint') return { total: 1, done: state.progress.lessonsDone[lessonId] ? 1 : 0 };
  const parts = lessonParts(index, lessonId);
  return { total: parts.length, done: parts.filter((p) => isPartDone(state, p)).length };
}

/**
 * Knoten des Pfads mit Zustand: done / due / current / locked.
 * Freigeschaltet ist immer genau die erste noch nicht erledigte Lektion.
 */
export function buildPath(index, state, now = new Date()) {
  const today = dayKey(now);
  const chapters = pathChapters(index, state.settings.track);
  // Je Spur ein eigener aktueller Knoten: Zuhören und Lesen schalten unabhängig frei.
  const currentFound = {};
  let n = 0;
  return chapters.map((chapter, ci) => {
    let firstLockedLabelled = false;
    const nodes = chapter.lessons.map((lesson) => {
      const info = index.lessons.get(lesson.id);
      const done = isLessonComplete(index, state, lesson.id);
      let status;
      if (done) {
        const due = info.cardIds.some((id) => { const r = state.cards[id]; return r && r.stage >= 0 && isDue(r, today); });
        status = due ? 'due' : 'done';
      } else if (!currentFound[info.track]) { status = 'current'; currentFound[info.track] = true; } else status = 'locked';
      let label = lesson.title;
      if (status === 'due') label = 'Wiederholen';
      if (status === 'locked') { label = firstLockedLabelled ? null : 'Bald'; firstLockedLabelled = true; }
      return { id: lesson.id, n: n++, lesson, chapter, track: info.track, status, label, cardIds: info.cardIds, requiredIds: info.requiredIds, segments: lessonSegments(index, state, lesson.id) };
    });
    const complete = nodes.every((x) => x.status === 'done' || x.status === 'due');
    return { chapter, number: ci + 1, nodes, complete };
  });
}

export function currentLessonIds(index, state) {
  const out = {};
  for (const id of pathLessons(index, state.settings.track)) {
    const t = index.lessons.get(id).track;
    if (!out[t] && !isLessonComplete(index, state, id)) out[t] = id;
  }
  return out;
}

export function hasAnyProgress(state) {
  return Object.keys(state.cards).length > 0;
}

/* ------------------------------------------------------------------------ */
/* Sessions                                                                  */
/* ------------------------------------------------------------------------ */
// Entry: { cardId, mode: 'new'|'review'|'practice'|'replay'|'source', showSource, fromMemory? }
//  new      neue Karte, zählt fürs Scheduling
//  review   fällige Wiederholung — nie mit Originaltext
//  retry    falsch beantwortete Frage, am Ende der Runde noch einmal (nur protokolliert)
//  practice freiwillig, nicht fällig — ohne Originaltext, verschiebt nichts
//  replay   "Nochmal hören/lesen" einer erledigten Lektion, mit Original
//  source   "Nur hören/lesen": nur das Original, keine Fragen
// fromMemory: Fragen zu einer früher gehörten Geschichte (nicht gerade eben gehört). Davor
//  kommt ein Zwischenscreen ("Prüfen wir, was du noch … weißt"), und die passende Stelle
//  lässt sich nochmal anhören. Wer das tut und richtig liegt, bekommt "richtig mit Hilfe"
//  (zählt wie teilweise).

/**
 * Kommt eine falsch beantwortete Frage am Ende der Runde noch einmal? Ja, außer beim zweiten
 * Versuch selbst und im Kurztest. Lange Nacherzählungen nur, wenn der Text neu ist.
 */
export function comesBack(entry, card) {
  if (!['new', 'review', 'practice', 'replay'].includes(entry.mode)) return false;
  return card.kind !== 'retell' || entry.mode === 'new';
}

/** Verzahnt zwei Listen abwechselnd (Interleaving der Spuren). */
export function interleave(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== undefined) out.push(a[i]);
    if (b[i] !== undefined) out.push(b[i]);
  }
  return out;
}

/**
 * Fragen derselben Geschichte (desselben Teils) hintereinander: in der Reihenfolge, in der
 * die Teile zuerst vorkommen, innerhalb eines Teils in Fragenreihenfolge. So kommt der
 * Zwischenscreen "Prüfen wir, was du noch … weißt" einmal pro Geschichte, nicht vor jeder Frage.
 * @returns {string[][]} Gruppen von Karten-IDs
 */
export function groupByItem(index, ids) {
  const groups = new Map();
  for (const id of ids) {
    const key = index.cards.get(id).item.id;
    (groups.get(key) || groups.set(key, []).get(key)).push(id);
  }
  return [...groups.values()].map((g) => g.sort((a, b) => index.cards.get(a).qIndex - index.cards.get(b).qIndex));
}

/** Zuhören und Lesen im Wechsel, aber immer ganze Geschichten am Stück. */
function byTrack(index, ids) {
  const listen = ids.filter((id) => index.cards.get(id).track === 'listen');
  const read = ids.filter((id) => index.cards.get(id).track === 'read');
  return interleave(groupByItem(index, listen), groupByItem(index, read)).flat();
}

function reviewEntry(state, id, today) {
  const r = state.cards[id];
  return { cardId: id, mode: r && r.stage >= 0 && isDue(r, today) ? 'review' : 'practice', showSource: false, fromMemory: true };
}

/**
 * Feld-Session für genau einen Teil: erst das Original (Gespräch hören / Text lesen),
 * dann alle Fragen dieses Teils. Gespielt wird der erste noch offene Teil; wer einen
 * Teil nicht schafft, macht ihn beim nächsten Mal komplett neu (bereits gemeisterte
 * Fragen laufen dann als "practice" mit, ohne die Intervalle zu verschieben).
 * Danach folgen bis zu 3 fällige Wiederholungen (bevorzugt aus der anderen Spur).
 * Jede Feld-Übung trägt { feld: { n, of, part, parts } } für "Teil 2 von 4 · Frage 1 von 3".
 */
export function buildLessonSession(index, state, lessonId, now = new Date(), mode = 'new', partN = null) {
  const info = index.lessons.get(lessonId);
  const today = dayKey(now);
  const parts = lessonParts(index, lessonId);
  const replay = mode === 'replay';
  const part = (partN && parts.find((p) => p.n === partN))
    || (replay ? leastRecentPart(state, parts) : nextOpenPart(index, state, lessonId))
    || parts[0];
  const feld = part.cardIds.map((id, i) => ({
    cardId: id,
    mode: replay ? 'replay' : isMastered(state.cards[id]) ? 'practice' : 'new',
    showSource: i === 0,
    feld: { n: i + 1, of: part.cardIds.length, part: part.n, parts: parts.length },
  }));
  const otherTrack = info.track === 'listen' ? 'read' : 'listen';
  const due = replay ? [] : dueCardIds(index, state, now).filter((id) => !info.cardIds.includes(id));
  const picked = [...due.filter((id) => index.cards.get(id).track === otherTrack), ...due.filter((id) => index.cards.get(id).track !== otherTrack)]
    .slice(0, REVIEWS_PER_LESSON);
  const reviews = groupByItem(index, picked).flat().map((id) => reviewEntry(state, id, today));
  return { kind: replay ? 'replay' : 'lesson', lessonId, part: part.n, parts: parts.length, entries: [...feld, ...reviews] };
}

/**
 * Ein Teil einer erledigten Lektion, frei gewählt:
 *  full   Original + alle Fragen (wie "Nochmal hören/lesen", Intervalle bleiben)
 *  quiz   nur die Fragen, aus dem Gedächtnis (fällige zählen als Wiederholung, sonst Übung)
 *  source nur das Original, ohne Fragen
 */
export function buildPartSession(index, state, lessonId, partN, mode, now = new Date()) {
  if (mode === 'full') return buildLessonSession(index, state, lessonId, now, 'replay', partN);
  const today = dayKey(now);
  const parts = lessonParts(index, lessonId);
  const part = parts.find((p) => p.n === partN) || parts[0];
  const feld = (i) => ({ n: i + 1, of: part.cardIds.length, part: part.n, parts: parts.length });
  if (mode === 'source') {
    return { kind: 'source', lessonId, part: part.n, parts: parts.length, entries: [{ cardId: part.cardIds[0], mode: 'source', showSource: true, feld: feld(0) }] };
  }
  const entries = part.cardIds.map((id, i) => ({ ...reviewEntry(state, id, today), feld: feld(i) }));
  return { kind: 'quiz', lessonId, part: part.n, parts: parts.length, entries };
}

/** Für "Nochmal hören/lesen": der Teil, der am längsten nicht mehr dran war. */
export function leastRecentPart(state, parts) {
  const last = (p) => p.cardIds.map((id) => state.cards[id]?.last || '').sort().pop() || '';
  return [...parts].sort((a, b) => (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : a.n - b.n))[0];
}

function cardIdsOfItemIn(info, item) {
  return info.cardIds.filter((id) => id.startsWith(item.id + ':'));
}

/** Fällige Wiederholung eines Knotens, gemischt mit ein, zwei fälligen Karten der anderen Spur. */
export function buildDueSession(index, state, lessonId, now = new Date()) {
  const info = index.lessons.get(lessonId);
  const today = dayKey(now);
  const due = dueCardIds(index, state, now);
  const own = due.filter((id) => info.cardIds.includes(id));
  // Ein, zwei fällige Karten der anderen Spur, als ganze Geschichte zwischen die eigenen Teile.
  const other = groupByItem(index, due.filter((id) => !info.cardIds.includes(id) && index.cards.get(id).track !== info.track).slice(0, 2));
  const ownGroups = takeGroups(groupByItem(index, own), ROUND_SIZE - other.flat().length);
  const entries = [...ownGroups.slice(0, 1), ...interleave(other, ownGroups.slice(1))].flat().map((id) => reviewEntry(state, id, today));
  return { kind: 'due', lessonId, entries };
}

function seenCards(index, state, filter = () => true) {
  return Object.entries(state.cards)
    .filter(([id, r]) => index.cards.has(id) && r.stage >= 0 && filter(id))
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : a[1].stage - b[1].stage))
    .map(([id]) => id);
}

/** Checkpoint: gemischte Wiederholung aus allem, was bis hier gelernt wurde. */
export function buildCheckpointSession(index, state, lessonId, now = new Date()) {
  const today = dayKey(now);
  // Checkpoint wiederholt nur die eigene Spur, alles bis hierher.
  const order = trackSequence(index, state.settings.track, lessonId);
  const upto = new Set(order.slice(0, order.indexOf(lessonId)));
  const ids = seenCards(index, state, (id) => upto.has(index.cards.get(id).lesson.id)).slice(0, CHECKPOINT_SIZE * 2);
  const entries = byTrack(index, ids).slice(0, CHECKPOINT_SIZE).map((id) => reviewEntry(state, id, today));
  return { kind: 'checkpoint', lessonId, entries };
}

/** "Nur Wiederholungen üben": alle fälligen Karten; ist nichts fällig, freiwillig die nächsten. */
export function buildReviewSession(index, state, now = new Date()) {
  const today = dayKey(now);
  let ids = dueCardIds(index, state, now);
  if (!ids.length) ids = seenCards(index, state).slice(0, PRACTICE_SIZE);
  const listen = groupByItem(index, ids.filter((id) => index.cards.get(id).track === 'listen'));
  const read = groupByItem(index, ids.filter((id) => index.cards.get(id).track === 'read'));
  const entries = takeGroups(interleave(listen, read), ROUND_SIZE + 2).flat().map((id) => reviewEntry(state, id, today));
  return { kind: 'reviews', lessonId: null, entries };
}

/** "Freiwillige Runde": ein paar bereits gelernte Karten, ohne Zwang. */
export function buildVoluntarySession(index, state, now = new Date()) {
  const today = dayKey(now);
  const ids = byTrack(index, seenCards(index, state).slice(0, PRACTICE_SIZE * 2)).slice(0, PRACTICE_SIZE);
  return { kind: 'voluntary', lessonId: null, entries: ids.map((id) => reviewEntry(state, id, today)) };
}

/* ------------------------------------------------------------------------ */
/* Bewertung übernehmen                                                      */
/* ------------------------------------------------------------------------ */

/**
 * Übernimmt das Ergebnis einer Karte. Gibt den neuen Zustand und die Ereignisse
 * zurück (Streak erhöht, Meilenstein, Lektion/Kapitel fertig).
 */
export function commitAnswer(index, state, entry, grade, now = new Date()) {
  const today = dayKey(now);
  const events = { xp: XP[grade], streakUp: false, milestone: null, lessonDone: null, chapterDone: null, prevStage: null, newStage: null, goalReached: false };
  let cards = state.cards;
  let p = { ...state.progress };
  const rec = cards[entry.cardId];
  events.prevStage = rec ? rec.stage : -1;

  if (entry.mode === 'retry' || entry.mode === 'popup') {
    // Zweiter Versuch im Feld / Kurztest aus dem Pop-up: nur protokollieren, Intervalle bleiben.
    if (rec) cards = { ...cards, [entry.cardId]: { ...rec, history: [...(rec.history || []), { at: now.toISOString(), g: grade, m: entry.mode }].slice(-20) } };
    events.newStage = rec ? rec.stage : null;
  } else if (entry.mode !== 'replay') {
    const reschedule = entry.mode === 'new' || entry.mode === 'review';
    const next = applyGrade(rec, grade, now, { reschedule });
    cards = { ...cards, [entry.cardId]: next };
    events.newStage = next.stage;
  }

  // Pop-up-Kurztest: kleine Bonus-Federn, sonst keinerlei Einfluss (kein Streak, kein Tagesziel).
  if (entry.mode === 'popup') {
    events.xp = XP[grade];
    const xpToday = (p.doneTodayDay === today ? p.xpToday || 0 : 0) + XP[grade];
    return { state: { ...state, cards, progress: { ...p, xp: p.xp + XP[grade], xpToday, doneToday: p.doneTodayDay === today ? p.doneToday : 0, doneTodayDay: today } }, events };
  }

  // Federn, Tagesziel, Streak (einmal pro Kalendertag mit mindestens einer Karte)
  p.xp += XP[grade];
  const before = p.doneTodayDay === today ? p.doneToday : 0;
  p.xpToday = (p.doneTodayDay === today ? p.xpToday || 0 : 0) + XP[grade];
  p.doneToday = before + 1;
  p.doneTodayDay = today;
  if (before < state.settings.dailyGoal && p.doneToday >= state.settings.dailyGoal) events.goalReached = true;
  if (p.lastActiveDay !== today) {
    p = spendRestDays(p, today); // App über Mitternacht offen: tick() lief evtl. noch nicht
    const gap = p.lastActiveDay ? daysBetween(coveredUntil(p), today) : null;
    p.streak = gap === 1 ? p.streak + 1 : 1;
    p.lastActiveDay = today;
    p.longestStreak = Math.max(p.longestStreak, p.streak);
    p.practicedDays = [...(p.practicedDays || []), today].slice(-21);
    p.pendingStreakBroken = null;
    events.streakUp = true;
    if (STREAK_MILESTONES.includes(p.streak)) {
      events.milestone = p.streak;
      p.restDays = Math.min(MAX_REST_DAYS, (p.restDays || 0) + 1);
      p.xp += MILESTONE_XP;
      p.xpToday += MILESTONE_XP;
    }
  }

  let next = { ...state, cards, progress: p };

  // Lektion & Kapitel abschließen
  const card = index.cards.get(entry.cardId);
  if (entry.mode === 'new' || entry.mode === 'retry') {
    const lid = card.lesson.id;
    if (!next.progress.lessonsDone[lid] && isLessonComplete(index, next, lid)) {
      next = markLessonDone(index, next, lid, now, events);
    }
  }
  return { state: next, events };
}

export function markLessonDone(index, state, lessonId, now, events = {}, rng = Math.random) {
  const p = { ...state.progress, lessonsDone: { ...state.progress.lessonsDone, [lessonId]: now.toISOString() } };
  events.lessonDone = lessonId;
  const chapter = index.lessons.get(lessonId).chapter;
  if (chapter.lessons.every((l) => p.lessonsDone[l.id]) && !p.chaptersDone[chapter.id]) {
    p.chaptersDone = { ...p.chaptersDone, [chapter.id]: now.toISOString() };
    events.chapterDone = chapter.id;
    p.popups = schedulePopup(p.popups || {}, chapter.id, now, rng);
  }
  return { ...state, progress: p };
}

/* ------------------------------------------------------------------------ */
/* Zufällige Erinnerungs-Pop-ups (unabhängig vom Pfad-Scheduling)            */
/* ------------------------------------------------------------------------ */

export const POPUP_CHANCE = 0.6;
const DAY_MS = 86400000;

/** Zufälliger Zeitpunkt 3–5 Tage nach `from` (echte Streuung, auch über die Tageszeit). */
export function popupDelay(from, rng = Math.random) {
  return new Date(from.getTime() + (3 + rng() * 2) * DAY_MS).toISOString();
}

/** Bei Abschluss: mit ~60 % Wahrscheinlichkeit wird die Geschichte/Feld-Gruppe pop-up-fähig. */
export function schedulePopup(popups, chapterId, now, rng = Math.random) {
  if (popups[chapterId] || rng() >= POPUP_CHANCE) return popups;
  return { ...popups, [chapterId]: { dueAt: popupDelay(now, rng) } };
}

/**
 * Beim Öffnen des Pfads: höchstens ein Pop-up pro Tag. Sind mehrere fällig, wird eines
 * zufällig gewählt, die anderen wandern erneut 3–5 Tage in die Zukunft.
 * @returns {{ state, chapterId: string|null }}
 */
export function pickPopup(index, state, now = new Date(), rng = Math.random) {
  const p = state.progress;
  const today = dayKey(now);
  if (p.lastPopupDay === today) return { state, chapterId: null };
  const due = Object.entries(p.popups || {}).filter(([id, v]) => new Date(v.dueAt) <= now && hasPopupPool(index, state, id)).map(([id]) => id);
  if (!due.length) return { state, chapterId: null };
  const chapterId = due[Math.floor(rng() * due.length)];
  const popups = { ...p.popups };
  delete popups[chapterId];
  for (const id of due) if (id !== chapterId) popups[id] = { dueAt: popupDelay(now, rng) };
  return { state: { ...state, progress: { ...p, popups, lastPopupDay: today } }, chapterId };
}

function popupPool(index, state, chapterId) {
  const ch = index.chapters.find((c) => c.id === chapterId);
  if (!ch) return [];
  return ch.lessons.flatMap((l) => index.lessons.get(l.id)?.cardIds || []).filter((id) => state.cards[id]);
}

function hasPopupPool(index, state, chapterId) {
  return popupPool(index, state, chapterId).length > 0;
}

/** Kurzer Test: 3 zufällige Übungen aus dem gesamten Fragenpool der Geschichte. */
export function buildPopupSession(index, state, chapterId, rng = Math.random) {
  const pool = popupPool(index, state, chapterId);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const entries = groupByItem(index, pool.slice(0, 3)).flat().map((id, i, a) => ({ cardId: id, mode: 'popup', showSource: false, fromMemory: true, feld: { n: i + 1, of: a.length } }));
  return { kind: 'popup', lessonId: null, chapterId, entries };
}

/** Nächste Lektion nach `lessonId` im Pfad (für die "… ist freigeschaltet"-Meldung). */
export function nextLessonAfter(index, state, lessonId) {
  const order = trackSequence(index, state.settings.track, lessonId);
  const i = order.indexOf(lessonId);
  return i >= 0 && i + 1 < order.length ? index.lessons.get(order[i + 1]) : null;
}

export function nextChapterAfter(index, state, chapterId) {
  const chs = pathChapters(index, state.settings.track);
  const i = chs.findIndex((c) => c.id === chapterId);
  return i >= 0 ? chs[i + 1] || null : null;
}

export function chapterNumber(index, state, chapterId) {
  return pathChapters(index, state.settings.track).findIndex((c) => c.id === chapterId) + 1;
}

/** Ab wann welche Karten wieder fällig sind (für "Die nächsten Karten werden morgen fällig"). */
export function nextDueDay(index, state, now = new Date()) {
  const today = dayKey(now);
  const days = Object.entries(state.cards).filter(([id, r]) => index.cards.has(id) && r.stage >= 0 && r.due > today).map(([, r]) => r.due).sort();
  if (!days.length) return null;
  const day = days[0];
  return { day, count: days.filter((d) => d === day).length, inDays: daysBetween(today, day) };
}

export function trackOfCard(index, id) {
  return itemTrack(index.cards.get(id).item);
}

export { addDays };
