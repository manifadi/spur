import { addDays, dayKey, daysBetween } from './dates.js';
import { applyGrade, isDue, XP } from './srs.js';
import { freshForms, knownForms, markForm, pickForm } from './facts.js';
import { MAX_PER_DAY, arrange, askedToday, knownSince, planToday } from './plan.js';
import { itemTrack, pathChapters, pathLessons, trackSequence } from './content.js';

export const STREAK_MILESTONES = [7, 14, 30, 50, 100, 150, 200, 365];
/** Belohnung für einen Serien-Meilenstein: Federn und ein Ruhetag, der einen verpassten Tag auffängt. */
export const MILESTONE_XP = 50;
export const MAX_REST_DAYS = 3;
const REVIEWS_PER_LESSON = 3;
const CHECKPOINT_SIZE = 6;
const PRACTICE_SIZE = 5;
/** So viele Fragen, wenn ein geschaffter Teil noch einmal gespielt wird. */
const REPLAY_SIZE = 4;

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
    doneToday: 0, doneTodayDay: null, xpToday: 0, asked: { day: null, n: 0 },
    lessonsDone: {}, chaptersDone: {},
    pendingStreakBroken: null, worldStage: 1,
    popups: {}, lastPopupDay: null,
  };
}

export const STATE_VERSION = 2;

export function initialState() {
  return { version: STATE_VERSION, onboarded: false, settings: defaultSettings(), progress: freshProgress(), cards: {}, leben: {} };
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

/** Was heute dran ist (höchstens 8 am Tag, siehe plan.js), dringendste zuerst. */
export function dueCardIds(index, state, now = new Date()) {
  return planToday(index, state, now);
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
  const plan = new Set(dueCardIds(index, state, now));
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
        const due = info.cardIds.some((id) => plan.has(id));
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
// Entry: { cardId, form, mode: 'new'|'review'|'practice'|'replay'|'source', showSource, fromMemory? }
//  form     in welcher Form gefragt wird (facts.js), beim Zusammenstellen der Runde gewählt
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
 * Kommt eine falsch beantwortete Frage am Ende der Runde noch einmal? Ja, wenn es dafür eine
 * andere Form gibt, die 30 Tage nicht dran war; bei neuen Gesprächen immer (sonst wäre der Teil
 * nicht zu schaffen). Nie beim zweiten Versuch selbst und im Kurztest.
 */
export function comesBack(entry, card, rec = null, now = new Date()) {
  if (entry.mode === 'new') return true;
  if (!['review', 'practice', 'replay'].includes(entry.mode)) return false;
  return freshForms(rec, card, dayKey(now)).some((k) => k !== (entry.form || card.forms[0]));
}

/** Wählt für jede Frage der Runde die Form: 30 Tage nicht dieselbe, nie zweimal dieselbe hintereinander. */
function withForms(index, state, entries, now, rng = Math.random) {
  const today = dayKey(now);
  let best = null;
  const only = (e) => {
    const fresh = e && e.mode !== 'source' ? freshForms(state.cards[e.cardId], index.cards.get(e.cardId), today) : [];
    return fresh.length === 1 ? fresh[0] : null;
  };
  // Manche Karten haben nur noch eine frische Form: ein paar Anläufe, bis keine doppelt kommt.
  for (let t = 0; t < 12 && !(best && best.twins === 0); t++) {
    let prev = null;
    let twins = 0;
    const list = entries.map((e, i) => {
      if (e.mode === 'source') return e;
      const form = pickForm(index.cards.get(e.cardId), state.cards[e.cardId], today, { prev, next: only(entries[i + 1]), rng });
      if (form === prev) twins += 1;
      prev = form;
      return { ...e, form };
    });
    if (!best || twins < best.twins) best = { list, twins };
  }
  return best.list;
}

/** Zweiter Versuch am Ende der Runde: dieselbe Merksache in anderer, leichterer Form. */
export function retryEntry(index, state, entry, now = new Date(), rng = Math.random) {
  const card = index.cards.get(entry.cardId);
  const form = pickForm(card, state.cards[entry.cardId], dayKey(now), { avoid: entry.form, easier: true, rng });
  return { cardId: entry.cardId, mode: 'retry', form, showSource: false, ...(entry.feld ? { feld: entry.feld } : {}) };
}

function reviewEntry(state, id, today, planned = false) {
  const r = state.cards[id];
  const review = planned || !r || (r.stage >= 0 && isDue(r, today));
  return { cardId: id, mode: review ? 'review' : 'practice', showSource: false, fromMemory: true };
}

/** Karten, die man schon kennt, am längsten nicht gefragte zuerst; zuerst die mit einer frischen Form. */
function restful(index, state, ids, today) {
  const key = (id) => {
    const r = state.cards[id];
    return (freshForms(r, index.cards.get(id), today).length ? '0' : '1') + (r?.last || '');
  };
  return [...ids].map((id) => [key(id), id]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([, id]) => id);
}

/** Fragen für einen Teil, den man schon kennt: bevorzugt andere als beim letzten Mal. */
function partCards(index, state, part, today, n = REPLAY_SIZE) {
  const pool = part.cardIds.filter((id) => !index.cards.get(id).ex.followUp && !index.cards.get(id).tell);
  const chosen = new Set(restful(index, state, pool, today).slice(0, n));
  return part.cardIds.filter((id) => chosen.has(id));
}

/**
 * Feld-Session für genau einen Teil: erst das Original (Gespräch hören / Text lesen),
 * dann die Pflichtfragen dieses Teils (Wiedersehen und weitere Merksachen kommen Tage später
 * von selbst dazu). Gespielt wird der erste noch offene Teil; wer einen
 * Teil nicht schafft, macht ihn beim nächsten Mal komplett neu (bereits gemeisterte
 * Fragen laufen dann als "practice" mit, ohne die Intervalle zu verschieben).
 * Dazwischen kommen bis zu 3 Fragen aus dem heutigen Plan, nie zwei Themen zu lange am Stück.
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
  const ids = replay ? partCards(index, state, part, today) : part.required;
  const feld = ids.map((id, i) => ({
    cardId: id,
    mode: replay ? 'replay' : isMastered(state.cards[id]) ? 'practice' : 'new',
    showSource: i === 0,
    feld: { n: i + 1, of: ids.length, part: part.n, parts: parts.length },
  }));
  const fresh = feld.filter((e) => e.mode === 'new').length;
  const room = Math.max(0, MAX_PER_DAY - askedToday(state.progress, today) - fresh);
  const due = replay ? [] : dueCardIds(index, state, now).filter((id) => !part.cardIds.includes(id)).slice(0, Math.min(REVIEWS_PER_LESSON, room));
  const reviews = arrange(index, due).map((id) => reviewEntry(state, id, today, true));
  // Zwei Fragen zum Neuen, dann Älteres dazwischen, dann der Rest: „Ich frage später nach“.
  const mixed = [...feld.slice(0, 2), ...reviews.slice(0, 2), ...feld.slice(2), ...reviews.slice(2)];
  return { kind: replay ? 'replay' : 'lesson', lessonId, part: part.n, parts: parts.length, entries: withForms(index, state, mixed, now) };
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
  const ids = mode === 'source' ? part.cardIds.slice(0, 1) : partCards(index, state, part, today);
  const feld = (i) => ({ n: i + 1, of: ids.length, part: part.n, parts: parts.length });
  if (mode === 'source') {
    return { kind: 'source', lessonId, part: part.n, parts: parts.length, entries: [{ cardId: ids[0], mode: 'source', showSource: true, feld: feld(0) }] };
  }
  const entries = ids.map((id, i) => ({ ...reviewEntry(state, id, today), feld: feld(i) }));
  return { kind: 'quiz', lessonId, part: part.n, parts: parts.length, entries: withForms(index, state, entries, now) };
}

/** Für "Nochmal hören/lesen": der Teil, der am längsten nicht mehr dran war. */
export function leastRecentPart(state, parts) {
  const last = (p) => p.cardIds.map((id) => state.cards[id]?.last || '').sort().pop() || '';
  return [...parts].sort((a, b) => (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : a.n - b.n))[0];
}

function cardIdsOfItemIn(info, item) {
  return info.cardIds.filter((id) => id.startsWith(item.id + ':'));
}

/** Was an einem Knoten heute dran ist, gemischt mit ein, zwei Fragen zu anderen Leuten. */
export function buildDueSession(index, state, lessonId, now = new Date()) {
  const info = index.lessons.get(lessonId);
  const today = dayKey(now);
  const due = dueCardIds(index, state, now);
  const own = due.filter((id) => info.cardIds.includes(id));
  const other = due.filter((id) => !info.cardIds.includes(id)).slice(0, 2);
  const entries = arrange(index, [...own, ...other]).map((id) => reviewEntry(state, id, today, true));
  return { kind: 'due', lessonId, entries: withForms(index, state, entries, now) };
}

/** Alles schon Gefragte für freiwilliges Üben, am längsten nicht gefragte zuerst. */
function seenCards(index, state, today, filter = () => true) {
  const ids = Object.entries(state.cards).filter(([id, r]) => index.cards.has(id) && r.stage >= 0 && filter(id)).map(([id]) => id);
  return restful(index, state, ids, today);
}

/** Checkpoint: gemischte Wiederholung aus allem, was bis hier gelernt wurde. */
export function buildCheckpointSession(index, state, lessonId, now = new Date()) {
  const today = dayKey(now);
  // Checkpoint wiederholt nur die eigene Spur, alles bis hierher.
  const order = trackSequence(index, state.settings.track, lessonId);
  const upto = new Set(order.slice(0, order.indexOf(lessonId)));
  const ids = seenCards(index, state, today, (id) => upto.has(index.cards.get(id).lesson.id)).slice(0, CHECKPOINT_SIZE);
  const entries = arrange(index, ids).map((id) => reviewEntry(state, id, today));
  return { kind: 'checkpoint', lessonId, entries: withForms(index, state, entries, now) };
}

/** "Nur Wiederholungen üben": der heutige Plan; ist nichts dran, freiwillig ein paar andere. */
export function buildReviewSession(index, state, now = new Date()) {
  const today = dayKey(now);
  const due = dueCardIds(index, state, now);
  if (!due.length) return { ...buildVoluntarySession(index, state, now), kind: 'reviews' };
  const entries = arrange(index, due).map((id) => reviewEntry(state, id, today, true));
  return { kind: 'reviews', lessonId: null, entries: withForms(index, state, entries, now) };
}

/** "Freiwillige Runde": ein paar bereits gelernte Karten, ohne Zwang. */
export function buildVoluntarySession(index, state, now = new Date()) {
  const today = dayKey(now);
  const ids = seenCards(index, state, today, (id) => !index.cards.get(id).ex.followUp && index.cards.get(id).kind !== 'retell').slice(0, PRACTICE_SIZE);
  const entries = arrange(index, ids).map((id) => ({ ...reviewEntry(state, id, today), mode: 'practice' }));
  return { kind: 'voluntary', lessonId: null, entries: withForms(index, state, entries, now) };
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
  const card = index.cards.get(entry.cardId);
  const form = entry.form || card.forms[0];
  events.prevStage = rec ? rec.stage : -1;

  if (entry.mode === 'retry' || entry.mode === 'popup') {
    // Zweiter Versuch im Feld / Kurztest aus dem Pop-up: nur protokollieren, Intervalle bleiben.
    if (rec) cards = { ...cards, [entry.cardId]: markForm({ ...rec, history: [...(rec.history || []), { at: now.toISOString(), g: grade, m: entry.mode }].slice(-20) }, card, form, today) };
    events.newStage = rec ? rec.stage : null;
  } else if (entry.mode !== 'replay') {
    const reschedule = entry.mode === 'new' || entry.mode === 'review';
    const since = rec || !card.optional ? null : knownSince(index, state, card);
    const next = applyGrade(rec, grade, now, { reschedule, since });
    cards = { ...cards, [entry.cardId]: markForm({ ...next, forms: knownForms(rec, card) }, card, form, today) };
    events.newStage = next.stage;
    if (reschedule) p.asked = { day: today, n: askedToday(p, today) + 1 };
  } else if (rec) {
    cards = { ...cards, [entry.cardId]: markForm(rec, card, form, today) };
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
export function buildPopupSession(index, state, chapterId, rng = Math.random, now = new Date()) {
  const all = popupPool(index, state, chapterId);
  const rested = all.filter((id) => freshForms(state.cards[id], index.cards.get(id), dayKey(now)).length);
  const pool = rested.length >= 3 ? rested : all;
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const entries = arrange(index, pool.slice(0, 3)).map((id, i, a) => ({ cardId: id, mode: 'popup', showSource: false, fromMemory: true, feld: { n: i + 1, of: a.length } }));
  return { kind: 'popup', lessonId: null, chapterId, entries: withForms(index, state, entries, now, rng) };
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
  // Was heute nicht mehr drankam, wartet morgen.
  const t = new Date(now);
  t.setDate(t.getDate() + 1);
  const tomorrow = planToday(index, { ...state }, t).length;
  if (tomorrow) return { day: addDays(today, 1), count: tomorrow, inDays: 1 };
  const days = Object.entries(state.cards).filter(([id, r]) => index.cards.has(id) && r.stage >= 0 && r.due > today).map(([, r]) => r.due).sort();
  if (!days.length) return null;
  const day = days[0];
  return { day, count: days.filter((d) => d === day).length, inDays: daysBetween(today, day) };
}

export function trackOfCard(index, id) {
  return itemTrack(index.cards.get(id).item);
}

export { addDays };
