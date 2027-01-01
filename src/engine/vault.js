// Ablage für verschlüsselte Sicherungen (Serverseite, aufgerufen von api/backup.js).
// Der Server sieht nur eine Nummer und einen unlesbaren Block. Wer die Nummer kennt, hat den Code.
// `store` ist ein kleiner Schlüssel-Wert-Speicher: get, set(key, wert, sekunden), del, count(key, sekunden).

const ID = /^[0-9a-f]{32}$/;
const DATA = /^[A-Za-z0-9+/]+={0,2}$/;
export const MAX_DATA = 1_000_000; // Zeichen; ein voller Stand braucht etwa ein Zehntel
const KEEP = 2 * 365 * 86400; // zwei Jahre nach der letzten Sicherung
const OLDER = 7 * 86400000; // ältere Fassung: höchstens einmal pro Woche ausgetauscht
const LIMITS = { put: 300, get: 60, neu: 10 }; // am Tag: je Sicherung bzw. je Anschluss

const keyOf = (id) => `spur:b:${id}`;
const oldOf = (id) => `spur:b:${id}:alt`;

/** Gibt [Status, Antwort] zurück. from: anonymer Fingerabdruck des Anschlusses (nur für die Tagesgrenzen). */
export async function vault(store, b, { from = '', now = new Date() } = {}) {
  if (!ID.test(b?.id || '')) return [400, { error: 'id' }];
  const day = now.toISOString().slice(0, 10);
  const over = async (kind, who) => (await store.count(`spur:bn:${kind}:${who}:${day}`, 86400)) > LIMITS[kind];

  if (b.op === 'get') {
    if (await over('get', from)) return [429, { error: 'genug' }];
    const cur = await store.get(b.old ? oldOf(b.id) : keyOf(b.id));
    if (!cur) return [404, { error: 'unbekannt' }];
    const old = b.old ? null : await store.get(oldOf(b.id));
    return [200, { data: cur.data, rev: cur.rev, at: cur.at, oldAt: old?.at || null }];
  }

  if (b.op === 'put') {
    if (typeof b.data !== 'string' || !DATA.test(b.data)) return [400, { error: 'daten' }];
    if (b.data.length > MAX_DATA) return [413, { error: 'gross' }];
    if (await over('put', b.id)) return [429, { error: 'genug' }];
    const cur = await store.get(keyOf(b.id));
    if (!cur && (await over('neu', from))) return [429, { error: 'genug' }];
    // Nur überschreiben, was das Gerät zuletzt gesehen hat: sonst hat ein anderes Gerät gesichert.
    if (cur && cur.rev !== b.base) return [409, { rev: cur.rev, at: cur.at }];
    if (cur) {
      const old = await store.get(oldOf(b.id));
      if (!old || now - new Date(old.at) > OLDER) await store.set(oldOf(b.id), cur, KEEP);
    }
    const next = { data: b.data, rev: (cur?.rev || 0) + 1, at: now.toISOString() };
    await store.set(keyOf(b.id), next, KEEP);
    return [200, { rev: next.rev, at: next.at }];
  }

  if (b.op === 'delete') {
    await store.del(keyOf(b.id), oldOf(b.id));
    return [200, { ok: true }];
  }
  return [400, { error: 'op' }];
}

/** Speicher im Arbeitsspeicher: für Tests und den Dev-Server. */
export function memoryStore() {
  const m = new Map();
  return {
    m,
    get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : null),
    set: async (k, v) => { m.set(k, structuredClone(v)); },
    del: async (...ks) => { ks.forEach((k) => m.delete(k)); },
    count: async (k) => { m.set(k, (m.get(k) || 0) + 1); return m.get(k); },
  };
}
