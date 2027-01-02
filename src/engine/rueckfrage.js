// Rückfragen verstehen (docs/MASTERPLAN.md 4.6): Du schreibst frei „hey wie war die reise“, die App
// erkennt das Thema über Stichwörter, direkt am Gerät und ohne KI.
//
// Thema { id, art: 'offen'|'frueh'|'alt', woerter: [...], genau?: [...],
//         verwechslung?: [{ woerter: [...], antwort }], tipp: { frage, falsch: [2+] }, antwort?, merkt? }
//   offen  ist inzwischen passiert und noch nicht erzählt · frueh  steht erst bevor · alt  schon besprochen
//   genau  das richtige Wort zur Verwechslung („Lissabon“): Wer beides nennt, liegt richtig
import { matchesKey, normalize } from './answer.js';
import { sample } from './facts.js';

/** Woraus allgemeine Fragen bestehen („Na, wie geht’s dir so?“). Kommt nur das vor, fehlt das Thema. */
const ALLGEMEIN = new Set(normalize(`
  hey hallo hi na servus griass gruess dich moin tag guten morgen abend und oder so sonst noch mal denn eigentlich ja nein ok okay
  wie was wer wo wann warum wieso gehts geht es dir euch ihnen du sie dich ist war wars waren hast hat haben bist gibt gibts
  neues neu los alles klar gut schlecht laeuft laeufts lauft machst macht gemacht treibst passiert erzaehl erzaehle mir uns bitte
  denn bei dein deine deinem deinen deiner der die das den dem ein eine lange nicht gesehen schoen freut mich dass da heute
  gestern letzte woche wochenende zeit leben befinden stress danke lief gelaufen ergangen schon wieder sehen`).split(' '));

const hits = (norm, tokens, words) => (words || []).filter((w) => matchesKey(norm, tokens, w)).length;

/**
 * Was hat der Satz mit den Themen zu tun?
 * @returns {{ art: 'treffer'|'verwechselt'|'frueh'|'alt'|'allgemein'|'unklar'|'leer', thema?, antwort? }}
 */
export function verstehe(text, themen, name = '') {
  const norm = normalize(String(text || '').replace(/[’'`´]/g, '')); // „geht’s“ wie „gehts“
  if (!norm) return { art: 'leer' };
  const tokens = norm.split(' ').filter((t) => t !== normalize(name));
  for (const art of ['offen', 'frueh', 'alt']) {
    let best = null;
    for (const thema of themen.filter((t) => t.art === art)) {
      const genau = hits(norm, tokens, thema.genau);
      const n = genau + hits(norm, tokens, thema.woerter);
      const falsch = genau ? null : (thema.verwechslung || []).find((v) => hits(norm, tokens, v.woerter));
      const score = n + (falsch ? 0.5 : 0);
      if (score && (!best || score > best.score)) best = { thema, falsch, score };
    }
    if (!best) continue;
    if (best.falsch) return { art: 'verwechselt', thema: best.thema, antwort: best.falsch.antwort };
    return { art: art === 'offen' ? 'treffer' : art, thema: best.thema };
  }
  return { art: tokens.every((t) => ALLGEMEIN.has(t)) ? 'allgemein' : 'unklar' };
}

/** Auswahl hinter dem Tipp-Knopf: eine passende Rückfrage und zwei falsche, gemischt. */
export function tippFuer(themen, rng = Math.random) {
  const thema = ['offen', 'frueh', 'alt'].map((a) => themen.find((t) => t.art === a && t.tipp)).find(Boolean);
  if (!thema) return null;
  const falsch = sample(thema.tipp.falsch, 2, rng);
  return { thema, optionen: sample([thema.tipp.frage, ...falsch], 3, rng), richtig: thema.tipp.frage };
}
