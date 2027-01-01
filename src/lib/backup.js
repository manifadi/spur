// Sicherung auf der Seite der App: verschlüsselt nach dem Üben hochladen, mit Code zurückholen,
// als Datei speichern und lesen. Was wie verschlüsselt wird, steht in src/engine/backup.js.
import { useEffect, useSyncExternalStore } from 'react';
import { getItem, setItem } from '../engine/storage.js';
import { cleanCode, fingerprint, newCode, pack, packProblem, seal, unpack, unseal, vaultId } from '../engine/backup.js';
import { dayKey } from '../engine/dates.js';

const API = '/api/backup';
const REST = 20000; // so lange muss Ruhe sein, bis während des Übens gesichert wird
const MAX_FILE = 8_000_000;

// { code, device, rev, at, print, problem } oder null = aus. problem: null | 'offline' | 'anderes' | 'fehler'
let meta = null;
let loaded = null;
const listeners = new Set();
const load = () => (loaded ||= getItem('backup').then((m) => { meta = m || null; listeners.forEach((l) => l()); }));
async function put(next) {
  meta = next;
  listeners.forEach((l) => l());
  await setItem('backup', next);
}

/** Stand der Sicherung für die Oberfläche (null = aus). */
export function useBackup() {
  useEffect(() => { load(); }, []);
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => meta);
}

// Alles nacheinander: Hochladen und Zurückholen dürfen sich nie überholen.
let chain = load();
const queue = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };

async function call(body) {
  const json = JSON.stringify(body);
  let r;
  try {
    // keepalive: läuft weiter, wenn die App gerade geschlossen wird (Browser erlauben das bis 64 KB)
    r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: json, keepalive: json.length < 60000 });
  } catch { throw new Error('offline'); }
  const out = await r.json().catch(() => ({}));
  if (r.ok || r.status === 409) return { status: r.status, ...out };
  throw new Error(r.status === 404 ? 'unbekannt' : r.status === 429 ? 'genug' : 'fehler');
}

async function upload(m, state) {
  const print = fingerprint(pack(state).state);
  if (print === m.print && !m.problem) return m;
  const sealed = await seal(m.code, pack(state, { device: m.device }));
  let r = await call({ op: 'put', ...sealed, base: m.rev });
  if (r.status === 409) {
    // Am Server liegt etwas Neueres. Von diesem Gerät (Antwort ging verloren)? Dann weiter, sonst fragen.
    const cur = await call({ op: 'get', id: sealed.id });
    const p = await unseal(m.code, cur.data);
    if (p.device !== m.device) return { ...m, problem: 'anderes' };
    r = await call({ op: 'put', ...sealed, base: cur.rev });
    if (r.status === 409) return { ...m, problem: 'anderes' };
  }
  return { ...m, rev: r.rev, at: r.at, print, problem: null };
}

/** Nach dem Üben und beim Verlassen der App: nur, wenn sich etwas geändert hat. */
export function syncBackup(state, { force = false } = {}) {
  if (!state?.onboarded) return Promise.resolve(null);
  return queue(async () => {
    if (!meta || (meta.problem === 'anderes' && !force)) return meta;
    try {
      const next = await upload(force ? { ...meta, problem: meta.problem || 'offline' } : meta, state);
      if (next !== meta) await put(next);
    } catch (e) {
      // Nicht schlimm: beim nächsten Mal wieder. Gesichert ist bis meta.at.
      await put({ ...meta, problem: e.message === 'offline' ? 'offline' : 'fehler' });
    }
    return meta;
  });
}

let timer = 0;
/** Während die App offen ist: sichern, sobald kurz Ruhe ist. */
export function backupSoon(get) {
  clearTimeout(timer);
  timer = setTimeout(() => syncBackup(get()), REST);
}

/** Einschalten: neuen Code erzeugen und sofort zum ersten Mal sichern. Wirft ohne Internet. */
export function startBackup(state) {
  return queue(async () => {
    if (meta) return meta;
    await put(await upload({ code: newCode(), device: crypto.randomUUID(), rev: undefined, at: null, print: null, problem: null }, state));
    return meta;
  });
}

/** Ausschalten: löscht die Sicherung am Server. Wirft ohne Internet, dann bleibt alles, wie es ist. */
export function stopBackup() {
  return queue(async () => {
    if (!meta) return;
    await call({ op: 'delete', id: await vaultId(meta.code) });
    await put(null);
  });
}

/** Sicherung zu einem Code ansehen (ändert noch nichts). old = ältere Fassung. */
export async function fetchBackup(code, { old = false } = {}) {
  const r = await call({ op: 'get', id: await vaultId(code), old });
  let p;
  try { p = await unseal(code, r.data); } catch { throw new Error('kaputt'); }
  const bad = packProblem(p);
  if (bad) throw new Error(bad);
  return { pack: p, code: cleanCode(code), rev: r.rev, at: r.at, oldAt: r.oldAt || null, old };
}

/** Liest eine gespeicherte Datei (ändert noch nichts). */
export async function readBackupFile(file) {
  if (file.size > MAX_FILE) throw new Error('kaputt');
  let p;
  try { p = JSON.parse(await file.text()); } catch { throw new Error('kaputt'); }
  const bad = packProblem(p);
  if (bad) throw new Error(bad);
  return { pack: p, at: p.at };
}

/**
 * Übernimmt eine gefundene Sicherung. replace(state) tauscht den Stand in der App aus und gibt den
 * bisherigen zurück. Mit Code wird ab jetzt unter diesem Code weiter gesichert.
 * Gibt { before, undo } zurück; undo stellt auch den vorherigen Code wieder her.
 */
export function adopt(found, current, replace) {
  return queue(async () => {
    const before = replace(unpack(found.pack, current));
    const was = meta;
    if (found.code) {
      let { rev } = found;
      if (found.old) rev = (await call({ op: 'get', id: await vaultId(found.code) }).catch(() => ({}))).rev ?? rev;
      const device = was?.device || crypto.randomUUID();
      await put({ code: found.code, device, rev, at: found.at, print: null, problem: null });
    } else if (was) await put({ ...was, print: null });
    return { before, undo: () => queue(async () => { replace(before); await put(was); }) };
  });
}

/** Beide Geräte haben weitergeübt, dieses soll gelten: überschreibt die Sicherung am Server. */
export function keepMine(state) {
  return queue(async () => {
    const cur = await call({ op: 'get', id: await vaultId(meta.code) });
    await put(await upload({ ...meta, rev: cur.rev, print: null, problem: null }, state));
  });
}

/** Als Datei speichern: am Handy über „Teilen“, sonst als Download. Gibt false zurück, wenn abgebrochen. */
export async function saveBackupFile(state) {
  const file = new File([JSON.stringify(pack(state, { withName: true }))], `spur-sicherung-${dayKey()}.json`, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
