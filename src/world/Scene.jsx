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
  const { scene } = place;
  const star = pickStar(cast);
  const starChar = star && WORLD.byId.get(star.id);
  const offstage = cast.filter((c) => c.id !== star?.id);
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

  const charRef = useRef(null);
  const waves = useRef(new Map());
  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  useEffect(() => {
    let raf = 0;
    // Wippen beim Sprechen: weich der Lautstärke nach statt an/aus (an/aus ließ Emre um 2 px springen).
    let lift = 0;
    let open = false;
    let changedAt = 0;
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
      const talking = !!id && id === star?.id;
      lift += ((talking ? lvl : 0) - lift) * 0.18;
      if (charRef.current) {
        const now = performance.now();
        const want = talking && (open ? lvl > MOUTH_CLOSE : lvl > MOUTH_OPEN);
        // Verstummt die Figur ganz, schließt der Mund sofort; sonst erst nach der Haltezeit.
        if (want !== open && (!talking || now - changedAt >= MOUTH_HOLD_MS)) { open = want; changedAt = now; }
        charRef.current.classList.toggle('talk', open);
        if (!still) charRef.current.style.translate = `0 ${(-lift * 1.6).toFixed(2)}px`;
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
  }, [clock, star?.id]);

  const waveRef = (id) => (el) => { if (el) waves.current.set(id, [...el.children]); else waves.current.delete(id); };

  // Bildausschnitt: Das 3:4-Bild ist höher als die Bühne. Kopf der Figur knapp unter den
  // oberen Rand legen, damit Kopf und Vordergrund zu sehen sind.
  const s = scene.stand;
  const plateH = (w + 24) * (4 / 3);
  const top = Math.min(0, Math.max(h - plateH, -(s.y * plateH) + h * 0.1));

  return (
    <div ref={boxRef} className={`scene ${className}`} style={{ height, ...style }} aria-label={`${place.name}${star ? `, ${star.name}` : ''}`} role="img">
      {w > 0 && (
        <div className="scene-plate" style={{ top, height: plateH }}>
          <img className="scene-layer scene-back" src={asset(scene.back)} alt="" draggable={false} />
          {starChar && (
            <div ref={charRef} className={`scene-char${mood ? ` mood-${mood}` : ''}`}
              style={{ left: `${(s.x - s.w / 2) * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%` }}>
              <img src={asset(portraitOf(starChar, 'neutral'))} alt="" draggable={false} />
              {MOODS.filter((m) => starChar.portrait.includes(m)).map((m) => (
                <img key={m} className={`scene-face face-${m}`} src={asset(portraitOf(starChar, m))} alt="" draggable={false} />
              ))}
            </div>
          )}
          <img className="scene-layer scene-front" src={asset(scene.front)} alt="" draggable={false} />
          {star && (
            <div className={`scene-bubble from-left${activeId === star.id ? ' on' : ''}`}
              style={{ left: `${(s.x + s.w * 0.2) * 100}%`, top: `${(s.y + 0.015) * 100}%` }}>
              <span className="scene-wave" ref={waveRef(star.id)}>{bars()}</span>
            </div>
          )}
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

/** Wer auf der Bühne steht: die erste Figur des Gesprächs, für die es ein Porträt gibt. */
function pickStar(cast) {
  return cast.find((c) => WORLD.byId.get(c.id)?.portrait?.length) || null;
}

export function hasScene(place) {
  return !!place?.scene;
}
