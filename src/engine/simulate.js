// Simulator: spielt SPUR viele Tage lang durch und prüft die Regeln aus docs/MASTERPLAN.md 4.2/4.3.
// Läuft in `npm test` (kurz) und `npm run simulate` (365 Tage, mehrere Nutzertypen).
import { addDays, dayKey, daysBetween } from './dates.js';
import { FORM_COOLDOWN } from './facts.js';
import { MAX_PER_DAY, isSuperseded } from './plan.js';
import {
  initialState, commitAnswer, comesBack, retryEntry, buildPath, buildLessonSession, buildReviewSession, dueCardIds, tick,
} from './game.js';

/** Zufall mit festem Startwert, damit ein Fund wiederholbar ist. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const USERS = {
  täglich: { plays: () => true, knows: 0.85 },
  lückenhaft: { plays: (d, rng) => rng() < 0.45, knows: 0.75 },
  'halbes Jahr weg': { plays: (d) => d < 60 || d > 240, knows: 0.8 },
  vergesslich: { plays: (d, rng) => rng() < 0.9, knows: 0.45 },
  'nur am Wochenende': { plays: (d) => d % 7 > 4, knows: 0.8 },
};

/** Spielt `days` Tage. Gibt Regelverstöße und Kennzahlen zurück. */
export function simulate(index, user, { days = 365, seed = 1, start = '2027-01-04', newParts = 1, state = null } = {}) {
  const rng = seeded(seed);
  const real = Math.random;
  Math.random = rng; // Auswahl der Formen läuft über Math.random
  const errors = [];
  const shown = new Map(); // `karte form` → Tag
  const stats = { asked: 0, facts: new Set(), forms: {}, maxDay: 0, days: 0, secondTries: 0, sameInRow: 0, empty: 0, perDay: [] };
  let s = state || { ...initialState(), onboarded: true };
  try {
    for (let d = 0; d < days; d++) {
      if (!user.plays(d, rng)) continue;
      const day = addDays(start, d);
      const now = new Date(`${day}T18:00:00`);
      s = tick(s, now);
      stats.days += 1;
      let today = 0;
      const due = dueCardIds(index, s, now).length;
      if (due > MAX_PER_DAY) errors.push(`${day}: ${due} Fragen geplant`);

      const play = (session) => {
        const list = [...session.entries];
        let prevForm = null;
        let run = [];
        const neu = new Set();
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          const card = index.cards.get(e.cardId);
          const where = `${day} ${session.kind} ${e.cardId} (${e.form}, ${e.mode})`;
          const key = `${e.cardId} ${e.form}`;
          const before = shown.get(key);
          if (before && daysBetween(before, day) < FORM_COOLDOWN) {
            // Einzige Ausnahme: Nacherzählen eines neuen Textes, zweiter Versuch in derselben Runde.
            if (neu.has(e.cardId) && before === day) stats.secondTries += 1;
            else errors.push(`${where}: gleiche Form schon am ${before}`);
          }
          if (e.mode === 'new') neu.add(e.cardId); // neue Gespräche: zweiter Versuch ist nötig, um den Teil zu schaffen
          shown.set(key, day);
          if (isSuperseded(index, s, card) && e.mode === 'review') errors.push(`${where}: überholt`);
          if (e.form === prevForm && card.forms.length > 1 && e.mode !== 'retry') stats.sameInRow += 1;
          prevForm = e.form;
          const who = card.item.characterId || card.item.id;
          run = run[0] === who ? [...run, who] : [who];
          const rest = list.slice(i).some((x) => x.mode === 'review' && (index.cards.get(x.cardId).item.characterId || index.cards.get(x.cardId).item.id) !== who);
          if (session.kind === 'reviews' && run.length > 2 && rest && e.mode === 'review') errors.push(`${where}: dritte Frage am Stück zu ${who}`);
          const r = rng();
          const grade = r < user.knows ? 'good' : r < user.knows + (1 - user.knows) * 0.3 ? 'partial' : 'poor';
          const rec = s.cards[e.cardId];
          const last = rec?.last;
          const pause = last ? daysBetween(dayKey(new Date(last)), day) : 0;
          s = commitAnswer(index, s, e, e.mode === 'retry' ? 'good' : grade, now).state;
          if (grade === 'good' && e.mode === 'review' && pause && daysBetween(day, s.cards[e.cardId].due) <= Math.min(pause, 239)) errors.push(`${where}: nach ${pause} Tagen gewusst, aber Abstand nicht gewachsen`);
          if (e.mode === 'new' || e.mode === 'review') { today += 1; stats.asked += 1; stats.facts.add(e.cardId); }
          stats.forms[e.form] = (stats.forms[e.form] || 0) + 1;
          if (grade === 'poor' && comesBack(e, card, rec, now)) list.push(retryEntry(index, s, e, now));
        }
      };

      for (let n = 0; n < newParts; n++) {
        const open = buildPath(index, s, now).flatMap((g) => g.nodes).find((x) => x.status === 'current' && x.lesson.type !== 'checkpoint')
          || buildPath(index, s, now).flatMap((g) => g.nodes).find((x) => x.lesson.type !== 'checkpoint' && !s.progress.lessonsDone[x.id]);
        if (open && rng() < 0.6) play(buildLessonSession(index, s, open.id, now));
      }
      if (dueCardIds(index, s, now).length) play(buildReviewSession(index, s, now));
      if (!today) stats.empty += 1;
      if (today > MAX_PER_DAY) errors.push(`${day}: ${today} Fragen an einem Tag`);
      stats.maxDay = Math.max(stats.maxDay, today);
      stats.perDay.push(today);
    }
  } finally { Math.random = real; }
  return { errors, stats, state: s };
}
