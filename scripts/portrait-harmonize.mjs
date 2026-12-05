// Gleicht die Mimik-Bilder einer Figur an ihr neutrales Bild an.
//
// Problem: Gemini färbt bei jeder Bearbeitung das ganze Bild minimal um (bei Emre war das
// Shirt in „spricht“ 2–4 Farbstufen dunkler/blauer). Beim Umschalten der Mimik blinkt dann
// alles außer dem Gesicht.
//
// Lösung: Das neutrale Bild ist der Master. Aus jeder Mimik wird nur das Gesicht übernommen
// (dort, wo sich die Bilder wirklich unterscheiden, als weiche Ellipse), dessen Farbton wird
// auf den Master verschoben, und alle Mimiken bekommen die Freistell-Maske des Masters.
// Außerhalb des Gesichts sind die Bilder danach pixelgleich.
import sharp from 'sharp';

const raw = async (input) => {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const gray = (buf, w, h) => sharp(buf, { raw: { width: w, height: h, channels: 1 } });
const median = (arr) => { if (!arr.length) return 0; const s = Float64Array.from(arr).sort(); return s[s.length >> 1]; };

/** Gesichtsbereich: wo sich Mimik und Master deutlich unterscheiden (nur obere Bildhälfte, nur Figur). */
async function faceEllipse(n, v, alpha, w, h) {
  const diff = Buffer.alloc(w * h);
  for (let i = 0, p = 0; i < diff.length; i++, p += 3) {
    diff[i] = Math.min(255, (Math.abs(v[p] - n[p]) + Math.abs(v[p + 1] - n[p + 1]) + Math.abs(v[p + 2] - n[p + 2])) / 1.5);
  }
  const soft = await gray(diff, w, h).blur(6).extractChannel(0).raw().toBuffer(); // blur liefert sonst 3 Kanäle
  const xs = [];
  const ys = [];
  for (let y = 0; y < h * 0.5; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (soft[i] > 14 && alpha[i] > 128) { xs.push(x); ys.push(y); }
    }
  }
  if (xs.length < 200) return { diff, ellipse: null };
  const q = (a, f) => { const s = Float64Array.from(a).sort(); return s[Math.floor(s.length * f)]; };
  const x0 = q(xs, 0.02); const x1 = q(xs, 0.98); const y0 = q(ys, 0.02); const y1 = q(ys, 0.98);
  const pad = Math.round(w * 0.03);
  return { diff, ellipse: { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2 + pad, ry: (y1 - y0) / 2 + pad } };
}

async function ellipseMask({ cx, cy, rx, ry }, w, h) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="black"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="white"/></svg>`;
  return sharp(Buffer.from(svg)).greyscale().blur(Math.max(4, w * 0.016)).extractChannel(0).raw().toBuffer();
}

/**
 * neutralPng: Rohbild neutral · cutoutPng: freigestelltes neutral (für die Maske)
 * variants: { mimik: Pfad zum Rohbild }
 * → { neutral: PNG-Buffer, <mimik>: PNG-Buffer, … } alle mit derselben Maske, und ein Bericht
 */
export async function harmonizePortraits(neutralPng, cutoutPng, variants) {
  const N = await raw(neutralPng);
  const { w, h } = N;
  const alpha = await sharp(cutoutPng).ensureAlpha().extractChannel(3).raw().toBuffer();
  const rgba = (rgb) => sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).joinChannel(alpha, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();

  const out = { neutral: await rgba(N.data) };
  const notes = [];
  for (const [mood, path] of Object.entries(variants)) {
    const V = await raw(path);
    if (V.w !== w || V.h !== h) throw new Error(`${mood}: andere Bildgröße als neutral (${V.w}×${V.h})`);
    const { diff, ellipse } = await faceEllipse(N.data, V.data, alpha, w, h);
    if (!ellipse) { out[mood] = out.neutral; notes.push(`${mood}: kein Unterschied gefunden, nutzt neutral`); continue; }
    const m = await ellipseMask(ellipse, w, h);
    // Farbverschiebung im Gesicht: Median der Abweichung an Stellen, die sich kaum ändern (Haut).
    const d = [[], [], []];
    for (let i = 0, p = 0; i < m.length; i++, p += 3) {
      if (m[i] > 200 && diff[i] < 20 && alpha[i] > 128) for (let k = 0; k < 3; k++) d[k].push(N.data[p + k] - V.data[p + k]);
    }
    const off = d.map(median);
    const rgb = Buffer.alloc(N.data.length);
    for (let i = 0, p = 0; i < m.length; i++, p += 3) {
      const t = m[i] / 255;
      for (let k = 0; k < 3; k++) rgb[p + k] = Math.round(N.data[p + k] * (1 - t) + Math.min(255, Math.max(0, V.data[p + k] + off[k])) * t);
    }
    out[mood] = await rgba(rgb);
    const e = ellipse;
    notes.push(`${mood}: Gesicht ${Math.round(e.rx * 2)}×${Math.round(e.ry * 2)} px bei (${Math.round(e.cx)}, ${Math.round(e.cy)}), Farbton korrigiert um ${off.map((x) => (x > 0 ? '+' : '') + x).join('/')}`);
  }
  return { images: out, notes };
}
