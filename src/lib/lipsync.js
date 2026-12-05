// Lautstärke-Verlauf eines Audios für die Mundbewegung der Figuren.
//
// Bewusst NICHT über einen WebAudio-Analyser an der laufenden Wiedergabe: Auf iOS bleibt ein
// <audio>, das durch WebAudio geleitet wird, stumm, solange der AudioContext pausiert ist.
// Stattdessen wird dieselbe Datei (liegt im Offline-Cache) nur dekodiert, nie abgespielt,
// und daraus eine Hüllkurve mit 60 Werten pro Sekunde berechnet. Die Szene liest dann zur
// aktuellen Abspielzeit den passenden Wert.

const RATE = 60;
const cache = new Map(); // file → Promise<Float32Array|null>
const ready = new Map(); // file → Float32Array (fertig berechnet, synchron lesbar)

function offlineContext() {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return C ? new C(1, 1, 44100) : null;
}

function envelopeOf(buffer) {
  const ch = buffer.getChannelData(0);
  const win = Math.max(1, Math.round(buffer.sampleRate / RATE));
  const out = new Float32Array(Math.ceil(ch.length / win));
  for (let k = 0; k < out.length; k++) {
    let sum = 0;
    const end = Math.min(ch.length, (k + 1) * win);
    for (let j = k * win; j < end; j++) sum += ch[j] * ch[j];
    out[k] = Math.sqrt(sum / (end - k * win || 1));
  }
  // Auf die lauten Stellen der Aufnahme normieren (95. Perzentil), damit leise Stimmen
  // den Mund genauso bewegen wie laute.
  const sorted = Float32Array.from(out).sort();
  const ref = sorted[Math.floor(sorted.length * 0.95)] || 1;
  for (let k = 0; k < out.length; k++) out[k] = Math.min(1, out[k] / ref);
  return out;
}

/** Startet das Berechnen (einmal pro Datei). */
export function loadEnvelope(file) {
  if (!file) return Promise.resolve(null);
  if (!cache.has(file)) {
    const ctx = offlineContext();
    const p = !ctx ? Promise.resolve(null) : fetch(file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((b) => new Promise((res, rej) => {
        // Callback-Form zusätzlich zur Promise-Form: ältere Safari kennen nur die Callbacks.
        const pr = ctx.decodeAudioData(b, res, rej);
        pr?.then?.(res, rej);
      }))
      .then((buf) => { const env = envelopeOf(buf); ready.set(file, env); return env; })
      .catch(() => null);
    cache.set(file, p);
  }
  return cache.get(file);
}

/** Lautstärke 0–1 zur Zeit t (Sekunden); null, solange die Kurve noch nicht da ist. */
export function levelAt(file, t) {
  const env = ready.get(file);
  if (!env) return null;
  return env[Math.min(env.length - 1, Math.max(0, Math.floor(t * RATE)))];
}
