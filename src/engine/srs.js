import { addDays, dayKey, daysBetween } from './dates.js';

/**
 * Spaced Repetition nach der Ebbinghausschen Vergessenskurve: gestufte
 * Intervalle in Tagen. "Gut erinnert" → eine Stufe weiter, "kaum etwas" → zwei
 * Stufen zurück, "teilweise" → Stufe bleibt (gleicher Abstand noch einmal).
 * Die echte Pause zählt: Wer etwas nach 180 Tagen noch weiß, springt direkt auf 240.
 * Neue Karten haben Stufe -1 und sind sofort fällig.
 */
export const INTERVALS = [1, 2, 4, 8, 16, 30, 60, 120, 240];
export const MAX_STAGE = INTERVALS.length - 1;
export const NEW_STAGE = -1;

export const GRADES = { good: 'good', partial: 'partial', poor: 'poor' };

/** Federn: Teilnahme wird nie mit 0 belohnt. */
export const XP = { good: 10, partial: 5, poor: 2 };

/** elapsed: Tage seit der letzten Begegnung mit der Karte (echte Pause). */
export function nextStage(stage, grade, elapsed = 0) {
  if (grade === 'good') {
    const beyond = INTERVALS.findIndex((d) => d > elapsed);
    return Math.min(Math.max(stage + 1, beyond < 0 ? MAX_STAGE : beyond), MAX_STAGE);
  }
  if (grade === 'partial') return Math.max(stage, 0);
  return Math.max(stage - 2, 0);
}

export function isNew(record) {
  return !record || record.stage === NEW_STAGE;
}

export function isDue(record, today = dayKey()) {
  if (!record) return false;
  if (record.stage === NEW_STAGE) return true;
  return record.due <= today;
}

/**
 * Wendet eine Bewertung an. `reschedule: false` protokolliert nur (freiwilliges
 * Üben einer noch nicht fälligen Karte) — außer bei "kaum etwas": dass etwas
 * vergessen wurde, ist eine echte Information und setzt die Karte zurück.
 * since: wann das Gespräch gehört wurde (für Merksachen, die noch nie gefragt wurden).
 */
export function applyGrade(record, grade, now = new Date(), { reschedule = true, since = null } = {}) {
  const today = dayKey(now);
  const at = now.toISOString();
  const prev = record || { stage: NEW_STAGE, due: today, first: null, last: null, reps: 0, lapses: 0, history: [] };
  const history = [...(prev.history || []), { at, g: grade }].slice(-20);
  const base = {
    ...prev,
    first: prev.first || at,
    last: at,
    reps: prev.reps + 1,
    lapses: prev.lapses + (grade === 'poor' && prev.stage >= 0 ? 1 : 0),
    history,
  };
  if (!reschedule && grade !== 'poor') return base;
  const seen = prev.last || prev.first || since;
  const seenDay = seen && !Number.isNaN(Date.parse(seen)) ? dayKey(new Date(seen)) : today;
  const stage = nextStage(prev.stage, grade, Math.max(0, daysBetween(seenDay, today)));
  return { ...base, stage, due: addDays(today, INTERVALS[stage]) };
}
