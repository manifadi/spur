/* Service Worker: cacht alle Assets für die Offline-Nutzung und zeigt die
   tägliche Erinnerung lokal an (Periodic Background Sync, wo verfügbar). */
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL, matchPrecache } from 'workbox-precaching';
import { createPartialResponse } from 'workbox-range-requests';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { loadState, getItem, setItem } from './engine/storage.js';
import { reminderDue, reminderText, dueCount } from './engine/reminder.js';
import { dayKey } from './engine/dates.js';
import { withName } from './engine/name.js';

self.skipWaiting();
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Vorlese-Audios: Safari fragt Audio in Teilstücken (Range-Requests) an. Aus dem
// Offline-Cache wird deshalb bei Bedarf eine 206-Teilantwort gebaut.
registerRoute(({ url }) => url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3'), async ({ request }) => {
  const cached = await matchPrecache(new URL(request.url).pathname.replace(/^.*\/audio\//, 'audio/'));
  if (!cached) return fetch(request);
  return request.headers.has('range') ? createPartialResponse(request, cached) : cached;
});

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

async function maybeRemind() {
  if (await getItem('pushOn')) return; // Push-Server übernimmt
  const state = await loadState();
  const last = await getItem('lastReminderDay');
  const now = new Date();
  if (!reminderDue(state, last, now)) return;
  const clients = await self.clients.matchAll({ type: 'window' });
  if (clients.some((c) => c.visibilityState === 'visible')) return;
  const { title, body } = reminderText(dueCount(state, now));
  await setItem('lastReminderDay', dayKey(now));
  await self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'spur-reminder', lang: 'de' });
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'spur-reminder') e.waitUntil(maybeRemind());
});

self.addEventListener('message', (e) => {
  if (e.data === 'spur-check-reminder') e.waitUntil?.(maybeRemind());
});

// Web Push vom Server (api/push): Text kommt fertig mit, nur {name} setzt erst das Handy ein.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data?.json() || {}; } catch { d = { title: 'spur', body: e.data?.text() || '' }; }
  e.waitUntil(loadState().catch(() => null).then((state) => {
    const name = state?.settings?.name;
    return self.registration.showNotification(withName(d.title, name) || 'Kurze Runde mit Miro?', {
      body: withName(d.body, name), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'spur-reminder', lang: 'de',
      data: { kind: d.kind || null, id: d.id || null },
    });
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { kind, id } = e.notification.data || {};
  const opened = kind && id
    ? fetch('/api/push/opened', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, kind }) }).catch(() => {})
    : Promise.resolve();
  e.waitUntil(Promise.all([opened, self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const c = list[0];
    return c ? c.focus() : self.clients.openWindow('./');
  })]));
});
