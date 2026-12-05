import { useState } from 'react';
import { useStore } from '../store.jsx';
import { buildPath } from '../engine/game.js';
import { placesWithNodes, portraitOf, initials } from '../engine/world.js';
import { WORLD, personTone } from '../lib/voice.js';
import { Icon } from '../ds/Icon.jsx';
import { Mascot, SpeechBubble } from '../ds/feedback.jsx';
import { PathHeader } from './Home.jsx';
import { SettingsSheet } from './Settings.jsx';

// „Miros Viertel“ (Beta, Schalter in den Einstellungen). Vorerst eine Liste der Orte; die
// illustrierte Karte kommt in Phase 2 (docs/UMBAU-PLAN.md). Ein Tippen startet das passende
// Level über denselben Weg wie der Pfad (onOpenNode), Lernlogik bleibt also unverändert.

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;

/** Ausschnitt der Szene mit der ersten Figur, die schon ein Porträt hat. */
function SceneThumb({ place }) {
  const { scene } = place;
  const star = place.people.map((id) => WORLD.byId.get(id)).find((c) => c?.portrait?.length);
  const s = scene.stand;
  return (
    <div aria-hidden="true" style={{ position: 'relative', height: 180, overflow: 'hidden', background: '#FBE9D2' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, aspectRatio: '3 / 4', transform: 'translateY(-29%)' }}>
        <img src={asset(scene.back)} alt="" draggable={false} style={layer} />
        {star && (
          <img src={asset(portraitOf(star))} alt="" draggable={false}
            style={{ position: 'absolute', left: `${(s.x - s.w / 2) * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%` }} />
        )}
        <img src={asset(scene.front)} alt="" draggable={false} style={layer} />
      </div>
    </div>
  );
}
const layer = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

/** Ort ohne Bilder: farbige Fläche mit den Köpfen der Bewohner. */
function PeopleThumb({ place }) {
  const t = personTone(place.id);
  const people = place.people.map((id) => WORLD.byId.get(id)).filter(Boolean);
  return (
    <div aria-hidden="true" style={{ height: 96, background: t.soft, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px' }}>
      {people.slice(0, 6).map((c, i) => {
        const ct = personTone(c.id);
        return (
          <span key={c.id} style={{ width: 52, height: 52, borderRadius: '50%', marginLeft: i ? -10 : 0, flex: '0 0 auto',
            display: 'flex', alignItems: 'center', justifyContent: 'center', background: ct.solid, color: ct.fg,
            border: `3px solid ${t.soft}`, font: 'var(--type-title)', fontSize: 17 }}>
            {initials(c.name)}
          </span>
        );
      })}
      {people.length > 6 && <span style={{ marginLeft: 8, font: 'var(--type-label)', fontWeight: 900, color: t.shade }}>+{people.length - 6}</span>}
    </div>
  );
}

const STATUS = {
  due: { label: 'Wiedersehen', icon: 'rotate-ccw', bg: 'var(--accent-xp-soft)', fg: 'var(--badge-amber-fg)' },
  current: { label: 'Weiter', icon: 'play', bg: 'var(--spur-brand-soft)', fg: 'var(--spur-brand-shade)' },
  done: { label: 'Alles gehört', icon: 'check', bg: 'var(--state-correct-soft)', fg: 'var(--spur-green-shade)' },
  locked: { label: 'Bald', icon: 'lock', bg: 'var(--surface-sunken)', fg: 'var(--text-subtle)' },
};

function PlaceCard({ entry, onOpen }) {
  const { place, next, done, total } = entry;
  const st = STATUS[next?.status || 'locked'];
  const names = place.people.map((id) => WORLD.byId.get(id)?.name).filter(Boolean);
  const locked = !next;
  return (
    <button type="button" className="place-card" disabled={locked} onClick={() => onOpen(next)}
      aria-label={`${place.name}: ${names.join(', ')}. ${st.label}`}
      style={{ opacity: locked ? 0.6 : 1 }}>
      {place.scene ? <SceneThumb place={place} /> : <PeopleThumb place={place} />}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px 14px' }}>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
          <div style={{ font: 'var(--type-title)', color: 'var(--text-ink)' }}>{place.name}</div>
          <div style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {names.join(', ')}
          </div>
          {total > 0 && <div style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-subtle)' }}>{done} von {total} Leveln geschafft</div>}
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flex: '0 0 auto', padding: '6px 11px', borderRadius: 'var(--radius-pill)',
          background: st.bg, color: st.fg, font: 'var(--type-label)', fontWeight: 900 }}>
          <Icon name={st.icon} size={15} strokeWidth={3} />{st.label}
        </span>
      </div>
    </button>
  );
}

export function Viertel({ anim, onOpenNode }) {
  const { state, index } = useStore();
  const [settings, setSettings] = useState(false);
  // Im Viertel gelten alle Kapitel (auch „Querbeet“), egal welches Training eingestellt ist,
  // und jeder Ort schaltet seine Gespräche selbst frei (Plan 2.4 klärt die endgültige Regel).
  const nodes = buildPath(index, { ...state, settings: { ...state.settings, track: 'both' } }).flatMap((g) => g.nodes);
  const places = placesWithNodes(WORLD, nodes, { perPlace: true });
  // Offene Orte zuerst (Fälliges, dann Neues), Gesperrtes ans Ende.
  const rank = (e) => (e.next ? { due: 0, current: 1, done: 2 }[e.next.status] : 3);
  const sorted = [...places].sort((a, b) => rank(a) - rank(b));

  return (
    <div className="screen">
      <PathHeader xpFrom={anim?.xpFrom} streakBump={anim?.streakBump} onMenu={() => setSettings(true)} />
      <div className="screen-body" style={{ padding: '8px var(--gutter-screen) 40px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, margin: '8px 0 18px' }}>
          <Mascot pose="neutral" size={72} />
          <SpeechBubble tail="left" style={{ flex: 1 }}>
            Willkommen in deinem Viertel! Die Karte male ich noch. Hier wohnen schon alle.
          </SpeechBubble>
        </div>
        <div className="stack" style={{ gap: 16 }}>
          {sorted.map((e) => <PlaceCard key={e.place.id} entry={e} onOpen={onOpenNode} />)}
        </div>
        <p style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-subtle)', textAlign: 'center', margin: '24px 8px 0' }}>
          Beta. Lese-Übungen und den Pfad gibt es, wenn du „Neues Viertel“ in den Einstellungen ausschaltest.
        </p>
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}
