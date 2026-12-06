import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WORLD } from '../lib/voice.js';
import { portraitOf } from '../engine/world.js';
import { audioFiles } from '../lib/audio.js';
import { loadEnvelope, levelAt } from '../lib/lipsync.js';

// Szene eines Ortes in drei Ebenen (hinten · Figur · vorne), Vorlage:
// design-explorations/szene-emre.html. Die Figur mit Porträt steht auf der Bühne und bewegt
// den Mund zur echten Aufnahme; alle anderen sprechen „aus dem Off“ mit Sprechblase.
//
// Die Mundbewegung läuft per requestAnimationFrame direkt am DOM (Klassen und Höhen),
// React rendert dabei nicht mit.

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;
const MOODS = ['spricht', 'freut', 'neugierig'];
const BARS = 5;
// Mund auf/zu: Ein Bild bleibt mindestens so lange stehen, sonst flackert der Wechsel bei
// schneller Sprache (bei 60 Hz wäre sonst jeder Frame ein Wechsel). Gilt für alle Figuren.
const MOUTH_HOLD_MS = 120;
// Hysterese: öffnen ab OPEN, schließen erst unter CLOSE, damit Werte an der Schwelle nicht zappeln.
const MOUTH_OPEN = 0.3;
const MOUTH_CLOSE = 0.2;

/**
 * place:      Ort aus world.json (mit scene)
 * cast:       Sprecher (dialogSpeakers), Reihenfolge wie im Gespräch
 * activeName: wer gerade spricht (Name) oder null
 * clock:      Ref { time, file } der laufenden Wiedergabe (aus useSpeech)
 * mood:       Mimik der Figur auf der Bühne, wenn sie nicht spricht ('freut' | 'neugierig' | null)
 * itemId:     Teil, dessen Audios vorab für die Mundbewegung vermessen werden
 * height:     Höhe der Bühne (CSS-Wert) – oder per style/flex wachsen lassen; der Ausschnitt passt sich an
 */
export function Scene({ place, cast, activeName, clock, mood = null, itemId, height, className = '', style }) {
  const scene = place.scene || PLAIN;
  const stars = pickStars(cast);
  const spots = stars.length === 2 ? (scene.duo || PLAIN.duo) : [scene.stand];
  const onStage = new Set(stars.map((c) => c.id));
  const offstage = cast.filter((c) => !onStage.has(c.id));
  const starIds = stars.map((c) => c.id).join(',');
  const activeId = cast.find((c) => c.name === activeName)?.id || null;

  const boxRef = useRef(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Lautstärke-Kurven der Aufnahmen vorab berechnen.
  // Gleicher Schlüssel wie beim Abspielen: der relative Pfad aus audio.json.
  useEffect(() => { if (itemId) audioFiles(itemId).forEach(loadEnvelope); }, [itemId]);

  const charRefs = useRef(new Map());
  const waves = useRef(new Map());
  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  useEffect(() => {
    let raf = 0;
    // Wippen beim Sprechen: weich der Lautstärke nach statt an/aus (an/aus ließ Emre um 2 px springen).
    // Pro Figur auf der Bühne ein eigener Zustand.
    const st = new Map();
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const id = activeRef.current;
      const c = clock?.current;
      let lvl = 0;
      if (id && c) {
        const real = c.file ? levelAt(c.file, c.time) : null;
        // Ohne Kurve (Gerätestimme, oder Kurve lädt noch): gleichmäßiges Plappern.
        lvl = real ?? (0.45 + 0.4 * Math.sin(performance.now() / 55));
      }
      const now = performance.now();
      for (const [cid, el] of charRefs.current) {
        const z = st.get(cid) || { lift: 0, open: false, changedAt: 0 };
        st.set(cid, z);
        const talking = !!id && id === cid;
        z.lift += ((talking ? lvl : 0) - z.lift) * 0.18;
        const want = talking && (z.open ? lvl > MOUTH_CLOSE : lvl > MOUTH_OPEN);
        // Verstummt die Figur ganz, schließt der Mund sofort; sonst erst nach der Haltezeit.
        if (want !== z.open && (!talking || now - z.changedAt >= MOUTH_HOLD_MS)) { z.open = want; z.changedAt = now; }
        el.classList.toggle('talk', z.open);
        if (!still) el.style.translate = `0 ${(-z.lift * 1.6).toFixed(2)}px`;
      }
      for (const [wid, bars] of waves.current) {
        const on = wid === id;
        bars.forEach((b, k) => {
          const h = on ? 4 + lvl * 16 * (0.55 + ((k * 37) % 5) * 0.12) : 4;
          b.style.transform = `scaleY(${h / 4})`;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, starIds]);

  const waveRef = (id) => (el) => { if (el) waves.current.set(id, [...el.children]); else waves.current.delete(id); };

  // Bildausschnitt: Das 3:4-Bild ist höher als die Bühne. Kopf der Figur knapp unter den
  // oberen Rand legen, damit Kopf und Vordergrund zu sehen sind.
  const s = spots[0];
  const plateH = (w + 24) * (4 / 3);
  const top = Math.min(0, Math.max(h - plateH, -(s.y * plateH) + h * 0.1));

  return (
    <div ref={boxRef} className={`scene${place.scene ? '' : ' scene-plain'} ${className}`} style={{ height, ...style }}
      aria-label={`${place.name}${stars.length ? `, ${stars.map((c) => c.name).join(' und ')}` : ''}`} role="img">
      {w > 0 && (
        <div className="scene-plate" style={{ top, height: plateH }}>
          {scene.back && <img className="scene-layer scene-back" src={asset(scene.back)} alt="" draggable={false} />}
          {stars.map((c, k) => {
            const p = spots[k];
            return (
              <div key={c.id} ref={(el) => { if (el) charRefs.current.set(c.id, el); else charRefs.current.delete(c.id); }}
                className={`scene-char${mood ? ` mood-${mood}` : ''}`}
                style={{ left: `${(p.x - p.w / 2) * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%` }}>
                <img src={asset(portraitOf(c, 'neutral'))} alt="" draggable={false} />
                {MOODS.filter((m) => c.portrait.includes(m)).map((m) => (
                  <img key={m} className={`scene-face face-${m}`} src={asset(portraitOf(c, m))} alt="" draggable={false} />
                ))}
              </div>
            );
          })}
          {scene.front && <img className="scene-layer scene-front" src={asset(scene.front)} alt="" draggable={false} />}
          {stars.map((c, k) => {
            const p = spots[k];
            // Rechte Figur: Blase links vom Kopf, sonst rechts.
            const right = stars.length === 2 && k === 1;
            return (
              <div key={c.id} className={`scene-bubble ${right ? 'from-right' : 'from-left'}${activeId === c.id ? ' on' : ''}`}
                style={right ? { right: `${(1 - p.x + p.w * 0.2) * 100}%`, top: `${(p.y + 0.015) * 100}%` }
                  : { left: `${(p.x + p.w * 0.2) * 100}%`, top: `${(p.y + 0.015) * 100}%` }}>
                <span className="scene-wave" ref={waveRef(c.id)}>{bars()}</span>
              </div>
            );
          })}
        </div>
      )}
      {offstage.map((p, k) => (
        <div key={p.id} className={`scene-bubble scene-off${activeId === p.id ? ' on' : ''}`} style={{ bottom: `calc(var(--scene-inset-bottom, 0px) + ${14 + k * 4}px)` }}>
          <span className="scene-who" style={{ background: p.tone?.solid || 'var(--spur-ink-muted)' }}>{p.initials}</span>
          <span>{p.name}</span>
          <span className="scene-wave" ref={waveRef(p.id)}>{bars()}</span>
        </div>
      ))}
    </div>
  );
}

const bars = () => Array.from({ length: BARS }, (_, k) => <i key={k} />);

/** Wer auf der Bühne steht: die ersten zwei Figuren des Gesprächs mit Porträt (Figur-Objekte aus der Welt). */
function pickStars(cast) {
  return cast.map((c) => WORLD.byId.get(c.id)).filter((c) => c?.portrait?.length).slice(0, 2);
}

// Ort ohne eigene Bilder: schlichte warme Fläche, die Figuren stehen größer davor.
const PLAIN = {
  stand: { x: 0.5, y: 0.12, w: 0.8 },
  duo: [{ x: 0.29, y: 0.16, w: 0.62 }, { x: 0.71, y: 0.18, w: 0.62 }],
};

/** Ob ein Gespräch auf einer Bühne spielen kann: Ort mit Bildern oder mindestens eine Figur mit Porträt. */
export function canStage(stage) {
  return !!stage && (!!stage.place.scene || stage.cast.some((c) => WORLD.byId.get(c.id)?.portrait?.length));
}
