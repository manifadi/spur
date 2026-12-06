import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { buildPath } from '../engine/game.js';
import { placesWithNodes, portraitOf, worldStages, STAGES, PER_PLACE } from '../engine/world.js';
import { WorldGrows } from './Celebrations.jsx';
import { WORLD } from '../lib/voice.js';
import { Icon } from '../ds/Icon.jsx';
import { Sheet } from '../ds/feedback.jsx';
import { Button } from '../ds/Button.jsx';
import { Face } from './Tabs.jsx';
import { PathHeader } from './Home.jsx';
import { SettingsSheet } from './Settings.jsx';

// „Miros Viertel“: die Stadt als Karte (2.2, Figma-Reihe „Karte“). Ein Tipp auf einen Ort
// öffnet ein Sheet, „Los“ startet das passende Level über denselben Weg wie der Pfad
// (onOpenNode), die Lernlogik bleibt also unverändert.

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;

/** Ausschnitt der Szene mit der ersten Figur, die schon ein Porträt hat. */
function SceneThumb({ place }) {
  const { scene } = place;
  const stars = place.people.map((id) => WORLD.byId.get(id)).filter((c) => c?.portrait?.length).slice(0, 2);
  const spots = stars.length === 2 && scene.duo ? scene.duo : [scene.stand];
  return (
    <div aria-hidden="true" style={{ position: 'relative', height: 180, overflow: 'hidden', background: '#FBE9D2' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, aspectRatio: '3 / 4', transform: 'translateY(-29%)' }}>
        <img src={asset(scene.back)} alt="" draggable={false} style={layer} />
        {stars.slice(0, spots.length).map((c, k) => {
          const s = spots[k];
          return <img key={c.id} src={asset(portraitOf(c))} alt="" draggable={false}
            style={{ position: 'absolute', left: `${(s.x - s.w / 2) * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%` }} />;
        })}
        <img src={asset(scene.front)} alt="" draggable={false} style={layer} />
      </div>
    </div>
  );
}
const layer = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

// Zustand eines Ortes auf der Karte (Figma-Reihe „Karte“ K1–K4).
function markerState(e) {
  if (e.lock?.reason === 'stage') return 'fog';
  if (e.lock || !e.next) return 'locked';
  if (e.next.status === 'due') return 'due';
  if (e.next.status === 'current') return e.done === 0 ? 'new' : 'open';
  return 'done';
}
const RANK = { due: 0, new: 1, open: 2, done: 3, locked: 4, fog: 5 };
/** Ort, an dem die Karte startet: der nächste fällige, sonst der nächste neue. */
const targetOf = (list) => [...list].sort((a, b) => RANK[a.state] - RANK[b.state])[0];

const MAP = { src: 'map/welt-karte.webp', w: 1792, h: 2400 };

/** Kopf einer Figur auf der Karte: Porträt oder Initialen, weißer Rand. */
function Head({ c, size = 52, grey = false }) {
  if (grey || !c) {
    return (
      <span className="map-head grey" style={{ width: size, height: size }}>
        <Icon name="lock" size={size * 0.38} strokeWidth={2.8} />
      </span>
    );
  }
  return <span className="map-head" style={{ width: size, height: size }}><Face character={c} size={size - 8} /></span>;
}

function Marker({ m, onTap, refFn }) {
  const { entry, state } = m;
  const lead = WORLD.byId.get(entry.place.people[0]);
  const locked = state === 'fog' || state === 'locked';
  return (
    <button type="button" ref={refFn} className={`map-mark st-${state}`} onClick={() => onTap(m)}
      style={{ left: `${entry.place.map.x * 100}%`, top: `${entry.place.map.y * 100}%` }}
      aria-label={`${entry.place.name}${{ due: ', fällig', new: ', neu', done: ', alles gehört', locked: ', gesperrt', fog: ', gesperrt', open: '' }[state]}`}>
      <span className="map-halo" aria-hidden="true" />
      <Head c={lead} size={locked ? 44 : 56} grey={locked} />
      {state === 'due' && <span className="map-badge due" aria-hidden="true">!</span>}
      {state === 'done' && <span className="map-badge done" aria-hidden="true"><Icon name="check" size={13} strokeWidth={4} /></span>}
      {state === 'new' && <span className="map-new" aria-hidden="true">NEU</span>}
      <span className="map-label">{entry.place.name}</span>
    </button>
  );
}

const SHEET_CTA = { due: 'Wiedersehen starten', new: 'Los geht’s', open: 'Weiter hören', done: 'Nochmal hören' };
const SHEET_TAG = { due: ['FÄLLIG', 'var(--accent-xp-soft)', 'var(--badge-amber-fg)'], new: ['NEU', 'var(--spur-brand-soft)', 'var(--spur-brand-shade)'],
  done: ['ALLES GEHÖRT', 'var(--state-correct-soft)', 'var(--spur-green-shade)'] };

function PlaceSheet({ m, stage, onClose, onOpen }) {
  const open = !!m;
  const last = useRef(m);
  if (m) last.current = m;
  const v = last.current;
  if (!v) return null;
  const { entry, state } = v;
  const { place } = entry;
  const people = place.people.map((id) => WORLD.byId.get(id)).filter(Boolean);
  const locked = state === 'fog' || state === 'locked';
  const tag = SHEET_TAG[state];
  const why = state === 'fog'
    ? `Kommt mit Stufe ${entry.lock.stage} dazu. Lern erst die Leute in deinem ${STAGES[stage - 1]?.name || 'Viertel'} kennen.`
    : state === 'locked' ? (entry.lock?.left ? `Noch ${entry.lock.left} ${entry.lock.left === 1 ? 'Level' : 'Level'} an den Orten davor, dann geht es hier los.` : 'Hier gibt es bald Gespräche.')
      : state === 'due' ? `${people[0]?.name || 'Jemand'} fragt dich heute, was du noch weißt.`
        : state === 'done' ? 'Alles gehört. Das Wiedersehen kommt von selbst, wenn es fällig ist.'
          : `Teil ${Math.min(entry.done + 1, entry.total)} von ${entry.total}.`;
  return (
    <Sheet open={open} title={place.name} onClose={onClose}
      footer={<Button full disabled={locked} variant={state === 'due' ? 'listen' : 'primary'} onClick={() => { onClose(); onOpen(entry.next); }}>
        {locked ? 'Noch gesperrt' : SHEET_CTA[state]}</Button>}>
      <div className="stack" style={{ gap: 12, paddingBottom: 4 }}>
        {place.scene && !locked && <div style={{ borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}><SceneThumb place={place} /></div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {people.slice(0, 4).map((c) => (
            <span key={c.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, font: 'var(--type-headline)', fontWeight: 800, color: locked ? 'var(--text-subtle)' : 'var(--text-ink)' }}>
              <Face character={c} size={34} />{c.name}
            </span>
          ))}
          {people.length > 4 && <span style={{ font: 'var(--type-label)', fontWeight: 900, color: 'var(--text-muted)' }}>+{people.length - 4}</span>}
          {tag && <span style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 999, background: tag[1], color: tag[2], font: 'var(--type-overline)', fontWeight: 900, letterSpacing: '.06em' }}>{tag[0]}</span>}
        </div>
        {entry.total > 0 && !locked && (
          <div style={{ display: 'flex', gap: 5 }} aria-label={`${entry.done} von ${entry.total} geschafft`}>
            {Array.from({ length: entry.total }, (_, k) => (
              <span key={k} style={{ flex: 1, height: 8, borderRadius: 4, background: k < entry.done ? 'var(--spur-green)' : k === entry.done ? 'var(--spur-dove)' : 'var(--surface-sunken)' }} />
            ))}
          </div>
        )}
        <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', margin: 0 }}>{why}</p>
      </div>
    </Sheet>
  );
}

/** 2.2 Die Stadt als Karte: scrollt in beide Richtungen, startet am nächsten fälligen Ort. */
function WorldMap({ entries, stage, onOpen }) {
  const box = useRef(null);
  const marks = useRef(new Map());
  const [W, setW] = useState(0);
  const [sel, setSel] = useState(null);
  const [away, setAway] = useState(false);
  const list = entries.filter((e) => e.place.map).map((e) => ({ entry: e, state: markerState(e) }));
  const target = targetOf(list.filter((m) => m.state !== 'fog' && m.state !== 'locked')) || list[0];
  const tid = target?.entry.place.id;
  const H = W * (MAP.h / MAP.w);

  // Kartenbreite: gut 1,7 Bildschirme, damit man seitlich etwas zu entdecken hat.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => setW(Math.max(680, Math.round(el.clientWidth * 1.74)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Köpfe in der Mitte größer, am Rand kleiner; der Zielort bleibt immer voll groß.
  const update = useRef(() => {});
  update.current = () => {
    const el = box.current;
    if (!el || !W) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    let out = false;
    for (const [id, node] of marks.current) {
      const m = list.find((x) => x.entry.place.id === id);
      if (!m) continue;
      const sx = m.entry.place.map.x * W - el.scrollLeft, sy = m.entry.place.map.y * H - el.scrollTop;
      const d = Math.hypot((sx - cw / 2) / (cw / 2), (sy - ch / 2) / (ch / 2));
      const s = id === tid ? 1 : Math.max(0.72, Math.min(1.1, 1.1 - 0.38 * d));
      node.style.setProperty('--s', s.toFixed(3));
      if (id === tid) out = sx < 20 || sx > cw - 20 || sy < 20 || sy > ch - 40;
    }
    setAway(out);
  };
  const raf = useRef(0);
  const onScroll = () => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => update.current()); };

  const goTo = (smooth) => {
    const el = box.current;
    if (!el || !target) return;
    el.scrollTo({ left: target.entry.place.map.x * W - el.clientWidth / 2, top: target.entry.place.map.y * H - el.clientHeight * 0.55, behavior: smooth ? 'smooth' : 'auto' });
  };
  const started = useRef(false);
  useLayoutEffect(() => {
    if (!W) return;
    if (!started.current) { started.current = true; goTo(false); }
    update.current();
  }, [W]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Nebel über den Stufen, die noch nicht offen sind.
  const fog = list.filter((m) => m.state === 'fog');
  const fogBottom = fog.length ? Math.max(...fog.map((m) => m.entry.place.map.y)) + 0.07 : 0;
  const fogTop = fog.length ? Math.min(...fog.map((m) => m.entry.place.map.y)) : 0;
  const nextStage = fog.length ? Math.min(...fog.map((m) => m.entry.lock.stage)) : 0;
  const left = entries.filter((e) => (e.place.stage || 3) === stage).reduce((n, e) => n + Math.max(0, Math.min(e.total, PER_PLACE) - e.done), 0);
  const chipY = fogBottom - fogTop > 0.12 ? (fogTop + fogBottom - 0.07) / 2 : fogBottom + 0.01;
  const lead = target && WORLD.byId.get(target.entry.place.people[0]);

  return (
    <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
      <div ref={box} className="map-scroll" onScroll={onScroll}>
        {W > 0 && (
          <div className="map-plane" style={{ width: W, height: H }}>
            <img src={asset(MAP.src)} alt="" draggable={false} className="map-img" />
            {fog.length > 0 && (
              <>
                <div className="map-fog" style={{ height: `${fogBottom * 100}%` }} aria-hidden="true" />
                <span className="map-fog-chip" style={{ top: `${chipY * 100}%` }}>
                  <Icon name="lock" size={13} strokeWidth={3} /> AB STUFE {nextStage}{left > 0 ? ` · NOCH ${left} LEVEL` : ''}
                </span>
              </>
            )}
            {list.map((m) => (
              <Marker key={m.entry.place.id} m={m} onTap={setSel}
                refFn={(el) => { if (el) marks.current.set(m.entry.place.id, el); else marks.current.delete(m.entry.place.id); }} />
            ))}
          </div>
        )}
      </div>
      {away && target && (
        <button type="button" className="map-back a-fade" onClick={() => goTo(true)}>
          {lead && <Face character={lead} size={30} />}
          ZUM {target.entry.place.name.toUpperCase()}
          <Icon name="chevron-down" size={18} strokeWidth={3} />
        </button>
      )}
      <PlaceSheet m={sel} stage={stage} onClose={() => setSel(null)} onOpen={onOpen} />
    </div>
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

  if (stage > seen) {
    const fresh = entries.filter((e) => e.place.stage === stage).map((e) => e.place.name);
    return <WorldGrows stage={stage} places={fresh} onNext={() => update((s) => ({ ...s, progress: { ...s.progress, worldStage: stage } }))} />;
  }

  return (
    <div className="screen">
      <PathHeader xpFrom={anim?.xpFrom} streakBump={anim?.streakBump} onMenu={() => setSettings(true)} />
      <WorldMap entries={entries} stage={stage} onOpen={onOpenNode} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}
