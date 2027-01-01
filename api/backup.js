// Verschlüsselte Sicherungen (Vercel Function): POST /api/backup { op: put|get|delete, id, … }
// Regeln und Grenzen stehen in src/engine/vault.js. Die Nummer steht im Body, nie in der Adresse
// (sonst landete sie in Protokollen). Speicher: dasselbe Upstash Redis wie beim Push-Server.
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { vault } from '../src/engine/vault.js';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});
const store = {
  get: (k) => redis.get(k),
  set: (k, v, ex) => redis.set(k, v, { ex }),
  del: (...ks) => redis.del(...ks),
  count: async (k, ex) => { const n = await redis.incr(k); if (n === 1) await redis.expire(k, ex); return n; },
};

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'nur POST' });
  try {
    const b = req.body && typeof req.body === 'object' ? req.body : JSON.parse(req.body || '{}');
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const from = createHash('sha256').update(`spur ${ip}`).digest('hex').slice(0, 16);
    const [status, out] = await vault(store, b, { from });
    return res.status(status).json(out);
  } catch (e) {
    if (e instanceof SyntaxError) return res.status(400).json({ error: 'json' });
    console.error('backup', e?.message); // nie den Inhalt protokollieren
    return res.status(500).json({ error: 'server' });
  }
}
