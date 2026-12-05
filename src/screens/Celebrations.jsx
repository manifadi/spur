import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Button } from '../ds/Button.jsx';
import { Badge, Card } from '../ds/core.jsx';
import { Mascot } from '../ds/feedback.jsx';
import { GoalRing } from '../ds/progress.jsx';
import { chapterNumber, nextChapterAfter } from '../engine/game.js';
import { addDays, dayKey, weekdayMon } from '../engine/dates.js';
import { prefersReducedMotion, useCountUp, EASE } from '../lib/motion.js';
import { sounds } from '../lib/sound.js';
import { WORLD, personTone } from '../lib/voice.js';
import { portraitOf } from '../engine/world.js';
import { reunionWhen } from '../lib/format.js';

const rise = (delay, ms = 320) => ({ animation: `spur-rise ${ms}ms ${EASE.soft} ${delay}ms both` });
const popin = (delay, ms = 420) => ({ animation: `spur-popin ${ms}ms ${EASE.bounce} ${delay}ms both` });
const center = { flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'safe center', textAlign: 'center', padding: 'calc(24px + env(safe-area-inset-top)) var(--gutter-screen) 0', position: 'relative', zIndex: 2 };
const bottom = (delay) => ({ padding: '24px var(--gutter-screen) calc(28px + env(safe-area-inset-bottom))', position: 'relative', zIndex: 2, ...rise(delay) });

/* ---- 3d Federregen ------------------------------------------------------------ */
const FEATHERS = Array.from({ length: 9 }, (_, i) => {
  const r = (n) => (Math.sin(i * 97.3 + n * 13.1) + 1) / 2;
  return {
    size: 20 + Math.round(r(1) * 14),
    outer: { position: 'absolute', top: -40, left: `${(8 + (i / 8) * 80 + (r(2) - 0.5) * 8).toFixed(1)}%`, display: 'inline-flex', color: 'var(--spur-amber)', opacity: 0.9,
      animation: `spur-drop ${Math.round(4200 + r(4) * 1800)}ms linear ${Math.round(r(5) * 2400)}ms both` },
    inner: { display: 'inline-flex', animation: `spur-sway ${Math.round(1100 + r(3) * 600)}ms cubic-bezier(.45,0,.55,1) ${Math.round(-r(6) * 1200)}ms infinite alternate` },
  };
});

/** Ergebnis-Kachel wie bei Duolingo: farbiger Rahmen mit Überschrift, darunter der Wert. */
function ResultTile({ label, color, icon, value, delay }) {
  return (
    <div style={{ flex: 1, minWidth: 0, borderRadius: 'var(--radius-lg)', background: color, border: `2px solid ${color}`, overflow: 'hidden', ...popin(delay, 460) }}>
      <div style={{ font: 'var(--type-overline)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-wide)', color: color === 'var(--spur-amber)' ? 'var(--on-amber)' : '#fff', padding: '6px 4px 5px', textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
      <div style={{ background: 'var(--surface-card)', borderRadius: 'calc(var(--radius-lg) - 3px)', padding: '12px 6px 13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color }}>
        <Icon name={icon} size={20} strokeWidth={2.4} />
        <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: color === 'var(--spur-amber)' ? 'var(--spur-amber-shade)' : color, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</span>
      </div>
    </div>
  );
}

const clock = (ms) => {
  const sec = Math.max(1, Math.round((ms || 0) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

/** 3d / 1i Lektionsende. Federregen nur bei 100 % und ohne "Bewegung reduzieren". */
export function SessionEnd({ result, onNext }) {
  const { state } = useStore();
  const acc = result.total ? Math.round(((result.good + result.partial * 0.5) / result.total) * 100) : 0;
  const perfect = acc === 100 && !prefersReducedMotion() && result.kind !== 'popup';
  const xp = useCountUp(result.xp, { delay: perfect ? 700 : 500, duration: 900 });
  useEffect(() => { if (state.settings.sounds) sounds.done(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pd = result.partDone;
  const headline = result.kind === 'popup' ? 'Kurzer Test geschafft!'
    : result.lessonDone ? 'Level geschafft!'
    : pd && pd.of > 1 ? `Teil ${pd.n} von ${pd.of} geschafft!`
    : perfect ? 'Alles gemerkt!' : 'Runde geschafft!';
  let line;
  if (result.good === result.total) line = result.total === 1 ? 'Die Karte saß.' : `Alle ${result.total} Karten saßen.`;
  else if (result.good === 0) line = 'Heute war es zäh. Genau dafür kommen die Karten wieder — ganz ohne Vorwurf.';
  else line = `${result.good} von ${result.total} Karten saßen. Der Rest kommt bald wieder.`;
  const praise = acc >= 90 ? 'Stark' : acc >= 60 ? 'Gut' : 'Genauigkeit';

  return (
    <div className="screen">
      {perfect && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }} aria-hidden="true">
          {FEATHERS.map((f, i) => (
            <span key={i} style={f.outer}><span style={f.inner}><Icon name="feather" size={f.size} fill="var(--accent-xp-soft)" /></span></span>
          ))}
        </div>
      )}
      <div style={center}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 190, height: 180, flex: '0 0 auto', marginBottom: 6 }}>
          <span className="rm-hide" aria-hidden="true" style={{ position: 'absolute', width: 160, height: 160, borderRadius: '50%', background: 'var(--accent-xp-soft)', ...popin(150, 520) }} />
          <span style={{ position: 'relative', display: 'inline-flex', animation: perfect ? `spur-jump 760ms ${EASE.jump} 300ms 2 both` : `spur-popin 520ms ${EASE.bounce} 100ms both` }}>
            <Mascot pose={perfect ? 'cheering' : 'proud'} size={130} />
          </span>
        </div>
        <h1 style={{ font: 'var(--weight-black) 30px/1.15 var(--font-display)', color: 'var(--spur-amber-shade)', letterSpacing: 'var(--tracking-tight)', textWrap: 'balance', ...rise(350) }}>{headline}</h1>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: '8px 0 26px', maxWidth: 300, ...rise(450) }}>{line}</p>
        <div style={{ display: 'flex', gap: 10, width: '100%' }} aria-label={`plus ${result.xp} Federn, ${acc} Prozent, Dauer ${clock(result.ms)}`}>
          <ResultTile label="Federn" color="var(--spur-amber)" icon="feather" value={`+${xp}`} delay={600} />
          <ResultTile label={praise} color="var(--spur-green)" icon="target" value={`${acc}%`} delay={720} />
          <ResultTile label="Zeit" color="var(--spur-dove)" icon="timer" value={clock(result.ms)} delay={840} />
        </div>
      </div>
      <div style={bottom(900)}><Button full onClick={onNext}>Weiter</Button></div>
    </div>
  );
}

/* ---- Wiedersehen ------------------------------------------------------------------
   Nach der Runde mit einer Figur, die ein Porträt hat: Wann du sie wiedertriffst.
   Vorbild Duolingo: ein Gedanke pro Screen, Figur groß mit Sprechblase, eine große Angabe,
   darunter die Woche als Punkte (wie beim Streak-Screen). Der Tag kommt aus der
   Wiederholungsplanung (srs.js), es ist also wirklich der Tag, an dem das Gespräch fällig wird. */

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;
// Gesicht im Porträt (Anteil von Breite/Höhe), gleich für alle Gemini-Figuren (gleicher Bildaufbau).
const FACE = { x: 0.508, y: 0.233, w: 0.42 };
const WEEKDAY = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const LETTER = ['M', 'D', 'M', 'D', 'F', 'S', 'S'];

/** Runder Kopf-Ausschnitt aus dem Porträt. */
function FaceDot({ character, size, mood = 'freut', style }) {
  const w = size / FACE.w;
  const h = w * (857 / 640);
  return (
    <span style={{ position: 'relative', width: size, height: size, borderRadius: '50%', overflow: 'hidden', flex: '0 0 auto', background: personTone(character.id).soft, ...style }}>
      <img src={asset(portraitOf(character, mood))} alt="" draggable={false}
        style={{ position: 'absolute', width: w, maxWidth: 'none', left: size / 2 - FACE.x * w, top: size / 2 - FACE.y * h }} />
    </span>
  );
}

export function Reunion({ reunion, onNext }) {
  const c = WORLD.byId.get(reunion.characterId);
  const tone = personTone(c.id);
  const today = dayKey();
  const { days } = reunion;
  const when = reunionWhen(days);
  const day = WEEKDAY[weekdayMon(reunion.due)];
  const bye = days === 1 ? 'Bis morgen!' : days <= 6 ? `Bis ${day}!` : 'Bis bald!';
  const week = days <= 6 ? Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i);
    return { key, d: LETTER[weekdayMon(key)], today: i === 0, meet: i === days };
  }) : null;

  return (
    <div className="screen">
      <div style={center}>
        <SpeechBubbleTop style={{ ...rise(250) }}>{bye} Dann frag ich dich, was du noch weißt.</SpeechBubbleTop>
        <div aria-hidden="true" style={{ position: 'relative', width: 200, height: 214, flex: '0 0 auto', marginTop: 14, ...popin(0, 520) }}>
          <span style={{ position: 'absolute', left: 4, right: 4, bottom: 0, height: 192, borderRadius: '50%', background: tone.soft }} />
          <span style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '0 0 100px 100px' }}>
            <img src={asset(portraitOf(c, 'freut'))} alt="" draggable={false}
              style={{ position: 'absolute', width: 236, maxWidth: 'none', left: -18, top: -6 }} />
          </span>
        </div>
        {reunion.place && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: -14, position: 'relative', padding: '5px 12px', borderRadius: 'var(--radius-pill)',
            background: 'var(--surface-card)', border: '2px solid var(--border-default)', font: 'var(--type-label)', fontWeight: 800, color: tone.shade, ...rise(300) }}>
            <Icon name="map-pin" size={14} strokeWidth={2.6} />{reunion.place}
          </span>
        )}
        <h1 style={{ font: 'var(--weight-black) 40px/1.1 var(--font-display)', color: 'var(--spur-brand)', letterSpacing: 'var(--tracking-tight)', marginTop: 18, ...rise(400) }}>{when}</h1>
        <p style={{ font: 'var(--type-headline)', color: 'var(--text-ink)', marginTop: 4, ...rise(450) }}>siehst du {c.name} wieder</p>
        {week && (
          <div style={{ display: 'flex', gap: 8, marginTop: 26 }} aria-label={`${when}, ${day}`}>
            {week.map((w, i) => (
              <span key={w.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                {w.meet ? (
                  <FaceDot character={c} size={38} style={{ boxShadow: `0 0 0 3px var(--surface-page), 0 0 0 5px ${tone.solid}`, ...popin(900, 460) }} />
                ) : (
                  <span style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: w.today ? 'var(--spur-brand)' : 'var(--surface-locked)', color: '#fff', ...(w.today ? popin(700, 420) : rise(600 + i * 40)) }}>
                    {w.today && <Icon name="check" size={18} strokeWidth={3} />}
                  </span>
                )}
                <span style={{ font: 'var(--type-label)', fontWeight: w.meet || w.today ? 900 : 700, color: w.meet ? tone.shade : w.today ? 'var(--spur-brand)' : 'var(--text-subtle)' }}>{w.today ? 'Heute' : w.d}</span>
              </span>
            ))}
          </div>
        )}
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: '24px 0 0', maxWidth: 300, ...rise(1000) }}>
          Genau dann, wenn es langsam verblasst. So bleibt es am längsten hängen.
        </p>
      </div>
      <div style={bottom(1100)}><Button full onClick={onNext}>Weiter</Button></div>
    </div>
  );
}

/** Sprechblase über der Figur, Spitze nach unten in die Mitte. */
function SpeechBubbleTop({ children, style }) {
  return (
    <div style={{ position: 'relative', maxWidth: 290, background: 'var(--surface-card)', border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)',
      padding: '12px 16px', font: 'var(--type-headline)', fontSize: 17, color: 'var(--text-ink)', textWrap: 'balance', ...style }}>
      {children}
      <span aria-hidden="true" style={{ position: 'absolute', left: 'calc(50% - 7px)', bottom: -9, width: 14, height: 14, background: 'var(--surface-card)',
        borderLeft: '2px solid var(--border-default)', borderBottom: '2px solid var(--border-default)', transform: 'rotate(-45deg)' }} />
    </div>
  );
}

/* ---- Tagesziel geschafft ---------------------------------------------------------- */
export function DailyGoal({ onNext }) {
  const { state } = useStore();
  const goal = state.settings.dailyGoal;
  const [fill, setFill] = useState(prefersReducedMotion() ? 1 : 0);
  useEffect(() => {
    const t = setTimeout(() => setFill(1), 450);
    if (state.settings.sounds) setTimeout(() => sounds.fanfare(), 900);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="screen">
      <div style={center}>
        <div style={{ position: 'relative', width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
          <span className="rm-hide" aria-hidden="true" style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: '6px solid var(--spur-green)', animation: `spur-burst 700ms ${EASE.soft} 1050ms both` }} />
          <GoalRing value={fill} size={176} thickness={14} tone="correct" style={popin(0, 520)}>
            <span style={{ display: 'inline-flex', marginTop: 6 }}><Mascot pose="cheering" size={112} interactive={false} /></span>
          </GoalRing>
        </div>
        <div className="stack" style={{ alignItems: 'center', gap: 8, marginTop: 22, ...rise(950) }}>
          <span className="overline" style={{ color: 'var(--spur-green-shade)' }}>Tagesziel · {goal} {goal === 1 ? 'Karte' : 'Karten'}</span>
          <h2 style={{ font: 'var(--type-title)', textWrap: 'balance' }}>Tagesziel geschafft!</h2>
          <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', maxWidth: 290 }}>Alles, was du heute noch machst, ist Zugabe. Miro ist zufrieden.</p>
        </div>
      </div>
      <div style={bottom(1100)}><Button variant="correct" full onClick={onNext}>Weiter</Button></div>
    </div>
  );
}

/* ---- 3g Streak-Meilenstein ------------------------------------------------------ */
const FLAME_OUTER = [
  'M60 126 C30 126 14 104 18 80 C22 58 40 46 44 20 C58 34 64 48 62 62 C70 56 74 46 74 36 C94 54 106 78 102 96 C98 114 82 126 60 126 Z',
  'M60 126 C30 126 14 104 18 80 C22 58 44 42 52 14 C62 32 66 48 62 62 C70 54 76 44 80 34 C96 54 106 78 102 96 C98 114 82 126 60 126 Z',
  'M60 126 C30 126 14 104 18 80 C22 58 36 48 38 24 C54 36 62 50 62 62 C70 58 72 50 70 40 C92 56 106 78 102 96 C98 114 82 126 60 126 Z',
];
const FLAME_INNER = [
  'M60 122 C45 122 38 110 40 98 C42 86 52 80 54 66 C64 76 74 88 74 100 C74 112 68 122 60 122 Z',
  'M60 122 C45 122 38 110 40 98 C42 86 54 76 60 60 C68 74 74 88 74 100 C74 112 68 122 60 122 Z',
  'M60 122 C45 122 38 110 40 98 C42 86 50 82 50 70 C62 78 74 88 74 100 C74 112 68 122 60 122 Z',
];
const morph = (paths, dur) => (
  <animate attributeName="d" dur={dur} repeatCount="indefinite" calcMode="spline" keyTimes="0;0.33;0.66;1"
    keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1" values={[paths[0], paths[1], paths[2], paths[0]].join(';')} />
);

const MILESTONE_TEXT = {
  7: 'Eine Woche ohne Lücke. Miro ist beeindruckt.',
  14: 'Zwei Wochen ohne Lücke. So fest sitzt inzwischen auch das Gemerkte.',
  30: 'Ein ganzer Monat. Das Gemerkte hat jetzt Wurzeln.',
  50: '50 Tage. Das ist keine Phase mehr, das ist Gewohnheit.',
  100: '100 Tage am Stück. Miro zieht den Hut — wenn er einen hätte.',
};

const DAILY_TEXT = (days) => (days === 1 ? 'Der erste Tag. Morgen machen wir zwei draus.'
  : days === 2 ? 'Zwei Tage am Stück. So fängt jede Gewohnheit an.'
  : `${days} Tage am Stück. Miro zählt mit.`);

/** Streak-Screen: einmal am Tag nach der ersten Runde (daily), groß bei Meilensteinen. */
export function StreakMilestone({ days, daily = false, onNext }) {
  const { state } = useStore();
  const reduced = prefersReducedMotion();
  useEffect(() => { if (state.settings.sounds) setTimeout(() => sounds.fanfare(), 850); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const week = useMemo(() => {
    const today = dayKey();
    const monday = addDays(today, -weekdayMon(today));
    const practiced = new Set(state.progress.practicedDays || []);
    return ['M', 'D', 'M', 'D', 'F', 'S', 'S'].map((d, i) => {
      const key = addDays(monday, i);
      return { d, key, today: key === today, done: key !== today && practiced.has(key) };
    });
  }, [state.progress.practicedDays]);
  return (
    <div className="screen" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 var(--gutter-screen)' }}>
      <div style={{ ...center, padding: 'calc(24px + env(safe-area-inset-top)) 0 0', width: '100%' }}>
        <span style={{ display: 'inline-flex', color: 'var(--state-streak)', ...popin(0, 520) }}>
          <span className="rm-static" style={{ display: 'inline-flex', width: 120, height: 132, transformOrigin: '50% 100%', animation: 'spur-flicker 1400ms ease-in-out 600ms infinite, spur-glow 1800ms ease-in-out 600ms infinite' }}>
            <svg width="120" height="132" viewBox="0 0 120 132" aria-hidden="true">
              <path d={FLAME_OUTER[0]} fill="var(--state-streak)">{!reduced && morph(FLAME_OUTER, '1.6s')}</path>
              <path d={FLAME_INNER[0]} fill="var(--accent-xp-soft)">{!reduced && morph(FLAME_INNER, '1.2s')}</path>
            </svg>
          </span>
        </span>
        <div style={{ position: 'relative', height: 88, overflow: 'hidden', marginTop: 14, width: 180 }} aria-label={`${days} Tage am Stück`}>
          <span style={{ position: 'absolute', inset: 0, font: 'var(--weight-black) 80px/88px var(--font-display)', color: 'var(--state-streak)', animation: `spur-outup 360ms var(--ease-in-out) 800ms both` }}>{days - 1}</span>
          <span style={{ position: 'absolute', inset: 0, font: 'var(--weight-black) 80px/88px var(--font-display)', color: 'var(--state-streak)', animation: `spur-inup 420ms ${EASE.bounce} 900ms both` }}>{days}</span>
        </div>
        <span style={{ font: 'var(--type-headline)', color: 'var(--text-muted)', marginTop: 2 }}>{days === 1 ? 'Tag am Stück' : 'Tage am Stück'}</span>
        <div style={{ display: 'flex', gap: 8, marginTop: 30 }}>
          {week.map((w) => (
            <span key={w.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <span style={{ position: 'relative', width: 38, height: 38, borderRadius: '50%', background: 'var(--surface-locked)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {w.done && <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'var(--state-streak)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><Icon name="check" size={18} strokeWidth={3} /></span>}
                {w.today && <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'var(--state-streak)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', ...popin(1100, 460) }}><Icon name="flame" size={18} fill="currentColor" /></span>}
              </span>
              <span style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-subtle)' }}>{w.d}</span>
            </span>
          ))}
        </div>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: '26px 0 0', maxWidth: 290, ...rise(1200) }}>
          {(!daily && MILESTONE_TEXT[days]) || DAILY_TEXT(days)}
        </p>
      </div>
      <div style={{ ...bottom(1300), width: '100%', padding: '24px 0 calc(28px + env(safe-area-inset-bottom))' }}><Button full onClick={onNext}>Weiter</Button></div>
    </div>
  );
}

/* ---- 3c ∞ freigeschaltet --------------------------------------------------------- */
export function InfinityUnlocked({ days, onNext }) {
  return (
    <div className="screen" style={{ padding: '0 var(--gutter-screen)' }}>
      <div style={{ ...center, padding: 'calc(24px + env(safe-area-inset-top)) 0 0' }}>
        <div style={{ position: 'relative', width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
          <div className="rm-hide" style={{ position: 'absolute', display: 'flex', gap: 8, color: 'var(--state-heart)', animation: 'spur-squeeze 520ms cubic-bezier(.55,0,.8,.3) 700ms both' }}>
            {[0, 1, 2, 3, 4].map((i) => <Icon key={i} name="heart" size={32} fill="currentColor" />)}
          </div>
          <span className="rm-hide" style={{ position: 'absolute', width: 150, height: 150, borderRadius: '50%', border: '6px solid var(--spur-amber)', animation: `spur-burst 700ms ${EASE.soft} 1350ms both` }} />
          <span style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', background: 'var(--accent-xp-soft)', ...popin(1250, 500) }} />
          <span style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--state-heart)', ...popin(1300, 560) }}>
            <Icon name="heart" size={112} fill="currentColor" />
            <span style={{ position: 'absolute', top: 34, color: '#fff', display: 'inline-flex' }}><Icon name="infinity" size={40} strokeWidth={3} /></span>
          </span>
        </div>
        <div className="stack" style={{ alignItems: 'center', gap: 8, marginTop: 24, ...rise(1500) }}>
          <span className="overline" style={{ color: 'var(--badge-amber-fg, var(--spur-amber-shade))' }}>{days} Tage am Stück</span>
          <h2 style={{ font: 'var(--type-title)', textWrap: 'pretty' }}>Heute hast du unendlich Aufmerksamkeit.</h2>
          <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', maxWidth: 290 }}>Bis Mitternacht kosten Fehler kein Herz. Miro passt auf.</p>
        </div>
      </div>
      <div style={{ ...bottom(1650), padding: '24px 0 calc(28px + env(safe-area-inset-bottom))' }}><Button full onClick={onNext}>Weiter</Button></div>
    </div>
  );
}

/* ---- 4b Kapitel geschafft --------------------------------------------------------- */
const TRACK_NAME = { listen: 'Zuhören', read: 'Lesen', mixed: 'Gemischt' };

export function ChapterDone({ chapterId, onNext }) {
  const { state, index } = useStore();
  const chapter = index.chapters.find((c) => c.id === chapterId);
  const num = chapterNumber(index, state, chapterId);
  const next = nextChapterAfter(index, state, chapterId);
  const lessons = chapter.lessons.filter((l) => l.type !== 'checkpoint').length;
  const cardsN = chapter.lessons.reduce((n, l) => n + (index.lessons.get(l.id)?.cardIds.length || 0), 0);
  const tone = chapter.track;
  const shade = `var(--track-${tone}-shade)`;
  const soft = `var(--track-${tone}-soft)`;
  const words = ['Null', 'Eine', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht'];
  return (
    <div className="screen">
      <div style={center}>
        <span style={{ display: 'inline-flex', animation: `spur-jump 760ms ${EASE.jump} 900ms 1 both` }}><Mascot pose="proud" size={130} /></span>
        <div style={{ position: 'relative', width: '100%', height: 84, marginTop: 22 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 16px', borderRadius: 'var(--radius-lg)', background: soft, textAlign: 'left', animation: `spur-fadeout 320ms ${EASE.soft} 500ms both` }}>
            <span className="stack" style={{ gap: 2 }}>
              <span className="overline" style={{ color: shade }}>Kapitel {num}</span>
              <span style={{ font: 'var(--type-headline)' }}>{chapter.title}</span>
            </span>
            <Badge tone={tone} variant="solid" size="sm">{TRACK_NAME[tone]}</Badge>
          </div>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 16px', borderRadius: 'var(--radius-lg)', background: 'var(--spur-amber)', boxShadow: 'var(--shadow-edge-amber)', textAlign: 'left', animation: `spur-softin 420ms ${EASE.bounce} 500ms both` }}>
            <span className="stack" style={{ gap: 2 }}>
              <span className="overline" style={{ color: 'var(--on-amber)', opacity: 0.8 }}>Kapitel {num} · geschafft</span>
              <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: 'var(--on-amber)' }}>{chapter.title}</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: '50%', background: '#fff', color: 'var(--spur-amber-shade)' }}><Icon name="check" strokeWidth={3} /></span>
          </div>
        </div>
        <h2 style={{ font: 'var(--type-title)', margin: '24px 0 6px', textWrap: 'pretty', ...rise(1100) }}>{words[lessons] || lessons} Lektionen, {cardsN} Karten im Gedächtnis.</h2>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', maxWidth: 300, ...rise(1200) }}>Die Karten kommen weiter wieder, auch wenn du schon im nächsten Kapitel bist.</p>
        {next && (
          <div style={{ width: '100%', marginTop: 24, ...rise(1200) }}>
            <Card tone={next.track} padding={14} elevated={false} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span className="stack" style={{ gap: 2, textAlign: 'left' }}>
                <span className="overline" style={{ color: `var(--track-${next.track}-shade)` }}>Als Nächstes · Kapitel {num + 1}</span>
                <span style={{ font: 'var(--type-headline)' }}>{next.title}</span>
              </span>
              <Icon name="unlock" />
            </Card>
          </div>
        )}
      </div>
      <div style={bottom(1300)}><Button full onClick={onNext}>{next ? `Weiter zu Kapitel ${num + 1}` : 'Zum Pfad'}</Button></div>
    </div>
  );
}
