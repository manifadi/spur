// 2.3 Untere Navigation (Figma-Reihe „Tabs“ T1–T4): Viertel · Üben · Kontakte · Profil.
// Nur mit „Neues Viertel“; der alte Pfad bleibt ohne Navigation. Üben und Kontakte sind erste
// Fassungen: Üben zeigt „Fällig heute“ und die Techniken (kommen in Phase 5), Kontakte die
// Leute, die du schon getroffen hast (Kontaktbuch mit Fakten in 4.2).
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Viertel } from './Viertel.jsx';
import { ProfileBody, SettingsSheet } from './Settings.jsx';
import { dueCardIds } from '../engine/game.js';
import { contactsOf, portraitOf, initials } from '../engine/world.js';
import { WORLD, personTone } from '../lib/voice.js';
import { reunionWhen } from '../lib/format.js';
import { dayKey, daysBetween } from '../engine/dates.js';
import { sounds } from '../lib/sound.js';

const TABS = [
  { id: 'viertel', label: 'Viertel', icon: 'map-pin' },
  { id: 'ueben', label: 'Üben', icon: 'brain' },
  { id: 'kontakte', label: 'Kontakte', icon: 'users' },
  { id: 'profil', label: 'Profil', icon: 'user' },
];

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;
const pageTitle = { font: 'var(--weight-black) 28px/1.15 var(--font-display)', color: 'var(--text-ink)', letterSpacing: 'var(--tracking-tight)', margin: 0 };
const secTitle = { font: 'var(--weight-black) 20px/1.2 var(--font-display)', color: 'var(--text-ink)', margin: '24px 0 10px' };
const page = { flex: 1, minHeight: 0, overflowY: 'auto', padding: 'calc(20px + env(safe-area-inset-top)) var(--gutter-screen) 24px' };

/** Zeile mit farbigem Symbol links (Duolingo-Liste). */
function Item({ icon, bg, title, text, onClick, locked, right, style }) {
  const El = onClick ? 'button' : 'div';
  return (
    <El type={onClick ? 'button' : undefined} onClick={onClick} className={onClick ? 'tile' : undefined}
      style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: 14, textAlign: 'left', borderRadius: 'var(--radius-lg)',
        border: '2px solid var(--border-default)', background: 'var(--surface-card)', color: 'var(--text-ink)', opacity: locked ? 0.55 : 1, ...style }}>
      <span style={{ width: 52, height: 52, borderRadius: 14, background: locked ? 'var(--surface-locked)' : bg, color: '#fff', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
        <Icon name={locked ? 'lock' : icon} size={26} strokeWidth={2.6} />
      </span>
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <span style={{ font: 'var(--type-headline)', fontWeight: 900 }}>{title}</span>
        <span style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)' }}>{text}</span>
      </span>
      {right}
    </El>
  );
}

function Ueben({ onReviews }) {
  const { state, index } = useStore();
  const due = dueCardIds(index, state).length;
  const readChapters = index.chapters.filter((c) => c.track === 'read').length;
  return (
    <div style={page}>
      <h1 style={pageTitle}>Üben</h1>
      <Item icon="clock" bg="var(--spur-amber)" title="Fällig heute"
        text={due ? `${due} ${due === 1 ? 'Frage wartet' : 'Fragen warten'} auf ein Wiedersehen` : 'Alles wiederholt. Morgen geht es weiter.'}
        onClick={due ? onReviews : undefined}
        right={due ? <Icon name="chevron-right" size={22} /> : null}
        style={{ marginTop: 14, background: 'var(--accent-xp-soft)', borderColor: 'var(--spur-amber)' }} />
      <h2 style={secTitle}>Techniken</h2>
      <div className="stack" style={{ gap: 10 }}>
        <Item icon="book-open" bg="var(--track-read)" title="Lesen und behalten" text={`${readChapters} Kapitel · ziehen bald hierher`} locked />
        <Item icon="map-pin" bg="var(--spur-brand)" title="Gedächtnispalast" text="Dinge in Räumen ablegen · kommt bald" locked />
        <Item icon="users" bg="var(--spur-dove)" title="Namen und Gesichter" text="Ab 5 Kontakten" locked />
        <Item icon="hash" bg="var(--spur-fox)" title="Zahlen und Listen" text="Kommt bald" locked />
      </div>
      <p style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-subtle)', marginTop: 18 }}>
        Die Lese-Übungen findest du solange im Pfad: „Neues Viertel“ im Profil ausschalten.
      </p>
    </div>
  );
}

/** Kopf einer Figur: Porträt-Ausschnitt oder Initialen. */
export function Face({ character, size = 52 }) {
  const t = personTone(character.id);
  const src = portraitOf(character, 'neutral');
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flex: '0 0 auto', position: 'relative', background: t.soft,
      display: 'grid', placeItems: 'center', color: t.fg, font: 'var(--type-title)', fontSize: size * 0.34 }}>
      {src ? <img src={asset(src)} alt="" draggable={false} style={{ position: 'absolute', width: size * 2.4, maxWidth: 'none', left: size / 2 - 0.508 * size * 2.4, top: size / 2 - 0.233 * size * 2.4 * (857 / 640) }} />
        : <span style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: t.solid }}>{initials(character.name)}</span>}
    </span>
  );
}

function Kontakte({ onReviews }) {
  const { state, index } = useStore();
  const list = contactsOf(WORLD, index, state.cards);
  const all = WORLD.places.reduce((n, p) => n + p.people.length, 0);
  const today = dayKey();
  return (
    <div style={page}>
      <h1 style={pageTitle}>Kontakte</h1>
      <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', margin: '4px 0 0' }}>{list.length} von {all} Leuten getroffen</p>
      {list.length === 0 ? (
        <Item icon="users" bg="var(--spur-dove)" title="Noch niemand" text="Hör jemandem im Viertel zu, dann steht er hier." style={{ marginTop: 16 }} />
      ) : (
        <div className="stack" style={{ gap: 10, marginTop: 16 }}>
          {list.map((c) => {
            const d = c.due ? daysBetween(today, c.due) : null;
            const dueNow = d != null && d <= 0;
            return (
              <button key={c.character.id} type="button" className="tile" onClick={dueNow ? onReviews : undefined} disabled={!dueNow}
                style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 12, textAlign: 'left', width: '100%', borderRadius: 'var(--radius-lg)', opacity: 1, cursor: dueNow ? 'pointer' : 'default' }}>
                <Face character={c.character} />
                <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                  <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: 'var(--text-ink)' }}>{c.character.name}</span>
                  <span style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.place.name} · {c.known} von {c.total} gemerkt
                  </span>
                </span>
                <span style={{ flex: '0 0 auto', padding: '5px 10px', borderRadius: 'var(--radius-pill)', font: 'var(--type-label)', fontWeight: 900,
                  background: dueNow ? 'var(--accent-xp-soft)' : 'var(--surface-sunken)', color: dueNow ? 'var(--badge-amber-fg)' : 'var(--text-muted)' }}>
                  {dueNow ? 'Fällig' : d != null ? reunionWhen(d) : '–'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Profil() {
  const [sub, setSub] = useState(null);
  return (
    <div style={page}>
      <h1 style={{ ...pageTitle, marginBottom: 16 }}>Profil</h1>
      <ProfileBody onView={setSub} />
      <SettingsSheet open={!!sub} start={sub || 'main'} onClose={() => setSub(null)} />
    </div>
  );
}

function BottomNav({ tab, onTab }) {
  const { state } = useStore();
  return (
    <nav aria-label="Bereiche" style={{ display: 'flex', justifyContent: 'space-around', gap: 4, padding: '8px 10px calc(8px + env(safe-area-inset-bottom))',
      borderTop: '2px solid var(--border-default)', background: 'var(--surface-card)', flex: '0 0 auto' }}>
      {TABS.map((t) => {
        const on = t.id === tab;
        return (
          <button key={t.id} type="button" aria-current={on ? 'page' : undefined} onClick={() => { if (!on && state.settings.sounds) sounds.select(); onTab(t.id); }}
            style={{ flex: 1, maxWidth: 84, height: 54, borderRadius: 14, border: on ? '2px solid var(--spur-brand)' : '2px solid transparent', cursor: 'pointer',
              background: on ? 'var(--spur-brand-soft)' : 'transparent', color: on ? 'var(--spur-brand)' : 'var(--text-subtle)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, font: 'var(--type-overline)', fontWeight: 900 }}>
            <Icon name={t.icon} size={24} strokeWidth={2.6} />
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}

/** Startseite mit „Neues Viertel“: Inhalt des Tabs oben, Navigation unten. */
export function TabShell({ tab = 'viertel', onTab, anim, onOpenNode, onReviews }) {
  return (
    <div className="screen">
      <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
        {tab === 'viertel' && <Viertel anim={anim} onOpenNode={onOpenNode} />}
        {tab === 'ueben' && <Ueben onReviews={onReviews} />}
        {tab === 'kontakte' && <Kontakte onReviews={onReviews} />}
        {tab === 'profil' && <Profil />}
      </div>
      <BottomNav tab={tab} onTab={onTab} />
    </div>
  );
}
