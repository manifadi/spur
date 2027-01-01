// Sicherung: Der Spielstand wird auf dem Gerät gepackt und verschlüsselt (AES-GCM). Schlüssel und
// Ablage-Nummer entstehen beide aus dem Wiederherstellungs-Code. Der Server kennt nur die Nummer
// und den verschlüsselten Block; ohne Code kann ihn niemand lesen, auch nicht wiederherstellen.
// Läuft im Browser und in Node (Tests), braucht nur WebCrypto.
import { STATE_VERSION } from './game.js';

const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // ohne I, L, O, U: nichts zum Verwechseln
const LEN = 20; // 19 zufällige Zeichen (95 Bit) und ein Prüfzeichen
const FORMAT = 1;
const text = new TextEncoder();

const check = (s) => ABC[[...s].reduce((n, c, i) => n + ABC.indexOf(c) * (2 * i + 1), 0) % 32];

export function newCode() {
  const body = [...crypto.getRandomValues(new Uint8Array(LEN - 1))].map((b) => ABC[b & 31]).join('');
  return body + check(body);
}

/** Eingabe aufräumen: Leerzeichen und Striche weg, O→0, I/L→1. */
export const cleanCode = (v) => String(v || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');

/** null = gültig, sonst der Grund: 'kurz', 'lang' oder 'falsch' (Tippfehler). */
export function codeProblem(v) {
  const c = cleanCode(v);
  if (c.length < LEN) return 'kurz';
  if (c.length > LEN) return 'lang';
  if ([...c].some((x) => !ABC.includes(x)) || check(c.slice(0, -1)) !== c.at(-1)) return 'falsch';
  return null;
}

/** "7K3MQ-…": in Fünfergruppen zum Abschreiben. */
export const showCode = (v) => (cleanCode(v).match(/.{1,5}/g) || []).join('-');

async function keysFor(code) {
  const base = await crypto.subtle.importKey('raw', text.encode(cleanCode(code)), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const from = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: text.encode('spur-sicherung-1'), info: text.encode(info) });
  const id = new Uint8Array(await crypto.subtle.deriveBits(from('ablage'), base, 128));
  const key = await crypto.subtle.deriveKey(from('schluessel'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { id: [...id].map((b) => b.toString(16).padStart(2, '0')).join(''), key };
}

/** Unter dieser Nummer liegt die Sicherung am Server. */
export const vaultId = async (code) => (await keysFor(code)).id;

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Packt und verschlüsselt. Aufbau: 1 Byte Kopf (0 roh, 1 gzip), 12 Byte Zufallswert, Rest. */
export async function seal(code, data) {
  const { id, key } = await keysFor(code);
  const raw = text.encode(JSON.stringify(data));
  const zip = typeof CompressionStream !== 'undefined';
  const head = Uint8Array.of(zip ? 1 : 0);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, key, zip ? await pipe(raw, new CompressionStream('gzip')) : raw));
  const out = new Uint8Array(13 + body.length);
  out.set(head); out.set(iv, 1); out.set(body, 13);
  return { id, data: toB64(out) };
}

/** Entschlüsselt; wirft bei falschem Code oder veränderten Daten. */
export async function unseal(code, data) {
  const { key } = await keysFor(code);
  const all = fromB64(data);
  const head = all.slice(0, 1);
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(1, 13), additionalData: head }, key, all.slice(13)));
  return JSON.parse(new TextDecoder().decode(head[0] === 1 ? await pipe(raw, new DecompressionStream('gzip')) : raw));
}

/**
 * Was gesichert wird. Der Name bleibt auch verschlüsselt auf dem Gerät (withName nur für die
 * Datei, die man selbst speichert); `named` sagt beim Wiederherstellen, dass einer fehlt.
 */
export function pack(state, { withName = false, device = null, now = new Date() } = {}) {
  const name = state.settings?.name || '';
  return {
    app: 'spur', format: FORMAT, at: now.toISOString(), device, named: !!name,
    state: withName ? state : { ...state, settings: { ...state.settings, name: '' } },
  };
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Prüft eine gelesene Sicherung. null = in Ordnung, 'neuer' = App zu alt, 'kaputt' = keine SPUR-Sicherung. */
export function packProblem(p) {
  if (!isObj(p) || p.app !== 'spur' || !isObj(p.state)) return 'kaputt';
  if (p.format > FORMAT || p.state.version > STATE_VERSION) return 'neuer';
  const { state: s } = p;
  if (!(s.version >= 1) || !isObj(s.settings) || !isObj(s.progress) || !isObj(s.cards)) return 'kaputt';
  if (Object.values(s.cards).some((c) => !isObj(c) || !Number.isInteger(c.stage) || (c.history !== undefined && !Array.isArray(c.history)))) return 'kaputt';
  if (!Number.isFinite(s.progress.xp) || (s.progress.practicedDays && !Array.isArray(s.progress.practicedDays))) return 'kaputt';
  return null;
}

/** Stand nach dem Wiederherstellen: alles aus der Sicherung, der Name vom Gerät, falls dort keiner drin ist. */
export function unpack(p, current = null) {
  return { ...p.state, onboarded: true, settings: { ...p.state.settings, name: p.state.settings.name || current?.settings?.name || '' } };
}

/** Kurzinfo für die Vorschau. */
export function describe(state) {
  return { streak: state.progress.streak || 0, longest: state.progress.longestStreak || 0, xp: state.progress.xp || 0, known: Object.values(state.cards).filter((c) => c.stage >= 0).length, lastDay: state.progress.lastActiveDay || null };
}

/** Kurzer Fingerabdruck, um unveränderte Stände nicht noch einmal hochzuladen. */
export function fingerprint(state) {
  const s = JSON.stringify(state);
  let a = 0x811c9dc5;
  let b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = (Math.imul(b, 33) + c) >>> 0; }
  return `${s.length}-${a.toString(36)}-${b.toString(36)}`;
}
