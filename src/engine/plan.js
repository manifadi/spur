// Was heute dran ist: höchstens 8 Fragen am Tag, das Wichtigste zuerst. Nach einer Pause gibt es
// deshalb nie einen Berg; was nicht drankommt, wartet, und Beiwerk wird irgendwann still vergessen.
import { dayKey, daysBetween } from './dates.js';
import { INTERVALS, isDue } from './srs.js';
import { WEIGHTS, freshForms, isRich } from './facts.js';

export const MAX_PER_DAY = 8;
const SHELVE_AFTER = 90; // Tage überfällig, dann wird Beiwerk abgelegt
const PER_ITEM = 2; // zuerst höchstens so viele je Gespräch, damit verschiedene Leute drankommen
const PER_ITEM_MAX = 4;
/** Ab wann nach dem Hören Neues aus demselben Gespräch gefragt wird (Tage). */
const WAIT = { meet: 2, tell: 6, extra: 1 };

export function weightOf(card) {
  return card.fact?.g || (card.ex.followUp ? 'kern' : 'detail');
}

/** Still abgelegt: Beiwerk, das sehr lange überfällig ist. */
export function isShelved(card, rec, today) {
  return weightOf(card) === 'beiwerk' && !!rec && rec.stage >= 0 && daysBetween(rec.due, today) > SHELVE_AFTER;
}

/** Überholt: Das Gespräch mit der neueren Merksache ("Emre wohnt jetzt …") hast du schon gehört. */
export function isSuperseded(index, state, card) {
  const next = card.fact?.ueberholtDurch && index.cards.get(card.fact.ueberholtDurch);
  return !!next && !!knownSince(index, state, next);
}

/** Heute schon gestellte Fragen (neue und Wiederholungen, ohne zweite Versuche). */
export function askedToday(progress, today) {
  return progress.asked?.day === today ? progress.asked.n : 0;
}

/** Tag, an dem ein Gespräch/Text gehört und geschafft wurde; null, wenn noch offen. */
export function heardDay(index, state, itemId) {
  const req = index.byItem.get(itemId).required;
  let first = null;
  for (const id of req) {
    const r = state.cards[id];
    if (!r || !(r.history || []).some((h) => h.g !== 'poor')) return null;
    const d = r.first && !Number.isNaN(Date.parse(r.first)) ? r.first : r.last;
    if (d && (!first || d < first)) first = d;
  }
  return first ? dayKey(new Date(first)) : null;
}

/** Wie eine Station aus dem Leben einer Figur gehört wurde: { tag, wie: 'voll'|'kurz' } oder null. */
export function stationHeard(state, item) {
  const { figur, strang } = item.station;
  return state.leben?.[figur]?.straenge?.[strang]?.gehoert?.[item.id] || null;
}

/**
 * Tag, seit dem du die Merksache kennen kannst. Wer eine Station nur in der Kurzfassung gehört
 * hat, kennt nur, was darin vorkommt (`kurz: true` an der Merksache).
 */
export function knownSince(index, state, card) {
  if (!card.item.station) return heardDay(index, state, card.item.id);
  const h = stationHeard(state, card.item);
  return h && (h.wie === 'voll' || card.fact?.kurz) ? h.tag : null;
}

const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };

/** Alle Karten, die heute drankommen könnten, mit Dringlichkeit. */
function candidates(index, state, today) {
  const out = [];
  const heard = new Map();
  for (const [id, card] of index.cards) {
    const rec = state.cards[id];
    if (isSuperseded(index, state, card)) continue;
    let urgency;
    if (rec) {
      if (rec.stage < 0 || !isDue(rec, today) || isShelved(card, rec, today)) continue;
      if (isRich(card) && !freshForms(rec, card, today).length) continue;
      urgency = Math.min(2, daysBetween(rec.due, today) / INTERVALS[rec.stage]);
    } else {
      if (!card.optional) continue;
      if (!card.item.station && !heard.has(card.item.id)) heard.set(card.item.id, heardDay(index, state, card.item.id));
      const since = card.item.station ? knownSince(index, state, card) : heard.get(card.item.id);
      const wait = card.tell ? WAIT.tell : card.ex.followUp ? WAIT.meet : WAIT.extra;
      const age = since ? daysBetween(since, today) - wait : -1;
      if (age < 0) continue;
      if (card.tell && index.byItem.get(card.item.id).all.filter((x) => (state.cards[x]?.stage ?? -1) >= 2).length < 2) continue;
      urgency = Math.min(2, 0.6 + age / 8); // noch nie gefragt: bevorzugt gegenüber dem immer Gleichen
    }
    out.push({ id, card, score: WEIGHTS[weightOf(card)] + urgency * 0.75 + hash(id + today) * 0.3 });
  }
  return out.sort((a, b) => b.score - a.score);
}

const cache = new WeakMap();

/** Karten-IDs für heute, dringendste zuerst; höchstens MAX_PER_DAY abzüglich der heute schon gestellten. */
export function planToday(index, state, now = new Date()) {
  const today = dayKey(now);
  const hit = cache.get(state);
  if (hit && hit.index === index && hit.today === today) return hit.ids;
  const budget = Math.max(0, MAX_PER_DAY - askedToday(state.progress, today));
  const picked = new Map();
  const perItem = new Map();
  const long = { meet: 0, retell: 0 }; // höchstens ein Wiedersehen und eine Nacherzählung am Tag
  const list = budget ? candidates(index, state, today) : [];
  for (const max of [PER_ITEM, PER_ITEM_MAX]) {
    for (const c of list) {
      if (picked.size >= budget) break;
      const key = c.card.item.id;
      const kind = c.card.forms[0];
      if (picked.has(c.id) || (perItem.get(key) || 0) >= max || (kind in long && long[kind] >= 1)) continue;
      picked.set(c.id, c);
      perItem.set(key, (perItem.get(key) || 0) + 1);
      if (kind in long) long[kind] += 1;
    }
  }
  const ids = [...picked.keys()];
  cache.set(state, { index, today, ids });
  return ids;
}

const personOf = (card) => card.item.characterId || card.item.id;

/**
 * Reihenfolge einer Runde: höchstens zwei Fragen am Stück zu derselben Person, Wiedersehen zuerst.
 * Geht es nicht anders (nur noch eine Person übrig), bleiben die Fragen hintereinander.
 */
export function arrange(index, ids) {
  const groups = new Map();
  for (const id of ids) {
    const c = index.cards.get(id);
    (groups.get(c.item.id) || groups.set(c.item.id, []).get(c.item.id)).push(id);
  }
  const meets = (id) => (index.cards.get(id).ex.followUp ? 0 : 1);
  const queue = [...groups.values()]
    .map((g) => g.sort((a, b) => meets(a) - meets(b) || index.cards.get(a).qIndex - index.cards.get(b).qIndex))
    .sort((a, b) => meets(a[0]) - meets(b[0]));
  const out = [];
  let last = null;
  while (queue.some((g) => g.length)) {
    const open = queue.filter((g) => g.length);
    const other = open.filter((g) => personOf(index.cards.get(g[0])) !== last);
    // Erst wer mit dem Wiedersehen dran ist, sonst die Person mit den meisten offenen Fragen.
    const left = (g) => open.filter((x) => personOf(index.cards.get(x[0])) === personOf(index.cards.get(g[0]))).reduce((n, x) => n + x.length, 0);
    const from = (other.length ? other : open).sort((a, b) => (out.length ? 0 : meets(a[0]) - meets(b[0])) || left(b) - left(a))[0];
    last = personOf(index.cards.get(from[0]));
    out.push(...from.splice(0, 2));
  }
  return out;
}
