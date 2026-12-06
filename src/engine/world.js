// Gemeinsame Welt: Figuren mit Persönlichkeits-Archetyp und Stimmprofil.
// Die Welt verbindet Zuhören und Lesen nur inhaltlich — aufs Scheduling hat sie
// keinen Einfluss.

import { daysBetween } from './dates.js';

export function buildWorld(world) {
  const byId = new Map(world.characters.map((c) => [c.id, c]));
  const byName = new Map(world.characters.map((c) => [c.name, c]));
  const locations = new Map((world.locations || []).map((l) => [l.id, l]));
  // Orte auf der Karte („Miros Viertel“) sind die Orte mit Bewohnern (`people`).
  // Die übrigen Orte werden in Gesprächen nur erwähnt (worldRefs).
  const places = (world.locations || []).filter((l) => l.people?.length);
  const homeOf = new Map(places.flatMap((p) => p.people.map((id) => [id, p])));
  return { ...world, byId, byName, locations, places, homeOf };
}

export const MOODS = ['neutral', 'spricht', 'freut', 'neugierig', 'enttaeuscht'];

/** Pfad zum Porträt einer Figur (relativ zu public/assets), null ohne Bild. Fehlt die Mimik: neutral. */
export function portraitOf(character, mood = 'neutral') {
  const have = character?.portrait;
  if (!have?.length) return null;
  const m = have.includes(mood) ? mood : have.includes('neutral') ? 'neutral' : have[0];
  return `people/${character.id}/${character.id}-${m}.webp`;
}

/**
 * Wo ein Gespräch spielt: am Ort der Hauptfigur (characterId). Liefert Ort, Szene (falls
 * Bilder da sind) und die Sprecher in Reihenfolge; null, wenn die Figur keinen Ort hat.
 */
export function sceneOf(world, item) {
  const place = world.homeOf.get(item.characterId);
  if (!place) return null;
  return { place, scene: place.scene || null, cast: speakersOf(world, item) };
}

/** Alle Dateien, die ein Ort und seine Bewohner brauchen (für den Content-Check). */
export function assetsOf(world, place) {
  const files = place.scene ? [place.scene.back, place.scene.front] : [];
  for (const id of place.people) {
    const c = world.byId.get(id);
    for (const m of c?.portrait || []) files.push(portraitOf(c, m));
  }
  return files;
}

/** pitch/rate als Faktoren (1 = normal) für eine Figur, aus ihrem Archetyp. */
export function voiceOf(world, character) {
  const a = world.archetypes[character?.personality] || world.archetypes['sachlich-neutral'];
  const vp = character?.voiceProfile || {};
  return {
    gender: vp.gender || null,
    pitch: vp.pitch ?? a.pitch,
    rate: vp.rate ?? a.rate,
    voiceNameHints: vp.voiceNameHints || [],
    edgeVoice: vp.edgeVoice || null,
  };
}

/**
 * Faktoren → edge-tts-Parameter. Rate 1.2 → "+20%". Pitch kennt edge-tts nur in Hz;
 * 50 Hz pro Faktor-Einheit hält die Stimmen natürlich (1.35 → +18 Hz, 0.85 → −8 Hz).
 */
export function edgeParams(v) {
  const r = Math.round((v.rate - 1) * 100);
  const p = Math.round((v.pitch - 1) * 50);
  return { rate: `${r >= 0 ? '+' : ''}${r}%`, pitch: `${p >= 0 ? '+' : ''}${p}Hz` };
}

/** Sprecher eines Dialogs in Reihenfolge des ersten Auftretens (Figur-Objekte). */
export function speakersOf(world, item) {
  if (!item.lines) {
    const c = world.byId.get(item.characterId);
    return c ? [c] : [];
  }
  const seen = new Map();
  for (const l of item.lines) if (!seen.has(l.who)) seen.set(l.who, world.byName.get(l.who) || { id: l.who, name: l.who });
  return [...seen.values()];
}

export function initials(name) {
  const parts = name.replace(/^(Frau|Herr|Oma|Opa|Tante|Onkel|Meister|Azubi)\s+/, '').split(/\s+/);
  return parts.map((p) => p[0]).join('').slice(0, 2).toUpperCase();
}

/** Ort eines Levels: der Ort der Hauptfigur seines ersten Gesprächs (Lese-Level: null). */
export function placeOfLesson(world, lesson) {
  const item = (lesson.items || []).find((it) => it.characterId);
  return item ? world.homeOf.get(item.characterId) || null : null;
}

const NEXT_ORDER = { due: 0, current: 1, done: 2, locked: 3 };

/**
 * Die Orte mit ihren Leveln aus dem Pfad (buildPath-Knoten) und dem Level, das ein Tippen
 * startet: erst Fälliges, dann das aktuelle, dann ein erledigtes zum Nochmal-Hören.
 */
export function placesWithNodes(world, nodes, { perPlace = false } = {}) {
  return world.places.map((place) => {
    let own = nodes.filter((n) => placeOfLesson(world, n.lesson)?.id === place.id);
    // perPlace (Viertel): Jeder Ort schaltet seine Gespräche selbst der Reihe nach frei,
    // unabhängig davon, wo das Kapitel im Pfad steht. Das erste offene wird „aktuell“.
    if (perPlace && !own.some((n) => n.status === 'current')) {
      const first = [...own].sort((a, b) => a.n - b.n).find((n) => n.status === 'locked');
      if (first) own = own.map((n) => (n === first ? { ...n, status: 'current' } : n));
    }
    const next = [...own].sort((a, b) => NEXT_ORDER[a.status] - NEXT_ORDER[b.status] || a.n - b.n)[0] || null;
    const done = own.filter((n) => n.status === 'done' || n.status === 'due').length;
    return { place, nodes: own, next: next && next.status !== 'locked' ? next : null, done, total: own.length };
  });
}

/**
 * Wen du als Nächstes wiedertriffst (Abschluss-Screen „Bis morgen, Emre“): die erste Figur
 * mit Porträt unter den Gesprächen der Runde, und wann ihr Gespräch wieder fällig ist.
 * items: die Gespräche der Runde in Reihenfolge · dueOf(item): früheste Fälligkeit
 * ('YYYY-MM-DD') oder null · today: 'YYYY-MM-DD'
 */
export function reunionOf(world, items, dueOf, today) {
  for (const item of items) {
    const c = world.byId.get(item.characterId);
    if (!c?.portrait?.length) continue;
    const due = dueOf(item);
    if (!due) continue;
    return { characterId: c.id, name: c.name, place: world.homeOf.get(c.id)?.name || null, due, days: Math.max(1, daysBetween(today, due)) };
  }
  return null;
}

/* ---- Die Welt wächst in Stufen (Plan 2.4) --------------------------------------------
   Jeder Ort der Karte hat eine Stufe (world.json, "stage"): 1 Haus → 2 Block → 3 Viertel →
   4 Stadt. Eine Stufe ist offen, wenn die vorige „voll“ ist: An jedem ihrer Orte sind
   mindestens PER_PLACE Level geschafft (oder alle, wenn der Ort weniger hat). Innerhalb einer
   offenen Stufe kommt der nächste Ort dazu, sobald die Orte davor voll sind (Reihenfolge wie
   in world.json). Ein Ort, an dem schon etwas geschafft ist, bleibt immer offen. */

export const STAGES = [
  { n: 1, name: 'Haus' },
  { n: 2, name: 'Block' },
  { n: 3, name: 'Viertel' },
  { n: 4, name: 'Stadt' },
];
export const PER_PLACE = 2;

const stageOfPlace = (place) => place.stage || 3;
const placeFull = (e) => e.done >= Math.min(e.total, PER_PLACE);

/**
 * entries: Ergebnis von placesWithNodes. Liefert { stage, entries }: stage ist die höchste
 * offene Stufe; entries sind dieselben Einträge, gesperrte Orte mit next = null und
 * lock = { reason: 'stage', stage } (Stufe noch zu) oder { reason: 'soon', left } (noch
 * `left` Level in dieser Stufe, dann kommt der Ort dazu).
 */
export function worldStages(entries) {
  const stages = [...new Set(entries.map((e) => stageOfPlace(e.place)))].sort((a, b) => a - b);
  let open = stages[0] ?? 1;
  for (const s of stages) {
    if (s > open) break;
    const inStage = entries.filter((e) => stageOfPlace(e.place) === s);
    if (inStage.every(placeFull)) {
      const later = stages.find((x) => x > s);
      if (later != null) open = later;
    }
  }
  const out = [];
  for (const s of stages) {
    const inStage = entries.filter((e) => stageOfPlace(e.place) === s);
    let left = 0; // fehlende Level an den Orten davor, bis sie „voll“ sind
    inStage.forEach((e) => {
      // Ein Ort mit Fortschritt bleibt immer offen (Wiedersehen dürfen nie gesperrt sein).
      if (e.done > 0) out.push({ ...e, lock: null });
      else if (s > open) out.push({ ...e, next: null, lock: { reason: 'stage', stage: s } });
      else if (left === 0) out.push({ ...e, lock: null });
      else out.push({ ...e, next: null, lock: { reason: 'soon', left } });
      left += Math.max(0, Math.min(e.total, PER_PLACE) - e.done);
    });
  }
  // Ursprüngliche Reihenfolge beibehalten.
  const byId = new Map(out.map((e) => [e.place.id, e]));
  return { stage: open, entries: entries.map((e) => byId.get(e.place.id)) };
}

/**
 * Kontaktbuch (2.3/4.2): alle Figuren mit Ort, deren Gespräche du schon gehört hast.
 * index: buildIndex-Ergebnis · cards: state.cards. Pro Figur: wie viele ihrer Fragen du
 * kennst (known) von total, und wann das nächste Wiedersehen fällig ist (due, 'YYYY-MM-DD').
 * Sortiert nach Fälligkeit (früheste zuerst).
 */
export function contactsOf(world, index, cards) {
  const stats = new Map();
  for (const [id, card] of index.cards) {
    const cid = card.item?.characterId;
    if (!cid || !world.homeOf.has(cid) || card.optional) continue;
    const s = stats.get(cid) || { total: 0, known: 0, due: null };
    s.total += 1;
    const r = cards[id];
    if (r && r.stage >= 0) {
      s.known += 1;
      if (r.due && (!s.due || r.due < s.due)) s.due = r.due;
    }
    stats.set(cid, s);
  }
  return [...stats]
    .filter(([, s]) => s.known > 0)
    .map(([cid, s]) => ({ character: world.byId.get(cid), place: world.homeOf.get(cid), ...s }))
    .sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : 0);
}

/* ---- Auffrischen nach langer Pause (Plan 4.3) ----------------------------------------- */
export const REFRESH_AFTER_DAYS = 7;

/** Tage seit dem letzten Üben, wenn es mindestens REFRESH_AFTER_DAYS sind, sonst 0. */
export function pauseDays(progress, today) {
  if (!progress?.lastActiveDay) return 0;
  const d = daysBetween(progress.lastActiveDay, today);
  return d >= REFRESH_AFTER_DAYS ? d : 0;
}

/**
 * Was Miro vor den Wiederholungen nacherzählt: je Gespräch der Runde (Reihenfolge des ersten
 * Auftretens) Figur, Ort und Text. `recap` aus dem Inhalt verrät keine abgefragten Details;
 * ohne recap erzählt Miro nur, wen du wo getroffen hast und worum es ging (Titel).
 */
export function recapsOf(world, index, cardIds) {
  const seen = new Set();
  const out = [];
  for (const id of cardIds) {
    const item = index.cards.get(id)?.item;
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    const character = world.byId.get(item.characterId) || null;
    const place = world.homeOf.get(item.characterId) || null;
    const who = character?.name || 'jemandem';
    const text = item.recap
      || (item.title ? `Du warst bei ${who}${place ? ` (${place.name})` : ''}. Es ging um „${item.title}“.` : `Du hast ${who} zugehört.`);
    out.push({ itemId: item.id, character, place, title: item.title || null, text });
  }
  return out;
}
