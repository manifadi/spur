// Feier-Vorschau: http://localhost:5173/feiern (nur mit `npm run dev`, fällt im Build weg).
// Zeigt jede Feier mit Beispieldaten, ohne erst eine Runde spielen zu müssen. Eigener
// Spielstand ("feiern-state"), der echte Fortschritt bleibt unberührt.
import { useState } from 'react';
import { StoreProvider } from '../store.jsx';
import { SessionEnd, StreakMilestone, DailyGoal, ChapterDone, InfinityUnlocked, WorldGrows } from '../screens/Celebrations.jsx';
import { Viertel } from '../screens/Viertel.jsx';
import { TabShell } from '../screens/Tabs.jsx';
import { AllDone, HeartsEmpty, StreakBroken } from '../screens/States.jsx';
import { SettingsSheet } from '../screens/Settings.jsx';
import { Onboarding } from '../screens/Onboarding.jsx';
import { INDEX } from '../content/index.js';
import { addDays, dayKey } from '../engine/dates.js';
import { initialState, freshProgress } from '../engine/game.js';

const fresh = () => {
  const s = initialState();
  return { ...s, onboarded: true, settings: { ...s.settings, sounds: true, dailyGoal: 10 }, progress: { ...freshProgress(), streak: 3, doneToday: 10 } };
};

const noop = () => {};
const brokenState = () => {
  const s = fresh();
  const t = dayKey();
  return { ...s, progress: { ...s.progress, streak: 0, longestStreak: 15, pendingStreakBroken: { was: 12, longest: 15 },
    practicedDays: [-6, -5, -4].map((d) => addDays(t, d)), lastActiveDay: addDays(t, -4) } };
};
const heartsState = () => { const s = fresh(); return { ...s, progress: { ...s.progress, hearts: 0, heartsRefillAt: new Date(Date.now() + 8040000).toISOString() } }; };

const RESULT = { kind: 'lesson', total: 6, good: 5, partial: 1, xp: 24, ms: 252000, lessonDone: false, partDone: null };

const SCREENS = [
  { id: 'runde', label: 'Runde', render: (k) => <SessionEnd key={k} result={RESULT} onNext={() => {}} /> },
  { id: 'perfekt', label: '100 %', render: (k) => <SessionEnd key={k} result={{ ...RESULT, good: 6, partial: 0 }} onNext={() => {}} /> },
  { id: 'zaeh', label: 'Zäh', render: (k) => <SessionEnd key={k} result={{ ...RESULT, good: 1, partial: 0 }} onNext={() => {}} /> },
  { id: 'serie', label: 'Serie', render: (k) => <StreakMilestone key={k} days={3} daily onNext={() => {}} /> },
  { id: 'woche', label: '7 Tage', render: (k) => <StreakMilestone key={k} days={7} onNext={() => {}} /> },
  { id: 'ziel', label: 'Tagesziel', render: (k) => <DailyGoal key={k} onNext={() => {}} /> },
  { id: 'kapitel', label: 'Kapitel', render: (k) => <ChapterDone key={k} chapterId={INDEX.chapters[0].id} onNext={() => {}} /> },
  { id: 'erledigt', label: 'Erledigt', render: (k) => <AllDone key={k} onVoluntary={noop} onPath={noop} onContinue={noop} /> },
  { id: 'herzen', label: 'Herzen', init: heartsState, render: (k) => <HeartsEmpty key={k} onReviews={noop} onPath={noop} /> },
  { id: 'gerissen', label: 'Gerissen', init: brokenState, render: (k) => <StreakBroken key={k} onNext={noop} /> },
  { id: 'profil', label: 'Profil', render: (k) => <div key={k} className="screen"><SettingsSheet open onClose={noop} /></div> },
  { id: 'begruessung', label: 'Begrüßung', render: (k) => <Onboarding key={k} onDone={noop} /> },
  { id: 'viertel', label: 'Viertel', render: (k) => <Viertel key={k} onOpenNode={noop} /> },
  { id: 'tabs', label: 'Tabs', init: () => { const s = fresh(); return { ...s, cards: { 'q1-flohmarkt-d:q1': { stage: 1, due: dayKey() } } }; }, render: (k) => <TabsDemo key={k} /> },
  { id: 'welt', label: 'Welt wächst', render: (k) => <WorldGrows key={k} stage={2} places={['Café am Platz', 'Bei Marta', 'Omas Garten']} onNext={noop} /> },
  { id: 'unendlich', label: '∞', render: (k) => <InfinityUnlocked key={k} days={7} onNext={() => {}} /> },
];

function TabsDemo() {
  const [tab, setTab] = useState(new URLSearchParams(location.search).get('tab') || 'viertel');
  return <TabShell tab={tab} onTab={setTab} onOpenNode={noop} onReviews={noop} />;
}

export function FeiernApp() {
  const [cur, setCur] = useState(() => new URLSearchParams(location.search).get('s') || 'runde');
  const [n, setN] = useState(0);
  const sc = SCREENS.find((s) => s.id === cur) || SCREENS[0];
  const go = (id) => { setCur(id); setN((x) => x + 1); history.replaceState(null, '', `?s=${id}`); };
  return (
    <div className="app">
      <StoreProvider key={sc.id} storageKey={`feiern-${sc.id}`} initial={sc.init || fresh}>
        {(state) => state && (
          <>
            <div className="screen-wrap">{sc.render(`${cur}-${n}`)}</div>
            <div style={{ position: 'fixed', left: 8, right: 8, top: 'calc(4px + env(safe-area-inset-top))', zIndex: 50, display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center', pointerEvents: 'none' }}>
              {SCREENS.map((s) => (
                <button key={s.id} type="button" onClick={() => go(s.id)}
                  style={{ pointerEvents: 'auto', border: 0, borderRadius: 8, padding: '4px 8px', font: '800 11px var(--font-display)', cursor: 'pointer',
                    background: s.id === cur ? 'var(--spur-brand)' : 'rgba(255,255,255,.85)', color: s.id === cur ? '#fff' : 'var(--text-muted)', boxShadow: '0 0 0 1px rgba(0,0,0,.08)' }}>
                  {s.label}
                </button>
              ))}
            </div>
          </>
        )}
      </StoreProvider>
    </div>
  );
}
