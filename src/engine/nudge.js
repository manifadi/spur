// Push-Erinnerungen (Web Push): Wann und was der Server schickt. Reine Logik ohne I/O,
// damit sie getestet werden kann. Der Server bekommt vom Handy nur eine kleine
// Zusammenfassung (summary, siehe src/lib/push.js) und entscheidet damit alle 15 Minuten.
//
// Regeln:
// - Höchstens drei Mitteilungen am Tag, mindestens zwei Stunden auseinander.
// - Ruhezeit und Zeitfenster richten sich nach dem eigenen Rhythmus (src/engine/rhythm.js),
//   ohne Daten gilt 8:00–21:30. Die selbst gewählte Zeit gilt immer.
// - Verpasste Fenster werden bis zu drei Stunden nachgeholt, aber nie in die Ruhezeit hinein.
// - Wer heute schon geübt hat, bekommt nichts mehr.
// - Je länger die Pause, desto seltener (nie mit Schuldgefühl oder Countdown).
// - Welche Art Nachricht und welche Tageszeit kommt, lernt der Server aus dem, was wirkt.
import { DEFAULT_FROM, DEFAULT_TO, MIN_GAP } from './rhythm.js';

export const MAX_PER_DAY = 3;
const WINDOW = 180; // Minuten, in denen ein Zeitfenster nach seinem Beginn noch gilt
const LAST_CALL = 45; // die selbst gewählte Zeit darf so lange in die Ruhezeit hineinreichen
const PAUSE = 120; // Mindestabstand zur letzten Mitteilung
const BUCKET = 180; // Tageszeiten für die Auswertung (je 3 Stunden)
const EARLIEST = 6 * 60;
const LATEST = 22 * 60 + 30;

const pad = (n) => String(n).padStart(2, '0');
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };

/** Kalendertag und Minute des Tages in der Zeitzone des Nutzers. */
export function localParts(now, tz) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  } catch {
    return localParts(now, 'Europe/Vienna');
  }
  const g = (t) => parts.find((p) => p.type === t)?.value;
  return { day: `${g('year')}-${g('month')}-${g('day')}`, min: Number(g('hour')) * 60 + Number(g('minute')) };
}

function daysBetween(a, b) {
  const t = (k) => Date.UTC(...k.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  return Math.round((t(b) - t(a)) / 86400000);
}

/** Ruhezeit und Lieblingszeiten für diesen Tag (Wochenende getrennt). */
export function rhythmFor(summary, day) {
  const [y, m, d] = day.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const r = summary?.rhythm?.[wd === 0 || wd === 6 ? 'weekend' : 'week'];
  const ok = (v, lo, hi, or) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or);
  return { from: ok(r?.from, EARLIEST, 12 * 60, DEFAULT_FROM), to: ok(r?.to, 18 * 60, LATEST, DEFAULT_TO), times: Array.isArray(r?.times) ? r.times.filter(Number.isFinite) : [] };
}

const ownSlot = (reminder) => Math.min(Math.max(toMin(reminder || '18:00'), EARLIEST), LATEST);
export const bucketOf = (slot) => Math.floor(slot / BUCKET);

/** Tageszeit, auf die nie reagiert wird: nur noch an jedem vierten Tag versuchen. */
function ignored(slotStats, slot, day) {
  const s = slotStats?.[bucketOf(slot)];
  return !!s && s.sent >= 6 && s.opened / s.sent < 0.05 && daysBetween('2027-01-01', day) % 4 !== 0;
}

/** Zeitfenster des Tages (Minuten): die gewählte Zeit, dann Lieblingszeiten, dann Mittag/Abend/Vormittag. */
export function slotsFor(reminder, rhythm = { from: DEFAULT_FROM, to: DEFAULT_TO, times: [] }, skip = () => false) {
  const out = [ownSlot(reminder)];
  for (const c of [...rhythm.times, 12 * 60 + 30, 20 * 60 + 30, 10 * 60]) {
    if (out.length >= MAX_PER_DAY) break;
    if (c >= rhythm.from && c <= rhythm.to - 15 && !skip(c) && out.every((s) => Math.abs(s - c) >= MIN_GAP)) out.push(c);
  }
  return out.sort((a, b) => a - b);
}

/** Tage seit dem letzten Üben (null, wenn noch nie). */
export function gapDays(summary, today) {
  return summary?.lastActiveDay ? daysBetween(summary.lastActiveDay, today) : null;
}

/**
 * Welche Zeitfenster heute gelten, abhängig von der Pause:
 * bis 2 Tage alle drei, ab 3 Tagen nur die gewählte Zeit, ab 7 Tagen nur jeden dritten Tag,
 * ab 21 Tagen nur einmal pro Woche.
 */
export function activeSlots(summary, today, slotStats = null) {
  const own = [ownSlot(summary?.reminder)];
  const gap = gapDays(summary, today);
  if (gap === null) return own;
  if (gap <= 3) return slotsFor(summary?.reminder, rhythmFor(summary, today), (c) => ignored(slotStats, c, today));
  if (gap < 7) return own;
  if (gap < 21) return gap % 3 === 0 ? own : [];
  return gap % 7 === 0 ? own : [];
}

/** Bis wann (Minute) eine Mitteilung aus diesem Zeitfenster noch ankommen darf. */
export function slotEnd(summary, day, slot) {
  const { to } = rhythmFor(summary, day);
  const quiet = slot === ownSlot(summary?.reminder) ? Math.max(to, slot + LAST_CALL) : to;
  return Math.min(slot + WINDOW, quiet);
}

/**
 * Soll jetzt eine Mitteilung raus? rec: gespeicherter Datensatz { summary, sent: { day, slots, at }, slotStats }.
 * Liefert den Beginn des fälligen Zeitfensters (Minute) oder null. Sind mehrere Fenster offen,
 * zählt nur das jüngste: Verpasstes wird nachgeholt, aber nie doppelt geschickt.
 */
export function dueSlot(rec, now = new Date()) {
  const s = rec?.summary;
  if (!s?.reminder) return null;
  const { day, min } = localParts(now, s.tz);
  if (s.doneTodayDay === day && s.doneToday > 0) return null;
  if (s.lastActiveDay === day) return null;
  const sent = rec.sent?.day === day ? rec.sent : { slots: [] };
  const slots = sent.slots || [];
  if (slots.length >= MAX_PER_DAY) return null;
  if (Number.isFinite(sent.at) && min - sent.at < PAUSE) return null;
  const slot = activeSlots(s, day, rec.slotStats).filter((x) => x <= min).pop();
  if (slot === undefined || slots.includes(slot)) return null;
  return min <= slotEnd(s, day, slot) ? slot : null;
}

/** Nach dem Senden: merken, was wann rausging. */
export function afterSend(rec, msg, slot, now = new Date()) {
  const { day, min } = localParts(now, rec.summary.tz);
  const slots = rec.sent?.day === day ? rec.sent.slots || [] : [];
  const plus = (all, k) => { const x = all?.[k] || { sent: 0, opened: 0 }; return { ...all, [k]: { ...x, sent: x.sent + 1 } }; };
  return { ...rec, lastKind: msg.kind, stats: plus(rec.stats, msg.kind), slotStats: plus(rec.slotStats, bucketOf(slot)),
    sent: { day, slots: [...slots, slot], at: min, kind: msg.kind, slot, hit: false } };
}

/** Die letzte Mitteilung hat gewirkt (angetippt oder kurz danach geübt): einmal gutschreiben. */
export function credit(rec) {
  const last = rec?.sent;
  if (!last?.kind || last.hit) return rec;
  const plus = (all, k) => { const x = all?.[k] || { sent: 1, opened: 0 }; return { ...all, [k]: { ...x, opened: x.opened + 1 } }; };
  return { ...rec, stats: plus(rec.stats, last.kind), slotStats: plus(rec.slotStats, bucketOf(last.slot)), sent: { ...last, hit: true } };
}

/** Kam das Üben kurz nach einer Mitteilung (auch ohne sie anzutippen)? summary: frisch vom Handy. */
export function practisedAfterPush(rec, summary, now = new Date()) {
  if (!rec?.sent?.kind || !summary) return false;
  const { day, min } = localParts(now, summary.tz);
  const was = rec.summary?.doneTodayDay === day && rec.summary.doneToday > 0;
  return !was && summary.doneTodayDay === day && summary.doneToday > 0 && rec.sent.day === day && min - rec.sent.at <= PAUSE;
}

/* ---- Texte ----------------------------------------------------------------------------- */

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length) % arr.length];
const NUM = ['', 'Eine', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn'];

/**
 * Mögliche Nachrichten für diese Zusammenfassung. Jede hat eine Art (kind), damit der
 * Server lernen kann, welche Art geöffnet wird. Personen kommen aus summary.people
 * (die Leute, die du schon kennst, mit Ort und nächstem Wiedersehen). {name} ersetzt erst
 * das Handy, der Server kennt deinen Namen nicht.
 */
export function candidates(summary, today, slot, rnd = Math.random) {
  const people = (summary.people || []).filter((p) => p.name);
  const due = summary.due || 0;
  const gap = gapDays(summary, today);
  const out = [];
  const where = (p) => (p.place ? ` (${p.place})` : '');
  const reunion = people.filter((p) => p.due && p.due <= today);
  if (reunion.length) {
    const p = pick(reunion, rnd);
    out.push({ kind: 'wiedersehen', person: p, title: `Wiedersehen mit ${p.name}`, body: pick([
      `Weißt du noch, was ${p.name} dir erzählt hat? Zwei Minuten reichen.`,
      `${p.name}${where(p)} wartet auf dich. Was war da noch mal?`,
    ], rnd) });
  }
  if (people.length) {
    const p = pick(people, rnd);
    out.push({ kind: 'gefragt', person: p, title: `{name}, ${p.name} hat nach dir gefragt`, body: pick([
      `Schau kurz vorbei${p.place ? `: ${p.place}` : ''}. Zwei Minuten reichen.`,
      '{name}, magst du kurz Hallo sagen?',
      `${p.name} hat Neuigkeiten für dich.`,
    ], rnd) });
  }
  if (due > 0) {
    out.push({ kind: 'faellig', title: 'Kurze Runde mit Miro?', body: `${NUM[due] || due} ${due === 1 ? 'Erinnerung wartet' : 'Erinnerungen warten'}. Zwei Minuten reichen.` });
  }
  if ((summary.streak || 0) >= 2 && slot >= 17 * 60 && gap === 1) {
    out.push({ kind: 'serie', title: `${summary.streak} Tage am Stück`, body: 'Eine kurze Runde heute, und es geht entspannt weiter.' });
  }
  if (gap !== null && gap >= 3) {
    const p = people.length ? pick(people, rnd) : null;
    out.push({ kind: 'pause', person: p, title: 'Lange nicht gesehen', body: p ? `${p.name} hat Neuigkeiten aus dem Viertel.` : 'Im Viertel ist einiges passiert.' });
  }
  out.push({ kind: 'neu', title: 'Im Viertel ist was los', body: 'Ein neues Gespräch wartet auf dich. Zwei Minuten reichen.' });
  return out;
}

/**
 * Wählt eine Nachricht. stats: { [kind]: { sent, opened } } — Arten, die öfter geöffnet
 * werden, kommen öfter (mit etwas Neugier für Arten, die selten liefen). lastKind wird
 * möglichst nicht wiederholt.
 */
export function choose(list, stats = {}, lastKind = null, rnd = Math.random) {
  const pool = list.length > 1 ? list.filter((c) => c.kind !== lastKind) : list;
  const w = pool.map((c) => {
    const s = stats[c.kind] || { sent: 0, opened: 0 };
    return (s.opened + 1) / (s.sent + 2);
  });
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}

/** Auftrag an ein Sprachmodell, die Nachricht in der Stimme der Figur umzuschreiben. */
export function rewritePrompt(msg, summary) {
  const p = msg.person;
  const who = p ? `${p.name}${p.relation ? `, ${p.relation}` : ''}${p.personality ? `, Art: ${p.personality}` : ''}${p.place ? `, Ort: ${p.place}` : ''}` : 'Miro, ein freundliches Maskottchen';
  return [
    'Schreibe eine kurze Push-Mitteilung auf Deutsch für eine Gedächtnistraining-App.',
    `Absender: ${who}. Die Person spricht den Nutzer mit "du" an, warm und natürlich, wie eine Nachricht unter Bekannten.`,
    `Anlass: ${msg.title}. ${msg.body}`,
    summary.streak ? `Der Nutzer übt seit ${summary.streak} Tagen.` : '',
    'Regeln: kein Schuldgefühl, kein Countdown, keine Emojis, nichts erfinden, was einen Termin oder ein echtes Ereignis behauptet.',
    'Antworte nur mit JSON: {"title": "max 40 Zeichen", "body": "max 100 Zeichen"}',
  ].filter(Boolean).join('\n');
}

export function cleanRewrite(text, fallback) {
  try {
    const j = JSON.parse(String(text).replace(/^```(json)?|```$/g, '').trim());
    const title = String(j.title || '').trim();
    const body = String(j.body || '').trim();
    if (title && body && title.length <= 60 && body.length <= 140) return { ...fallback, title, body, ai: true };
  } catch { /* Rückfall */ }
  return fallback;
}

export const _test = { toMin, daysBetween, pad };
