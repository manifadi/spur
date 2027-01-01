import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { loadState, saveState, clearState, requestPersistence } from './engine/storage.js';
import { hydrate, tick, initialState, freshProgress } from './engine/game.js';
import { INDEX } from './content/index.js';
import MIGRATIONS from './content/migrations.json';
import { checkReminder } from './lib/reminders.js';
import { syncPush } from './lib/push.js';
import { backupSoon, syncBackup } from './lib/backup.js';

const Ctx = createContext(null);

let themeFadeTimer = 0;

function applyTheme(theme) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  if (root.hasAttribute('data-theme') !== dark) {
    // Farben gleiten beim Umschalten über, statt hart zu wechseln (nur beim echten Wechsel).
    root.classList.add('theme-fade');
    clearTimeout(themeFadeTimer);
    themeFadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 450);
  }
  document.documentElement.toggleAttribute('data-theme', false);
  if (dark) document.documentElement.setAttribute('data-theme', 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#16152B' : '#FFFFFF'); // = Farbe der Kopfzeile
  try { localStorage.setItem('spur-theme', theme); } catch { /* ignore */ }
}

/**
 * index/storageKey/dev/initial nur fürs Testlevel (src/dev/): eigene Inhalte, eigener Spielstand
 * (initial: Startzustand, wenn noch keiner gespeichert ist), dev.hints zeigt einen Spickzettel.
 */
export function StoreProvider({ children, index = INDEX, storageKey, dev = null, initial = null }) {
  const [state, setState] = useState(null);
  const saveTimer = useRef(0);
  const latest = useRef(null);

  useEffect(() => {
    let alive = true;
    loadState(storageKey).then((saved) => {
      if (!alive) return;
      // Weitere Merksachen und Wiedersehen in geschafften Teilen plant engine/plan.js von selbst ein.
      setState(hydrate(saved || initial?.(), new Date(), MIGRATIONS.renames));
    });
    requestPersistence();
    return () => { alive = false; };
  }, []);

  // Persistieren (gebündelt) und beim Verlassen sofort sichern.
  useEffect(() => {
    if (!state) return undefined;
    latest.current = state;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveState(state, storageKey), 150);
    if (!dev) backupSoon(() => latest.current);
    return undefined;
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (latest.current) saveState(latest.current, storageKey);
      if (document.visibilityState === 'visible') setState((s) => (s ? tick(s) : s));
      else if (latest.current && !dev) { syncPush(latest.current); syncBackup(latest.current); } // nach dem Üben: Push-Server weiß Bescheid, Stand gesichert
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    const id = setInterval(() => {
      setState((s) => (s ? tick(s) : s));
      if (latest.current && !dev) checkReminder(latest.current);
    }, 30000);
    return () => { document.removeEventListener('visibilitychange', flush); window.removeEventListener('pagehide', flush); clearInterval(id); };
  }, []);

  // Einmal nach dem Start: beim Push-Server anmelden bzw. auffrischen.
  const pushed = useRef(false);
  useEffect(() => {
    if (!state || pushed.current || dev) return undefined;
    pushed.current = true;
    const t = setTimeout(() => syncPush(latest.current), 3000);
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    if (!state) return undefined;
    applyTheme(state.settings.theme);
    if (state.settings.theme !== 'system') return undefined;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [state?.settings.theme]);

  const update = useCallback((fn) => setState((s) => fn(s)), []);
  const setSettings = useCallback((patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })), []);

  /** "Fortschritt zurücksetzen" löscht alles außer den Einstellungen. */
  const resetProgress = useCallback(async () => {
    if (!storageKey) await clearState();
    setState((s) => ({ ...initialState(), onboarded: true, settings: s.settings, progress: freshProgress() }));
  }, []);

  /** Ganzen Stand austauschen (Sicherung zurückholen). Gibt den bisherigen zurück, fürs Rückgängigmachen. */
  const replaceState = useCallback((next) => {
    const before = latest.current;
    const ready = hydrate(next, new Date(), MIGRATIONS.renames); // wirft eher, als etwas halb zu übernehmen
    latest.current = ready;
    setState(ready);
    saveState(ready, storageKey);
    return before;
  }, []);

  if (!state) return children(null);
  return <Ctx.Provider value={{ state, index, update, setSettings, resetProgress, replaceState, dev }}>{children(state)}</Ctx.Provider>;
}

export function useStore() {
  return useContext(Ctx);
}
