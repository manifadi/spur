import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Button } from '../ds/Button.jsx';
import { IconButton } from '../ds/IconButton.jsx';
import { Wordmark } from '../ds/core.jsx';
import { Mascot, SpeechBubble } from '../ds/feedback.jsx';
import { GoalRing, HeartCount, HeartsMeter, InfinityPill, PathNode, StreakPill, XPPill } from '../ds/progress.jsx';
import { XP } from '../engine/srs.js';
import { SettingsSheet } from './Settings.jsx';
import {
  buildPath, doneTodayCount, dueCardIds, hasAnyProgress, isInfinite, nextLessonAfter, daysSinceFirstSeen, pickPopup,
  lessonParts, isPartDone, leastRecentPart, msToNextHeart, xpTodayCount, memoryStats, MAX_HEARTS,
} from '../engine/game.js';
import { addDays, dayKey, daysBetween, weekdayMon } from '../engine/dates.js';
import { Sheet } from '../ds/feedback.jsx';
import { cap, daysAgoText, numWord, formatDuration, days as daysText } from '../lib/format.js';
import { prefersReducedMotion, useCountUp, usePresence, EASE } from '../lib/motion.js';

const OFFSETS = [0, 56, 82, 40, -14, -56, -82, -40];
const TRACK_NAME = { listen: 'Zuhören', read: 'Lesen', mixed: 'Gemischt' };

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.innerWidth < 360);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 360);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return narrow;
}

/* ---- Kopfzeile -------------------------------------------------------------- */
/** Woche Mo–So: geübte Tage mit Haken, heute hervorgehoben. */
function WeekRow({ practiced, today }) {
  const monday = addDays(today, -weekdayMon(today));
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
      {['M', 'D', 'M', 'D', 'F', 'S', 'S'].map((d, i) => {
        const key = addDays(monday, i);
        const done = practiced.has(key);
        const isToday = key === today;
        return (
          <span key={key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, flex: 1 }}>
            <span style={{ width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: done ? 'var(--state-streak)' : 'var(--surface-locked)', color: '#fff',
              boxShadow: isToday ? '0 0 0 3px var(--surface-card), 0 0 0 5px var(--state-streak)' : 'none' }}>
              {done && <Icon name={isToday ? 'flame' : 'check'} size={16} strokeWidth={3} fill={isToday ? 'currentColor' : 'none'} />}
            </span>
            <span style={{ font: 'var(--type-label)', fontWeight: 700, color: isToday ? 'var(--text-ink)' : 'var(--text-subtle)' }}>{d}</span>
          </span>
        );
      })}
    </div>
  );
}

/** Antippbarer Wert in der Kopfzeile (Streak, Federn, Herzen): klappt eine Info darunter auf. */
function HeaderStat({ active, label, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-expanded={active} className={`press-scale hstat${active ? ' on' : ''}`}
      style={{ display: 'inline-flex', alignItems: 'center', height: 44, padding: '0 10px', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer' }}>
      {children}
    </button>
  );
}

/** floating: über der Karte (2.2) als einzelne weiße Pillen ohne Fläche und ohne Menü. */
export function PathHeader({ xpFrom, xpDelay = 300, streakBump = false, onMenu, floating = false }) {
  const { state, index } = useStore();
  const p = state.progress;
  const infinite = isInfinite(p);
  const [panel, setPanel] = useState(null);
  const [panelShown, panelLeaving] = usePresence(panel, 200);
  const [bump, setBump] = useState(0);
  const xp = useCountUp(p.xp, { from: xpFrom ?? p.xp, delay: xpDelay, run: xpFrom != null && xpFrom !== p.xp });
  useEffect(() => {
    if (!streakBump) return undefined;
    const t = setTimeout(() => setBump(1), 400);
    return () => clearTimeout(t);
  }, [streakBump]);
  const toggle = (k) => setPanel((cur) => (cur === k ? null : k));
  const today = dayKey();
  const practicedToday = p.lastActiveDay === today;

  let content = null;
  if (panelShown === 'streak') {
    content = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ color: p.streak > 0 ? 'var(--state-streak)' : 'var(--text-subtle)', display: 'inline-flex' }}><Icon name="flame" size={40} strokeWidth={2.2} fill={p.streak > 0 ? 'var(--accent-xp-soft)' : 'none'} /></span>
          <span className="stack" style={{ gap: 2 }}>
            <span style={{ font: 'var(--type-title)', color: 'var(--text-ink)' }}>{p.streak > 0 ? `${daysText(p.streak)} Streak` : 'Noch kein Streak'}</span>
            <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>{practicedToday ? 'Heute schon geübt. Der Streak ist sicher.' : p.streak > 0 ? 'Eine Karte heute, und er läuft weiter.' : 'Eine Karte am Tag genügt.'}</span>
          </span>
        </div>
        <WeekRow practiced={new Set(p.practicedDays || [])} today={today} />
        {p.longestStreak > 1 && <span style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-subtle)' }}>Längster Streak: {daysText(p.longestStreak)}</span>}
      </>
    );
  } else if (panelShown === 'xp') {
    const mem = memoryStats(index, state);
    content = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <XPPill xp={p.xp} size="lg" />
          <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>Federn insgesamt · heute +{xpTodayCount(p)}</span>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' }}>
            <div style={{ font: 'var(--type-title)', color: 'var(--text-ink)' }}>{mem.known}</div>
            <div style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-muted)' }}>Fragen im Gedächtnis</div>
          </div>
          <div style={{ flex: 1, padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--state-correct-soft)' }}>
            <div style={{ font: 'var(--type-title)', color: 'var(--text-ink)' }}>{mem.longTerm}</div>
            <div style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-muted)' }}>davon langfristig (16+ Tage)</div>
          </div>
        </div>
      </>
    );
  } else if (panelShown === 'hearts') {
    const wait = msToNextHeart(p);
    content = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {infinite ? <span style={{ color: 'var(--state-heart)', display: 'inline-flex', gap: 4 }}><Icon name="heart" size={30} fill="currentColor" /><Icon name="infinity" size={32} strokeWidth={2.6} /></span> : <HeartsMeter value={p.hearts} size={26} />}
          <span style={{ font: 'var(--type-headline)', color: 'var(--text-ink)' }}>
            {infinite ? 'Unendlich bis Mitternacht' : p.hearts >= MAX_HEARTS ? 'Volle Aufmerksamkeit' : `Nächstes Herz in ${formatDuration(wait)}`}
          </span>
        </div>
        <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>
          {infinite ? `Belohnung für ${daysText(p.streak)} am Stück. Fehler kosten heute nichts.` : 'Ein Herz geht nur verloren, wenn bei einer neuen Frage kaum etwas hängen bleibt. Wiederholungen kosten nie eins.'}
        </span>
      </>
    );
  }

  return (
    <header className={`path-header${floating ? ' floating' : ''}${panelShown ? ' open' : ''}`}>
      {/* Wie bei Duolingo: Werte gleichmäßig verteilt, jeweils Symbol + Zahl in der eigenen Farbe. */}
      <HeaderStat active={panel === 'streak'} label={`Streak ${p.streak} Tage`} onClick={() => toggle('streak')}><StreakPill days={p.streak} active={p.streak > 0} bump={bump} /></HeaderStat>
      <HeaderStat active={panel === 'xp'} label={`${p.xp} Federn`} onClick={() => toggle('xp')}><XPPill xp={xp} /></HeaderStat>
      <HeaderStat active={panel === 'hearts'} label={infinite ? 'Aufmerksamkeit unendlich' : `Aufmerksamkeit ${p.hearts} von ${MAX_HEARTS}`} onClick={() => toggle('hearts')}>
        {infinite ? <InfinityPill /> : <HeartCount value={p.hearts} />}
      </HeaderStat>
      {!floating && <IconButton icon="menu" label="Menü" size={44} onClick={() => { setPanel(null); onMenu(); }} style={{ marginRight: -8 }} />}
      {panelShown && (
        <>
          <div aria-hidden="true" onClick={() => setPanel(null)}
            style={{ position: 'absolute', top: '100%', left: 0, right: 0, height: '100dvh', background: 'var(--overlay-scrim)',
              animation: panelLeaving ? 'spur-scrim-out 200ms var(--ease-out) both' : 'spur-scrim-in 200ms var(--ease-out) both', opacity: 0.5 }} />
          <div role="dialog" aria-label={panelShown === 'streak' ? 'Streak' : panelShown === 'xp' ? 'Federn' : 'Aufmerksamkeit'} key={panelShown}
            className={panelLeaving ? 'a-leave' : 'a-drop'}
            style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--surface-card)', borderBottom: '2px solid var(--border-default)',
              borderBottomLeftRadius: 'var(--radius-xl)', borderBottomRightRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-raised)',
              padding: '18px var(--gutter-screen) 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {content}
          </div>
        </>
      )}
    </header>
  );
}

/* ---- Texte ----------------------------------------------------------------- */
function bubbleText(index, state) {
  const p = state.progress;
  if (!hasAnyProgress(state)) {
    return state.settings.track === 'read'
      ? 'Fang hier an. Der erste Text dauert zwei Minuten.'
      : 'Fang hier an. Das erste Gespräch dauert zwei Minuten.';
  }
  if (isInfinite(p)) return 'Heute kannst du nichts verlieren. Guter Tag für was Schweres.';
  const due = dueCardIds(index, state).length;
  if (due > 0) return `${cap(numWord(due))} ${due === 1 ? 'Karte ist' : 'Karten sind'} heute fällig. Kein Stress.`;
  if (doneTodayCount(p) >= state.settings.dailyGoal) return 'Tagesziel geschafft. Alles Weitere ist Zugabe.';
  return 'Heute ist nichts fällig. Zeit für was Neues.';
}

/** Inhalt der Sprechblase am Knoten. tone: Farbe der Blase (Spur, fällig = gelb, gesperrt = grau). xp: Federn, wenn alles sitzt. */
function nodeInfo(node, state, index) {
  const now = new Date();
  const fragen = (k) => `${k} ${k === 1 ? 'Frage' : 'Fragen'}`;
  const t = node.track;
  const checkpoint = node.lesson.type === 'checkpoint';
  if (node.status === 'locked') {
    return { title: checkpoint ? 'Checkpoint' : node.lesson.title, meta: 'Schließ zuerst die Level darüber ab, dann geht das hier auf.', tone: 'locked' };
  }
  if (checkpoint) {
    const done = node.status === 'done';
    return { title: 'Checkpoint', meta: done ? 'Gemischte Wiederholung · erledigt' : 'Gemischte Wiederholung · bis zu 6 Karten', cta: done ? 'Nochmal üben' : 'Los geht’s', tone: t };
  }
  const parts = lessonParts(index, node.id);
  const of = parts.length;
  const next = parts.find((p) => !isPartDone(state, p));
  const media = (p) => (p.item.type === 'text' ? '1 Text' : '1 Gespräch');
  const minutes = (p) => Math.max(2, Math.round(p.cardIds.length * 0.8 + (p.item.type === 'text' ? 1.5 : 1)));
  if (node.status === 'due') {
    const today = dayKey(now);
    const due = node.cardIds.filter((id) => { const r = state.cards[id]; return r && r.stage >= 0 && r.due <= today; }).length;
    const d = daysSinceFirstSeen(state, node.cardIds, now);
    const allDone = lessonParts(index, node.id).every((p) => isPartDone(state, p));
    // Keine Federn-Zahl: eine Wiederholungsrunde nimmt nur einen Teil der fälligen Fragen.
    const base = { title: node.lesson.title, tone: 'due', chooser: allDone ? 'collapsed' : false };
    if (t === 'read') return { ...base, meta: `Fällige Wiedergabe · ${fragen(due)} · gelesen ${daysAgoText(d)}`, cta: 'Wiedergeben' };
    return { ...base, meta: `Fällige Wiederholung · ${fragen(due)} · zuletzt ${daysAgoText(d)}`, cta: 'Wiederholen' };
  }
  if (next) {
    // Offener Teil: "Teil 2 von 4 · 1 Gespräch · 3 Fragen · ca. 3 Minuten"
    const label = of > 1 ? `Teil ${next.n} von ${of} · ` : '';
    return {
      title: node.lesson.title,
      meta: `${label}${media(next)} · ${fragen(next.cardIds.length)} · ca. ${minutes(next)} Minuten`,
      cta: next.n === 1 && !next.cardIds.some((id) => state.cards[id]) ? 'Los geht’s' : `Teil ${next.n} starten`,
      xp: next.cardIds.length * XP.good,
      tone: t,
    };
  }
  const at = state.progress.lessonsDone[node.id];
  const d = at ? daysBetween(dayKey(new Date(at)), dayKey(now)) : daysSinceFirstSeen(state, node.cardIds, now);
  return { title: node.lesson.title, meta: `${of} ${of === 1 ? 'Teil' : 'Teile'} · abgeschlossen ${daysAgoText(d)}`, chooser: true, tone: t };
}

/* Farben der Sprechblase: Text, Unterzeile, Akzent auf dem weißen Knopf, Zeilen der Teil-Auswahl. */
const POP = {
  listen: { bg: 'var(--track-listen)', fg: '#fff', sub: 'rgba(255,255,255,.88)', accent: 'var(--track-listen)', row: 'rgba(255,255,255,.16)', rowLine: 'rgba(255,255,255,.4)' },
  read:   { bg: 'var(--track-read)', fg: '#fff', sub: 'rgba(255,255,255,.88)', accent: 'var(--track-read-shade)', row: 'rgba(255,255,255,.16)', rowLine: 'rgba(255,255,255,.4)' },
  mixed:  { bg: 'var(--track-mixed)', fg: '#fff', sub: 'rgba(255,255,255,.88)', accent: 'var(--track-mixed-shade)', row: 'rgba(255,255,255,.16)', rowLine: 'rgba(255,255,255,.4)' },
  due:    { bg: 'var(--spur-amber)', fg: 'var(--on-amber)', sub: 'var(--on-amber)', accent: '#9A6500', row: 'rgba(255,255,255,.35)', rowLine: 'rgba(74,53,0,.25)' },
  locked: { bg: 'var(--surface-sunken)', fg: 'var(--text-muted)', sub: 'var(--text-subtle)', line: 'var(--border-default)' },
};

/**
 * Erledigtes Level: erst einen Teil wählen, dann wie (alles / nur Fragen / nur hören).
 * Bei fälligen Karten steht die fällige Wiederholung obenan, die Auswahl klappt darunter auf.
 */
function PartChooser({ node, state, index, collapsed, colors: c, onChoose }) {
  const parts = lessonParts(index, node.id);
  const [part, setPart] = useState(() => (leastRecentPart(state, parts) || parts[0]).n);
  const [open, setOpen] = useState(!collapsed);
  const now = new Date();
  const ago = (p) => {
    const last = p.cardIds.map((id) => state.cards[id]?.last || '').sort().pop();
    return last ? daysAgoText(daysBetween(dayKey(new Date(last)), dayKey(now))) : '';
  };
  const partRead = (p) => p.item.type === 'text';
  const sel = parts.find((p) => p.n === part) || parts[0];
  const btnColors = { '--btn-accent': c.accent, '--btn-accent-fg': c.fg };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="press-scale"
        style={{ marginTop: 10, width: '100%', background: 'none', border: 'none', padding: '6px 0', cursor: 'pointer', font: 'var(--type-label)', fontWeight: 800, color: c.fg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
        Oder einen Teil frei wählen <Icon name="chevron-right" size={16} strokeWidth={2.8} />
      </button>
    );
  }
  return (
    <div className="stack a-fade" style={{ gap: 12, marginTop: collapsed ? 12 : 0 }}>
      {parts.length > 1 && (
        <div role="radiogroup" aria-label="Teil" className="stack" style={{ gap: 6 }}>
          {parts.map((p) => {
            const on = p.n === part;
            return (
              <button key={p.n} type="button" role="radio" aria-checked={on} onClick={() => setPart(p.n)} className="press-scale"
                style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 48, padding: '8px 12px', cursor: 'pointer', textAlign: 'left',
                  borderRadius: 'var(--radius-md)', border: `2px solid ${on ? '#fff' : c.rowLine}`, background: on ? '#fff' : c.row, color: on ? c.accent : c.fg,
                  transition: 'transform var(--dur-instant) var(--ease-out), background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out)' }}>
                <span style={{ display: 'inline-flex' }}><Icon name={on ? 'check-circle-2' : 'circle'} size={20} strokeWidth={2.6} /></span>
                <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ font: 'var(--type-body)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Teil {p.n} · {p.item.title}</span>
                  {ago(p) && <span style={{ font: 'var(--type-label)', fontWeight: 600, opacity: 0.85 }}>zuletzt {ago(p)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="stack" style={{ gap: 10 }}>
        <Button variant="inverse" full icon={partRead(sel) ? 'book-open' : 'play'} style={btnColors} onClick={() => onChoose({ part, mode: 'full' })}>
          {partRead(sel) ? 'Lesen + Fragen' : 'Hören + Fragen'}
        </Button>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="glass" size="md" full icon="target" style={btnColors} onClick={() => onChoose({ part, mode: 'quiz' })}>Nur Fragen</Button>
          <Button variant="glass" size="md" full icon={partRead(sel) ? 'book' : 'ear'} style={btnColors} onClick={() => onChoose({ part, mode: 'source' })}>{partRead(sel) ? 'Nur lesen' : 'Nur hören'}</Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Sprechblase am Knoten (Duolingo): in der Farbe der Spur, Pfeil zeigt auf den Knoten.
 * Wächst aus der Pfeilspitze heraus (transform-origin am Pfeil), raus geht es schneller als rein.
 */
function NodePopover({ node, info, at, width, leaving, state, index, popRef, onStart, onChoose }) {
  const c = POP[info.tone] || POP.listen;
  const W = Math.min(width - 32, 360);
  const left = Math.max(16, Math.min(width - 16 - W, at.x - W / 2));
  const arrow = Math.max(24, Math.min(W - 24, at.x - left));
  const locked = info.tone === 'locked';
  return (
    <div ref={popRef} role="dialog" aria-label={info.title} onClick={(e) => e.stopPropagation()} className={leaving ? 'pop-out' : 'pop-in'}
      style={{ position: 'absolute', top: at.y + 56, left, width: W, zIndex: 8, transformOrigin: `${arrow}px -8px`,
        background: c.bg, color: c.fg, border: c.line ? `2px solid ${c.line}` : 'none', borderRadius: 'var(--radius-lg)', padding: 16,
        boxShadow: locked ? 'none' : 'var(--shadow-raised)' }}>
      <span aria-hidden="true" style={{ position: 'absolute', top: c.line ? -9 : -7, left: arrow - 8, width: 16, height: 16, background: c.bg, borderRadius: 3,
        borderLeft: c.line ? `2px solid ${c.line}` : 'none', borderTop: c.line ? `2px solid ${c.line}` : 'none', transform: 'rotate(45deg)' }} />
      <div className="stack" style={{ gap: 4, marginBottom: info.cta || info.chooser || locked ? 14 : 0, position: 'relative' }}>
        <span style={{ font: 'var(--type-headline)', fontSize: 18, fontWeight: 900 }}>{info.title}</span>
        <span style={{ font: 'var(--type-body)', fontWeight: 700, color: c.sub }}>{info.meta}</span>
      </div>
      {locked && <Button full disabled>Gesperrt</Button>}
      {info.cta && (
        <Button variant="inverse" full autoFocus style={{ '--btn-accent': c.accent }} onClick={onStart}>
          {info.cta}
          {info.xp > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginLeft: 2 }}>+{info.xp}<Wordmark glyphOnly size={16} /></span>}
        </Button>
      )}
      {info.chooser && <PartChooser node={node} state={state} index={index} collapsed={info.chooser === 'collapsed'} colors={c} onChoose={onChoose} />}
    </div>
  );
}

/* ---- Kapitel-Banner --------------------------------------------------------- */
/** Kleiner Fortschrittsring auf farbigem Grund: "1/3". */
function MiniRing({ done, total, size = 44 }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span role="img" aria-label={`${done} von ${total} geschafft`} style={{ position: 'relative', width: size, height: size, flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.3)" strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - (total ? done / total : 0))} opacity={done ? 1 : 0} />
      </svg>
      <span aria-hidden="true" style={{ font: 'var(--type-label)', fontSize: 12, fontWeight: 900, color: '#fff' }}>{done}/{total}</span>
    </span>
  );
}

const BANNER = {
  listen: { bg: 'var(--track-listen)', edge: 'var(--track-listen-shade)' },
  read:   { bg: 'var(--track-read)', edge: 'var(--track-read-shade)' },
  mixed:  { bg: 'var(--track-mixed)', edge: 'var(--track-mixed-shade)' },
};

/** Kapitel-Banner wie Duolingos Einheiten-Kopf: volle Spurfarbe, weiße Schrift, Ring rechts. */
function ChapterBanner({ group }) {
  const { chapter, number, complete, nodes } = group;
  const doneN = nodes.filter((x) => x.status === 'done' || x.status === 'due').length;
  if (complete) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 16px', borderRadius: 'var(--radius-lg)', background: 'var(--spur-amber)', boxShadow: 'var(--shadow-edge-amber)' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="overline" style={{ color: 'var(--on-amber)', opacity: 0.8 }}>Kapitel {number} · geschafft</span>
          <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: 'var(--on-amber)' }}>{chapter.title}</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: '50%', background: '#fff', color: 'var(--spur-amber-shade)', flex: '0 0 auto' }}>
          <Icon name="check" strokeWidth={3.4} />
        </span>
      </div>
    );
  }
  const tone = chapter.track;
  const b = BANNER[tone] || BANNER.mixed;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 14px 14px 16px', borderRadius: 'var(--radius-lg)', background: b.bg, boxShadow: `0 4px 0 ${b.edge}`, color: '#fff' }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 }}>
        <span className="overline" style={{ color: 'rgba(255,255,255,.85)' }}>Kapitel {number} · {TRACK_NAME[tone]}</span>
        <span style={{ font: 'var(--type-headline)', fontWeight: 900 }}>{chapter.title}</span>
      </span>
      <span aria-hidden="true" style={{ width: 2, alignSelf: 'stretch', background: b.edge, borderRadius: 1 }} />
      <MiniRing done={doneN} total={nodes.length} />
    </div>
  );
}

/* ---- Knoten mit Überblendung (3e) ------------------------------------------ */
function NodeView({ node, from, delay, freshPart, onTap, nodeRef, started }) {
  const common = { track: node.track === 'mixed' ? 'mixed' : node.track, icon: node.lesson.type === 'checkpoint' ? 'target' : undefined,
    bubble: node.status === 'current' ? (started ? 'Weiter' : 'Start') : null };
  const label = node.lesson.type === 'checkpoint' && node.status !== 'locked' ? 'Checkpoint' : node.label;
  // Auch gesperrte Knoten sind antippbar: Die Blase sagt dann, warum (wie bei Duolingo).
  const tap = (e) => { e.stopPropagation(); onTap(node); };
  const aria = `${node.lesson.title}${node.status === 'locked' ? ', gesperrt' : node.status === 'due' ? ', fällig' : node.status === 'done' ? ', erledigt' : ''}`;
  if (!from || from === node.status) {
    const segments = freshPart ? { ...node.segments, fresh: freshPart } : node.segments;
    return <span ref={nodeRef}><PathNode {...common} state={node.status} segments={segments} label={label} ariaLabel={aria} onClick={tap} /></span>;
  }
  return (
    <span ref={nodeRef} style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <span style={{ position: 'absolute', top: 0, animation: `spur-fadeout 600ms cubic-bezier(.45,.05,.35,1) ${delay}ms both`, pointerEvents: 'none' }}>
        <PathNode {...common} state={from} segments={node.segments} />
      </span>
      <span style={{ animation: `spur-softin 600ms ${EASE.soft} ${delay}ms both` }}>
        <PathNode {...common} state={node.status} segments={node.segments} label={label} ariaLabel={aria} onClick={tap} />
      </span>
    </span>
  );
}

/* ---- Home / Pfad ------------------------------------------------------------ */
/** Pop-ups höchstens einmal pro App-Start prüfen (StrictMode ruft Effekte doppelt auf). */
let popupCheckedAt = 0;

export function Home({ anim, onOpenNode, onPopupTest }) {
  const { state, index } = useStore();
  const narrow = useNarrow();
  const reduced = prefersReducedMotion();
  const groups = useMemo(() => buildPath(index, state), [index, state]);
  const nodes = useMemo(() => groups.flatMap((g) => g.nodes), [groups]);
  const [selected, setSelected] = useState(null);
  const [settings, setSettings] = useState(false);
  const [toast, setToast] = useState(null);
  const [geo, setGeo] = useState(null);
  const scrollRef = useRef(null);
  const wrapRef = useRef(null);
  const nodeEls = useRef(new Map());
  const sectionEls = useRef(new Map());
  const bannerEls = useRef(new Map());
  const [sticky, setSticky] = useState(null);
  const [targetVisible, setTargetVisible] = useState(true);
  const [popup, setPopup] = useState(null);
  const { update } = useStore();

  // Welche Knoten werden gerade animiert (Rückkehr nach abgeschlossener Lektion)?
  const animState = useMemo(() => {
    if (!anim?.lessonDone || reduced) return null;
    const i = nodes.findIndex((x) => x.id === anim.lessonDone);
    if (i < 0) return null;
    // Nächster Knoten derselben Spur (Zuhören und Lesen schalten getrennt frei).
    const nextLesson = nextLessonAfter(index, state, anim.lessonDone);
    const next = nextLesson && nodes.find((x) => x.id === nextLesson.lesson.id && x.status === 'current');
    return { doneId: anim.lessonDone, nextId: next?.id || null, fromIdx: i };
  }, [anim, nodes, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  // Miro sitzt am gerade freigeschalteten Knoten, sonst am ersten aktuellen.
  const current = (animState?.nextId && nodes.find((x) => x.id === animState.nextId)) || nodes.find((x) => x.status === 'current');
  const scale = narrow ? 0.8 : 1;
  const offsetOf = (node) => OFFSETS[node.n % OFFSETS.length] * scale;

  // Positionen der Knoten messen → Verbindungslinien und Miro.
  useLayoutEffect(() => {
    const measure = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const wr = wrap.getBoundingClientRect();
      const pos = new Map();
      nodeEls.current.forEach((el, id) => {
        const btn = el?.querySelector('button');
        if (!btn) return;
        const r = btn.getBoundingClientRect();
        pos.set(id, { x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2 });
      });
      setGeo({ pos, w: wr.width, h: wrap.scrollHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [groups, narrow]);

  // Beim Öffnen zum aktuellen (bzw. gerade animierten) Knoten scrollen.
  useLayoutEffect(() => {
    if (!geo || !scrollRef.current) return;
    const target = animState?.doneId || current?.id;
    const p = target && geo.pos.get(target);
    if (p && !scrollRef.current.dataset.scrolled) {
      scrollRef.current.scrollTop = Math.max(0, p.y - scrollRef.current.clientHeight * 0.38);
      scrollRef.current.dataset.scrolled = '1';
    }
  }, [geo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toast "„…“ ist freigeschaltet" nach der Pfad-Animation.
  useEffect(() => {
    if (!anim?.lessonDone) return undefined;
    const next = nextLessonAfter(index, state, anim.lessonDone);
    if (!next) return undefined;
    const text = anim.chapterDone ? `„${next.chapter.title}“ ist freigeschaltet` : `„${next.lesson.title}“ ist freigeschaltet`;
    const t1 = setTimeout(() => setToast(text), reduced ? 300 : 3000);
    const t2 = setTimeout(() => setToast(null), reduced ? 3300 : 6500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [anim?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sticky Kapitel-Leiste: erst, wenn das Banner eines Kapitels ganz nach oben weggescrollt ist
  // (sonst stünde der Titel doppelt da). Es gilt das zuletzt weggescrollte Banner.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    const passed = new Set();
    const order = groups.map((g) => g.chapter.id);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = e.target.dataset.banner;
        const top = e.rootBounds ? e.rootBounds.top : root.getBoundingClientRect().top;
        if (!e.isIntersecting && e.boundingClientRect.bottom <= top + 1) passed.add(id); else passed.delete(id);
      }
      setSticky([...order].reverse().find((id) => passed.has(id)) || null);
    }, { root, threshold: 0 });
    bannerEls.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [groups]);

  // "Zur aktuellen Position": nächster fälliger bzw. unerledigter Knoten.
  const target = nodes.find((x) => x.status === 'due') || nodes.find((x) => x.status === 'current');
  useEffect(() => {
    const root = scrollRef.current;
    const el = target && nodeEls.current.get(target.id);
    if (!root || !el || typeof IntersectionObserver === 'undefined') { setTargetVisible(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setTargetVisible(e.isIntersecting), { root, rootMargin: '-48px 0px 0px 0px', threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [target?.id, geo]); // eslint-disable-line react-hooks/exhaustive-deps
  const scrollToTarget = () => {
    const el = target && nodeEls.current.get(target.id);
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  };

  // Blase am Knoten: Escape schließt sie; ragt sie unten aus dem Bild, scrollt der Pfad nach.
  const popRef = useRef(null);
  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => {
      const el = popRef.current;
      const sc = scrollRef.current;
      if (!el || !sc) return;
      // offsetHeight statt getBoundingClientRect: die Blase skaliert gerade noch herein.
      const over = el.getBoundingClientRect().top + el.offsetHeight - (sc.getBoundingClientRect().bottom - 16);
      if (over > 0) sc.scrollBy({ top: over, behavior: reduced ? 'auto' : 'smooth' });
    }, 30);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t); };
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zufällige Erinnerungs-Pop-ups: beim Öffnen des Pfads, höchstens eins pro Tag.
  useEffect(() => {
    const t = setTimeout(() => {
      if (Date.now() - popupCheckedAt < 60000) return;
      popupCheckedAt = Date.now();
      const r = pickPopup(index, state);
      if (!r.chapterId) return;
      update(() => r.state);
      setPopup(r.chapterId);
    }, anim?.lessonDone ? 5000 : 1200);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const p = state.progress;
  const goal = state.settings.dailyGoal;
  const done = doneTodayCount(p);

  // Verbindungslinien von Knotenmitte zu Knotenmitte (nur innerhalb eines Kapitels).
  const lines = [];
  if (geo) {
    for (const g of groups) {
      for (let i = 0; i + 1 < g.nodes.length; i++) {
        const a = geo.pos.get(g.nodes[i].id);
        const b = geo.pos.get(g.nodes[i + 1].id);
        if (!a || !b) continue;
        const dy = b.y - a.y;
        const d = `M${a.x} ${a.y} C ${a.x} ${a.y + dy * 0.55}, ${b.x} ${b.y - dy * 0.55}, ${b.x} ${b.y}`;
        const reached = g.nodes[i + 1].status !== 'locked';
        const animated = animState && g.nodes[i].id === animState.doneId && g.nodes[i + 1].id === animState.nextId;
        lines.push({ key: g.nodes[i].id, d, reached: reached && !animated, animated, color: `var(--track-${g.nodes[i + 1].track || 'mixed'})` });
      }
    }
  }

  // Miro sitzt neben dem aktuellen Knoten; nach einer Lektion gleitet er vom vorigen herüber.
  let miro = null;
  if (geo && current) {
    const c = geo.pos.get(current.id);
    if (c) {
      const side = offsetOf(current) > 30 ? -1 : 1;
      const x = c.x + side * 82 - 36;
      const y = c.y - 45;
      let glide = null;
      if (animState?.nextId === current.id) {
        const prev = nodes[animState.fromIdx];
        const pp = geo.pos.get(prev.id);
        if (pp) {
          const ps = offsetOf(prev) > 30 ? -1 : 1;
          glide = { '--glide-x': `${pp.x + ps * 82 - 36 - x}px`, '--glide-y': `${pp.y - 45 - y}px`, animation: `spur-glide 1300ms ${EASE.sine} 1500ms both` };
        }
      }
      miro = { x, y, glide };
    }
  }

  // Alles, was eingeblendet wird, blendet auch weich wieder aus.
  const [popupShown] = usePresence(popup, 260);
  const [sel, selLeaving] = usePresence(selected, 140);
  const [toastShown, toastLeaving] = usePresence(toast, 260);
  const [stickyShown, stickyLeaving] = usePresence(sticky, 200);
  const [targetShown, targetLeaving] = usePresence(!targetVisible && !selected && target ? target : null, 220);
  const info = sel ? nodeInfo(sel, state, index) : null;

  return (
    <div className="screen">
      <PathHeader xpFrom={anim?.xpFrom} xpDelay={animState ? 3000 : 300} streakBump={anim?.streakBump} onMenu={() => { setSelected(null); setSettings(true); }} />

      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
      {stickyShown && (() => {
        const g = groups.find((x) => x.chapter.id === stickyShown);
        const tone = g.chapter.track;
        const b = BANNER[tone] || BANNER.mixed;
        return (
          <button type="button" key={stickyShown} className={stickyLeaving ? 'a-leave' : 'a-drop'} onClick={() => sectionEls.current.get(stickyShown)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}
            aria-label={`Kapitel ${g.number}: ${g.chapter.title}, ${TRACK_NAME[tone]}`}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 6, display: 'flex', alignItems: 'center', gap: 10,
              height: 46, padding: '0 var(--gutter-screen)', border: 'none', background: b.bg, boxShadow: `0 3px 0 ${b.edge}`, color: '#fff', cursor: 'pointer', textAlign: 'left' }}>
            <span className="overline" style={{ color: 'rgba(255,255,255,.85)', flex: '0 0 auto' }}>Kapitel {g.number}</span>
            <span style={{ font: 'var(--type-body)', fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.chapter.title}</span>
          </button>
        );
      })()}
      <div ref={scrollRef} className="screen-body" style={{ position: 'absolute', inset: 0, paddingBottom: 140 }} onClick={() => selected && setSelected(null)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px var(--gutter-screen) 6px' }}>
          <GoalRing value={done / goal} size={64} thickness={8} caption="Tagesziel" tone={done >= goal ? 'correct' : 'amber'}>
            {done >= goal ? <Icon name="check" size={26} strokeWidth={3.4} color="var(--spur-green)" /> : `${done}/${goal}`}
          </GoalRing>
          <SpeechBubble tail="left" style={{ flex: 1 }}>{bubbleText(index, state)}</SpeechBubble>
        </div>

        <div ref={wrapRef} style={{ position: 'relative' }}>
          {geo && (
            <svg width={geo.w} height={geo.h} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }} aria-hidden="true">
              {lines.map((s) => (
                <g key={s.key}>
                  <path d={s.d} fill="none" stroke={s.reached ? s.color : 'var(--surface-locked)'} strokeOpacity={s.reached ? 0.35 : 1} strokeWidth="8" strokeLinecap="round" />
                  {s.animated && (
                    <path d={s.d} fill="none" stroke={s.color} strokeOpacity={0.35} strokeWidth="8" strokeLinecap="round" pathLength="100"
                      strokeDasharray="100" strokeDashoffset="100" style={{ animation: 'spur-draw 900ms var(--ease-in-out) 1200ms forwards' }} />
                  )}
                </g>
              ))}
            </svg>
          )}

          {groups.map((g) => (
            <section key={g.chapter.id} aria-label={`Kapitel ${g.number}: ${g.chapter.title}`} data-chapter={g.chapter.id}
              ref={(el) => { if (el) sectionEls.current.set(g.chapter.id, el); else sectionEls.current.delete(g.chapter.id); }}>
              <div data-banner={g.chapter.id} ref={(el) => { if (el) bannerEls.current.set(g.chapter.id, el); else bannerEls.current.delete(g.chapter.id); }}
                style={{ margin: '24px var(--gutter-screen) 0', position: 'relative' }}>
                <ChapterBanner group={g} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--node-gap)', marginTop: g.nodes[0]?.status === 'current' ? 52 : 28 }}>
                {g.nodes.map((node) => (
                  <div key={node.id} style={{ position: 'relative', transform: `translateX(${offsetOf(node)}px)` }}>
                    <NodeView node={node}
                      from={animState?.doneId === node.id ? 'current' : animState?.nextId === node.id ? 'locked' : null}
                      delay={animState?.doneId === node.id ? 500 : 2400}
                      freshPart={!reduced && anim?.partDone?.lessonId === node.id && !anim.lessonDone ? anim.partDone.n : null}
                      onTap={(n) => setSelected((cur) => (cur?.id === n.id ? null : n))}
                      started={node.cardIds.some((id) => state.cards[id])}
                      nodeRef={(el) => { if (el) nodeEls.current.set(node.id, el); else nodeEls.current.delete(node.id); }} />
                  </div>
                ))}
              </div>
            </section>
          ))}

          {miro && (
            <div style={{ position: 'absolute', left: miro.x, top: miro.y, zIndex: 2, ...(miro.glide || {}) }} className={miro.glide ? 'rm-static' : undefined}>
              <Mascot pose={animState ? 'cheering' : 'neutral'} size={72} />
            </div>
          )}

          {sel && info && geo?.pos.get(sel.id) && (
            <NodePopover key={sel.id} node={sel} info={info} at={geo.pos.get(sel.id)} width={geo.w} leaving={selLeaving} state={state} index={index} popRef={popRef}
              onStart={() => { const n = sel; setSelected(null); onOpenNode(n); }}
              onChoose={(choice) => { const n = sel; setSelected(null); onOpenNode(n, choice); }} />
          )}
        </div>

        {!current && (
          <div style={{ margin: '32px var(--gutter-screen) 0', textAlign: 'center' }}>
            <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)' }}>Alle Kapitel sind geschafft. Die Wiederholungen laufen weiter, so lange du magst.</p>
          </div>
        )}
      </div>
      </div>

      {targetShown && (
        // Äußere Hülle animiert das Erscheinen, der Knopf darin das Drücken (sonst überschreibt
        // die Animation mit fill-mode das :active-transform).
        <span className={targetLeaving ? 'a-leave' : 'a-popin'} style={{ position: 'absolute', right: 'var(--gutter-screen)', bottom: 'calc(24px + env(safe-area-inset-bottom))', zIndex: 15, display: 'inline-flex' }}>
          <button type="button" onClick={scrollToTarget} aria-label="Zur aktuellen Position" className="tile"
            style={{ width: 56, height: 56, borderRadius: '50%', '--tile-fg': targetShown.status === 'due' ? 'var(--spur-amber-shade)' : `var(--track-${targetShown.track || 'mixed'})`,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="target" size={26} strokeWidth={2.6} />
          </button>
        </span>
      )}

      {toastShown && (
        <div className={`toast ${toastLeaving ? 'a-leave' : 'a-rise'}`} role="status" style={toastLeaving ? undefined : { animationDuration: '480ms' }}>
          <Icon name="unlock" />
          <span>{toastShown}</span>
        </div>
      )}

      <SettingsSheet open={settings} onClose={() => setSettings(false)} />

      {popupShown && (() => {
        const ch = index.chapters.find((c) => c.id === popupShown);
        const read = ch.track === 'read';
        return (
          <Sheet open={!!popup} title="Kurz gefragt" onClose={() => setPopup(null)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: -4 }}>
              <Mascot pose="head" size={64} />
              <div className="stack" style={{ gap: 4 }}>
                <p style={{ font: 'var(--type-headline)', color: 'var(--text-ink)' }}>{read ? `Weißt du noch, was in „${ch.title}“ stand?` : `Weißt du noch, worum es in „${ch.title}“ ging?`}</p>
                <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>Drei Fragen, ganz ohne Folgen. Für Federn, wenn es sitzt.</p>
              </div>
            </div>
            <div className="stack" style={{ gap: 10 }}>
              <Button full icon="sparkles" onClick={() => { setPopup(null); onPopupTest(popupShown); }}>Kurzer Test</Button>
              <Button variant="ghost" size="md" full onClick={() => setPopup(null)}>Nicht jetzt</Button>
            </div>
          </Sheet>
        );
      })()}
    </div>
  );
}
