import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { Button } from '../ds/Button.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Mascot } from '../ds/feedback.jsx';
import { HeartsMeter } from '../ds/progress.jsx';
import { addDays, dayKey, weekdayMon } from '../engine/dates.js';
import { PathHeader } from './Home.jsx';
import { SettingsSheet } from './Settings.jsx';
import { doneTodayCount, msToNextHeart, nextDueDay, nextOpenPart, lessonParts } from '../engine/game.js';
import { cap, days, formatDuration, numWord } from '../lib/format.js';

const center = { flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'safe center', textAlign: 'center', padding: '16px var(--gutter-screen)' };
const lead = { font: 'var(--type-body-l)', color: 'var(--text-muted)', maxWidth: 290 };
const title = { font: 'var(--weight-black) 28px/1.15 var(--font-display)', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-ink)', margin: '18px 0 8px', textWrap: 'balance' };
const rise = (d) => ({ animation: `spur-rise 360ms var(--ease-out) ${d}ms both` });
const pop = (d) => ({ animation: `spur-popin 520ms var(--ease-bounce) ${d}ms both` });

/** Miro groß; schläft er, steigen kleine Zs auf (R.3: Bild statt Text-Screen). */
function MiroState({ pose, size = 190, zzz = false }) {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flex: '0 0 auto', ...pop(0) }}>
      <span className="rm-static" style={{ display: 'inline-flex', animation: 'spur-bob 3.2s ease-in-out 600ms infinite' }}>
        <Mascot pose={pose} size={size} />
      </span>
      {zzz && [0, 1, 2].map((i) => (
        <span key={i} aria-hidden="true" className="rm-hide"
          style={{ position: 'absolute', right: 18 - i * 6, top: 22 - i * 4, font: `var(--weight-black) ${14 + i * 5}px var(--font-display)`, color: 'var(--spur-brand)',
            animation: `state-zzz 3s ease-out ${i * 1000}ms infinite both` }}>z</span>
      ))}
    </span>
  );
}

const foot = { padding: '0 var(--gutter-screen) calc(28px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 10 };

/** 2c Alles erledigt: Tagesziel voll, nichts mehr fällig. Miro schläft, Zs steigen auf. */
export function AllDone({ onVoluntary, onPath, onContinue, next: nextNode, anim }) {
  const { state, index } = useStore();
  const [menu, setMenu] = useState(false);
  const goal = state.settings.dailyGoal;
  const done = doneTodayCount(state.progress);
  const next = nextDueDay(index, state);
  let text = 'Neue Karten warten, wenn du magst. Miro legt sich solange hin.';
  if (next) {
    const when = next.inDays === 1 ? 'morgen' : next.inDays === 2 ? 'übermorgen' : `in ${next.inDays} Tagen`;
    text = next.count === 1
      ? `Die nächste Karte wird ${when} fällig. Miro legt sich solange hin.`
      : `Die nächsten ${numWord(next.count)} Karten werden ${when} fällig. Miro legt sich solange hin.`;
  }
  return (
    <div className="screen">
      <PathHeader xpFrom={anim?.xpFrom} streakBump={anim?.streakBump} onMenu={() => setMenu(true)} />
      <div style={center}>
        <MiroState pose="sleepy" zzz />
        <h2 style={{ ...title, ...rise(200) }}>Für heute ist alles gemerkt</h2>
        <p style={{ ...lead, margin: '0 0 22px', ...rise(280) }}>{text}</p>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px 8px 10px', borderRadius: 'var(--radius-pill)',
          background: 'var(--spur-green-soft)', color: 'var(--spur-green-shade)', font: 'var(--type-label)', fontWeight: 900, ...pop(400) }}>
          {done >= goal && (
            <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--spur-green)', color: '#fff', display: 'grid', placeItems: 'center' }}>
              <Icon name="check" size={15} strokeWidth={3.4} />
            </span>
          )}
          Tagesziel {Math.min(done, goal)}/{goal}
        </div>
      </div>
      <div style={foot}>
        {nextNode && (() => {
          // Angefangenes Level: direkt mit dem nächsten Teil weitermachen.
          const part = nextOpenPart(index, state, nextNode.id);
          const of = lessonParts(index, nextNode.id).length;
          const label = part && of > 1 && part.n > 1 ? `Weiter mit Teil ${part.n} von „${nextNode.lesson.title}“` : `Weiter mit „${nextNode.lesson.title}“`;
          return <Button full onClick={onContinue}>{label}</Button>;
        })()}
        <Button variant="secondary" full onClick={onVoluntary}>Freiwillige Runde</Button>
        <Button variant="ghost" size="md" full onClick={onPath}>Zum Pfad</Button>
      </div>
      <SettingsSheet open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}

const LETTER = ['M', 'D', 'M', 'D', 'F', 'S', 'S'];

/** 4d Streak gerissen — einmalig nach einer Lücke, ohne Vorwurf. Woche zeigt die Lücke. */
export function StreakBroken({ onNext }) {
  const { state } = useStore();
  const pend = state.progress.pendingStreakBroken;
  const longest = pend?.longest || state.progress.longestStreak;
  const was = pend?.was || 0;
  const today = dayKey();
  const practiced = new Set(state.progress.practicedDays || []);
  // Die letzten 7 Tage bis heute: geübt ✓, verpasst ✗ (nur nach dem letzten Übungstag), heute offen.
  const lastDay = [...practiced].sort().pop();
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    const kind = key === today ? 'today' : practiced.has(key) ? 'done' : lastDay && key > lastDay ? 'miss' : 'none';
    return { key, kind, d: LETTER[weekdayMon(key)] };
  });
  return (
    <div className="screen">
      <div style={{ ...center, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
        <MiroState pose="disappointed" />
        <h2 style={{ ...title, ...rise(200) }}>Deine Serie ist gerissen</h2>
        <p style={{ ...lead, margin: '0 0 22px', maxWidth: 300, ...rise(280) }}>
          {was > 1 ? `${days(was)} waren es. ` : ''}Deine Karten sind noch alle da, nur die Zählung fängt neu an.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          {week.map((w, i) => (
            <span key={w.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, ...rise(380 + i * 50) }}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff',
                background: w.kind === 'done' ? 'var(--state-streak)' : w.kind === 'miss' ? 'var(--spur-coral)' : 'var(--surface-locked)',
                boxShadow: w.kind === 'today' ? 'inset 0 0 0 3px var(--state-streak)' : undefined }}>
                {w.kind === 'done' && <Icon name="check" size={18} strokeWidth={3.2} />}
                {w.kind === 'miss' && <Icon name="x" size={16} strokeWidth={3.4} />}
              </span>
              <span style={{ font: 'var(--type-label)', fontWeight: 800, color: w.kind === 'today' ? 'var(--state-streak)' : 'var(--text-subtle)' }}>{w.kind === 'today' ? 'Heute' : w.d}</span>
            </span>
          ))}
        </div>
        {longest > 1 && (
          <p style={{ font: 'var(--type-label)', fontWeight: 800, color: 'var(--text-subtle)', marginTop: 20, display: 'inline-flex', alignItems: 'center', gap: 6, ...rise(800) }}>
            <Icon name="trophy" size={16} strokeWidth={2.6} /> Längste Serie: {days(longest)}, die bleibt stehen
          </p>
        )}
      </div>
      <div style={{ ...foot, paddingTop: 24 }}>
        <Button full onClick={onNext} style={{ '--btn-bg': 'var(--spur-fox)', '--btn-edge': 'var(--spur-fox-shade)' }}>Neu anfangen</Button>
      </div>
    </div>
  );
}

/** 2f Aufmerksamkeit aufgebraucht: Miro macht ein Nickerchen, Wiederholungen gehen immer. */
export function HeartsEmpty({ onReviews, onPath }) {
  const { state } = useStore();
  const [menu, setMenu] = useState(false);
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 20000);
    return () => clearInterval(id);
  }, []);
  const p = state.progress;
  const back = p.hearts > 0;
  const wait = msToNextHeart(p);
  return (
    <div className="screen">
      <PathHeader onMenu={() => setMenu(true)} />
      <div style={center}>
        <MiroState pose={back ? 'neutral' : 'sleepy'} zzz={!back} />
        <HeartsMeter value={p.hearts} size={26} style={{ marginTop: 10, ...rise(160) }} />
        <h2 style={{ ...title, ...rise(220) }}>{back ? cap('weiter geht’s') : 'Keine Herzen mehr'}</h2>
        <p aria-live="polite" style={{ ...lead, margin: 0, ...rise(300) }}>
          {back ? 'Ein Herz ist wieder da. Neue Gespräche gehen wieder.' : `Miro macht ein Nickerchen. In ${formatDuration(wait)} ist ein Herz wieder da.`}
        </p>
        {!back && (
          <div style={{ width: '100%', marginTop: 22, display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', padding: 14,
            borderRadius: 'var(--radius-lg)', border: '2px solid var(--border-default)', background: 'var(--surface-card)', ...rise(400) }}>
            <span style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--spur-brand)', color: '#fff', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
              <Icon name="rotate-ccw" size={24} strokeWidth={2.6} />
            </span>
            <span className="stack" style={{ gap: 2 }}>
              <span style={{ font: 'var(--type-headline)', fontWeight: 900 }}>Wiederholen geht immer</span>
              <span style={{ font: 'var(--type-label)', color: 'var(--text-muted)' }}>Wiederholungen kosten kein Herz.</span>
            </span>
          </div>
        )}
      </div>
      <div style={foot}>
        <Button full onClick={onReviews}>Wiederholen</Button>
        <Button variant="ghost" size="md" full onClick={onPath}>Später</Button>
      </div>
      <SettingsSheet open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}
