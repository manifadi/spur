import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Button } from '../ds/Button.jsx';
import { SpeakButton } from '../ds/IconButton.jsx';
import { Badge, Card, TextField } from '../ds/core.jsx';
import { Mascot, Sheet } from '../ds/feedback.jsx';
import { LessonHeader } from '../ds/progress.jsx';
import { IntervalStep } from './IntervalStep.jsx';
import { gradeKeyPoints, gradeListen, gradeMatch, gradeSequence } from '../engine/answer.js';
import { commitAnswer, comesBack, isPartDone, lessonParts, markLessonDone, retryEntry } from '../engine/game.js';
import { kindOf, viewOf } from '../engine/facts.js';
import { XP, INTERVALS } from '../engine/srs.js';
import { dayKey, daysBetween } from '../engine/dates.js';
import { readSeconds, cardIdsOfItem } from '../engine/content.js';
import { speakSegments, stopSpeaking } from '../lib/tts.js';
import { dialogSpeakers, deviceSegments, answerSegments, personByName, segmentWeights } from '../lib/voice.js';
import { hasAudio, playItem, audioFiles } from '../lib/audio.js';
import { Scene, canStage } from '../world/Scene.jsx';
import { sceneOf, reunionOf, portraitOf } from '../engine/world.js';
import { WORLD } from '../lib/voice.js';
import { sounds } from '../lib/sound.js';
import { daysAgoText, numWord } from '../lib/format.js';
import { useFreshOrder } from '../lib/order.js';
import { greeting } from '../engine/name.js';

const body = { flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px var(--gutter-screen) 16px', display: 'flex', flexDirection: 'column', gap: 16 };
const lockBox = { display: 'flex', alignItems: 'center', gap: 12, background: 'var(--surface-sunken)', border: '2px solid var(--border-default)', borderRadius: 'var(--radius-md)', padding: '12px 14px' };

/** Bildschirm für die Teilübung selbst (nach Hören/Lesen des Originals). */
function exercisePhase(kind) {
  return { recall: 'question', retell: 'read-recall' }[kind] || kind;
}

const INTRO_FROM = 3;

function firstPhase(entries, pos, cards) {
  const entry = entries[pos];
  const card = cards.get(entry.cardId);
  // Neue Gespräche: erst nur zuhören, neue Texte: erst lesen. Danach die Übung.
  // Wiederholungen und weitere Übungen desselben Feldes starten direkt bei der Übung.
  if (entry.showSource) return card.track === 'read' ? 'read-text' : 'listen-audio';
  // Mehrere Fragen zu derselben früheren Geschichte: einmal ein Zwischenscreen.
  // In gemischten Runden (ein, zwei Fragen je Geschichte) steht stattdessen über der Frage, um wen es geht.
  const same = (e) => e.fromMemory && cards.get(e.cardId).item.id === card.item.id;
  if (entry.fromMemory && !entries.slice(0, pos).some(same) && entries.filter(same).length >= INTRO_FROM) return 'intro';
  return exercisePhase(kindOf(card, entry.form));
}

function daysSinceFirst(rec) {
  if (!rec?.first) return 0;
  return daysBetween(dayKey(new Date(rec.first)), dayKey());
}

function LockHint({ children }) {
  return (
    <div className="collapsible kb-collapse">
      <div>
        <div style={lockBox}>
          <span style={{ color: 'var(--text-subtle)', display: 'inline-flex' }}><Icon name="lock" /></span>
          <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>{children}</span>
        </div>
      </div>
    </div>
  );
}

function CardBadge({ entry, card, seenBefore }) {
  if (entry.mode === 'retry') return <Badge tone={card.track === 'read' ? 'read' : 'listen'} icon="rotate-ccw" style={{ alignSelf: 'flex-start' }}>Zweiter Versuch</Badge>;
  if (card.ex?.followUp && entry.mode !== 'source') return <Badge tone="listen" icon="message-circle" style={{ alignSelf: 'flex-start' }}>Wiedersehen</Badge>;
  if (entry.mode === 'source') return <Badge tone={card.track} icon={card.track === 'read' ? 'book-open' : 'ear'} style={{ alignSelf: 'flex-start' }}>{card.track === 'read' ? 'Nur lesen' : 'Nur hören'}</Badge>;
  if (entry.mode === 'practice' && entry.fromMemory && entry.feld) return <Badge tone={card.track === 'read' ? 'read' : 'listen'} icon="history" style={{ alignSelf: 'flex-start' }}>Aus dem Gedächtnis</Badge>;
  if (entry.mode === 'practice' && entry.feld) return <Badge tone={card.track === 'read' ? 'read' : 'listen'} icon="rotate-ccw" style={{ alignSelf: 'flex-start' }}>Teil nochmal</Badge>;
  if (entry.mode === 'popup') return <Badge tone="amber" icon="sparkles" style={{ alignSelf: 'flex-start' }}>Kurzer Test</Badge>;
  if (entry.mode === 'replay') return <Badge tone={card.track} icon={card.track === 'read' ? 'book-open' : 'ear'} style={{ alignSelf: 'flex-start' }}>{card.track === 'read' ? 'Nochmal lesen' : 'Nochmal hören'}</Badge>;
  if (entry.mode === 'new' && !seenBefore) {
    return card.track === 'read'
      ? <Badge tone="read" icon="book-open" style={{ alignSelf: 'flex-start' }}>Neuer Text</Badge>
      : <Badge tone="listen" icon="ear" style={{ alignSelf: 'flex-start' }}>Neue Karte</Badge>;
  }
  return <Badge tone="amber" icon="history" style={{ alignSelf: 'flex-start' }}>Erinnerst du dich noch?</Badge>;
}

/** "Teil 2 · Frage 1 von 3" (Teil nur, wenn das Level mehrere Teile hat). */
function feldLabel(feld) {
  const q = `Frage ${feld.n} von ${feld.of}`;
  return feld.parts > 1 ? `Teil ${feld.part} · ${q}` : q;
}

function FeldCounter({ feld, style }) {
  return (
    <span aria-live="polite" style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap', ...style }}>
      {feldLabel(feld)}
    </span>
  );
}

/** "Paul und Aylin · Die Reiseplanung"; bei „Wer war’s?“ nur der Titel, sonst wäre die Antwort verraten. */
function aboutWhom(card) {
  const names = card.track === 'read' || card.form === 'who' ? [] : dialogSpeakers(card.item).map((s) => s.name);
  const who = names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0];
  // Beim Nacherzählen steht der Titel schon groß darunter.
  return [who, card.kind !== 'retell' && card.item.title].filter(Boolean).join(' · ');
}

/** Badge links, Zähler "Teil X · Frage Y von Z" rechts. Ohne Zähler: darunter, um welche Geschichte es geht. */
function ExerciseTop({ entry, card, seenBefore }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
      <CardBadge entry={entry} card={card} seenBefore={seenBefore} />
      {entry.feld ? <FeldCounter feld={entry.feld} /> : <span style={{ flexBasis: '100%', font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)' }}>{aboutWhom(card)}</span>}
    </div>
  );
}

/** Überschrift vor dem Original: "Teil 2 von 4 · Der Einzug". */
function PartLine({ entry, card, tone }) {
  if (!entry.feld || entry.feld.parts < 2) return null;
  return (
    <span className="overline" style={{ color: `var(--track-${tone}-shade)` }}>
      Teil {entry.feld.part} von {entry.feld.parts} · {card.item.title}
    </span>
  );
}

/** Dialog als Zitat oder mit Sprechernamen. */
function DialogText({ item }) {
  if (!item.lines) return <p style={{ font: 'var(--type-body-l)', color: 'var(--text-ink)' }}>„{item.text}“</p>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {item.lines.map((l, i) => (
        <p key={i} style={{ font: 'var(--type-body-l)', color: 'var(--text-ink)' }}>
          <span style={{ fontWeight: 700, color: 'var(--track-listen-shade)' }}>{l.who}: </span>{l.text}
        </p>
      ))}
    </div>
  );
}

/**
 * Vorlesen mit Fehlerzustand (4e). Bevorzugt die mitgelieferten Aufnahmen (eine
 * Stimme pro Figur, Archetyp-Tempo/-Tonhöhe); fehlt eine oder klappt es nicht,
 * liest die Gerätestimme mit dem pitch/rate-Profil der jeweiligen Figur.
 */
function useSpeech(item, auto = false, onQuiz = null) {
  const [playing, setPlaying] = useState(false);
  // Fortschritt 0–1 über alle gespielten Abschnitte, gewichtet nach Textlänge.
  const [progress, setProgress] = useState(0);
  const weights = useRef({ list: [], total: 1 });
  // Abspielzeit und Datei des laufenden Abschnitts, für die Mundbewegung in der Szene (kein State).
  const clock = useRef({ time: 0, file: null });
  const onProgress = (i, frac, time = 0, file = null) => {
    clock.current = { time, file };
    const { list, total } = weights.current;
    let done = 0;
    for (let k = 0; k < i && k < list.length; k++) done += list[k];
    const v = Math.min(1, (done + (list[i] || 0) * frac) / total);
    setProgress((cur) => (Math.abs(cur - v) > 0.002 || v === 1 ? v : cur));
  };
  // Zwischenfragen: Ohne Handler läuft die Wiedergabe einfach weiter.
  const quizRef = useRef(onQuiz);
  quizRef.current = onQuiz;
  const quiz = (n, resume) => (quizRef.current ? quizRef.current(n, resume) : resume());
  const [error, setError] = useState(false);
  const [who, setWho] = useState(null);
  const [seg, setSeg] = useState(-1); // laufender Abschnitt (für die Punkte unter dem Play-Knopf)
  const stop = useRef(() => {});
  const done = () => { setPlaying(false); setWho(null); setSeg(-1); clock.current = { time: 0, file: null }; };
  const viaDevice = (manual, only) => {
    const segs = deviceSegments(item);
    stop.current = speakSegments(only ? segs.filter((_, i) => only.includes(i)) : segs, {
      onSegment: (w, i) => { setWho(w); setSeg(i); },
      onProgress,
      onQuiz: quiz,
      onEnd: done,
      onError: () => { done(); if (manual) setError(true); },
    });
  };
  // only: nur diese Abschnitte (z. B. "Stelle anhören"), sonst alles.
  const start = (manual = true, only = null) => {
    stop.current();
    setError(false);
    setPlaying(true);
    const all = segmentWeights(item);
    const list = only ? all.filter((_, i) => only.includes(i)) : all;
    weights.current = { list, total: list.reduce((a, b) => a + b, 0) || 1 };
    setProgress(0);
    if (!hasAudio(item.id)) return viaDevice(manual, only);
    stop.current = playItem(item.id, {
      only,
      onSegment: (w, i) => { setWho(w); setSeg(i); },
      onProgress,
      onQuiz: quiz,
      onEnd: done,
      onBlocked: done, // Autoplay gesperrt (iOS): Antippen genügt
      onError: () => viaDevice(manual, only),
    });
    return undefined;
  };
  const stopNow = () => { stop.current(); done(); };
  const toggle = () => { if (playing) stopNow(); else start(true); };
  useEffect(() => {
    if (auto) start(false);
    return () => { stop.current(); stopSpeaking(); };
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return { playing, error, who, seg, progress, clock, toggle, start, stop: stopNow, retry: () => start(true) };
}

function TtsError({ onRetry, onShowText }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 16px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', border: '2px solid var(--border-default)', textAlign: 'left' }}>
      <span style={{ color: 'var(--text-muted)', display: 'inline-flex' }}><Icon name="volume-x" /></span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        <span style={{ font: 'var(--type-body)', fontWeight: 700, color: 'var(--text-ink)' }}>Vorlesen klappt gerade nicht.</span>
        <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>{onShowText ? 'Versuch es nochmal — oder lies das Gespräch ausnahmsweise selbst.' : 'Lies den Text einfach selbst.'}</span>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" icon="rotate-ccw" onClick={onRetry}>Nochmal versuchen</Button>
          {onShowText && <Button variant="ghost" size="sm" onClick={onShowText}>Text lesen</Button>}
        </span>
      </span>
    </div>
  );
}

/* ---- Figur als Avatar (Initialen), aktiv sprechend = sanftes Atmen ---------- */
const NEUTRAL_TONE = { solid: 'var(--spur-ink-muted)', soft: 'var(--surface-sunken)', shade: 'var(--text-muted)', fg: '#fff' };

/** Rundes Porträt mit Initialen in der Farbe der Figur (unten mit "Kante" wie die Knöpfe). */
export function PersonAvatar({ person, active = false, size = 64, dim = false, pulse = true }) {
  const t = person.tone || NEUTRAL_TONE;
  return (
    <span style={{ position: 'relative', width: size, height: size, flex: '0 0 auto', display: 'inline-flex',
      transform: active ? 'scale(1.06)' : 'scale(1)', transition: 'transform var(--dur-base) var(--ease-bounce)' }}>
      {active && pulse && <span aria-hidden="true" className="rm-static" style={{ position: 'absolute', inset: -8, borderRadius: '50%', border: `3px solid ${t.solid}`, animation: 'spur-speak 900ms var(--ease-sine) infinite alternate' }} />}
      <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: active ? t.solid : t.soft, color: active ? t.fg : t.shade, opacity: dim ? 0.55 : 1,
        boxShadow: `0 ${Math.max(3, Math.round(size / 16))}px 0 ${active ? t.shade : 'var(--border-default)'}`,
        font: 'var(--type-title)', fontSize: Math.round(size * 0.34), letterSpacing: '.02em',
        transition: 'background var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out), opacity var(--dur-fast) var(--ease-out)' }}>
        {person.initials}
      </span>
    </span>
  );
}

function SpeakerAvatar({ speaker, active, size, dim }) {
  return (
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: size + 28 }}>
      <PersonAvatar person={speaker} active={active} size={size} dim={dim} />
      <span style={{ font: 'var(--type-label)', fontWeight: 700, color: active ? 'var(--text-ink)' : 'var(--text-muted)', textAlign: 'center', lineHeight: 1.25 }}>
        {speaker.name}
        {speaker.relation && <span style={{ display: 'block', fontWeight: 500, color: 'var(--text-subtle)' }}>{speaker.relation}</span>}
      </span>
    </span>
  );
}

const MAX_PLAYS = 2;

/* ---- Spickzettel (nur im Testlevel, /testlevel) ------------------------------------
   Zeigt die Lösung und wie man "teilweise" auslöst. In der echten App ist dev null. */
function DevHint(props) {
  // Im Build fällt der Spickzettel komplett weg.
  return import.meta.env.DEV ? <DevHintInner {...props} /> : null;
}

function DevHintInner({ ex, kind }) {
  const { dev } = useStore();
  if (!dev?.hints || !ex) return null;
  let lines;
  if (kind === 'tf') {
    lines = [ex.correct ? 'Stimmt' : `Stimmt nicht: ${ex.solution}`];
  } else if (kind === 'match') {
    lines = [`Richtig: ${ex.correct.join(' · ')}`, ex.correct.length > 1 ? `Teilweise: nur „${ex.correct[0]}“ wählen` : 'Falsch: etwas anderes wählen'];
  } else if (kind === 'sequence') {
    lines = [`Reihenfolge: ${ex.events.map((e, i) => `${i + 1}. ${e}`).join('  ')}`, 'Teilweise: die ersten zwei richtig, den Rest vertauschen'];
  } else if (kind === 'retell') {
    lines = ['Kernpunkte danach abhaken: alle = gut, etwa die Hälfte = teilweise, keiner = falsch'];
  } else {
    const first = (ex.answers || []).map((g) => g[0]);
    lines = [`Lösung: ${ex.solution}`, first.length > 1 ? `Teilweise: nur „${first[0]}“` : 'Falsch: z. B. „weiß nicht“'];
  }
  return (
    <div style={{ border: '2px dashed var(--spur-amber-shade)', borderRadius: 'var(--radius-md)', background: 'var(--accent-xp-soft)', padding: '8px 12px',
      font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-ink)', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span className="overline" style={{ color: 'var(--spur-amber-shade)' }}>Test · Spickzettel</span>
      {lines.map((l) => <span key={l}>{l}</span>)}
    </div>
  );
}

/* ---- Zwischenfrage beim Hören --------------------------------------------------
   Das Audio hält an, die Frage fährt von unten hoch. Nach dem Prüfen sieht man kurz,
   ob es richtig war, dann fährt das Sheet wieder hinunter und es geht weiter.
   Zählt nicht für Intervalle oder Federn: nur ein Aufmerksamkeits-Check. */
const QUIZ_RESULT = {
  good: { state: 'correct', icon: 'check-circle-2', color: 'var(--spur-green-shade)', title: 'Richtig!', btn: 'correct', wait: 1700 },
  partial: { state: 'partial', icon: 'history', color: 'var(--badge-amber-fg)', title: 'Fast.', btn: 'amber', wait: 3200 },
  poor: { state: 'wrong', icon: 'rotate-ccw', color: 'var(--spur-coral-shade)', title: 'Nicht ganz.', btn: 'wrong', wait: 3200 },
};

// Ton zum Ergebnis (gradeListen/gradeMatch liefern good/partial/poor).
const GRADE_SOUND = { good: 'correct', partial: 'partial', poor: 'wrong' };

function QuizResult({ grade, solution, onDone }) {
  const r = QUIZ_RESULT[grade];
  return (
    <div key="result" className="a-fade stack" style={{ gap: 10 }} role="status" aria-live="polite">
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: r.color, font: 'var(--type-headline)' }}>
        <Icon name={r.icon} size={24} strokeWidth={2.4} />{r.title}
      </span>
      {grade !== 'good' && <p style={{ font: 'var(--type-body)', fontSize: 'var(--text-body-l)', color: 'var(--text-ink)', marginTop: -4 }}>{solution}</p>}
      <Button variant={r.btn} full icon="play" onClick={onDone}>Weiter hören</Button>
    </div>
  );
}

/** Zwischenfrage mit Kacheln: „Stimmt das?“ (true_false) oder Antwort(en) wählen (choice). */
function TileQuiz({ quiz, sound, onDone, onGrade, seed }) {
  const tf = quiz.type === 'true_false';
  const mixed = useFreshOrder(seed, tf ? [] : quiz.options, { correct: tf ? [] : quiz.correct });
  const options = tf ? [true, false] : mixed;
  const need = tf ? 1 : quiz.correct.length;
  const [sel, setSel] = useState([]);
  const [grade, setGrade] = useState(null);
  const r = grade && QUIZ_RESULT[grade];
  useEffect(() => {
    if (!r) return undefined;
    const t = setTimeout(onDone, r.wait);
    return () => clearTimeout(t);
  }, [grade]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (o) => {
    if (grade) return;
    if (sound) sounds.select();
    setSel((cur) => (need === 1 ? [o] : cur.includes(o) ? cur.filter((x) => x !== o) : cur.length < need ? [...cur, o] : cur));
  };
  const isRight = (o) => (tf ? o === quiz.correct : quiz.correct.includes(o));
  const check = () => {
    const g = tf ? (sel[0] === quiz.correct ? 'good' : 'poor') : gradeMatch(sel, quiz.correct).grade;
    setGrade(g);
    onGrade?.(g);
    if (sound) sounds[GRADE_SOUND[g]]?.();
    if (g === 'good' && navigator.vibrate) try { navigator.vibrate(12); } catch { /* ignore */ }
  };
  const state = (o) => {
    if (!grade) return sel.includes(o) ? 'sel' : '';
    if (isRight(o)) return 'right';
    return sel.includes(o) ? 'wrong' : 'dim';
  };
  return (
    <div className="stack" style={{ gap: 14 }}>
      {tf ? (
        <>
          <h3 style={{ font: 'var(--type-headline)', color: 'var(--text-ink)' }}>Stimmt das?</h3>
          <p className="quiz-statement">{quiz.statement}</p>
          <div className="quiz-tf" role="radiogroup" aria-label="Stimmt das?">
            {options.map((o) => (
              <button key={String(o)} type="button" role="radio" aria-checked={sel.includes(o)} aria-label={o ? 'Stimmt' : 'Stimmt nicht'}
                className={`tile quiz-tf-btn ${o ? 'yes' : 'no'} ${state(o)}`} disabled={!!grade} onClick={() => toggle(o)}>
                <Icon name={o ? 'check' : 'x'} size={40} strokeWidth={3.4} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="stack" style={{ gap: 2 }}>
            <h3 style={{ font: 'var(--type-headline)', color: 'var(--text-ink)', textWrap: 'pretty' }}>{quiz.prompt}</h3>
            {need > 1 && <span className="quiz-need">Wähle {numWord(need)}</span>}
          </div>
          <div className={need > 1 ? 'quiz-chips' : 'quiz-tiles'} role={need > 1 ? 'group' : 'radiogroup'}>
            {options.map((o) => (
              <button key={o} type="button" role={need > 1 ? 'checkbox' : 'radio'} aria-checked={sel.includes(o)}
                className={`tile quiz-tile ${state(o)}`} disabled={!!grade} onClick={() => toggle(o)}>{o}</button>
            ))}
          </div>
        </>
      )}
      {r ? <QuizResult grade={grade} solution={quiz.solution} onDone={onDone} />
        : <Button full disabled={sel.length !== need} onClick={check}>Prüfen</Button>}
    </div>
  );
}

function QuizBody({ quiz, sound, onDone, onGrade, seed = '' }) {
  if (quiz.type) return <TileQuiz quiz={quiz} sound={sound} onDone={onDone} onGrade={onGrade} seed={seed} />;
  return <FreeQuiz quiz={quiz} sound={sound} onDone={onDone} onGrade={onGrade} />;
}

function FreeQuiz({ quiz, sound, onDone, onGrade }) {
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState(null);
  const box = useRef(null);
  const r = grade && QUIZ_RESULT[grade];
  // Fokus erst, wenn das Sheet oben ist (sonst springt die Animation mit der Tastatur).
  useEffect(() => {
    const t = setTimeout(() => box.current?.querySelector('textarea')?.focus({ preventScroll: true }), 360);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!r) return undefined;
    const t = setTimeout(onDone, r.wait);
    return () => clearTimeout(t);
  }, [grade]); // eslint-disable-line react-hooks/exhaustive-deps
  const check = (skip = false) => {
    if (grade) return;
    const g = skip ? 'poor' : gradeListen(answer, quiz.answers).grade;
    document.activeElement?.blur?.();
    setGrade(g);
    onGrade?.(g);
    if (sound) sounds[GRADE_SOUND[g]]?.();
    if (g === 'good' && navigator.vibrate) try { navigator.vibrate(12); } catch { /* ignore */ }
  };
  return (
    <div ref={box} className="stack" style={{ gap: 14 }}>
      <h3 style={{ font: 'var(--type-headline)', color: 'var(--text-ink)', textWrap: 'pretty' }}>{quiz.prompt}</h3>
      {!grade && <DevHint ex={quiz} kind="recall" />}
      <TextField value={answer} onChange={(e) => setAnswer(e.target.value)} rows={2} state={r ? r.state : 'default'} disabled={!!grade}
        placeholder="Kurz aus dem Kopf …" enterKeyHint="done"
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (answer.trim()) check(); } }} />
      {r ? (
        <QuizResult grade={grade} solution={`Gesucht war: ${quiz.solution}`} onDone={onDone} />
      ) : (
        <div key="ask" className="stack" style={{ gap: 4 }}>
          <Button full disabled={!answer.trim()} onClick={() => check()}>Prüfen</Button>
          <Button variant="ghost" size="md" full onClick={() => check(true)}>Weiß ich nicht</Button>
        </div>
      )}
    </div>
  );
}

/* ---- Play-Knopf mit Fortschrittsring ---------------------------------------------- */
function PlayButton({ playing, paused, disabled, again, progress, showRing, onClick, size = 88 }) {
  const ring = size + 22;
  const r = ring / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <span style={{ position: 'relative', width: ring, height: ring, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
      <svg aria-hidden="true" width={ring} height={ring} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)', opacity: showRing ? 1 : 0, transition: 'opacity var(--dur-base) var(--ease-out)' }}>
        <circle cx={ring / 2} cy={ring / 2} r={r} fill="none" stroke="var(--surface-locked)" strokeWidth={6} />
        <circle cx={ring / 2} cy={ring / 2} r={r} fill="none" stroke="var(--track-listen)" strokeWidth={6} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - progress)} opacity={progress > 0.005 ? 1 : 0} />
      </svg>
      {/* Großer blauer Lautsprecher-Knopf wie bei Duolingo; Drücken senkt ihn um seine Kante (.btn). */}
      <button type="button" onClick={onClick} disabled={disabled} className="btn btn-icon"
        aria-label={playing ? 'Wiedergabe stoppen' : again ? 'Nochmal abspielen' : 'Gespräch abspielen'}
        style={{ '--btn-bg': 'var(--track-listen)', '--btn-edge': 'var(--track-listen-shade)', '--btn-fg': '#fff', '--btn-r': '50%', '--edge-depth': '6px',
          width: size, height: size, marginTop: -6, gap: 4 }}>
        <span key={playing ? (paused ? 'pause' : 'eq') : again ? 'again' : 'play'} className="a-fade" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {playing && paused
            ? <Icon name="pause" size={34} strokeWidth={2.4} fill="currentColor" />
            : playing
            ? [0, 140, 280, 420].map((d) => <span key={d} className="rm-static eq-bar" style={{ width: 5, height: 16, background: '#fff', animationDelay: `${d}ms` }} />)
            : <Icon name={again ? 'rotate-ccw' : 'play'} size={34} strokeWidth={2.6} fill={again ? 'none' : 'currentColor'} style={again ? undefined : { marginLeft: 4 }} />}
        </span>
      </button>
    </span>
  );
}

/* ---- Schritt 1: Nur zuhören (neue Karten) ------------------------------------
   Kein Text, keine Frage — nur die Stimmen. Höchstens zwei Wiedergaben, "Weiter"
   erst nach der ersten. Bei fälligen Wiederholungen gibt es diesen Schritt nicht. */
function ListenOnly({ entry, card, onNext, sourceOnly = false }) {
  const { state } = useStore();
  const sound = state.settings.sounds;
  // "Nur hören": ohne Zwischenfragen, beliebig oft.
  const quizzes = sourceOnly ? [] : card.item.popQuiz || [];
  const maxPlays = sourceOnly ? Infinity : MAX_PLAYS;
  const [pop, setPop] = useState(null); // { n, resume } während eine Zwischenfrage offen ist
  const [popGrade, setPopGrade] = useState(null); // Ergebnis der offenen Zwischenfrage (für Emres Mimik)
  const answered = useRef(new Set()); // beim zweiten Hören nicht nochmal fragen
  const speech = useSpeech(card.item, false, (n, resume) => {
    if (!quizzes[n] || answered.current.has(n)) { resume(); return; }
    if (sound) sounds.pop();
    setPopGrade(null);
    setPop({ n, resume });
  });
  const closeQuiz = () => {
    if (!pop) return;
    answered.current.add(pop.n);
    const { resume } = pop;
    setPop(null);
    // Erst weiterspielen, wenn das Sheet unten ist.
    setTimeout(resume, 320);
  };
  const [plays, setPlays] = useState(0);
  const [heard, setHeard] = useState(false);
  const [showText, setShowText] = useState(false);
  const speakers = dialogSpeakers(card.item);
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (wasPlaying.current && !speech.playing) setHeard(true);
    wasPlaying.current = speech.playing;
  }, [speech.playing]);
  const left = maxPlays - plays;
  const play = () => {
    if (speech.playing) { speech.stop(); return; }
    if (left <= 0) return;
    setPlays((n) => n + 1);
    speech.start(true);
  };
  const activeName = speech.playing && !pop ? (speech.who || (speakers.length === 1 ? speakers[0].name : null)) : null;
  const size = speakers.length > 2 ? 64 : speakers.length === 2 ? 80 : 96;
  // Ort mit Bildern (z. B. Flohmarkt): Szene statt Kreise mit Initialen.
  const sc = sceneOf(WORLD, card.item);
  const stage = canStage(sc) ? sc : null;
  const lead = sourceOnly
    ? 'Keine Fragen, keine Wertung. So oft du magst.'
    : `${quizzes.length > 1 ? `Zwischendurch kommen ${numWord(quizzes.length)} kurze Fragen.` : quizzes.length ? 'Zwischendurch kommt eine kurze Frage.' : 'Die Fragen kommen danach.'} Den Text siehst du nicht — nur die Stimmen zählen.`;
  if (stage) {
    // Duolingo-Radio: Szene oben randlos, weißes Panel darunter. Zwischenfragen erscheinen im
    // Panel, die Szene bleibt sichtbar (Figur schaut neugierig).
    const names = speakers.map((sp) => sp.name);
    const title = sourceOnly ? 'Einfach zuhören.' : `Hör ${names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0]} zu`;
    const nSegs = audioFiles(card.item.id).length || deviceSegments(card.item).length;
    const playsLine = sourceOnly ? (plays === 0 ? 'Antippen zum Abspielen.' : 'Nochmal? Einfach antippen.')
      : speech.playing ? `${activeName || 'Jemand'} spricht …` : plays === 0 ? `Du kannst es ${MAX_PLAYS}× hören.` : left > 0 ? `Noch ${left}× hören` : 'Beide Wiedergaben genutzt.';
    return (
      <div className="radio">
        <Scene className="radio-scene" place={stage.place} cast={speakers} activeName={activeName} clock={speech.clock} itemId={card.item.id}
          mood={pop ? (popGrade === 'good' ? 'freut' : 'neugierig') : heard && !speech.playing ? 'freut' : null} />
        <div className={`radio-panel${pop ? ' quiz-open' : ''}`}>
          {pop ? (
            <div key="quiz" className="a-fade stack" style={{ gap: 6 }}>
              <span className="overline" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--track-listen-shade)' }}>
                <Icon name="zap" size={15} />Kurze Zwischenfrage
              </span>
              <QuizBody key={pop.n} quiz={quizzes[pop.n]} sound={sound} onDone={closeQuiz} onGrade={setPopGrade} seed={`${card.item.id}#${pop.n}`} />
            </div>
          ) : (
            <div key="listen" className="a-fade stack" style={{ gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <PartLine entry={entry} card={card} tone="listen" />
                {!sourceOnly && quizzes.length > 0 && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)', flex: '0 0 auto' }}>
                    <Icon name="zap" size={14} />{quizzes.length === 1 ? '1 Zwischenfrage' : `${quizzes.length} Zwischenfragen`}
                  </span>
                )}
              </div>
              <h2 style={{ font: 'var(--type-title)', color: 'var(--text-ink)' }}>{title}</h2>
              <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>
                {sourceOnly ? 'Keine Fragen, keine Wertung.' : 'Der Text bleibt verdeckt. Merk dir, was erzählt wird.'}
              </p>
              {speech.error && !showText && <div className="a-fade" style={{ marginTop: 8 }}><TtsError onRetry={() => { speech.retry(); }} onShowText={() => { setShowText(true); setHeard(true); }} /></div>}
              {showText && <Card tone="listen" padding={14} elevated={false} className="a-fade" style={{ marginTop: 8 }}><DialogText item={card.item} /></Card>}
              <div className="stack" style={{ alignItems: 'center', gap: 6, marginTop: 10 }}>
                <span aria-live="polite" style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)', minHeight: 18 }}>{playsLine}</span>
                <PlayButton playing={speech.playing} paused={!!pop} disabled={!speech.playing && left <= 0} again={plays > 0}
                  progress={speech.progress} showRing={plays > 0} onClick={play} size={76} />
                <span aria-hidden="true" className="radio-dots">
                  {Array.from({ length: nSegs }, (_, i) => (
                    <i key={i} className={speech.seg > i || (heard && !speech.playing) ? 'done' : speech.seg === i ? 'cur' : ''} />
                  ))}
                </span>
              </div>
            </div>
          )}
        </div>
        {!pop && (
          <div className="lesson-cta">
            {sourceOnly
              ? <Button full onClick={() => { speech.stop(); onNext(); }}>Fertig</Button>
              : <Button full disabled={!heard || speech.playing} onClick={() => { speech.stop(); onNext(); }}>Weiter zu den Fragen</Button>}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div style={{ ...body, gap: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <CardBadge entry={entry} card={card} />
          {!sourceOnly && quizzes.length > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-muted)' }}>
              <Icon name="zap" size={15} />{quizzes.length === 1 ? '1 Zwischenfrage' : `${quizzes.length} Zwischenfragen`}
            </span>
          )}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'safe center', textAlign: 'center', gap: 'clamp(16px, 3.4dvh, 30px)', padding: '12px 0 4px' }}>
          <div className="stack" style={{ gap: 6, alignItems: 'center' }}>
            <PartLine entry={entry} card={card} tone="listen" />
            <h2 style={{ font: 'var(--type-title)' }}>{sourceOnly ? 'Einfach zuhören.' : 'Hör genau hin.'}</h2>
            <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)', maxWidth: 310 }}>{lead}</p>
          </div>
          {speakers.length ? (
            <div style={{ display: 'flex', justifyContent: 'center', gap: speakers.length > 2 ? 4 : 14, flexWrap: 'wrap' }}>
              {speakers.map((sp) => <SpeakerAvatar key={sp.id} speaker={sp} size={size} active={activeName === sp.name} dim={!!activeName && activeName !== sp.name} />)}
            </div>
          ) : (
            <span className={speech.playing ? 'a-bob' : undefined}><Mascot pose="listening" size={110} /></span>
          )}
          {speech.error && !showText && <div className="a-fade" style={{ width: '100%' }}><TtsError onRetry={() => { speech.retry(); }} onShowText={() => { setShowText(true); setHeard(true); }} /></div>}
          {showText && (
            <Card tone="listen" padding={16} elevated={false} className="a-fade" style={{ textAlign: 'left', width: '100%' }}><DialogText item={card.item} /></Card>
          )}
          <div className="stack" style={{ alignItems: 'center', gap: 8 }}>
            <PlayButton playing={speech.playing} paused={!!pop} disabled={!speech.playing && left <= 0} again={plays > 0}
              progress={speech.progress} showRing={plays > 0} onClick={play} />
            <span aria-live="polite" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)' }}>
              {!sourceOnly && (
                <span aria-hidden="true" style={{ display: 'inline-flex', gap: 4 }}>
                  {Array.from({ length: MAX_PLAYS }, (_, i) => (
                    <span key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: i < left ? 'var(--track-listen)' : 'var(--surface-locked)', transition: 'background var(--dur-base) var(--ease-out)' }} />
                  ))}
                </span>
              )}
              {sourceOnly ? (plays === 0 ? 'Antippen zum Abspielen.' : 'Nochmal? Einfach antippen.')
                : plays === 0 ? `Du kannst es ${MAX_PLAYS}× hören.` : left > 0 ? `Noch ${left}× hören` : 'Beide Wiedergaben genutzt.'}
            </span>
          </div>
        </div>
      </div>
      <div className="lesson-cta">
        {sourceOnly
          ? <Button full onClick={() => { speech.stop(); onNext(); }}>Fertig</Button>
          : <Button full disabled={!heard || speech.playing} onClick={() => { speech.stop(); onNext(); }}>Weiter zu den Fragen</Button>}
      </div>
      <Sheet open={!!pop} title="Kurze Zwischenfrage" closable={false}>
        {pop && <QuizBody key={pop.n} quiz={quizzes[pop.n]} sound={sound} onDone={closeQuiz} seed={`${card.item.id}#${pop.n}`} />}
      </Sheet>
    </>
  );
}

/* ---- Zwischenscreen vor Fragen zu einer früheren Geschichte ------------------ */
function StoryIntro({ entries, pos, card, rec, cards, onNext }) {
  const item = card.item;
  const read = card.track === 'read';
  const lesson = card.lesson;
  const partN = lesson.items.indexOf(item) + 1;
  const count = entries.slice(pos).filter((e) => e.fromMemory && cards.get(e.cardId)?.item.id === item.id).length;
  const d = daysSinceFirst(rec);
  const when = !rec ? '' : d > 0 ? `${read ? 'gelesen' : 'gehört'} ${daysAgoText(d)}` : `heute ${read ? 'gelesen' : 'gehört'}`;
  const speakers = read ? [] : dialogSpeakers(item);
  const tone = read ? 'read' : 'listen';
  return (
    <>
      <div style={{ ...body, alignItems: 'center', textAlign: 'center', justifyContent: 'safe center', gap: 'clamp(14px, 3dvh, 22px)' }}>
        {speakers.length ? (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }} className="a-rise">
            {speakers.map((sp) => <SpeakerAvatar key={sp.id} speaker={sp} size={speakers.length > 2 ? 56 : 68} active={false} />)}
          </div>
        ) : <Mascot pose={read ? 'neutral' : 'listening'} size={110} />}
        <div className="stack" style={{ gap: 8, alignItems: 'center', maxWidth: 320 }}>
          <span className="overline" style={{ color: `var(--track-${tone}-shade)` }}>
            {lesson.items.length > 1 ? `Teil ${partN} · ${item.title}` : item.title}
          </span>
          <h2 style={{ font: 'var(--type-title)', textWrap: 'balance' }}>
            Prüfen wir, was du noch {read ? 'aus' : 'von'} „{lesson.title}“ weißt.
          </h2>
          <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>
            {[when, `${count} ${count === 1 ? 'Frage' : 'Fragen'}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        {!read && (
          <div style={{ ...lockBox, textAlign: 'left', maxWidth: 360 }}>
            <span style={{ color: 'var(--track-listen-shade)', display: 'inline-flex' }}><Icon name="ear" /></span>
            <span style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>Hängt es? Bei jeder Frage kannst du die passende Stelle nochmal anhören. Dann zählt es als „mit Hilfe“.</span>
          </div>
        )}
      </div>
      <div className="lesson-cta"><Button full onClick={onNext}>Los geht’s</Button></div>
    </>
  );
}

/* ---- "Stelle anhören": spielt nur die Zeile(n), in denen die Antwort steckt ----- */
function HelpListen({ card, used, onUse }) {
  const speech = useSpeech(card.item);
  const only = answerSegments(card.item, card.ex);
  const whole = only.length > 2;
  const play = () => {
    if (speech.playing) { speech.stop(); return; }
    onUse();
    speech.start(true, only);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <Button variant="secondary" size="sm" icon={speech.playing ? undefined : 'ear'} onClick={play}
        aria-label={speech.playing ? 'Wiedergabe stoppen' : whole ? 'Gespräch nochmal anhören' : 'Stelle nochmal anhören'}>
        {speech.playing
          ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              {[0, 140, 280].map((d) => <span key={d} className="rm-static eq-bar" style={{ width: 4, height: 12, background: 'currentColor', animationDelay: `${d}ms` }} />)}
              <span style={{ marginLeft: 6 }}>Stopp</span>
            </span>
          : whole ? 'Gespräch nochmal anhören' : 'Stelle nochmal anhören'}
      </Button>
      <span aria-live="polite" style={{ font: 'var(--type-label)', fontWeight: 500, color: used ? 'var(--badge-amber-fg, var(--spur-amber-shade))' : 'var(--text-subtle)' }}>
        {used ? 'Mit Hilfe: zählt als teilweise.' : 'Zählt dann als „mit Hilfe“.'}
      </span>
      {speech.error && <span style={{ font: 'var(--type-label)', color: 'var(--text-muted)' }}>Vorlesen klappt gerade nicht.</span>}
    </div>
  );
}

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;
const gradeOf = (r) => (r.override ? 'good' : r.grade);
/** Mimik der fragenden Figur nach dem Prüfen: freut sich bei richtig, sonst neugierig. */
const moodOf = (graded) => (!graded ? null : gradeOf(graded) === 'good' ? 'freut' : 'neugierig');

/**
 * Wer die Frage stellt (Vorlage: Duolingo „Translate this sentence“). Mit ex.ask fragt eine
 * Figur in ihren eigenen Worten (mit Porträt als Ausschnitt, sonst als Initialen-Kreis), ohne
 * fragt Miro mit dem normalen prompt.
 */
function Asker({ card, mood }) {
  const ask = card.ex?.ask;
  const c = ask && WORLD.byId.get(ask.by);
  if (!c) {
    const pose = mood === 'freut' ? 'cheering' : mood === 'neugierig' ? 'disappointed' : card.track === 'read' ? 'neutral' : 'listening';
    return (
      <div className="q-asker">
        <span className="q-mascot"><Mascot pose={pose} size={80} /></span>
        <div className="q-say"><h2>{card.question.prompt}</h2></div>
      </div>
    );
  }
  const person = personByName(c.name);
  const hasFig = !!c.portrait?.length;
  return (
    <div className={`q-asker${hasFig ? ' has-fig' : ''}`}>
      {hasFig ? (
        <div className={`q-fig${mood ? ` mood-${mood}` : ''}`} aria-hidden="true">
          <img src={asset(portraitOf(c, 'neutral'))} alt="" draggable={false} />
          {['freut', 'neugierig'].filter((m) => c.portrait.includes(m)).map((m) => (
            <img key={m} className={`q-face face-${m}`} src={asset(portraitOf(c, m))} alt="" draggable={false} />
          ))}
        </div>
      ) : <span className="q-avatar"><PersonAvatar person={person} size={56} pulse={false} /></span>}
      <div className="q-say">
        <small style={{ color: person.tone?.shade || 'var(--text-muted)' }}>{c.name}</small>
        <h2>{ask.text}</h2>
      </div>
    </div>
  );
}

/* ---- 1d Frage (Freitext): die Figur fragt, du antwortest frei ---------------- */
function RecallQuestion({ entry, card, answer, setAnswer, onCheck, onSkip, help, graded }) {
  const q = card.question;
  // Reine Zahlen-Antworten: Zahlentastatur.
  const numeric = q.answers.every((g) => g.some((a) => /^\d+([.,]\d+)?$/.test(a)));
  const ref = useRef(null);
  // Das Feld wächst mit dem Text; meist reicht eine Zeile.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [answer]);
  const grade = graded && gradeOf(graded);
  const state = !graded ? '' : grade === 'good' ? ' right' : grade === 'partial' ? ' partial' : ' wrong';
  return (
    <>
      <div className="q-body" style={{ ...body, gap: 18 }}>
        <ExerciseTop entry={entry} card={card} seenBefore={entry.mode !== 'new'} />
        <Asker card={card} mood={moodOf(graded)} />
        {q.lead && <p className="q-hint">{q.lead}</p>}
        <DevHint ex={card.ex} kind="recall" />
        {!graded && help}
        <label className={`q-field${state}`}>
          <textarea ref={ref} rows={1} value={graded?.skipped ? '' : answer} disabled={!!graded} aria-label="Deine Antwort"
            onChange={(e) => setAnswer(e.target.value)} inputMode={numeric ? 'numeric' : 'text'}
            autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
            placeholder={graded?.skipped ? 'Weiß ich nicht mehr.' : numeric ? 'Zahl' : 'Stichworte reichen'}
            // Enter prüft, Umschalt+Enter macht eine neue Zeile.
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (answer.trim()) onCheck(); } }} />
        </label>
        {!graded && <button type="button" className="q-forgot" onClick={onSkip}>Weiß ich nicht mehr</button>}
      </div>
      <div className="lesson-cta"><Button full disabled={!answer.trim() || !!graded} onClick={onCheck}>Prüfen</Button></div>
    </>
  );
}

/* ---- Wiedersehen: Du triffst die Person ein paar Tage später und sprichst sie an (Chat) ---- */
function FollowUpExercise({ entry, card, onCheck, help, sound, graded }) {
  const { state } = useStore();
  const ex = card.ex;
  const options = useFreshOrder(card.id, ex.options, { correct: ex.correct });
  const [sel, setSel] = useState(null);
  const [asked, setAsked] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const person = personByName(ex.meet || dialogSpeakers(card.item)[0]?.name || '');
  const char = WORLD.byId.get(person.id);
  const place = WORLD.homeOf.get(person.id) || sceneOf(WORLD, card.item)?.place;
  // "Eine Woche später triffst du Emre. Was fragst du ihn?" → Zeit-Schild + Frage über den Antworten.
  const m = ex.prompt.match(/^(.+?) triffst du [^.?!]+[.?!]\s*(.+)$/);
  const when = m ? m[1] : 'Wiedersehen';
  const askLine = m ? m[2] : ex.prompt;
  const said = graded?.selected?.[0] ?? asked;
  // Die Figur antwortet auf das, was du gesagt hast (auch wenn nachgehört wurde).
  const right = graded && (graded.rawGrade ?? graded.grade) === 'good';
  const mood = !graded ? null : right ? 'freut' : 'neugierig';
  const t = person.tone || NEUTRAL_TONE;
  const send = () => {
    setAsked(sel);
    timer.current = setTimeout(() => onCheck({ ...gradeMatch([sel], ex.correct), selected: [sel] }), 650);
  };
  const name = <b style={{ color: t.shade }}>{person.name}</b>;
  return (
    <>
      <div className="q-body" style={{ ...body, gap: 14 }}>
        <ExerciseTop entry={entry} card={card} seenBefore={entry.mode !== 'new'} />
        {place && (place.scene || char?.portrait?.length) ? (
          <div className="q-meet">
            <Scene place={place} cast={[{ id: person.id, name: person.name, initials: person.initials, tone: person.tone }]}
              activeName={null} clock={null} mood={mood} height={190} />
            {!char?.portrait?.length && <span className="q-meet-avatar"><PersonAvatar person={person} size={72} pulse={false} /></span>}
            <span className="q-when" style={{ color: t.shade }}>{when}</span>
          </div>
        ) : (
          <div className="q-meet-plain">
            <PersonAvatar person={person} size={60} active pulse={false} />
            <span className="q-when" style={{ color: t.shade }}>{when}</span>
          </div>
        )}
        <div className="q-chat" aria-live="polite">
          <div className="q-msg them">{name}{greeting(ex.reply?.hello, state.settings.name)}</div>
          {said && <div className="q-msg me">{said}</div>}
          {said && !graded && <div className="q-msg them typing" aria-label={`${person.name} antwortet`}><i /><i /><i /></div>}
          {graded && ex.reply && <div className="q-msg them">{name}{right ? ex.reply.right : ex.reply.wrong}</div>}
        </div>
        {!said && (
          <>
            {help}
            <DevHint ex={ex} kind="match" />
            <div role="radiogroup" aria-label="Was du sagst" className="q-answers">
              <p className="q-hint">{askLine}</p>
              {options.map((o) => (
                <button key={o} type="button" role="radio" aria-checked={sel === o} className="tile q-ans"
                  style={sel === o ? { '--tile-bg': 'var(--select-bg)', '--tile-line': 'var(--select-line)', '--tile-fg': 'var(--select-fg)' } : undefined}
                  onClick={() => { setSel(o); if (sound) sounds.select(); }}>
                  {o}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="lesson-cta"><Button full disabled={!sel || !!asked} onClick={send}>Fragen</Button></div>
    </>
  );
}

/* ---- detail_match: große Kacheln, die Figur fragt ----------------------------- */
function MatchExercise({ entry, card, onCheck, help, sound, graded }) {
  const ex = card.ex;
  const multi = ex.correct.length > 1;
  const options = useFreshOrder(card.id, ex.options, { correct: ex.correct });
  const [sel, setSel] = useState([]);
  const toggle = (o) => { setSel((cur) => (cur.includes(o) ? cur.filter((x) => x !== o) : multi ? [...cur, o] : [o])); if (sound) sounds.select(); };
  const picked = graded ? graded.selected : sel;
  // 2×2 bei kurzen Antworten, sonst untereinander.
  const grid = options.length % 2 === 0 && options.every((o) => o.length <= 18);
  return (
    <>
      <div className="q-body" style={{ ...body, gap: 18 }}>
        <ExerciseTop entry={entry} card={card} seenBefore={entry.mode !== 'new'} />
        <Asker card={card} mood={moodOf(graded)} />
        {ex.lead && <p className="q-hint">{ex.lead}</p>}
        {multi && <span className="quiz-need">Wähle {numWord(ex.correct.length)}</span>}
        {!graded && help}
        <DevHint ex={ex} kind="match" />
        <div role="group" aria-label="Antworten" className={`q-grid${grid ? '' : ' one'}`}>
          {options.map((o) => {
            const on = picked.includes(o);
            const mark = !graded ? '' : ex.correct.includes(o) ? ' right' : on ? ' wrong' : ' dim';
            return (
              <button key={o} type="button" aria-pressed={graded ? undefined : on} disabled={!!graded} onClick={() => toggle(o)} className={`tile q-tile${mark}`}>
                {o}
              </button>
            );
          })}
        </div>
      </div>
      <div className="lesson-cta"><Button full disabled={!sel.length || !!graded} onClick={() => onCheck({ ...gradeMatch(sel, ex.correct), selected: sel })}>Prüfen</Button></div>
    </>
  );
}

/* ---- „Stimmt das?“: eine Aussage, zwei Kacheln (wie die Zwischenfragen beim Hören) ---- */
function TrueFalseExercise({ entry, card, onCheck, help, sound, graded }) {
  const ex = card.ex;
  const [sel, setSel] = useState(null);
  const picked = graded ? graded.selected : sel;
  const mark = (o) => (!graded ? (picked === o ? 'sel' : '') : o === ex.correct ? 'right' : picked === o ? 'wrong' : 'dim');
  return (
    <>
      <div className="q-body" style={{ ...body, gap: 18 }}>
        <ExerciseTop entry={entry} card={card} seenBefore={entry.mode !== 'new'} />
        <Asker card={{ track: card.track, question: { prompt: 'Stimmt das?' } }} mood={moodOf(graded)} />
        <p className="quiz-statement">{ex.statement}</p>
        {!graded && help}
        <DevHint ex={ex} kind="tf" />
        <div className="quiz-tf q-grid-tf" role="radiogroup" aria-label="Stimmt das?">
          {[true, false].map((o) => (
            <button key={String(o)} type="button" role="radio" aria-checked={picked === o} aria-label={o ? 'Stimmt' : 'Stimmt nicht'}
              className={`tile quiz-tf-btn ${o ? 'yes' : 'no'} ${mark(o)}`} disabled={!!graded} onClick={() => { setSel(o); if (sound) sounds.select(); }}>
              <Icon name={o ? 'check' : 'x'} size={40} strokeWidth={3.4} />
            </button>
          ))}
        </div>
      </div>
      <div className="lesson-cta"><Button full disabled={sel == null || !!graded} onClick={() => onCheck({ grade: sel === ex.correct ? 'good' : 'poor', hits: 0, total: 1, selected: sel })}>Prüfen</Button></div>
    </>
  );
}

/* ---- sequence_events: Wortbank mit Lücken, Karten gleiten an ihren Platz ------ */
function SequenceExercise({ entry, card, onCheck, help, sound, graded }) {
  const ex = card.ex;
  const shuffled = useFreshOrder(card.id, ex.events, { avoidSolution: true });
  const [order, setOrder] = useState([]);
  const placed = graded ? graded.order : order;
  const box = useRef(null);
  const before = useRef(null);
  // FLIP: Lage aller Karten vor dem Umbau merken, danach von dort an den neuen Platz gleiten.
  const rects = () => new Map([...box.current.querySelectorAll('.q-chip[data-k]:not(.ghost)')].map((c) => [c.dataset.k, c.getBoundingClientRect()]));
  const change = (fn) => { before.current = rects(); setOrder(fn); if (sound) sounds.select(); };
  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const c of box.current.querySelectorAll('.q-chip[data-k]:not(.ghost)')) {
      const a = was.get(c.dataset.k);
      if (!a) continue;
      const b = c.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      c.classList.add('flying');
      c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' })
        .onfinish = () => c.classList.remove('flying');
    }
  }, [order]);
  return (
    <>
      <div ref={box} className="q-body" style={{ ...body, gap: 14 }}>
        <ExerciseTop entry={entry} card={card} seenBefore={entry.mode !== 'new'} />
        <div className="stack" style={{ gap: 4 }}>
          <h2 style={{ font: 'var(--type-title)', textWrap: 'pretty' }}>{ex.prompt}</h2>
          <p className="q-hint">Tipp die Ereignisse der Reihe nach an.</p>
        </div>
        {!graded && help}
        <DevHint ex={ex} kind="sequence" />
        <div className="q-slots" aria-label="Deine Reihenfolge">
          {ex.events.map((_, i) => {
            const e = placed[i];
            const mark = e == null ? '' : !graded ? ' filled' : ex.events[i] === e ? ' right' : ' wrong';
            return (
              <div key={i} className={`q-slot${mark}`}>
                <span className="n">{i + 1}</span>
                {e != null && (
                  <button type="button" className="tile q-chip" data-k={e} disabled={!!graded} aria-label={`${i + 1}. ${e}. Antippen legt zurück.`}
                    onClick={() => change((cur) => cur.filter((x) => x !== e))}>
                    {e}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className={`q-bank${graded ? ' gone' : ''}`} aria-hidden={graded ? true : undefined}>
          {shuffled.map((e) => {
            const used = placed.includes(e);
            return (
              <button key={e} type="button" className={`tile q-chip${used ? ' ghost' : ''}`} data-k={e} disabled={used || !!graded}
                tabIndex={used ? -1 : undefined} onClick={() => change((cur) => [...cur, e])}>
                {e}
              </button>
            );
          })}
        </div>
      </div>
      <div className="lesson-cta"><Button full disabled={order.length !== ex.events.length || !!graded} onClick={() => onCheck({ ...gradeSequence(order, ex.events), order })}>Prüfen</Button></div>
    </>
  );
}

/* ---- 1e Lesen, neuer Text -------------------------------------------------- */
function ReadText({ entry, card, onClose, tts, sourceOnly = false }) {
  const item = card.item;
  const speech = useSpeech(item);
  return (
    <>
      <div style={{ ...body, gap: 14 }}>
        <CardBadge entry={entry} card={card} />
        <PartLine entry={entry} card={card} tone="read" />
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <h2 style={{ font: 'var(--type-title)', textWrap: 'pretty' }}>{item.title}</h2>
          {tts && <SpeakButton playing={speech.playing} onClick={speech.toggle} size={44} label="Text vorlesen" />}
        </div>
        <span style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-subtle)' }}>Sachtext · etwa {readSeconds(item)} Sekunden</span>
        {speech.error && <div className="a-fade"><TtsError onRetry={speech.retry} /></div>}
        <Card padding={20} style={{ maxWidth: 'var(--content-max)' }}>
          {item.paragraphs.map((p, i) => <p key={i} style={{ font: 'var(--type-body-l)', margin: i < item.paragraphs.length - 1 ? '0 0 14px' : 0 }}>{p}</p>)}
        </Card>
      </div>
      <div className="lesson-cta">
        {sourceOnly
          ? <Button full onClick={() => { stopSpeaking(); onClose(); }}>Fertig</Button>
          : <Button full icon="book" onClick={() => { stopSpeaking(); onClose(); }}>Buch zuklappen &amp; wiedergeben</Button>}
      </div>
    </>
  );
}

/* ---- 1f Lesen, Wiedergabe --------------------------------------------------- */
function ReadRecall({ entry, card, rec, answer, setAnswer, onCompare }) {
  const item = card.item;
  const d = daysSinceFirst(rec);
  const n = item.keyPoints.length;
  const meta = card.tell ? `Gehört ${daysAgoText(d)} · ${n} Punkte zum Vergleichen` : entry.mode === 'new' || entry.showSource ? `Gerade gelesen · ${n} Kernpunkte hinterlegt` : `Gelesen ${daysAgoText(d)} · ${n} Kernpunkte hinterlegt`;
  return (
    <>
      <div style={{ ...body, gap: 18 }}>
        <ExerciseTop entry={entry} card={card} seenBefore={!entry.showSource && entry.mode !== 'new'} />
        <div className="stack kb-shrink" style={{ gap: 6 }}>
          <span className="overline" style={{ color: 'var(--track-read-shade)' }}>{card.tell ? 'Erzähl mir' : 'Thema'}</span>
          <h2 style={{ font: 'var(--type-title)' }}>{item.topic}</h2>
          <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>{meta}</p>
        </div>
        <DevHint ex={{}} kind="retell" />
        <LockHint>{card.tell ? 'Ohne Nachhören. Was weißt du noch?' : 'Das Buch bleibt zu. Erzähl es frei.'}</LockHint>
        <TextField value={answer} onChange={(e) => setAnswer(e.target.value)} rows={7} placeholder={card.tell ? 'Worum ging es, und was war wichtig?' : 'Erzähl den Text so, wie du ihn jemandem erklären würdest …'} hint="Reihenfolge ist egal." />
      </div>
      <div className="lesson-cta"><Button full disabled={!answer.trim()} onClick={onCompare}>Mit Kernpunkten vergleichen</Button></div>
    </>
  );
}

/* ---- 2d Kernpunkte abhaken -------------------------------------------------- */
function KeyPoints({ entry, card, answer, checks, setChecks, onDone, graded }) {
  const pts = card.item.keyPoints;
  const hits = checks.filter(Boolean).length;
  const enough = gradeKeyPoints(hits, pts.length).grade === 'good';
  return (
    <>
      <div className="q-body" style={body}>
        {entry.feld && <FeldCounter feld={entry.feld} style={{ alignSelf: 'flex-end' }} />}
        <div className="stack" style={{ gap: 4 }}>
          <h2 style={{ font: 'var(--type-title)' }}>Was hast du getroffen?</h2>
          <p style={{ font: 'var(--type-body)', color: 'var(--text-muted)' }}>Tipp an, was in deiner Wiedergabe vorkam. Du bewertest dich selbst.</p>
        </div>
        <Card tone="sunken" padding={16} elevated={false}>
          <span className="overline" style={{ color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Deine Wiedergabe</span>
          <p style={{ font: 'var(--type-body)', whiteSpace: 'pre-wrap' }}>{answer}</p>
        </Card>
        <span className="overline" style={{ color: 'var(--track-read-shade)' }}>Kernpunkte</span>
        <div className="stack" style={{ gap: 10 }}>
          {pts.map((kp, i) => (
            <button key={kp} type="button" role="checkbox" aria-checked={!!checks[i]} disabled={!!graded} onClick={() => setChecks((c) => { const n = [...c]; n[i] = !n[i]; return n; })} className="tile"
              style={{ display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%', padding: '14px 16px',
                ...(checks[i] ? { '--tile-bg': 'var(--state-correct-soft)', '--tile-line': 'var(--spur-green)', '--tile-fg': 'var(--text-ink)' } : null) }}>
              <span style={{ color: checks[i] ? 'var(--spur-green)' : 'var(--spur-locked)', display: 'inline-flex', transition: 'color var(--dur-fast) var(--ease-out)' }}>
                <Icon name={checks[i] ? 'check-circle-2' : 'circle'} />
              </span>
              <span style={{ font: 'var(--type-body)', fontSize: 'var(--text-body-l)', color: 'var(--text-ink)' }}>{kp}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="lesson-cta" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span aria-live="polite" style={{ font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-muted)', textAlign: 'center' }}>
          {hits} von {pts.length} getroffen{enough ? ' — reicht für „gemerkt“.' : '.'}
        </span>
        <Button full onClick={onDone}>Weiter</Button>
      </div>
    </>
  );
}

/* ---- 1g / 1h Ergebnis-Leiste ----------------------------------------------------
   Fährt von unten über die beantwortete Frage (Vorlage: fragen-r1.html, Duolingo „Awesome!“):
   gefüllter Kreis mit weißem Zeichen, was richtig war, das Zitat und wann die Karte wiederkommt. */
// Abwechslung im Titel (stabil je Karte, damit er beim erneuten Rendern nicht springt).
const PRAISE = ['Gemerkt!', 'Genau!', 'Sitzt!', 'Stark!', 'Richtig!'];
const pickTitle = (list, seed) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return list[h % list.length]; };
const BADGE = { good: 'M5 12.5l4.5 4.5L19 7.5', partial: 'M6 12h12', poor: 'M7 7l10 10M17 7L7 17' };

function FeedbackSheet({ entry, card, result, combo, retryLater, onOverride, onNext }) {
  const { state, index } = useStore();
  const grade = gradeOf(result);
  const kind = card.kind;
  const ex = card.ex;
  // Richtig, aber mit nachgehörter Stelle: gelb, zählt wie teilweise.
  const helpedRight = result.helped && result.rawGrade === 'good';
  let title = grade === 'good' ? pickTitle(PRAISE, card.id) : grade === 'partial' ? 'Fast!' : result.skipped ? 'Kein Problem.' : 'Nicht ganz.';
  let label = null;
  let text = null;
  let quote = null;
  let note = null;
  let ordered = false;
  if (helpedRight) {
    title = 'Richtig, mit Hilfe.';
    text = 'Du hast die Stelle nachgehört. Das zählt als teilweise gemerkt.';
  } else if (ex?.followUp) {
    const who = ex.meet || 'Die Person';
    if (grade === 'good') { title = 'Gut zugehört!'; note = `${who} freut sich, dass du nachfragst.`; } else { label = 'Besser gefragt:'; text = ex.correct[0]; quote = ex.quote; }
  } else if (kind === 'retell') {
    const missing = card.item.keyPoints.filter((_, i) => !result.checks[i]);
    text = `${result.hits} von ${result.total} Kernpunkten.`;
    if (grade !== 'good' && missing.length) { label = 'Fehlte noch:'; text = missing; }
  } else if (kind === 'sequence') {
    if (grade !== 'good') { label = 'So war es:'; text = ex.events; ordered = true; }
  } else if (kind === 'tf') {
    if (grade !== 'good' || !ex.correct) { label = 'Richtig ist:'; text = ex.solution; }
    quote = ex.quote;
  } else if (kind === 'match') {
    if (grade !== 'good' || ex.solutionLabel) { label = ex.solutionLabel || 'Richtig war:'; text = ex.solution || ex.correct.join(' · '); }
    quote = ex.quote;
  } else {
    if (grade !== 'good') { label = grade === 'partial' ? 'Ganz richtig wäre:' : 'Richtig war:'; text = card.question.solution; }
    quote = card.question.quote;
  }
  // Wann die Karte wiederkommt (nur bei Karten, deren Intervall sich ändert).
  let next = null;
  if (retryLater) next = 'Die Frage kommt am Ende noch einmal.';
  else if (entry.mode === 'new' || entry.mode === 'review') {
    const days = INTERVALS[commitAnswer(index, state, entry, grade).events.newStage];
    next = `Nächstes Mal: ${days === 1 ? 'morgen' : `in ${days} Tagen`}`;
  }
  // Die Leiste deckt den unteren Teil ab: so viel Platz bekommt die Frage darüber zum Scrollen.
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!host) return undefined;
    const fit = () => {
      const cta = host.querySelector('.lesson-cta')?.offsetHeight || 0;
      host.style.setProperty('--sheet-pad', `${Math.max(0, el.offsetHeight - cta)}px`);
    };
    fit();
    // Liegt die eigene Antwort (Feld, Kacheln, Reihenfolge, Chat) unter der Leiste, rollt die
    // Frage weich so weit hoch, dass sie darüber steht. Oben aus dem Bild rollt sie dabei nicht.
    const scroller = host.querySelector('.q-body');
    const target = host.querySelector('.q-field, .q-grid, .q-slots, .q-chat');
    if (scroller && target) {
      const sheetTop = host.getBoundingClientRect().bottom - el.offsetHeight;
      const r = target.getBoundingClientRect();
      const by = Math.min(r.bottom + 12 - sheetTop, r.top - scroller.getBoundingClientRect().top - 8);
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (by > 0) scroller.scrollBy({ top: by, behavior: still ? 'auto' : 'smooth' });
    }
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => { ro.disconnect(); host.style.removeProperty('--sheet-pad'); };
  }, []);
  const variant = grade === 'good' ? 'correct' : grade === 'partial' ? 'amber' : 'wrong';
  return (
    <div ref={ref} className={`q-sheet ${grade}`} role="status" aria-live="polite">
      <h3>
        <span className="q-badge" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d={BADGE[grade]} /></svg>
        </span>
        <span>{title}</span>
      </h3>
      {label && <div className="lbl">{label}</div>}
      {Array.isArray(text)
        ? (ordered ? <ol className="txt">{text.map((x) => <li key={x}>{x}</li>)}</ol> : <ul className="txt">{text.map((x) => <li key={x}>{x}</li>)}</ul>)
        : text && <div className="txt">{text}</div>}
      {quote && <div className="quote">{quote}</div>}
      <div className="extras">
        <Badge tone="amber" variant="solid" icon="feather" style={{ animation: 'spur-popin 420ms var(--ease-bounce) 200ms both' }}>+{XP[grade]} Federn</Badge>
        {(note || next) && <span className="next"><Icon name={note ? 'heart' : 'calendar'} size={15} />{note || next}</span>}
        {combo >= 3 && grade === 'good' && (
          <span className="next" style={{ color: 'var(--badge-amber-fg, var(--spur-amber-shade))', animation: 'spur-popin 460ms var(--ease-bounce) 400ms both' }}>
            <Icon name="flame" size={16} fill="currentColor" />{combo} richtig in Folge
          </span>
        )}
      </div>
      {note && next && <span className="next" style={{ marginTop: 4 }}><Icon name="calendar" size={15} />{next}</span>}
      {kind === 'recall' && result.grade !== 'good' && !result.helped && !result.skipped && (
        <button type="button" className="override" onClick={onOverride}>
          {result.override ? 'Zählt als gemerkt.' : 'Meine Antwort meinte dasselbe, als gemerkt zählen'}
        </button>
      )}
      <Button variant={variant} full onClick={onNext} autoFocus>Weiter</Button>
    </div>
  );
}

/* ---- Lektion ------------------------------------------------------------------ */
export function Lesson({ session, onFinish, onExit }) {
  const { state, index, update } = useStore();
  const [entries, setEntriesState] = useState(session.entries);
  const entriesRef = useRef(session.entries);
  const setEntries = (v) => { const nextList = typeof v === 'function' ? v(entriesRef.current) : v; entriesRef.current = nextList; setEntriesState(nextList); };
  const [pos, setPos] = useState(0);
  const entry = entries[pos];
  const baseCard = index.cards.get(entry.cardId);
  // Die Karte in der Form, in der diesmal gefragt wird; bleibt gleich, solange die Frage offen ist.
  const card = useMemo(() => viewOf(index, baseCard, entry.form), [pos]); // eslint-disable-line react-hooks/exhaustive-deps
  const phaseAt = (list, i) => firstPhase(list, i, index.cards);
  const [phase, setPhase] = useState(() => phaseAt(session.entries, 0));
  // "Stelle anhören" benutzt: richtig zählt dann nur als teilweise (gelb).
  const [helped, setHelped] = useState(false);
  const [answer, setAnswer] = useState('');
  const [checks, setChecks] = useState([]);
  const [result, setResult] = useState(null);
  const [interval, setIntervalInfo] = useState(null);
  const [combo, setCombo] = useState(0);
  const [abort, setAbort] = useState(false);
  const stats = useRef({ good: 0, partial: 0, poor: 0, xp: 0, total: 0 });
  const agg = useRef({ milestone: null, lessonDone: null, chapterDone: null, goalReached: false, streakUp: false, xpBefore: state.progress.xp });
  const committed = useRef(false);
  const lastAfter = useRef(null);
  // Die große Intervall-Animation nur bei der ersten richtigen Wiederholung einer Runde;
  // danach steht "Nächstes Mal: in X Tagen" direkt im Feedback.
  const intervalShown = useRef(false);
  const startedAt = useRef(Date.now());
  const partBefore = useRef(null);
  if (partBefore.current == null) {
    const part = session.part ? lessonParts(index, session.lessonId)[session.part - 1] : null;
    partBefore.current = part ? { part, done: isPartDone(state, part) } : false;
  }
  // Stand des Feldes vor der Session: Wer ein neues Feld abbricht, fängt es beim nächsten Mal von vorn an.
  const feldBefore = useRef(null);
  if (!feldBefore.current) {
    const lesson = session.kind === 'lesson' ? index.lessons.get(session.lessonId) : null;
    feldBefore.current = lesson && {
      cards: Object.fromEntries(lesson.cardIds.map((id) => [id, state.cards[id]])),
      lessonDone: state.progress.lessonsDone[session.lessonId],
      chapterId: lesson.chapter.id,
      chapterDone: state.progress.chaptersDone[lesson.chapter.id],
      popup: state.progress.popups?.[lesson.chapter.id],
      xp: 0,
      answered: 0,
      asked: 0,
    };
  }

  const s = state.settings;
  const rec = state.cards[entry.cardId];
  const heardRec = index.byItem.get(baseCard.item.id).required.map((id) => state.cards[id]).find(Boolean);
  const tone = card.track;
  const progress = (pos + (phase === 'feedback' || phase === 'interval' ? 1 : 0)) / entries.length;

  const showFeedback = (raw) => {
    const r = helped ? { ...raw, rawGrade: raw.grade, helped: true, grade: raw.grade === 'good' ? 'partial' : raw.grade } : raw;
    setResult(r);
    setPhase('feedback');
    committed.current = false;
    if (s.sounds) sounds[r.grade]?.();
    if (navigator.vibrate) try { navigator.vibrate(r.grade === 'good' ? 12 : r.grade === 'poor' ? [18, 60, 18] : 0); } catch { /* ignore */ }
  };

  const check = () => showFeedback(gradeListen(answer, card.question.answers));
  const skip = () => { setAnswer(''); showFeedback({ grade: 'poor', hits: 0, total: card.question.answers.length, matched: [], skipped: true }); };

  const keyPointsDone = () => {
    const hits = checks.filter(Boolean).length;
    showFeedback({ ...gradeKeyPoints(hits, card.item.keyPoints.length), checks: [...checks] });
  };

  /** Ergebnis übernehmen (einmalig), Ereignisse sammeln. */
  const commit = () => {
    if (committed.current || !result) return null;
    committed.current = true;
    const grade = result.override ? 'good' : result.grade;
    const now = new Date();
    const { events, state: after } = commitAnswer(index, state, entry, grade, now);
    lastAfter.current = after;
    update((cur) => commitAnswer(index, cur, entry, grade, now).state);
    const st = stats.current;
    st.xp += events.xp;
    if (feldBefore.current && entry.feld) { feldBefore.current.xp += events.xp; feldBefore.current.answered += 1; if (entry.mode === 'new') feldBefore.current.asked += 1; }
    // Zweite Versuche zählen nicht als eigene Karte in der Auswertung.
    if (entry.mode !== 'retry') { st.total += 1; st[grade] += 1; }
    const a = agg.current;
    a.milestone = a.milestone || events.milestone;
    a.lessonDone = a.lessonDone || events.lessonDone;
    a.chapterDone = a.chapterDone || events.chapterDone;
    a.goalReached = a.goalReached || events.goalReached;
    a.streakUp = a.streakUp || events.streakUp;
    setCombo((c) => (grade === 'good' ? c + 1 : 0));
    return { grade, events, after };
  };

  const finish = () => {
    if (session.kind === 'checkpoint') {
      const ev = {};
      update((cur) => markLessonDone(index, cur, session.lessonId, new Date(), ev));
      agg.current.lessonDone = agg.current.lessonDone || (state.progress.lessonsDone[session.lessonId] ? null : session.lessonId);
      const chapter = index.lessons.get(session.lessonId).chapter;
      const allDone = chapter.lessons.every((l) => l.id === session.lessonId || state.progress.lessonsDone[l.id]);
      if (allDone && !state.progress.chaptersDone[chapter.id]) agg.current.chapterDone = chapter.id;
    }
    // Teil geschafft → auf dem Pfad füllt sich das nächste Ringsegment.
    const pb = partBefore.current;
    const partDone = pb && !pb.done && lastAfter.current && isPartDone(lastAfter.current, pb.part)
      ? { lessonId: session.lessonId, n: session.part, of: session.parts } : null;
    onFinish({ ...stats.current, ...agg.current, partDone, reunion: reunion(), kind: session.kind, ms: Date.now() - startedAt.current, streak: (lastAfter.current || state).progress.streak });
  };

  /** Wen man als Nächstes wiedertrifft: aus den Gesprächen, zu denen in dieser Runde geantwortet wurde. */
  const reunion = () => {
    const after = lastAfter.current;
    if (!after || session.kind === 'popup') return null;
    const since = new Date(startedAt.current).toISOString();
    const items = [...new Map(entriesRef.current
      .map((e) => index.cards.get(e.cardId))
      .filter((c) => after.cards[c.id]?.last >= since)
      .map((c) => [c.item.id, c.item])).values()];
    const dueOf = (item) => cardIdsOfItem(item).map((id) => after.cards[id]).filter((r) => r && r.stage >= 0).map((r) => r.due).sort()[0] || null;
    return reunionOf(WORLD, items, dueOf, dayKey());
  };

  const advance = () => {
    const list = entriesRef.current;
    if (pos + 1 >= list.length) return finish();
    setPos(pos + 1);
    setAnswer('');
    setChecks([]);
    setResult(null);
    setHelped(false);
    setIntervalInfo(null);
    setPhase(phaseAt(list, pos + 1));
    return undefined;
  };

  const next = () => {
    const c = commit();
    // Falsch beantwortet: Sie kommt am Ende der Runde noch einmal, anders gefragt (ohne Intervall-Änderung).
    if (c && c.grade === 'poor' && comesBack(entry, baseCard, rec)) {
      setEntries((cur) => [...cur, retryEntry(index, c.after, entry)]);
    }
    if (c && entry.mode === 'review' && c.grade === 'good' && c.events.prevStage >= 0 && !intervalShown.current) {
      intervalShown.current = true;
      setIntervalInfo({ from: c.events.prevStage, to: c.events.newStage });
      setPhase('interval');
      return;
    }
    advance();
  };

  /**
   * Abbrechen zählt die gerade offene Übung nicht. Bei einem neuen Feld wird dessen
   * Fortschritt aus dieser Session komplett zurückgenommen (Karten, Abschluss, Federn),
   * damit es beim nächsten Öffnen samt Original neu startet.
   */
  const quit = () => {
    stopSpeaking();
    const snap = feldBefore.current;
    if (snap) {
      update((cur) => {
        const cards = { ...cur.cards };
        for (const [id, rec] of Object.entries(snap.cards)) { if (rec) cards[id] = rec; else delete cards[id]; }
        const p = { ...cur.progress, xp: Math.max(0, cur.progress.xp - snap.xp) };
        if (p.doneTodayDay === dayKey()) { p.doneToday = Math.max(0, p.doneToday - snap.answered); p.xpToday = Math.max(0, (p.xpToday || 0) - snap.xp); }
        if (p.asked?.day === dayKey()) p.asked = { ...p.asked, n: Math.max(0, p.asked.n - snap.asked) };
        p.lessonsDone = { ...p.lessonsDone };
        if (snap.lessonDone) p.lessonsDone[session.lessonId] = snap.lessonDone; else delete p.lessonsDone[session.lessonId];
        p.chaptersDone = { ...p.chaptersDone };
        if (snap.chapterDone) p.chaptersDone[snap.chapterId] = snap.chapterDone; else delete p.chaptersDone[snap.chapterId];
        p.popups = { ...(p.popups || {}) };
        if (snap.popup) p.popups[snap.chapterId] = snap.popup; else delete p.popups[snap.chapterId];
        return { ...cur, cards, progress: p };
      });
    }
    onExit();
  };

  // "Nur hören/lesen": nach dem Original ist die Session vorbei.
  const sourceOnly = entry.mode === 'source';
  const afterSource = () => (sourceOnly ? onExit() : setPhase(exercisePhase(card.kind)));
  const help = entry.fromMemory && card.track === 'listen' && !card.tell
    ? <HelpListen key={`help-${pos}`} card={card} used={helped} onUse={() => setHelped(true)} />
    : null;

  // Nach dem Prüfen bleibt die Frage stehen (gesperrt, mit Markierung), die Ergebnis-Leiste fährt darüber.
  const graded = phase === 'feedback' ? result : null;
  const qPhase = graded ? (card.kind === 'retell' ? 'keypoints' : exercisePhase(card.kind)) : phase;
  const retryLater = !!graded && gradeOf(graded) === 'poor' && comesBack(entry, baseCard, rec);
  let view;
  if (qPhase === 'intro') {
    view = <StoryIntro entries={entries} pos={pos} card={baseCard} rec={rec || heardRec} cards={index.cards} onNext={() => setPhase(exercisePhase(card.kind))} />;
  } else if (qPhase === 'listen-audio') {
    view = <ListenOnly entry={entry} card={card} sourceOnly={sourceOnly} onNext={afterSource} />;
  } else if (qPhase === 'question') {
    view = <RecallQuestion entry={entry} card={card} answer={answer} setAnswer={setAnswer} onCheck={check} onSkip={skip} help={help} graded={graded} />;
  } else if (qPhase === 'match' && card.ex.followUp) {
    view = <FollowUpExercise key={entry.cardId + pos} entry={entry} card={card} onCheck={showFeedback} help={help} sound={s.sounds} graded={graded} />;
  } else if (qPhase === 'match') {
    view = <MatchExercise key={entry.cardId + pos} entry={entry} card={card} onCheck={showFeedback} help={help} sound={s.sounds} graded={graded} />;
  } else if (qPhase === 'tf') {
    view = <TrueFalseExercise key={entry.cardId + pos} entry={entry} card={card} onCheck={showFeedback} help={help} sound={s.sounds} graded={graded} />;
  } else if (qPhase === 'sequence') {
    view = <SequenceExercise key={entry.cardId + pos} entry={entry} card={card} onCheck={showFeedback} help={help} sound={s.sounds} graded={graded} />;
  } else if (qPhase === 'read-text') {
    view = <ReadText entry={entry} card={card} tts={s.tts} sourceOnly={sourceOnly} onClose={afterSource} />;
  } else if (qPhase === 'read-recall') {
    view = <ReadRecall entry={entry} card={card} rec={rec || heardRec} answer={answer} setAnswer={setAnswer} onCompare={() => { setChecks(card.item.keyPoints.map(() => false)); setPhase('keypoints'); }} />;
  } else if (qPhase === 'keypoints') {
    view = <KeyPoints entry={entry} card={card} answer={answer} checks={checks} setChecks={setChecks} onDone={keyPointsDone} graded={graded} />;
  } else if (qPhase === 'interval') {
    view = <IntervalStep card={card} from={interval.from} to={interval.to} onNext={advance} />;
  }

  return (
    <div className="screen">
      {/* Kopfzeile klappt vor dem Intervall-Schritt weich weg, statt zu verschwinden. */}
      <div className={`collapsible${phase === 'interval' ? ' is-collapsed' : ''}`} aria-hidden={phase === 'interval' || undefined}>
        <div>
          <LessonHeader progress={progress} tone={tone} onClose={() => (sourceOnly ? quit() : setAbort(true))} />
        </div>
      </div>
      {/* Jeder Schritt (Hören, Frage, Feedback …) blendet sanft ein. */}
      {/* Beim Prüfen bleibt der Schlüssel gleich: Die Frage blendet nicht neu ein, nur die Leiste fährt hoch. */}
      <div key={`${pos}-${qPhase}`} className={`phase-in${graded ? ' q-graded' : ''}`} style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {view}
        {graded && (
          <FeedbackSheet entry={entry} card={card} result={graded} combo={gradeOf(graded) === 'good' ? combo + 1 : 0}
            retryLater={retryLater}
            onOverride={() => setResult((r) => ({ ...r, override: !r.override }))} onNext={next} />
        )}
      </div>
      <Sheet open={abort} title="Session abbrechen?" onClose={() => setAbort(false)}>
        <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', marginTop: -4 }}>
          {feldBefore.current
            ? (session.parts > 1
              ? `Teil ${session.part} zählt dann noch nicht. Beim nächsten Mal fängst du ihn von vorn an — ohne Vorwurf.`
              : 'Das Level zählt dann noch nicht. Beim nächsten Mal fängst du es von vorn an — ohne Vorwurf.')
            : 'Die offene Karte zählt nicht. Was du davor abgeschlossen hast, bleibt gezählt — der Rest kommt wieder.'}
        </p>
        <div className="stack" style={{ gap: 10 }}>
          <Button full onClick={() => setAbort(false)}>Weitermachen</Button>
          <Button variant="ghost" size="md" full onClick={quit}>Abbrechen</Button>
        </div>
      </Sheet>
    </div>
  );
}
