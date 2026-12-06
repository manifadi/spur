import { useState } from 'react';
import { useStore } from '../store.jsx';
import { buildPath } from '../engine/game.js';
import { placesWithNodes, portraitOf, initials, worldStages, STAGES } from '../engine/world.js';
import { WorldGrows } from './Celebrations.jsx';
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
  const { place, next, done, total, lock } = entry;
  const base = STATUS[next?.status || 'locked'];
  const st = !lock ? base : { ...base, label: lock.reason === 'soon' ? `Noch ${lock.left} Level` : `Stufe ${lock.stage}` };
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
  const { state, index, update } = useStore();
  const [settings, setSettings] = useState(false);
  // Im Viertel gelten alle Kapitel (auch „Querbeet“), egal welches Training eingestellt ist.
  // Jeder Ort schaltet seine Gespräche selbst frei, die Orte selbst kommen in Stufen dazu (2.4).
  const nodes = buildPath(index, { ...state, settings: { ...state.settings, track: 'both' } }).flatMap((g) => g.nodes);
  const { stage, entries } = worldStages(placesWithNodes(WORLD, nodes, { perPlace: true }));
  const seen = state.progress.worldStage || 1;
  // Offene Orte zuerst (Fälliges, dann Neues), dann „bald“, dann spätere Stufen.
  const rank = (e) => (e.next ? { due: 0, current: 1, done: 2 }[e.next.status] : e.lock?.reason === 'soon' ? 3 : 4 + (e.lock?.stage || 0));
  const sorted = [...entries].sort((a, b) => rank(a) - rank(b));
  const open = sorted.filter((e) => !e.lock || e.lock.reason === 'soon');
  const later = sorted.filter((e) => e.lock?.reason === 'stage');

  if (stage > seen) {
    const fresh = entries.filter((e) => e.place.stage === stage).map((e) => e.place.name);
    return <WorldGrows stage={stage} places={fresh} onNext={() => update((s) => ({ ...s, progress: { ...s.progress, worldStage: stage } }))} />;
  }

  return (
    <div className="screen">
      <PathHeader xpFrom={anim?.xpFrom} streakBump={anim?.streakBump} onMenu={() => setSettings(true)} />
      <div className="screen-body" style={{ padding: '8px var(--gutter-screen) 40px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, margin: '8px 0 14px' }}>
          <Mascot pose="neutral" size={72} />
          <SpeechBubble tail="left" style={{ flex: 1 }}>
            {stage === 1 ? 'Willkommen! Wir fangen klein an. Je mehr Leute du kennst, desto größer wird deine Welt.'
              : 'Deine Welt wächst. Die Karte male ich noch.'}
          </SpeechBubble>
        </div>
        <StageSteps stage={stage} />
        <div className="stack" style={{ gap: 16, marginTop: 16 }}>
          {open.map((e) => <PlaceCard key={e.place.id} entry={e} onOpen={onOpenNode} />)}
        </div>
        {later.length > 0 && (
          <>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, font: 'var(--weight-black) 18px/1.2 var(--font-display)', color: 'var(--text-muted)', margin: '28px 0 12px' }}>
              <Icon name="lock" size={18} strokeWidth={2.6} /> Später in deiner Welt
            </h3>
            <div className="stack" style={{ gap: 16 }}>
              {later.map((e) => <PlaceCard key={e.place.id} entry={e} onOpen={onOpenNode} />)}
            </div>
          </>
        )}
        <p style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-subtle)', textAlign: 'center', margin: '24px 8px 0' }}>
          Beta. Lese-Übungen und den Pfad gibt es, wenn du „Neues Viertel“ in den Einstellungen ausschaltest.
        </p>
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}

/** Stufen-Leiste: Haus ✓ › Block › Viertel › Stadt. */
function StageSteps({ stage }) {
  return (
    <div aria-label={`Stufe ${stage} von 4`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, font: 'var(--type-label)', fontWeight: 900, color: 'var(--text-subtle)' }}>
      {STAGES.map((s, i) => (
        <span key={s.n} style={{ display: 'contents' }}>
          {i > 0 && <span aria-hidden="true">›</span>}
          <span style={{ padding: '5px 10px', borderRadius: 10,
            background: s.n < stage ? 'var(--spur-green-soft)' : s.n === stage ? 'var(--spur-brand)' : 'var(--surface-sunken)',
            color: s.n < stage ? 'var(--spur-green-shade)' : s.n === stage ? '#fff' : undefined }}>
            {s.name}{s.n < stage ? ' ✓' : ''}
          </span>
        </span>
      ))}
    </div>
  );
}
