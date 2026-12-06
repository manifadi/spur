import { useCallback, useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store.jsx';
import { prefersReducedMotion } from './lib/motion.js';
import { Splash } from './screens/Splash.jsx';
import { Onboarding } from './screens/Onboarding.jsx';
import { Home } from './screens/Home.jsx';
import { TabShell } from './screens/Tabs.jsx';
import { Lesson } from './screens/Lesson.jsx';
import { SessionEnd, Reunion, StreakMilestone, InfinityUnlocked, ChapterDone, DailyGoal } from './screens/Celebrations.jsx';
import { AllDone, StreakBroken, HeartsEmpty } from './screens/States.jsx';
import { placesWithNodes, pauseDays, recapsOf } from './engine/world.js';
import { dayKey } from './engine/dates.js';
import { Refresh } from './screens/Refresh.jsx';
import { WORLD } from './lib/voice.js';
import {
  buildLessonSession, buildPartSession, buildDueSession, buildCheckpointSession, buildReviewSession, buildVoluntarySession,
  canStartNew, dueCardIds, doneTodayCount, hasAnyProgress, markLessonDone, isMastered, buildPopupSession, buildPath,
} from './engine/game.js';

const isTextField = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range'].includes(el.type)));

/** Nächster scrollbarer Vorfahre (der Inhaltsbereich eines Screens). */
function scrollParent(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/** Scrollt nur den Inhaltsbereich (nie das Fenster), bis das Feld samt Hinweis sichtbar ist. */
function revealField(el) {
  const box = scrollParent(el);
  if (!box) return;
  const target = el.closest('label') || el;
  const b = box.getBoundingClientRect();
  const r = target.getBoundingClientRect();
  const pad = 12;
  let dy = 0;
  if (r.bottom > b.bottom - pad) dy = Math.min(r.bottom - b.bottom + pad, r.top - b.top - pad);
  else if (r.top < b.top + pad) dy = -(b.top + pad - r.top);
  if (Math.abs(dy) > 1) box.scrollBy({ top: dy, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/**
 * Hält die App genau im sichtbaren Bereich über der Bildschirmtastatur.
 * iOS ignoriert interactive-widget und schiebt stattdessen die ganze Seite nach oben
 * (visualViewport.offsetTop). Die App folgt deshalb Höhe UND Versatz des Visual
 * Viewports; der Kopf bleibt oben, der Button sitzt direkt über der Tastatur und das
 * Textfeld wird im Inhaltsbereich sichtbar gescrollt. `data-kb` blendet Abstände
 * für den Home-Indikator aus, solange die Tastatur offen ist.
 */
function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    let raf = 0;
    const apply = () => {
      raf = 0;
      if (vv) {
        root.style.setProperty('--app-h', `${Math.round(vv.height)}px`);
        root.style.setProperty('--app-y', `${Math.round(vv.offsetTop)}px`);
      }
      const el = document.activeElement;
      const typing = isTextField(el) && matchMedia('(pointer: coarse)').matches;
      root.toggleAttribute('data-kb', typing);
      if (typing) {
        revealField(el);
        // Die App-Höhe gleitet 240 ms (app.css); danach mit der endgültigen Höhe nachziehen.
        setTimeout(() => { if (document.activeElement === el) revealField(el); }, 260);
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
    const onFocusIn = (e) => {
      if (!isTextField(e.target)) return;
      schedule();
      // Die Tastatur fährt animiert aus; danach noch einmal nachziehen.
      setTimeout(schedule, 350);
    };
    const onFocusOut = () => setTimeout(() => {
      if (isTextField(document.activeElement)) return;
      root.removeAttribute('data-kb');
      // iOS lässt die Seite nach dem Schließen gern verschoben stehen.
      if (window.scrollY) window.scrollTo(0, 0);
      schedule();
    }, 60);
    apply();
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
}

function isAllDone(index, state) {
  return hasAnyProgress(state)
    && doneTodayCount(state.progress) >= state.settings.dailyGoal
    && dueCardIds(index, state).length === 0;
}

function startRoute(index, state) {
  if (!state.onboarded) return { name: 'onboarding' };
  if (state.progress.pendingStreakBroken) return { name: 'streakBroken' };
  if (isAllDone(index, state)) return { name: 'allDone' };
  return { name: 'home' };
}

function Main() {
  const { state, index, update } = useStore();
  const [route, setRoute] = useState(() => startRoute(index, state));
  const [queue, setQueue] = useState([]);

  const go = useCallback((r) => setRoute(r), []);
  const home = useCallback((extra = {}) => setRoute({ name: 'home', ...extra }), []);

  const startSession = useCallback((session) => {
    if (!session.entries.length) {
      // Leerer Checkpoint (z. B. nach Spurwechsel): einfach abhaken.
      if (session.kind === 'checkpoint') update((s) => markLessonDone(index, s, session.lessonId, new Date()));
      home();
      return;
    }
    // 4.3: Nach langer Pause vor den Wiederholungen einmal am Tag „Was bisher geschah“.
    const today = dayKey();
    const pause = (session.kind === 'due' || session.kind === 'reviews') && state.progress.refreshedDay !== today ? pauseDays(state.progress, today) : 0;
    const topics = pause ? recapsOf(WORLD, index, session.entries.map((e) => e.cardId)) : [];
    if (topics.length) {
      update((s) => ({ ...s, progress: { ...s.progress, refreshedDay: today } }));
      setRoute({ name: 'refresh', session, days: pause, topics });
      return;
    }
    setRoute({ name: 'lesson', session, key: Date.now() });
  }, [index, state.progress, update, home]);

  const openNode = useCallback((node, choice) => {
    const now = new Date();
    // Erledigtes Level, Teil und Modus gewählt (alles / nur Fragen / nur hören).
    if (choice) return startSession(buildPartSession(index, state, node.id, choice.part, choice.mode, now));
    if (node.lesson.type === 'checkpoint') return startSession(buildCheckpointSession(index, state, node.id, now));
    // Feld mit noch offenen Teilübungen (z. B. neu hinzugekommene): erst die offenen üben.
    const hasOpen = node.requiredIds.some((id) => !isMastered(state.cards[id]));
    if (node.status === 'due') return startSession(buildDueSession(index, state, node.id, now));
    if (node.status === 'done' && hasOpen) {
      if (!canStartNew(state.progress, now)) return go({ name: 'heartsEmpty' });
      return startSession(buildLessonSession(index, state, node.id, now));
    }
    if (node.status === 'done') return startSession(buildLessonSession(index, state, node.id, now, 'replay'));
    if (!canStartNew(state.progress, now)) return go({ name: 'heartsEmpty' });
    return startSession(buildLessonSession(index, state, node.id, now));
  }, [index, state, startSession, go]);

  const popupTest = useCallback((chapterId) => startSession(buildPopupSession(index, state, chapterId)), [index, state, startSession]);
  const reviewsOnly = useCallback(() => startSession(buildReviewSession(index, state)), [index, state, startSession]);
  const voluntary = useCallback(() => startSession(buildVoluntarySession(index, state)), [index, state, startSession]);

  /**
   * Nach der Session: Abschluss → Wiedersehen (Figur mit Porträt) → Streak (einmal am Tag, groß bei Meilensteinen) → ∞ →
   * Tagesziel geschafft → Kapitel geschafft → zurück zum Pfad (mit Animation).
   */
  const finishSession = useCallback((result) => {
    const q = [{ name: 'summary', result }];
    if (result.kind === 'popup') { setQueue([]); setRoute(q[0]); return; }
    if (result.reunion) q.push({ name: 'reunion', reunion: result.reunion });
    if (result.milestone) {
      q.push({ name: 'milestone', days: result.milestone });
      q.push({ name: 'infinity', days: result.milestone });
    } else if (result.streakUp) {
      q.push({ name: 'milestone', days: result.streak, daily: true });
    }
    if (result.goalReached) q.push({ name: 'goal' });
    if (result.chapterDone) q.push({ name: 'chapterDone', chapterId: result.chapterDone });
    q.push({ name: 'end', result });
    setQueue(q.slice(1));
    setRoute(q[0]);
  }, []);

  const nextInQueue = useCallback(() => {
    const [head, ...rest] = queue;
    setQueue(rest);
    if (!head) return home();
    if (head.name === 'end') {
      const r = head.result;
      // Immer zurück zum Pfad: Dort füllt sich das Segment, der nächste Teil wartet schon.
      return home({ anim: { lessonDone: r.lessonDone, chapterDone: r.chapterDone, partDone: r.partDone, xpFrom: r.xpBefore, streakBump: r.streakUp, key: Date.now() } });
    }
    return setRoute(head);
  }, [queue, home]);

  // Für "Für heute ist alles gemerkt": Gibt es ein angefangenes oder neues Level?
  const continueNode = route.name === 'allDone' ? buildPath(index, state).flatMap((g) => g.nodes).find((x) => x.status === 'current' && x.lesson.type !== 'checkpoint') : null;

  // Nach der Begrüßung direkt ins erste Gespräch (Emre am Flohmarkt), wie im Viertel freigeschaltet.
  const openFirstTalk = () => {
    const nodes = buildPath(index, { ...state, settings: { ...state.settings, track: 'both' } }).flatMap((g) => g.nodes);
    const first = placesWithNodes(WORLD, nodes, { perPlace: true }).find((e) => e.place.id === 'flohmarkt')?.next;
    if (first) openNode(first); else home();
  };

  let screen;
  switch (route.name) {
    case 'onboarding':
      screen = <Onboarding onDone={(start) => (start === 'first' ? openFirstTalk() : home())} />;
      break;
    case 'lesson':
      screen = <Lesson key={route.key} session={route.session} onFinish={finishSession} onExit={() => home()} />;
      break;
    case 'summary':
      screen = <SessionEnd result={route.result} onNext={nextInQueue} />;
      break;
    case 'reunion':
      screen = <Reunion reunion={route.reunion} onNext={nextInQueue} />;
      break;
    case 'milestone':
      screen = <StreakMilestone days={route.days} daily={route.daily} onNext={nextInQueue} />;
      break;
    case 'goal':
      screen = <DailyGoal onNext={nextInQueue} />;
      break;
    case 'infinity':
      screen = <InfinityUnlocked days={route.days} onNext={nextInQueue} />;
      break;
    case 'chapterDone':
      screen = <ChapterDone chapterId={route.chapterId} onNext={nextInQueue} />;
      break;
    case 'allDone':
      screen = <AllDone anim={route.anim} next={continueNode} onContinue={() => openNode(continueNode)} onVoluntary={voluntary} onPath={() => home(route.anim ? { anim: { ...route.anim, xpFrom: undefined, streakBump: false, key: Date.now() } } : {})} />;
      break;
    case 'streakBroken':
      screen = <StreakBroken onNext={() => { update((s) => ({ ...s, progress: { ...s.progress, pendingStreakBroken: null } })); home(); }} />;
      break;
    case 'refresh':
      screen = <Refresh days={route.days} topics={route.topics} onDone={() => setRoute({ name: 'lesson', session: route.session, key: Date.now() })} />;
      break;
    case 'heartsEmpty':
      screen = <HeartsEmpty onReviews={reviewsOnly} onPath={() => home()} />;
      break;
    default:
      screen = state.settings.viertel
        ? <TabShell tab={route.tab} onTab={(tab) => setRoute({ name: 'home', tab })} anim={route.anim} onOpenNode={openNode} onReviews={reviewsOnly} />
        : <Home anim={route.anim} onOpenNode={openNode} onPopupTest={popupTest} />;
  }
  return <div key={route.name + (route.key || '')} className="screen-wrap">{screen}</div>;
}

/** index/storageKey/dev/DevPanel nur fürs Testlevel (src/dev/testlevel.jsx, nur im Dev-Server). */
export default function App({ index, storageKey, dev, initial, DevPanel }) {
  useVisualViewport();
  // Testlevel: Szenario gewechselt → Hauptbereich neu aufbauen (Startbildschirm neu bestimmen).
  const [epoch, setEpoch] = useState(0);
  const [minSplash, setMinSplash] = useState(true);
  useEffect(() => {
    // Splash bis Daten und Schrift da sind, höchstens 1,5 s.
    const t = setTimeout(() => setMinSplash(false), 1500);
    Promise.all([document.fonts?.ready, new Promise((r) => setTimeout(r, 700))]).then(() => { clearTimeout(t); setMinSplash(false); });
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="app">
      <StoreProvider index={index} storageKey={storageKey} dev={dev} initial={initial}>
        {(state) => (!state || minSplash ? <Splash /> : (
          <>
            <Main key={epoch} />
            {DevPanel && <DevPanel restart={() => setEpoch((e) => e + 1)} />}
          </>
        ))}
      </StoreProvider>
    </div>
  );
}
