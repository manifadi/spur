import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Button } from '../ds/Button.jsx';
import { OptionTile, Switch, TextField } from '../ds/core.jsx';
import { Mascot, Sheet } from '../ds/feedback.jsx';
import { notificationsSupported, requestNotificationPermission, registerBackgroundReminder } from '../lib/reminders.js';
import { ttsSupported } from '../lib/tts.js';
import { cleanName, withName } from '../engine/name.js';
import { rhythmOf } from '../engine/rhythm.js';
import { useBackup } from '../lib/backup.js';
import { BackupSheet, RestoreSheet, when } from './Backup.jsx';
import { enablePush, disablePush, testPush, pushSupported } from '../lib/push.js';

const TIMES = [
  { v: '08:00', label: '08:00 — morgens' },
  { v: '12:30', label: '12:30 — Mittagspause' },
  { v: '18:00', label: '18:00 — Feierabend' },
  { v: '19:30', label: '19:30 — nach dem Essen' },
  { v: '21:00', label: '21:00 — vor dem Schlafen' },
];
const GOALS = [
  { v: 1, title: '1 Karte', description: 'Locker — hält den Streak' },
  { v: 3, title: '3 Karten', description: 'Normal — etwa 5 Minuten', badge: 'Empfohlen' },
  { v: 5, title: '5 Karten', description: 'Ehrgeizig — etwa 9 Minuten' },
  { v: 8, title: '8 Karten', description: 'Viel — nur an guten Tagen' },
];
const TRACKS = [
  { v: 'listen', title: 'Zuhören', description: 'Beiläufige Details aus Gesprächen behalten', icon: 'ear', tone: 'listen' },
  { v: 'read', title: 'Lesen', description: 'Texte aus dem Kopf wiedergeben', icon: 'book-open', tone: 'read' },
  { v: 'both', title: 'Beides', description: 'Im Wechsel, ein Pfad', icon: 'sparkles', tone: 'brand' },
];

const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, padding: '12px 0', background: 'none', border: 'none', borderBottom: '2px solid var(--border-default)', cursor: 'pointer', textAlign: 'left', width: '100%', color: 'var(--text-ink)' };
const rowLabel = { font: 'var(--type-body)', fontSize: 'var(--text-body-l)', fontWeight: 800, color: 'var(--text-ink)' };
const rowValue = { display: 'flex', alignItems: 'center', gap: 6, font: 'var(--type-body)', fontWeight: 700, color: 'var(--text-link)' };

function isDark(theme) {
  return theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}

/** 1j Einstellungen als Bottom-Sheet über dem Pfad, mit 2g / 2h / 2i als Unterseiten. */
export function SettingsSheet({ open, onClose, start = 'main' }) {
  const { state, setSettings, resetProgress } = useStore();
  const s = state.settings;
  const [view, setView] = useState(start);
  const [goal, setGoal] = useState(s.dailyGoal);
  const [permNote, setPermNote] = useState(null);
  const [name, setName] = useState(s.name || '');
  useEffect(() => { if (open) { setView(start); setGoal(s.dailyGoal); setName(s.name || ''); setPermNote(null); } }, [open, start]); // eslint-disable-line react-hooks/exhaustive-deps

  // Direkt als Unterseite geöffnet (Profil-Tab): Zurück schließt das Sheet.
  const backedUp = useBackup();
  const back = () => (start === 'main' ? setView('main') : onClose());

  if (view === 'backup') return <BackupSheet open={open} onClose={back} onRestore={() => setView('restore')} />;
  if (view === 'restore') return <RestoreSheet open={open} onClose={() => setView('backup')} onDone={() => setView('backup')} />;

  if (view === 'goal') {
    return (
      <Sheet open={open} contentKey={view} title="Tagesziel" onClose={back}>
        <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', marginTop: -8 }}>Fällige Wiederholungen zählen immer mit — auch über dem Ziel.</p>
        <div className="stack" style={{ gap: 10 }} role="radiogroup">
          {GOALS.map((g) => <OptionTile key={g.v} icon="feather" title={g.title} description={g.description} badge={g.badge} selected={goal === g.v} onSelect={() => setGoal(g.v)} />)}
        </div>
        <Button full onClick={() => { setSettings({ dailyGoal: goal }); back(); }}>Übernehmen</Button>
      </Sheet>
    );
  }

  if (view === 'name') {
    const save = () => { setSettings({ name: cleanName(name) }); back(); };
    return (
      <Sheet open={open} contentKey={view} title="Wie heißt du?" onClose={back}>
        <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', marginTop: -8 }}>Deine Leute im Viertel sprechen dich dann mit Namen an, in Nachrichten und beim Wiedersehen.</p>
        <TextField value={name} onChange={(e) => setName(e.target.value)} rows={1} placeholder="Dein Vorname" aria-label="Dein Vorname" maxLength={24} autoComplete="given-name" enterKeyHint="done"
          hint="Bleibt auf diesem Gerät." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }} />
        <Button full onClick={save}>Übernehmen</Button>
      </Sheet>
    );
  }

  if (view === 'reminder') {
    const rhythm = rhythmOf(state.cards);
    const pick = async (v) => {
      if (v) {
        const perm = await requestNotificationPermission();
        if (perm === 'denied') setPermNote('Mitteilungen sind für spur gerade blockiert. Du kannst sie in den Geräte-Einstellungen erlauben.');
        else if (perm === 'unsupported') setPermNote('Dieses Gerät erlaubt spur hier keine Mitteilungen. Auf dem iPhone klappt es erst, wenn spur zum Home-Bildschirm hinzugefügt ist.');
        else { setPermNote(null); registerBackgroundReminder(); }
      } else { setPermNote(null); disablePush(); }
      setSettings({ reminder: v });
      if (v) enablePush({ ...state, settings: { ...state.settings, reminder: v } });
    };
    const probe = async () => {
      setPermNote('Einen Moment …');
      const r = await testPush({ ...state, settings: { ...state.settings, reminder: s.reminder || '18:00' } });
      setPermNote(r?.ok ? `Unterwegs: „${withName(r.title, s.name)}“` : 'Das hat nicht geklappt. Ist spur am Home-Bildschirm und sind Mitteilungen erlaubt?');
    };
    return (
      <Sheet open={open} contentKey={view} title="Erinnerungszeit" onClose={back}>
        <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', marginTop: -8 }}>Miro und deine Leute aus dem Viertel melden sich bis zu dreimal am Tag – nur, wenn du noch nicht geübt hast. {rhythm ? 'Neben deiner Wunschzeit richten sie sich danach, wann du meist übst.' : 'Sobald du ein paar Tage geübt hast, passen sich die Zeiten an dich an.'} Nach einer Pause kommen sie seltener.</p>
        <div className="stack" role="radiogroup">
          {TIMES.map((t) => (
            <button key={t.v} type="button" role="radio" aria-checked={s.reminder === t.v} onClick={() => pick(t.v)} style={row}>
              <span style={rowLabel}>{t.label}</span>
              {s.reminder === t.v && <span style={{ color: 'var(--select-fg)', display: 'inline-flex' }}><Icon name="check" strokeWidth={3} /></span>}
            </button>
          ))}
          <button type="button" role="radio" aria-checked={!s.reminder} onClick={() => pick(null)} style={{ ...row, borderBottom: 'none' }}>
            <span style={{ ...rowLabel, color: 'var(--text-muted)' }}>Gar nicht erinnern</span>
            {!s.reminder && <span style={{ color: 'var(--select-fg)', display: 'inline-flex' }}><Icon name="check" strokeWidth={3} /></span>}
          </button>
        </div>
        {permNote && <p role="status" style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--spur-coral-shade)' }}>{permNote}</p>}
        <p style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-subtle)' }}>
          Die Erinnerungen kommen über einen kleinen Push-Dienst. Er kennt nur deine Erinnerungszeit, wann du meist und zuletzt geübt hast, deine Serie und die Namen deiner Leute im Viertel. Deinen Namen und deine Antworten kennt er nicht.
        </p>
        {s.reminder && pushSupported() && <Button variant="secondary" full onClick={probe}>Probe-Mitteilung schicken</Button>}
      </Sheet>
    );
  }

  if (view === 'track') {
    return (
      <Sheet open={open} contentKey={view} title="Training" onClose={back}>
        <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', marginTop: -8 }}>Deine Karten und ihre Intervalle bleiben erhalten.</p>
        <div className="stack" style={{ gap: 10 }} role="radiogroup">
          {TRACKS.map((t) => <OptionTile key={t.v} icon={t.icon} tone={t.tone} title={t.title} description={t.description} selected={s.track === t.v} onSelect={() => setSettings({ track: t.v })} />)}
        </div>
        <Button full onClick={back}>Fertig</Button>
      </Sheet>
    );
  }

  if (view === 'reset') {
    const streak = state.progress.streak;
    return (
      <Sheet open={open} contentKey={view} title="Wirklich zurücksetzen?" onClose={back}>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-ink)', marginTop: -8 }}>
          {streak > 1 ? `Alle Karten, ihre Intervalle und dein Streak von ${streak} Tagen verschwinden.` : 'Alle Karten und ihre Intervalle verschwinden.'} Der Pfad fängt wieder bei Kapitel 1 an.{backedUp ? ' Auch deine Sicherung beginnt dann neu.' : ''}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--state-wrong-soft)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
          <span style={{ color: 'var(--spur-coral-shade)', display: 'inline-flex' }}><Icon name="alert-triangle" /></span>
          <span style={{ font: 'var(--type-body)', color: 'var(--spur-coral-shade)' }}>Das lässt sich nicht rückgängig machen.</span>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <Button variant="wrong" full onClick={async () => { await resetProgress(); onClose(); }}>Ja, alles zurücksetzen</Button>
          <Button variant="ghost" size="md" full onClick={back}>Doch nicht</Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} contentKey={view} title="Profil" onClose={onClose}>
      <div style={{ marginTop: -4 }}><ProfileBody onView={setView} /></div>
    </Sheet>
  );
}

/** Profil und Einstellungen (Sheet über dem Pfad oder Tab „Profil“). onView öffnet eine Unterseite. */
export function ProfileBody({ onView }) {
  const { state, setSettings } = useStore();
  const s = state.settings;
  const setView = onView;
  const trackLabel = TRACKS.find((t) => t.v === s.track)?.title;
  const p = state.progress;
  const backup = useBackup();
  const learned = Object.keys(state.cards || {}).length;
  return (
      <div className="stack" style={{ gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ width: 64, height: 64, borderRadius: '50%', overflow: 'hidden', background: 'var(--spur-brand-soft)', flex: '0 0 auto', display: 'grid', placeItems: 'center' }}>
            <Mascot pose="head" size={64} interactive={false} />
          </span>
          <span className="stack" style={{ gap: 2 }}>
            <span style={{ font: 'var(--weight-black) 24px/1.15 var(--font-display)', color: 'var(--text-ink)' }}>{s.name || 'Du'}</span>
            <span style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)' }}>{backup ? `Gesichert: ${when(backup.at)}` : 'Liegt nur auf diesem Gerät'}</span>
          </span>
        </div>

        <section className="stack" style={{ gap: 10 }}>
          <h3 style={groupTitle}>Übersicht</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Stat icon="flame" color="var(--state-streak)" value={p.streak} label={p.streak === 1 ? 'Tag in Folge' : 'Tage in Folge'} />
            <Stat icon="feather" color="var(--spur-amber)" value={p.xp} label="Federn" />
            <Stat icon="trophy" color="var(--spur-amber-shade)" value={p.longestStreak} label="Längste Serie" />
            <Stat icon="brain" color="var(--spur-brand)" value={learned} label="Dinge gemerkt" />
          </div>
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <h3 style={groupTitle}>Lernen</h3>
          <div style={box}>
            <button type="button" style={boxRow} onClick={() => setView('name')}>
              <span style={rowLabel}>Dein Name</span>
              <span style={rowValue}>{s.name || 'Eintragen'}<Icon name="chevron-right" /></span>
            </button>
            <button type="button" style={boxRow} onClick={() => setView('track')}>
              <span style={rowLabel}>Training</span>
              <span style={rowValue}>{trackLabel}<Icon name="chevron-right" /></span>
            </button>
            <button type="button" style={boxRow} onClick={() => setView('goal')}>
              <span style={rowLabel}>Tagesziel</span>
              <span style={rowValue}>{s.dailyGoal} {s.dailyGoal === 1 ? 'Karte' : 'Karten'}<Icon name="chevron-right" /></span>
            </button>
            {notificationsSupported() && (
              <button type="button" style={boxRow} onClick={() => setView('reminder')}>
                <span style={rowLabel}>Erinnerung</span>
                <span style={rowValue}>{s.reminder || 'Aus'}<Icon name="chevron-right" /></span>
              </button>
            )}
          </div>
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <h3 style={groupTitle}>App</h3>
          <div style={box}>
            <button type="button" style={boxRow} onClick={() => setView('backup')}>
              <span style={rowLabel}>Sicherung</span>
              <span style={{ ...rowValue, ...(backup?.problem && { color: 'var(--spur-coral-shade)' }) }}>{backup?.problem === 'anderes' ? 'Bitte ansehen' : backup?.problem ? 'Wartet' : backup ? 'An' : 'Aus'}<Icon name="chevron-right" /></span>
            </button>
            {ttsSupported() && (
              <div style={{ ...boxRow, cursor: 'default' }}>
                <span style={rowLabel}>Miro liest vor</span>
                <Switch checked={s.tts} label="Miro liest vor" onChange={(v) => setSettings({ tts: v })} />
              </div>
            )}
            <div style={{ ...boxRow, cursor: 'default' }}>
              <span style={rowLabel}>Töne</span>
              <Switch checked={s.sounds} label="Töne" onChange={(v) => setSettings({ sounds: v })} />
            </div>
            <div style={{ ...boxRow, cursor: 'default' }}>
              <span style={rowLabel}>Dark Mode</span>
              <Switch checked={isDark(s.theme)} label="Dark Mode" onChange={(v) => setSettings({ theme: v ? 'dark' : 'light' })} />
            </div>
            <div style={{ ...boxRow, cursor: 'default' }}>
              <span className="stack" style={{ gap: 1 }}>
                <span style={rowLabel}>Neues Viertel (Beta)</span>
                <span style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)' }}>Orte und Menschen statt Pfad</span>
              </span>
              <Switch checked={!!s.viertel} label="Neues Viertel (Beta)" onChange={(v) => setSettings({ viertel: v })} />
            </div>
          </div>
        </section>

        <div style={box}>
          <button type="button" onClick={() => setView('reset')}
            style={{ ...boxRow, color: 'var(--spur-coral)', justifyContent: 'flex-start', font: 'var(--type-body)', fontSize: 'var(--text-body-l)', fontWeight: 800 }}>
            <Icon name="rotate-ccw" />
            Fortschritt zurücksetzen
          </button>
        </div>
        <span style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-subtle)', textAlign: 'center' }}>spur 1.0 · Stand {__BUILD__}</span>
      </div>
  );
}

const groupTitle = { font: 'var(--weight-black) 20px/1.2 var(--font-display)', color: 'var(--text-ink)', margin: 0 };
const box = { border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)', padding: '0 16px', background: 'var(--surface-card)', display: 'flex', flexDirection: 'column' };
const boxRow = { ...row, borderBottom: '2px solid var(--border-default)', marginBottom: -2 };

/** Kachel wie im Duolingo-Profil: Symbol links, große Zahl, kleine Beschriftung. */
function Stat({ icon, color, value, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 12px', border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)', background: 'var(--surface-card)' }}>
      <span style={{ color, display: 'inline-flex' }}><Icon name={icon} size={26} strokeWidth={2.4} fill={icon === 'flame' || icon === 'feather' ? 'currentColor' : 'none'} /></span>
      <span className="stack" style={{ gap: 0, minWidth: 0 }}>
        <span style={{ font: 'var(--weight-black) 20px/1.15 var(--font-display)', color: 'var(--text-ink)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        <span style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      </span>
    </div>
  );
}
