// Dein Name, wie die Figuren ihn verwenden. Er bleibt auf dem Gerät: Der Push-Server schickt
// nur den Platzhalter {name}, den erst der Service Worker ersetzt (src/sw.js).

export const cleanName = (v) => String(v || '').replace(/[{}<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);

/** Setzt den Namen ein. Ohne Namen fällt der Platzhalter samt Komma weg. */
export function withName(text, name) {
  const n = cleanName(name);
  const t = String(text || '');
  if (!t.includes('{name}')) return t;
  if (n) return t.replaceAll('{name}', n);
  const out = t.replace(/^\{name\},\s*/, '').replace(/,?\s*\{name\}/g, '');
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** Begrüßung beim Wiedersehen; eigene Begrüßungen dürfen {name} enthalten. */
export const greeting = (hello, name) => withName(hello || 'Hey {name}, schön dich zu sehen!', name);
