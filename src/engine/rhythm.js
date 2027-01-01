// Dein Tagesrhythmus aus den letzten sechs Wochen: wann du meist übst und ab wann bzw. bis wann
// dich eine Mitteilung nicht stört. Wird nur am Handy berechnet; der Push-Server bekommt das
// Ergebnis (ein paar Uhrzeiten), nie den Verlauf. Zeiten sind Minuten seit Mitternacht.
import { dayKey, weekdayMon } from './dates.js';

export const DEFAULT_FROM = 8 * 60;
export const DEFAULT_TO = 21 * 60 + 30;
const LOOK_BACK = 42 * 86400000;
const STEP = 30;
export const MIN_GAP = 150; // zwischen zwei Mitteilungen

const median = (list) => { const a = [...list].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const round = (v) => Math.round(v / 15) * 15;

/** days: je Übungstag die Minuten, zu denen geantwortet wurde. */
function windowOf(days) {
  const first = days.map((d) => Math.min(...d));
  const last = days.map((d) => Math.max(...d));
  // Ruhezeit: Standard 8:00–21:30. Sie ändert sich nur, wenn es mehrere Tage belegen.
  let from = DEFAULT_FROM;
  let to = DEFAULT_TO;
  const early = first.filter((m) => m < DEFAULT_FROM && m >= 5 * 60);
  const late = last.filter((m) => m > DEFAULT_TO);
  if (early.length >= 3) from = clamp(round(median(early)), 6 * 60, DEFAULT_FROM);
  else if (days.length >= 10 && first.filter((m) => m < 10 * 60).length <= days.length * 0.1) from = 9 * 60 + 30;
  if (late.length >= 3) to = clamp(round(median(late)), DEFAULT_TO, 22 * 60 + 30);
  // Lieblingszeiten: halbe Stunden, in denen du an den meisten Tagen übst, mit Abstand zueinander.
  const count = new Map();
  for (const d of days) for (const s of new Set(d.map((m) => Math.floor(m / STEP) * STEP))) count.set(s, (count.get(s) || 0) + 1);
  const score = (s) => (count.get(s) || 0) + 0.5 * ((count.get(s - STEP) || 0) + (count.get(s + STEP) || 0));
  const times = [];
  for (const s of [...count.keys()].filter((k) => k >= from && k <= to).sort((a, b) => score(b) - score(a) || a - b)) {
    if (times.length >= 3 || score(s) < Math.max(3, days.length * 0.2)) break;
    if (times.every((t) => Math.abs(t - s) >= MIN_GAP)) times.push(s);
  }
  return { from, to, times };
}

/**
 * @returns {{ week, weekend } | null} je { from, to, times }; null, solange es weniger als
 * fünf Übungstage gibt. Wochenende erst eigenständig, wenn es dafür vier Tage gibt.
 */
export function rhythmOf(cards, now = new Date()) {
  const days = new Map();
  for (const rec of Object.values(cards || {})) {
    for (const h of rec.history || []) {
      const d = new Date(h.at);
      const age = now - d;
      if (!(age >= 0 && age <= LOOK_BACK)) continue;
      const key = dayKey(d);
      (days.get(key) || days.set(key, []).get(key)).push(d.getHours() * 60 + d.getMinutes());
    }
  }
  if (days.size < 5) return null;
  const pick = (test) => [...days].filter(([k]) => test(weekdayMon(k))).map(([, v]) => v);
  const all = windowOf([...days.values()]);
  const week = pick((w) => w < 5);
  const weekend = pick((w) => w >= 5);
  return { week: week.length >= 5 ? windowOf(week) : all, weekend: weekend.length >= 4 ? windowOf(weekend) : all };
}
