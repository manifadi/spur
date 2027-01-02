// Das Leben der engen Freunde (docs/MASTERPLAN.md 4.4–4.6): Lebensstränge mit Stationen, die nach dem
// Kalender weiterlaufen, auch wenn du nicht da bist, und der Ablauf eines Wiedersehens.
//
// src/content/leben/<figur>.json
//   { figur, gruesse: { gleich|tage|wochen|monate|halbjahr|jahr: [{ id, text }] },
//     reaktionen: { treffer|allgemein|unklar|nichts: [{ id, text }] }, plaudern: [{ id, text }],
//     themen: [Thema]      Altes aus der Vorgeschichte (merkt = Karte, die du dafür kennen musst)
//     straenge: [{ id, titel, nach?: strangId, stationen: [Station] }] }
//   Station { id, nach: Tage seit Beginn des Strangs, titel, zeilen: [{ who, text, tone? }], popQuiz?,
//     kurz: Kurzfassung in 1–2 Sätzen, für alle, die sie verpasst haben,
//     extra?: [Zeilen], die nur hört, wer von selbst nachgefragt hat,
//     merksachen: wie in facts.js, dazu kurz: true, wenn sie auch in der Kurzfassung vorkommt,
//     fragbar?: { woerter, genau?, verwechslung?, tipp, merkt, seit?, frueh?, danach } }
//       merkt  Merksache, die du mit der Rückfrage anwendest · seit  Station, nach der du davon weißt
//       (sonst die davor) · frueh  Antwort, wenn du zu früh fragst · danach  Antwort, wenn es schon erzählt ist
//
// Spielstand: state.leben[figur] = { zuletzt, gruss: { pause: nr }, unklar: [], straenge: { id: { start, gehoert: { station: { tag, wie, extra? } } } } }
import { addDays, dayKey, daysBetween } from './dates.js';
import { isDue } from './srs.js';
import { knownSince } from './plan.js';
import { commitAnswer } from './game.js';
import { normalize } from './answer.js';
import { tippFuer, verstehe } from './rueckfrage.js';
import { validateFacts } from './facts.js';

/** Wie lange ihr euch nicht gesehen habt, und wie viele Rückfragen dann passen (Masterplan 4.5). */
export const PAUSEN = [
  { id: 'gleich', ab: 0, fragen: 0 },
  { id: 'tage', ab: 1, fragen: 1 },
  { id: 'wochen', ab: 7, fragen: 2 },
  { id: 'monate', ab: 35, fragen: 1 },
  { id: 'halbjahr', ab: 120, fragen: 1 },
  { id: 'jahr', ab: 365, fragen: 0 },
];
export const pauseVon = (tage) => PAUSEN.filter((p) => tage >= p.ab).at(-1);

const MAX_STRAENGE = 2;
/** Frühestens so viele Tage nach dem Beginn des letzten Strangs fängt der nächste an. */
const ABSTAND = 3;
const MAX_UNKLAR = 50;

const leer = { zuletzt: null, gruss: {}, unklar: [], straenge: {} };
export const lebenVon = (state, id) => ({ ...leer, ...(state.leben?.[id] || {}) });

/** Alle Stränge einer Figur mit dem Stand von heute. Station: gehoert, offen (passiert, noch nicht erzählt) oder spaeter. */
export function straengeVon(figur, state, today) {
  const rec = lebenVon(state, figur.figur);
  return figur.straenge.map((s) => {
    const r = rec.straenge[s.id];
    const stationen = s.stationen.map((st, nr) => {
      const tag = r ? addDays(r.start, st.nach) : null;
      const gehoert = r?.gehoert[st.id] || null;
      return { ...st, strang: s.id, nr, tag, gehoert, stand: gehoert ? 'gehoert' : tag && tag <= today ? 'offen' : 'spaeter' };
    });
    return { id: s.id, titel: s.titel, nach: s.nach || null, start: r?.start || null, stationen,
      stand: !r ? 'wartet' : stationen.every((x) => x.gehoert) ? 'fertig' : 'laeuft' };
  });
}

/** Der nächste Strang, der heute anfangen kann; null, wenn schon genug los ist. */
export function neuerStrang(straenge, today) {
  if (straenge.filter((s) => s.stand === 'laeuft').length >= MAX_STRAENGE) return null;
  const letzter = straenge.map((s) => s.start).filter(Boolean).sort().at(-1);
  if (letzter && daysBetween(letzter, today) < ABSTAND) return null;
  return straenge.find((s) => s.stand === 'wartet' && (!s.nach || straenge.find((x) => x.id === s.nach)?.stand === 'fertig')) || null;
}

/** Worauf du die Figur ansprechen kannst, weil du davon weißt. */
export function themenVon(figur, index, state, today) {
  const out = [];
  for (const s of straengeVon(figur, state, today)) {
    if (s.stand === 'wartet') continue;
    for (const st of s.stationen) {
      const f = st.fragbar;
      if (!f) continue;
      const davor = f.seit ? s.stationen.find((x) => x.id === f.seit) : s.stationen[st.nr - 1];
      if (!davor?.gehoert) continue;
      const art = st.stand === 'gehoert' ? 'alt' : st.stand === 'offen' ? 'offen' : 'frueh';
      if (art === 'frueh' && !f.frueh) continue;
      out.push({ ...f, id: st.id, art, station: st, antwort: art === 'alt' ? f.danach : art === 'frueh' ? f.frueh : null });
    }
  }
  for (const t of figur.themen || []) {
    const card = index.cards.get(t.merkt);
    if (card && knownSince(index, state, card)) out.push({ ...t, art: 'alt', antwort: t.danach });
  }
  return out;
}

const reihum = (liste, nr) => (liste?.length ? { ...liste[nr % liste.length], nr: nr % liste.length } : null);

/** Ein Wiedersehen heute. Der Ablauf kommt Schritt für Schritt aus naechsterSchritt(). */
export function wiedersehen(figur, index, state, now = new Date()) {
  const today = dayKey(now);
  const rec = lebenVon(state, figur.figur);
  const tage = rec.zuletzt ? Math.max(0, daysBetween(rec.zuletzt, today)) : null;
  const pause = tage === null ? PAUSEN[1] : pauseVon(tage);
  const straenge = straengeVon(figur, state, today);
  const offen = straenge.filter((s) => s.stand === 'laeuft').flatMap((s) => s.stationen.filter((x) => x.stand === 'offen'))
    .sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : a.nr - b.nr));
  // Nach ein paar Tagen eine Sache in Ruhe, der Rest beim nächsten Mal; nach langer Pause alles auf einmal.
  const rest = pause.id === 'gleich' ? [] : pause.id === 'tage' ? offen.slice(0, 1) : offen;
  const neu = !rest.length && pause.id !== 'gleich' ? neuerStrang(straenge, today) : null;
  const imRest = new Set(rest.map((s) => s.id));
  const themen = pause.id === 'gleich' ? [] : themenVon(figur, index, state, today).filter((t) => t.art !== 'offen' || imRest.has(t.id));
  const gesehen = (rec.gruss[pause.id] ?? -1) + 1;
  return {
    figur, pause: pause.id, tage, erst: tage === null, rest, themen,
    neu: neu ? neu.stationen[0] : null,
    gruss: reihum(figur.gruesse[pause.id], gesehen),
    plaudern: reihum(figur.plaudern, daysBetween('2027-01-01', today) + gesehen),
    fragen: pause.fragen, gestellt: 0, jetzt: null, erzaehlt: 0, weit: {}, done: {},
  };
}

/**
 * Was als Nächstes kommt:
 *  gruss       die Figur begrüßt dich
 *  letztes     „Was ist das Letzte, das du weißt?“ (nach Monaten)
 *  auffrischen Miro bietet an, Altes aufzufrischen (ab einem halben Jahr)
 *  frage       „Was fragst du Emre?“ · leicht: Auswahl gleich offen zeigen
 *  punkte      Kurzfassungen dessen, was du verpasst hast
 *  szene       eine Station in voller Länge · extra: mit dem, was nur Aufmerksame hören
 *  plaudern    nichts Neues, eine Kleinigkeit
 *  ende
 */
export function naechsterSchritt(m) {
  const lang = m.pause === 'halbjahr' || m.pause === 'jahr';
  const kennt = m.themen.some((t) => t.art !== 'frueh') || m.rest.length > 0;
  if (!m.done.gruss) return { art: 'gruss', gruss: m.gruss };
  if (lang && kennt && !m.done.auffrischen) return { art: 'auffrischen' };
  if (m.pause === 'monate' && kennt && !m.done.letztes) return { art: 'letztes' };
  if (m.jetzt) return { art: 'szene', station: m.jetzt.station, extra: m.jetzt.extra, wie: 'voll' };
  const offen = m.themen.some((t) => t.art === 'offen');
  if (m.gestellt < m.fragen && (offen || (!m.gestellt && m.themen.length))) return { art: 'frage', leicht: lang, tipp: lang };
  // Späteres ist schon erzählt: Was davor war, kommt nur noch kurz als Nachtrag.
  const davor = m.rest.filter((s) => s.nr < (m.weit[s.strang] ?? -1));
  if (davor.length) return { art: 'punkte', stationen: davor, wie: 'kurz', nachtrag: true };
  if (m.rest.length > 1) return { art: 'punkte', stationen: m.rest.slice(0, -1), wie: 'kurz' };
  if (m.rest.length) return { art: 'szene', station: m.rest[0], extra: false, wie: 'voll' };
  if (m.neu) return { art: 'szene', station: m.neu, extra: false, wie: 'voll', neu: true };
  if (!m.erzaehlt && !m.done.plaudern && m.plaudern) return { art: 'plaudern', text: m.plaudern };
  return { art: 'ende' };
}

/** Schritt ist vorbei (alles außer Rückfragen, die laufen über frage()). */
export function weiter(m, schritt = naechsterSchritt(m)) {
  if (schritt.art === 'szene' || schritt.art === 'punkte') {
    const liste = schritt.stationen || [schritt.station];
    const fertig = new Set(liste.map((s) => s.id));
    const weit = { ...m.weit };
    for (const s of liste) weit[s.strang] = Math.max(weit[s.strang] ?? -1, s.nr);
    return { ...m, jetzt: null, weit, neu: schritt.neu ? null : m.neu, erzaehlt: m.erzaehlt + fertig.size,
      rest: m.rest.filter((s) => !fertig.has(s.id)), themen: m.themen.filter((t) => !(t.art === 'offen' && fertig.has(t.id))) };
  }
  if (schritt.art === 'frage') return { ...m, gestellt: m.gestellt + 1 }; // nichts eingefallen: kein Fehler, es wird trotzdem erzählt
  return { ...m, done: { ...m.done, [schritt.art]: true } };
}

/** note: 'good' zählt ganz, 'partial' halb, null gar nicht (und nie als Fehler). */
const NOTE = { treffer: 'good', frueh: 'good', alt: 'good', verwechselt: 'partial' };

/**
 * Deine Rückfrage. Trifft sie ein offenes Thema, erzählt die Figur genau davon; das Extra gibt es
 * nur, wenn du ohne Tipp und ohne Verwechslung darauf gekommen bist.
 * @returns {{ m, ergebnis: { art, thema?, antwort?, note, merkt? } }}
 */
export function frage(m, text, { mitTipp = false } = {}) {
  const r = verstehe(text, m.themen, m.figur.name || m.figur.figur);
  const note = NOTE[r.art] ? (mitTipp ? 'partial' : NOTE[r.art]) : null;
  const ergebnis = { ...r, note, merkt: note ? r.thema.merkt : null, mitTipp };
  if (!note) return { m, ergebnis };
  const station = r.thema.art === 'offen' ? r.thema.station : null;
  const next = { ...m, gestellt: m.gestellt + 1, themen: m.themen.filter((t) => t.id !== r.thema.id) };
  // Die erzählte Station bleibt in `rest`, bis sie wirklich gehört ist (weiter()).
  return { m: station ? { ...next, jetzt: { station, extra: r.art === 'treffer' && !mitTipp && !!station.extra } } : next, ergebnis };
}

/** „Was ist das Letzte, das du weißt?“: Alles, was du kennst, zählt. */
export function letztes(m, text) {
  const r = verstehe(text, m.themen.map((t) => ({ ...t, art: 'alt' })), m.figur.name || m.figur.figur);
  const ok = r.art === 'alt' || r.art === 'verwechselt';
  return { m: ok ? { ...m, done: { ...m.done, letztes: true } } : m, ergebnis: { ...r, note: r.art === 'alt' ? 'good' : ok ? 'partial' : null, merkt: ok ? r.thema.merkt : null } };
}

export const tipp = (m, rng) => tippFuer(m.themen, rng);

/* ---- Spielstand --------------------------------------------------------------------------- */

const setze = (state, id, patch) => ({ ...state, leben: { ...state.leben, [id]: { ...lebenVon(state, id), ...patch } } });

/** Ihr habt euch gesehen. */
export function begruesst(state, m, now = new Date()) {
  const rec = lebenVon(state, m.figur.figur);
  return setze(state, m.figur.figur, { zuletzt: dayKey(now), gruss: m.gruss ? { ...rec.gruss, [m.pause]: m.gruss.nr } : rec.gruss });
}

/** Stationen als gehört merken. Die erste eines Strangs startet seinen Kalender; „voll“ bleibt „voll“. */
export function gehoert(state, figurId, stationen, wie, now = new Date(), { extra = false } = {}) {
  const tag = dayKey(now);
  const rec = lebenVon(state, figurId);
  const straenge = { ...rec.straenge };
  for (const st of stationen) {
    const s = straenge[st.strang] || { start: addDays(tag, -st.nach), gehoert: {} };
    const alt = s.gehoert[st.id];
    const neu = alt?.wie === 'voll' ? { ...alt, ...(extra ? { extra: true } : {}) } : { tag, wie, ...(extra ? { extra: true } : {}) };
    straenge[st.strang] = { ...s, gehoert: { ...s.gehoert, [st.id]: neu } };
  }
  return setze(state, figurId, { straenge, zuletzt: tag });
}

/** Eine gelungene Rückfrage zählt für die Merksache, auf der sie beruht. Gibt { state, events } wie commitAnswer. */
export function gefragt(index, state, ergebnis, now = new Date()) {
  const card = ergebnis.merkt && index.cards.get(ergebnis.merkt);
  if (!card || !ergebnis.note) return { state, events: null };
  const rec = state.cards[card.id];
  return commitAnswer(index, state, { cardId: card.id, mode: !rec || isDue(rec, dayKey(now)) ? 'review' : 'practice', form: 'rueckfrage' }, ergebnis.note, now);
}

/** Nicht verstandene Sätze bleiben am Gerät und zeigen, welche Stichwörter fehlen. */
export function unklar(state, figurId, text, now = new Date()) {
  const rec = lebenVon(state, figurId);
  return setze(state, figurId, { unklar: [...rec.unklar, { tag: dayKey(now), text: String(text).slice(0, 160) }].slice(-MAX_UNKLAR) });
}

/* ---- Wer heute etwas zu erzählen hat ------------------------------------------------------- */

/** Wie gut du jemanden kennst: je sicherer du seine Sachen weißt, desto mehr. */
export function naehe(index, state, figurId) {
  let n = 0;
  for (const [id, r] of Object.entries(state.cards)) if (r.stage >= 0 && index.cards.get(id)?.item.characterId === figurId) n += 1 + r.stage;
  return n;
}

/**
 * Höchstens eine Person am Tag. Nach einer langen Pause zuerst, wen du am besten kennst, danach täglich
 * die Nächste; sonst, bei wem am längsten etwas ungesagt ist. null, wenn heute schon jemand da war oder
 * niemand etwas hat.
 */
export function besuch(index, state, now = new Date()) {
  const today = dayKey(now);
  const figuren = [...index.leben.values()];
  if (figuren.some((f) => lebenVon(state, f.figur).zuletzt === today)) return null;
  const liste = figuren.map((figur) => {
    const rec = lebenVon(state, figur.figur);
    const straenge = straengeVon(figur, state, today);
    const offen = straenge.flatMap((s) => s.stationen.filter((x) => x.stand === 'offen')).map((x) => x.tag).sort()[0] || null;
    return { figur, offen, neu: !!neuerStrang(straenge, today), tage: rec.zuletzt ? daysBetween(rec.zuletzt, today) : 0, naehe: naehe(index, state, figur.figur) };
  }).filter((x) => x.naehe > 0 && (x.offen || x.neu));
  const lang = (x) => x.tage >= 35;
  return liste.sort((a, b) => lang(b) - lang(a) || (lang(a) ? b.naehe - a.naehe : 0) || ((a.offen || '9') < (b.offen || '9') ? -1 : (a.offen || '9') > (b.offen || '9') ? 1 : 0) || b.tage - a.tage || b.naehe - a.naehe)[0]?.figur || null;
}

/* ---- Prüfung der Inhalte (npm run check:content) -------------------------------------------- */

const HARMLOS = ['hallo', 'hey wie gehts', 'wie geht es dir', 'was gibt es neues', 'na alles klar', 'was hast du gemacht', 'wie war dein tag', 'wie war dein wochenende', 'was ist passiert', 'erzähl mal', 'und sonst so', 'lange nicht gesehen', 'freut mich dich zu sehen'];

export function validateLeben(index, leben) {
  const errors = [];
  const merksachen = {};
  for (const f of leben) {
    const wo = `Leben ${f.figur}`;
    for (const p of PAUSEN) if (!(f.gruesse?.[p.id]?.length)) errors.push(`${wo}: Begrüßung „${p.id}“ fehlt`);
    if (!f.plaudern?.length) errors.push(`${wo}: plaudern fehlt`);
    for (const r of ['treffer', 'allgemein', 'unklar', 'nichts']) if (!f.reaktionen?.[r]?.length) errors.push(`${wo}: Reaktion „${r}“ fehlt`);
    const pruefe = (t, name) => {
      const thema = [{ ...t, id: 'x', art: 'offen' }];
      const art = (satz) => verstehe(satz, thema, f.figur).art;
      if (!t.woerter?.length || !t.merkt || !t.danach) errors.push(`${name}: woerter, merkt oder danach fehlt`);
      if (t.merkt && !index.cards.has(t.merkt)) errors.push(`${name}: merkt „${t.merkt}“ gibt es nicht`);
      if (!t.tipp || t.tipp.falsch?.length < 2) { errors.push(`${name}: tipp braucht frage und 2 falsche`); return; }
      for (const s of [t.tipp.frage, ...(t.beispiele || [])]) if (art(s) !== 'treffer') errors.push(`${name}: „${s}“ wird nicht erkannt (${art(s)})`);
      if ((t.beispiele || []).length < 4) errors.push(`${name}: mindestens 4 beispiele, wie jemand danach fragen würde`);
      for (const s of [...t.tipp.falsch, ...HARMLOS]) if (art(s) === 'treffer') errors.push(`${name}: „${s}“ gilt fälschlich als Treffer`);
      for (const v of t.verwechslung || []) for (const w of v.woerter) if (art(`wie war das mit ${w}`) !== 'verwechselt') errors.push(`${name}: Verwechslung „${w}“ wird nicht erkannt`);
    };
    for (const t of f.themen || []) pruefe(t, `${wo}, Thema ${t.id}`);
    for (const s of f.straenge) {
      if (s.nach && !f.straenge.some((x) => x.id === s.nach)) errors.push(`${wo}, Strang ${s.id}: nach „${s.nach}“ gibt es nicht`);
      if (s.stationen[0]?.nach !== 0 || s.stationen[0].fragbar) errors.push(`${wo}, Strang ${s.id}: die erste Station braucht nach: 0 und ist nicht fragbar`);
      s.stationen.forEach((st, i) => {
        const name = `${wo}, Station ${st.id}`;
        if (i && !(st.nach > s.stationen[i - 1].nach)) errors.push(`${name}: nach muss größer sein als bei der Station davor`);
        if (!st.titel || !st.zeilen?.length || !st.kurz) errors.push(`${name}: titel, zeilen oder kurz fehlt`);
        const kurz = normalize(st.kurz || '');
        const k = (st.merksachen || []).filter((m) => m.kurz);
        if ((st.merksachen || []).length < 3) errors.push(`${name}: mindestens 3 Merksachen`);
        if (!k.some((m) => m.g === 'kern')) errors.push(`${name}: die Kurzfassung braucht mindestens eine Kern-Merksache (kurz: true)`);
        for (const m of k) if (!(m.antworten || []).every((g) => g.some((w) => kurz.includes(normalize(w))))) errors.push(`${name}: „${m.id}“ ist kurz: true, steht aber nicht in der Kurzfassung`);
        merksachen[st.id] = st.merksachen || [];
        if (st.fragbar) {
          pruefe(st.fragbar, name);
          const seit = st.fragbar.seit ? s.stationen.findIndex((x) => x.id === st.fragbar.seit) : i - 1;
          if (seit < 0 || seit >= i) errors.push(`${name}: seit muss eine frühere Station sein`);
          const von = index.cards.get(st.fragbar.merkt)?.item.id;
          const q = s.stationen.find((x) => x.id === von);
          if (q && s.stationen.indexOf(q) > seit) errors.push(`${name}: merkt steht erst in einer Station, die man noch nicht kennt`);
          if (q && !q.merksachen.find((m) => `${von}:${m.id}` === st.fragbar.merkt)?.kurz) errors.push(`${name}: merkt muss auch in der Kurzfassung vorkommen (kurz: true)`);
        }
      });
    }
  }
  return [...errors, ...validateFacts(index, merksachen)];
}
