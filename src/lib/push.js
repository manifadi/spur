// Web Push: Das Handy meldet sich beim Push-Server an (api/push) und schickt ihm eine kleine
// Zusammenfassung — Erinnerungszeit, Zeitzone, wann zuletzt geübt, Serie, wie viel fällig ist
// welche Leute aus dem Viertel du schon kennst und zu welchen Uhrzeiten du meist übst. Keine
// Antworten, keine Texte aus den Gesprächen, nicht dein Name. Der Server entscheidet damit, wann und was er schickt (src/engine/nudge.js).
import { getItem, setItem } from '../engine/storage.js';
import { contactsOf } from '../engine/world.js';
import { dueCount } from '../engine/reminder.js';
import { dayKey } from '../engine/dates.js';
import { rhythmOf } from '../engine/rhythm.js';
import { cleanName } from '../engine/name.js';
import { INDEX } from '../content/index.js';
import { WORLD } from './voice.js';

const API = '/api/push';

export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function deviceId() {
  let id = await getItem('pushId');
  if (!id) { id = crypto.randomUUID(); await setItem('pushId', id); }
  return id;
}

function b64ToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function summarize(state, now = new Date()) {
  const p = state.progress || {};
  const people = contactsOf(WORLD, INDEX, state.cards || {}).slice(0, 8).map((c) => ({
    id: c.character.id, name: c.character.name, place: c.place?.name || null, due: c.due || null,
    relation: c.character.relationToUser || null, personality: c.character.personality || null,
  }));
  return {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    reminder: state.settings?.reminder || null,
    lastActiveDay: p.lastActiveDay || null,
    doneToday: p.doneTodayDay === dayKey(now) ? p.doneToday || 0 : 0,
    doneTodayDay: p.doneTodayDay || null,
    streak: p.streak || 0,
    due: dueCount(state, now),
    rhythm: rhythmOf(state.cards, now),
    hasName: !!cleanName(state.settings?.name), // der Name selbst bleibt hier, siehe sw.js
    people,
  };
}

async function post(action, data) {
  const r = await fetch(`${API}/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), keepalive: true });
  return r.ok ? r.json() : Promise.reject(new Error(`push ${action} ${r.status}`));
}

let lastSent = '';

/** Am Push-Server anmelden (braucht erteilte Mitteilungs-Erlaubnis). */
export async function enablePush(state) {
  if (!pushSupported() || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { publicKey } = await fetch(`${API}/key`).then((r) => r.json());
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
    }
    const summary = summarize(state);
    await post('sync', { id: await deviceId(), sub: sub.toJSON(), summary });
    lastSent = JSON.stringify(summary);
    await setItem('pushOn', true);
    return true;
  } catch {
    return false;
  }
}

export async function disablePush() {
  await setItem('pushOn', false);
  try {
    const id = await getItem('pushId');
    if (id) await post('sync', { id, off: true });
    const reg = await navigator.serviceWorker?.ready;
    await (await reg?.pushManager.getSubscription())?.unsubscribe();
  } catch { /* offline: der Server räumt beim nächsten Fehlversuch auf */ }
}

/**
 * Zusammenfassung aktualisieren (nach dem Üben, beim Verlassen der App). Meldet sich beim
 * ersten Mal automatisch an, wenn eine Erinnerung gewählt und Mitteilungen erlaubt sind.
 */
export async function syncPush(state) {
  if (!state?.onboarded || !pushSupported() || Notification.permission !== 'granted') return;
  if (!state.settings?.reminder) return;
  if (!(await getItem('pushOn'))) { await enablePush(state); return; }
  const summary = summarize(state);
  const key = JSON.stringify(summary);
  if (key === lastSent) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) { await enablePush(state); return; }
    await post('sync', { id: await deviceId(), sub: sub.toJSON(), summary });
    lastSent = key;
  } catch { /* offline, nächstes Mal */ }
}

/** Sofort eine Probe-Mitteilung (Einstellungen). */
export async function testPush(state) {
  if (!(await enablePush(state))) return null;
  try { return await post('test', { id: await deviceId() }); } catch { return null; }
}

export async function pushActive() {
  return !!(await getItem('pushOn'));
}
