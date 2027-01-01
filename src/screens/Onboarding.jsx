import { useState } from 'react';
import { useStore } from '../store.jsx';
import { Button } from '../ds/Button.jsx';
import { Switch } from '../ds/core.jsx';
import { Mascot, SpeechBubble } from '../ds/feedback.jsx';
import { Icon } from '../ds/Icon.jsx';
import { ProgressBar } from '../ds/progress.jsx';
import { RestoreSheet } from './Backup.jsx';
import { MiroRig } from '../world/MiroRig.jsx';
import { requestNotificationPermission, registerBackgroundReminder, notificationsSupported } from '../lib/reminders.js';
import { sounds } from '../lib/sound.js';

// R.5 Begrüßung (Figma-Reihe „Begrüßung“ B2–B5): Miro begrüßt → So geht’s → Tagesziel →
// erstes Gespräch. Danach startet direkt das Gespräch mit Emre am Flohmarkt (onDone('first')),
// das Viertel ist ab dann die Startseite.

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;
const page = { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflowY: 'auto', padding: 'calc(20px + env(safe-area-inset-top)) var(--gutter-screen) calc(24px + env(safe-area-inset-bottom))' };
const rise = (d) => ({ animation: `spur-rise 360ms var(--ease-out) ${d}ms both` });

const HOW = [
  { icon: 'volume-2', bg: 'var(--spur-dove)', title: 'Zuhören', text: 'Leute erzählen dir von sich. Der Text bleibt verdeckt.' },
  { icon: 'check', bg: 'var(--spur-brand)', title: 'Erinnern', text: 'Danach fragen sie dich, was du noch weißt.' },
  { icon: 'message-circle', bg: 'var(--spur-fox)', title: 'Wiedersehen', text: 'Nach 1, 2, 4 … Tagen triffst du sie wieder.' },
];

const GOALS = [
  { v: 1, label: '2 Min. am Tag', tag: 'Locker' },
  { v: 3, label: '5 Min. am Tag', tag: 'Normal' },
  { v: 5, label: '10 Min. am Tag', tag: 'Ernsthaft' },
  { v: 8, label: '15 Min. am Tag', tag: 'Intensiv' },
];
const REMINDER = '19:30';

/** Kopf mit Fortschrittsbalken und Zurück-Pfeil. */
function Head({ step, onBack }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
      <button type="button" onClick={onBack} aria-label="Zurück"
        style={{ border: 0, background: 'none', padding: 4, margin: -4, color: 'var(--text-subtle)', cursor: 'pointer', display: 'inline-flex' }}>
        <Icon name="chevron-left" size={26} strokeWidth={2.8} />
      </button>
      <div style={{ flex: 1 }}><ProgressBar value={step / 3} height={14} label={`Schritt ${step} von 3`} /></div>
    </div>
  );
}

/** Miro links, Sprechblase rechts (wie bei Duolingo im Onboarding). */
function MiroSays({ pose, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, marginBottom: 20 }}>
      <span className="a-popin" style={{ display: 'inline-flex' }}><Mascot pose={pose} size={96} /></span>
      <SpeechBubble tail="left" style={{ flex: 1, marginBottom: 30, ...rise(150) }}>{children}</SpeechBubble>
    </div>
  );
}

export function Onboarding({ onDone }) {
  const { state, update } = useStore();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState(3);
  const [reminder, setReminder] = useState(null);
  const [note, setNote] = useState(null);
  const [restore, setRestore] = useState(false);
  const tap = () => { if (state.settings.sounds) sounds.select(); };

  const toggleReminder = async (on) => {
    if (!on) { setReminder(null); setNote(null); return; }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') { setReminder(REMINDER); setNote(null); registerBackgroundReminder(); }
    else {
      setReminder(null);
      setNote(perm === 'denied' ? 'Mitteilungen sind gerade blockiert. Du kannst sie in den Geräte-Einstellungen erlauben.'
        : 'Auf dem iPhone klappt die Erinnerung erst, wenn spur zum Home-Bildschirm hinzugefügt ist.');
    }
  };

  const finish = (start) => {
    update((s) => ({
      ...s,
      onboarded: true,
      settings: { ...s.settings, track: 'both', frequency: 'daily', reminder, dailyGoal: goal, viertel: true },
    }));
    onDone(start);
  };

  return (
    <div className="screen">
      {step === 0 && (
        <div className="phase-in" style={{ ...page, alignItems: 'center', textAlign: 'center' }}>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'safe center' }}>
            <div style={{ position: 'relative', maxWidth: 300, background: 'var(--surface-card)', border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)',
              padding: '14px 18px', font: 'var(--type-headline)', fontSize: 18, color: 'var(--text-ink)', textWrap: 'balance', ...rise(500) }}>
              Hi, ich bin Miro! Ich zeig dir mein Viertel. Hier wohnen Leute mit Geschichten.
              <span aria-hidden="true" style={{ position: 'absolute', left: 'calc(50% - 7px)', bottom: -9, width: 14, height: 14, background: 'var(--surface-card)',
                borderLeft: '2px solid var(--border-default)', borderBottom: '2px solid var(--border-default)', transform: 'rotate(-45deg)' }} />
            </div>
            <MiroRig size={230} wings="flap" body="hop" enter={0} style={{ marginTop: 18 }} />
          </div>
          <div style={{ width: '100%', ...rise(800) }}>
            <Button full onClick={() => { tap(); setStep(1); }}>Los geht’s</Button>
            <Button variant="ghost" size="md" full style={{ marginTop: 8 }} onClick={() => { tap(); setRestore(true); }}>Ich war schon einmal hier</Button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="phase-in" style={page}>
          <Head step={1} onBack={() => setStep(0)} />
          <MiroSays pose="listening">So trainierst du dein Gedächtnis bei mir:</MiroSays>
          <div className="stack" style={{ gap: 12 }}>
            {HOW.map((x, i) => (
              <div key={x.title} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, borderRadius: 'var(--radius-lg)', border: '2px solid var(--border-default)', background: 'var(--surface-card)', ...rise(250 + i * 110) }}>
                <span style={{ width: 52, height: 52, borderRadius: 14, background: x.bg, color: '#fff', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
                  <Icon name={x.icon} size={26} strokeWidth={2.6} />
                </span>
                <span className="stack" style={{ gap: 2 }}>
                  <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: 'var(--text-ink)' }}>{x.title}</span>
                  <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>{x.text}</span>
                </span>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, minHeight: 24 }} />
          <Button full onClick={() => { tap(); setStep(2); }}>Weiter</Button>
        </div>
      )}

      {step === 2 && (
        <div className="phase-in" style={page}>
          <Head step={2} onBack={() => setStep(1)} />
          <MiroSays pose="neutral">Wie viel Zeit hast du am Tag?</MiroSays>
          <div className="stack" style={{ gap: 10 }} role="radiogroup" aria-label="Tagesziel">
            {GOALS.map((g, i) => (
              <button key={g.v} type="button" role="radio" aria-checked={goal === g.v} className="tile"
                onClick={() => { tap(); setGoal(g.v); }}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 56, padding: '0 18px', textAlign: 'left', font: 'var(--type-headline)', fontWeight: 800, ...rise(200 + i * 70) }}>
                {g.label}<span style={{ fontWeight: 700, color: goal === g.v ? 'inherit' : 'var(--text-muted)' }}>{g.tag}</span>
              </button>
            ))}
          </div>
          {notificationsSupported() && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, padding: '14px 16px', borderRadius: 'var(--radius-lg)', border: '2px solid var(--border-default)', ...rise(500) }}>
              <span style={{ font: 'var(--type-headline)', fontWeight: 800 }}>Erinnerung um {REMINDER}</span>
              <Switch checked={!!reminder} label={`Erinnerung um ${REMINDER}`} onChange={toggleReminder} />
            </div>
          )}
          {note && <p role="status" style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)', marginTop: 8 }}>{note}</p>}
          <div style={{ flex: 1, minHeight: 24 }} />
          <Button full onClick={() => { tap(); setStep(3); }}>Weiter</Button>
        </div>
      )}

      {step === 3 && (
        <div className="phase-in" style={page}>
          <Head step={3} onBack={() => setStep(2)} />
          <MiroSays pose="cheering">Emre wartet schon auf dem Flohmarkt. Komm mit!</MiroSays>
          <div style={{ position: 'relative', height: 250, borderRadius: 'var(--radius-lg)', overflow: 'hidden', background: '#BFE3F2', flex: '0 0 auto', ...rise(250) }}>
            <img src={asset('scenes/flohmarkt-hinten.webp')} alt="" style={{ position: 'absolute', left: 0, top: -40, width: '100%' }} />
            <img src={asset('people/emre/emre-neutral.webp')} alt="Emre" className="rm-static" style={{ position: 'absolute', left: '50%', top: 36, width: 186, marginLeft: -93, animation: 'spur-bob 3s ease-in-out infinite' }} />
            <img src={asset('scenes/flohmarkt-vorne.webp')} alt="" style={{ position: 'absolute', left: 0, top: -40, width: '100%' }} />
          </div>
          <h2 style={{ font: 'var(--weight-black) 24px/1.2 var(--font-display)', color: 'var(--text-ink)', margin: '16px 0 4px', ...rise(350) }}>Flohmarkt im Park</h2>
          <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: 0, ...rise(400) }}>Emre verkauft alte Platten und hat zu jeder eine Geschichte. Etwa 4 Minuten.</p>
          <div style={{ flex: 1, minHeight: 24 }} />
          <div className="stack" style={{ gap: 8 }}>
            <Button variant="listen" full onClick={() => finish('first')}>Zu Emre</Button>
            <Button variant="ghost" size="md" full onClick={() => finish(null)}>Erst mal umschauen</Button>
          </div>
        </div>
      )}
      <RestoreSheet open={restore} onClose={() => setRestore(false)} onDone={() => { setRestore(false); onDone(null); }} />
    </div>
  );
}
