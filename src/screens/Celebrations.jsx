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
import { Confetti, buzz } from '../lib/fx.jsx';
import { MiroRig } from '../world/MiroRig.jsx';

const rise = (delay, ms = 320) => ({ animation: `spur-rise ${ms}ms ${EASE.soft} ${delay}ms both` });
const popin = (delay, ms = 420) => ({ animation: `spur-popin ${ms}ms ${EASE.bounce} ${delay}ms both` });
const center = { flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'safe center', textAlign: 'center', padding: 'calc(24px + env(safe-area-inset-top)) var(--gutter-screen) 0', position: 'relative', zIndex: 2 };
const bottom = (delay) => ({ padding: '24px var(--gutter-screen) calc(28px + env(safe-area-inset-bottom))', position: 'relative', zIndex: 2, ...rise(delay) });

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

/** Strahlenkranz hinter Miro (dreht sich langsam). */
function Rays({ color = 'var(--spur-amber)' }) {
  return (
    <svg className="feier-rays" viewBox="-100 -100 200 200" aria-hidden="true">
      <g fill={color} opacity=".14">
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-8 -100H8z" transform={`rotate(${i * 30})`} />)}
      </g>
    </svg>
  );
}

/** 3d / 1i Lektionsende. Gefeiert (Strahlen, Konfetti, Miro flattert) ab 60 % Genauigkeit. */
export function SessionEnd({ result, onNext }) {
  const { state } = useStore();
  const acc = result.total ? Math.round(((result.good + result.partial * 0.5) / result.total) * 100) : 0;
  const party = acc >= 60 && result.kind !== 'popup';
  const perfect = acc === 100 && result.kind !== 'popup';
  const secs = Math.max(1, Math.round((result.ms || 0) / 1000));
  const xp = useCountUp(result.xp, { delay: 1000, duration: 700 });
  const accN = useCountUp(acc, { delay: 1150, duration: 700 });
  const secN = useCountUp(secs, { delay: 1300, duration: 700 });
  useEffect(() => {
    const t = setTimeout(() => {
      if (state.settings.sounds) sounds.done();
      if (party) buzz([30, 40, 30]);
    }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
      {party && <Confetti bursts={[{ at: 350, y: 230, n: perfect ? 130 : 90 }]} />}
      <div style={center}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 230, height: 220, flex: '0 0 auto', marginBottom: 4 }}>
          {party && <Rays />}
          <span className="feier-halo" aria-hidden="true" />
          {party ? (
            <MiroRig size={210} wings="flap" body="hop" enter={0} />
          ) : (
            <span style={{ position: 'relative', display: 'inline-flex', animation: `spur-popin 520ms ${EASE.bounce} 100ms both` }}>
              <Mascot pose="proud" size={150} />
            </span>
          )}
        </div>
        <h1 style={{ font: 'var(--weight-black) 30px/1.15 var(--font-display)', color: 'var(--spur-amber-shade)', letterSpacing: 'var(--tracking-tight)', textWrap: 'balance', ...rise(550, 420) }}>{headline}</h1>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: '8px 0 26px', maxWidth: 300, ...rise(650, 420) }}>{line}</p>
        <div style={{ display: 'flex', gap: 10, width: '100%' }} aria-label={`plus ${result.xp} Federn, ${acc} Prozent, Dauer ${clock(result.ms)}`}>
          <ResultTile label="Federn" color="var(--spur-amber)" icon="feather" value={`+${xp}`} delay={850} />
          <ResultTile label={praise} color="var(--spur-green)" icon="target" value={`${accN}%`} delay={1000} />
          <ResultTile label="Zeit" color="var(--spur-dove)" icon="timer" value={clock(secN * 1000)} delay={1150} />
        </div>
      </div>
      <div style={bottom(1400)}><Button full onClick={onNext}>Weiter</Button></div>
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

/* ---- Tagesziel geschafft ----------------------------------------------------------
   Ring füllt sich, Miro schwebt darin, dann Jingle, Konfetti und Federn fliegen zur Karte. */
export function DailyGoal({ onNext }) {
  const { state } = useStore();
  const goal = state.settings.dailyGoal;
  const done = state.progress.doneToday || goal;
  const [fill, setFill] = useState(prefersReducedMotion() ? 1 : 0);
  const cards = useCountUp(done, { delay: 1750, duration: 700 });
  useEffect(() => {
    const t1 = setTimeout(() => setFill(1), 200);
    const t2 = setTimeout(() => { if (state.settings.sounds) sounds.fanfare(); buzz(40); }, 1200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="screen">
      <Confetti bursts={[{ at: 1200, y: 220, n: 70 }]} />
      <div style={center}>
        <div style={{ position: 'relative', width: 210, height: 210, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
          <span className="rm-hide" aria-hidden="true" style={{ position: 'absolute', width: 190, height: 190, borderRadius: '50%', border: '6px solid var(--spur-green)', animation: `spur-burst 700ms ${EASE.soft} 1200ms both` }} />
          <GoalRing value={fill} size={200} thickness={16} tone="correct" style={popin(0, 520)}>
            <MiroRig size={156} wings="calm" body="idle" style={{ marginTop: -10 }} />
          </GoalRing>
        </div>
        <h1 style={{ font: 'var(--weight-black) 30px/1.15 var(--font-display)', color: 'var(--spur-green-shade)', letterSpacing: 'var(--tracking-tight)', marginTop: 22, ...rise(1300, 420) }}>Tagesziel erreicht!</h1>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: '8px 0 24px', maxWidth: 290, ...rise(1400, 420) }}>Alles, was du heute noch machst, ist Zugabe. Miro ist stolz auf dich.</p>
        <div style={{ display: 'flex', gap: 10, width: '100%' }} aria-label={`${done} von ${goal} Karten`}>
          <ResultTile label="Heute" color="var(--spur-green)" icon="check" value={`${cards} / ${goal}`} delay={1600} />
          <ResultTile label="Serie" color="var(--spur-amber)" icon="flame" value={`${state.progress.streak || 1}`} delay={1750} />
        </div>
      </div>
      <div style={bottom(2000)}><Button variant="correct" full onClick={onNext}>Weiter</Button></div>
    </div>
  );
}

/* ---- 3g Serie ----------------------------------------------------------------------
   Duolingo-Aufbau auf Orange: Flamme lodert auf, Zahl rollt von gestern auf heute, der heutige
   Punkt der Woche füllt sich, Miro fliegt von unten herein. */
const MILESTONE_TEXT = {
  7: 'Eine Woche ohne Lücke. Miro ist beeindruckt.',
  14: 'Zwei Wochen ohne Lücke. So fest sitzt inzwischen auch das Gemerkte.',
  30: 'Ein ganzer Monat. Das Gemerkte hat jetzt Wurzeln.',
  50: '50 Tage. Das ist keine Phase mehr, das ist Gewohnheit.',
  100: '100 Tage am Stück. Miro zieht den Hut — wenn er einen hätte.',
};

const DAILY_TEXT = (days) => (days === 1 ? 'Der erste Tag. Morgen machen wir zwei draus.'
  : days === 2 ? 'Zwei Tage am Stück. So fängt jede Gewohnheit an.'
  : days < 7 ? `${days} Tage am Stück. Schaffst du die ganze Woche?`
  : `${days} Tage am Stück. Miro zählt mit.`);

const WHITE_CHECK = <Icon name="check" size={20} strokeWidth={3.4} />;

/** Streak-Screen: einmal am Tag nach der ersten Runde (daily), groß bei Meilensteinen. */
export function StreakMilestone({ days, daily = false, onNext }) {
  const { state } = useStore();
  useEffect(() => {
    const t1 = setTimeout(() => { if (state.settings.sounds) sounds.streak(); buzz(40); }, 900);
    const t2 = setTimeout(() => buzz([20, 30, 20]), 1500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const week = useMemo(() => {
    const today = dayKey();
    const monday = addDays(today, -weekdayMon(today));
    const practiced = new Set(state.progress.practicedDays || []);
    return LETTER.map((d, i) => {
      const key = addDays(monday, i);
      return { d, key, today: key === today, done: key !== today && practiced.has(key) };
    });
  }, [state.progress.practicedDays]);
  const fox = 'var(--spur-fox)';
  return (
    <div className="screen" style={{ background: fox, color: '#fff' }}>
      <Confetti bursts={[{ at: 1500, y: 330, n: 70, colors: ['#fff', '#FFC800', '#FFE08A'] }]} />
      <div style={{ ...center, padding: 'calc(36px + env(safe-area-inset-top)) var(--gutter-screen) 0' }}>
        <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
          <span className="feier-anim" style={{ display: 'inline-flex', width: 210, height: 210, marginBottom: -36, transformOrigin: '50% 90%', animation: 'feier-flame-in .7s cubic-bezier(.34,1.56,.64,1) .1s both' }}>
            <svg viewBox="0 0 24 24" width="210" height="210" aria-hidden="true" style={{ overflow: 'visible' }}>
              <path className="feier-anim" fill="#fff" fillOpacity=".92" style={{ transformOrigin: '50% 95%', animation: 'feier-flick .5s ease-in-out infinite alternate' }}
                d="M12 2c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-8.5z" />
              <path className="feier-anim" fill="#FFC800" style={{ transformOrigin: '50% 95%', animation: 'feier-flick .38s ease-in-out infinite alternate-reverse' }}
                d="M12 13c1 1 2 2 2 3.5a2 2 0 0 1-4 0c0-1.2.8-2 2-3.5z" />
            </svg>
          </span>
          <MiroRig size={118} wings="calm" body="idle" enter={1900} sparks={false} style={{ position: 'absolute', right: -6, top: 92 }} />
        </div>
        <div style={{ height: 112, overflow: 'hidden', font: 'var(--weight-black) 104px/112px var(--font-display)', fontVariantNumeric: 'tabular-nums' }} aria-label={`${days} Tage am Stück`}>
          <div className="feier-anim" style={{ display: 'flex', flexDirection: 'column', animation: days > 1 ? 'feier-roll .6s cubic-bezier(.34,1.56,.64,1) .9s both' : 'none' }}>
            {days > 1 && <span>{days - 1}</span>}<span>{days}</span>
          </div>
        </div>
        <span style={{ font: 'var(--weight-black) 26px/1.2 var(--font-display)', ...rise(1100, 420) }}>{days === 1 ? 'Tag in Folge!' : 'Tage in Folge!'}</span>
        <p style={{ font: 'var(--type-body-l)', fontWeight: 700, color: 'rgba(255,255,255,.92)', margin: '8px 0 0', maxWidth: 300, ...rise(1250, 420) }}>
          {(!daily && MILESTONE_TEXT[days]) || DAILY_TEXT(days)}
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 24 }}>
          {week.map((w) => (
            <span key={w.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <span className="feier-anim" style={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', color: fox,
                background: w.done ? '#fff' : 'rgba(255,255,255,.25)',
                ...(w.today ? { animation: 'feier-dot .45s cubic-bezier(.34,1.56,.64,1) 1.5s both' } : null) }}>
                {w.done && WHITE_CHECK}
                {w.today && <span style={{ display: 'inline-flex', ...popin(1650, 400) }}>{WHITE_CHECK}</span>}
              </span>
              <span style={{ font: 'var(--type-label)', fontWeight: 800, color: w.today ? '#fff' : 'rgba(255,255,255,.85)' }}>{w.today ? 'Heute' : w.d}</span>
            </span>
          ))}
        </div>
      </div>
      <div style={bottom(2100)}>
        <Button variant="inverse" full onClick={onNext} style={{ '--btn-accent': fox }}>{days < 7 ? 'Bin dabei' : 'Weiter'}</Button>
      </div>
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
  useEffect(() => {
    const t = setTimeout(() => { if (state.settings.sounds) sounds.fanfare(); buzz([30, 40, 30]); }, 550);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="screen">
      <Confetti bursts={[{ at: 550, y: 260, n: 110 }]} />
      <div style={center}>
        <MiroRig size={170} wings="flap" body="hop" enter={0} />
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

/* ---- Deine Welt wird größer (Plan 2.4, Prototyp feiern-animiert.html s4) --------------
   Die Karte zoomt aus einem Nebel-Spot heraus, Miro fliegt quer drüber, dann kommt von unten
   die Karte mit der neuen Stufe und den neuen Orten. */
const STAGE_NAMES = ['Haus', 'Block', 'Viertel', 'Stadt'];
// Mittlere Höhe der Orte jeder Stufe auf der Weltkarte (Anteil der Bildhöhe, Stufe 1 unten, aus
// den `map`-Punkten in world.json). Die Feier zoomt aus der vorigen Stufe heraus.
const BAND_Y = [0.76, 0.42, 0.26, 0.09];

export function WorldGrows({ stage, places = [], onNext }) {
  const { state } = useStore();
  useEffect(() => {
    const t1 = setTimeout(() => { if (state.settings.sounds) sounds.world(); }, 500);
    const t2 = setTimeout(() => buzz([30, 50, 30, 50, 60]), 2600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const name = STAGE_NAMES[stage - 1] || 'Viertel';
  const by = BAND_Y[Math.max(0, stage - 2)] ?? 0.5;
  const fy = `${Math.round(by * 100)}%`;
  // Die Karte füllt die volle Höhe (object-fit: cover), Höhen-Anteile gelten darum 1:1 auf dem Bildschirm.
  const fyScreen = fy;
  const list = places.length > 2 ? `${places.slice(0, -1).join(', ')} und ${places[places.length - 1]}` : places.join(' und ');
  return (
    <div className="screen" style={{ background: '#6E8A4E', overflow: 'hidden' }}>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <div className="feier-anim" style={{ position: 'absolute', inset: 0, transformOrigin: `50% ${fy}`, animation: 'world-zoom 2.2s cubic-bezier(.65,0,.35,1) .4s both' }}>
          <img src={asset('map/welt-karte.webp')} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </div>
        <div className="feier-anim rm-hide" style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% ${fyScreen}, rgba(20,18,48,0) 0, rgba(20,18,48,0) 26%, rgba(20,18,48,.55) 27%)`,
          animation: 'world-fog 2.2s cubic-bezier(.65,0,.35,1) .4s both' }} />
      </div>
      <span className="feier-anim" style={{ position: 'absolute', left: -130, top: 180, zIndex: 4, animation: 'world-fly 2.6s cubic-bezier(.45,0,.55,1) .6s both' }}>
        <MiroRig size={110} wings="flap" body={null} sparks={false} />
      </span>
      <Confetti bursts={[{ at: 2600, y: 420, n: 120 }]} />
      <div className="feier-anim" style={{ position: 'absolute', left: 14, right: 14, bottom: 'calc(16px + env(safe-area-inset-bottom))', zIndex: 6, background: 'var(--surface-card)', borderRadius: 24,
        padding: '22px 18px 18px', textAlign: 'center', boxShadow: '0 12px 30px -10px rgba(0,0,0,.35)', animation: 'world-sheet .6s var(--ease-out) 2.7s both' }}>
        <span style={{ display: 'inline-block', background: 'var(--accent-xp-soft)', color: 'var(--badge-amber-fg, #9A6500)', font: 'var(--type-overline)', fontWeight: 900, letterSpacing: '.08em', padding: '5px 11px', borderRadius: 999 }}>
          STUFE {stage} VON 4
        </span>
        <h2 style={{ font: 'var(--weight-black) 26px/1.15 var(--font-display)', color: 'var(--text-ink)', margin: '10px 0 6px' }}>Deine Welt wird größer</h2>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: 0 }}>
          {list ? `Jetzt warten ${list} auf dich.` : `Dein ${name} wartet auf dich.`}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, margin: '16px 0 18px', font: 'var(--type-label)', fontWeight: 900, color: 'var(--text-subtle)' }}>
          {STAGE_NAMES.map((n, i) => (
            <span key={n} style={{ display: 'contents' }}>
              {i > 0 && <span>›</span>}
              <span style={{ padding: '5px 9px', borderRadius: 10,
                background: i + 1 < stage ? 'var(--spur-green-soft)' : i + 1 === stage ? 'var(--spur-brand)' : 'var(--surface-sunken)',
                color: i + 1 < stage ? 'var(--spur-green-shade)' : i + 1 === stage ? '#fff' : undefined }}>
                {n}{i + 1 < stage ? ' ✓' : ''}
              </span>
            </span>
          ))}
        </div>
        <Button full onClick={onNext}>{name} erkunden</Button>
      </div>
    </div>
  );
}
