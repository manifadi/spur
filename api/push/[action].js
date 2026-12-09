// Push-Server (Vercel Function): /api/push/key · sync · opened · tick · test
// Speicher: Upstash Redis (über Vercel verbunden, Gratis-Tarif). Die VAPID-Schlüssel erzeugt
// der Server beim ersten Aufruf selbst und legt sie in Redis ab — es gibt keine Geheimnisse,
// die von Hand gesetzt werden müssen. Optional: GEMINI_API_KEY (Gratis-Kontingent) lässt die
// Texte in der Stimme der Figur umschreiben; ohne Schlüssel kommen die eingebauten Texte.
import * as webpush from 'web-push';
import { Redis } from '@upstash/redis';
import { dueSlot, candidates, choose, localParts, rewritePrompt, cleanRewrite } from '../../src/engine/nudge.js';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

const USERS = 'spur:users';
const userKey = (id) => `spur:u:${id}`;
const ID = /^[0-9a-f-]{36}$/i;

async function vapid() {
  let v = await redis.get('spur:vapid');
  if (!v) {
    const k = webpush.generateVAPIDKeys();
    await redis.set('spur:vapid', k, { nx: true });
    v = await redis.get('spur:vapid');
  }
  webpush.setVapidDetails('mailto:spur@example.invalid', v.publicKey, v.privateKey);
  return v;
}

async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

async function rewrite(msg, summary) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return msg;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: rewritePrompt(msg, summary) }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.9 } }),
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return msg;
    const j = await r.json();
    return cleanRewrite(j.candidates?.[0]?.content?.parts?.[0]?.text, msg);
  } catch { return msg; }
}

async function send(id, rec, msg) {
  await vapid();
  const payload = JSON.stringify({ title: msg.title, body: msg.body, kind: msg.kind, id, person: msg.person?.id || null });
  try {
    await webpush.sendNotification(rec.sub, payload, { TTL: 3 * 3600, urgency: 'normal' });
    return true;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { await redis.del(userKey(id)); await redis.srem(USERS, id); }
    return false;
  }
}

async function compose(rec, now, slot) {
  const { day } = localParts(now, rec.summary.tz);
  const list = candidates(rec.summary, day, slot);
  return rewrite(choose(list, rec.stats, rec.lastKind), rec.summary);
}

async function remember(id, rec, msg, now, slot) {
  const { day } = localParts(now, rec.summary.tz);
  const sent = rec.sent?.day === day ? rec.sent : { day, slots: [] };
  const stats = { ...(rec.stats || {}) };
  const s = stats[msg.kind] || { sent: 0, opened: 0 };
  stats[msg.kind] = { ...s, sent: s.sent + 1 };
  const log = [{ at: now.toISOString(), kind: msg.kind, title: msg.title, ai: !!msg.ai }, ...(rec.log || [])].slice(0, 20);
  await redis.set(userKey(id), { ...rec, sent: { day, slots: [...sent.slots, slot] }, stats, lastKind: msg.kind, log });
}

export default async function handler(req, res) {
  const action = req.query.action;
  res.setHeader('cache-control', 'no-store');
  try {
    if (action === 'key') {
      const v = await vapid();
      return res.status(200).json({ publicKey: v.publicKey });
    }

    if (action === 'sync' && req.method === 'POST') {
      const b = await body(req);
      if (!ID.test(b.id || '')) return res.status(400).json({ error: 'id' });
      if (b.off) { await redis.del(userKey(b.id)); await redis.srem(USERS, b.id); return res.status(200).json({ ok: true, off: true }); }
      if (JSON.stringify(b).length > 20000) return res.status(413).json({ error: 'gross' });
      const rec = (await redis.get(userKey(b.id))) || {};
      const next = { ...rec, summary: b.summary || rec.summary, sub: b.sub || rec.sub, updated: new Date().toISOString() };
      if (!next.sub?.endpoint) return res.status(400).json({ error: 'sub' });
      await redis.set(userKey(b.id), next);
      await redis.sadd(USERS, b.id);
      return res.status(200).json({ ok: true });
    }

    if (action === 'opened' && req.method === 'POST') {
      const b = await body(req);
      if (!ID.test(b.id || '')) return res.status(400).json({ error: 'id' });
      const rec = await redis.get(userKey(b.id));
      if (rec && b.kind) {
        const s = rec.stats?.[b.kind] || { sent: 1, opened: 0 };
        await redis.set(userKey(b.id), { ...rec, stats: { ...rec.stats, [b.kind]: { ...s, opened: s.opened + 1 } } });
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'test' && req.method === 'POST') {
      // Sofort eine Mitteilung schicken (Knopf in den Einstellungen), höchstens 5 am Tag.
      const b = await body(req);
      if (!ID.test(b.id || '')) return res.status(400).json({ error: 'id' });
      const rec = await redis.get(userKey(b.id));
      if (!rec?.sub) return res.status(404).json({ error: 'unbekannt' });
      const n = await redis.incr(`spur:test:${b.id}:${new Date().toISOString().slice(0, 10)}`);
      await redis.expire(`spur:test:${b.id}:${new Date().toISOString().slice(0, 10)}`, 86400);
      if (n > 5) return res.status(429).json({ error: 'genug' });
      const msg = await compose(rec, new Date(), 20 * 60);
      const ok = await send(b.id, rec, msg);
      return res.status(200).json({ ok, title: msg.title, body: msg.body, ai: !!msg.ai });
    }

    if (action === 'tick') {
      // Wird alle 30 Minuten von GitHub Actions aufgerufen. Darf öffentlich sein: Es schickt
      // nur, was laut Regeln ohnehin fällig ist, und jedes Zeitfenster höchstens einmal.
      const lock = await redis.set('spur:tick', Date.now(), { nx: true, ex: 240 });
      if (!lock) return res.status(200).json({ skipped: 'läuft schon' });
      const now = new Date();
      const ids = await redis.smembers(USERS);
      let sent = 0;
      for (const id of ids) {
        const rec = await redis.get(userKey(id));
        if (!rec?.sub) { await redis.srem(USERS, id); continue; }
        const slot = dueSlot(rec, now);
        if (slot === null) continue;
        const msg = await compose(rec, now, slot);
        if (await send(id, rec, msg)) { await remember(id, rec, msg, now, slot); sent++; }
      }
      return res.status(200).json({ users: ids.length, sent });
    }

    return res.status(404).json({ error: 'unbekannt' });
  } catch (e) {
    console.error('push', action, e);
    return res.status(500).json({ error: String(e.message || e) });
  }
}
