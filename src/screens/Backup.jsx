import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { Button } from '../ds/Button.jsx';
import { TextField } from '../ds/core.jsx';
import { Mascot, Sheet } from '../ds/feedback.jsx';
import { Icon } from '../ds/Icon.jsx';
import { codeProblem, describe, showCode } from '../engine/backup.js';
import { dayKey, daysBetween } from '../engine/dates.js';
import { cleanName } from '../engine/name.js';
import { adopt, fetchBackup, keepMine, readBackupFile, saveBackupFile, startBackup, stopBackup, syncBackup, useBackup } from '../lib/backup.js';
import { enablePush, pushSupported } from '../lib/push.js';
import { requestNotificationPermission } from '../lib/reminders.js';
import { days } from '../lib/format.js';

// Sicherung (Masterplan Phase 3): Code, Datei, Zurückholen. Unterseiten des Einstellungs-Sheets,
// „Zurückholen“ öffnet sich auch aus der Begrüßung.

const text = { font: 'var(--type-body)', color: 'var(--text-muted)', margin: 0 };
const lead = { ...text, marginTop: -8 };
const small = { font: 'var(--type-label)', fontWeight: 500, color: 'var(--text-subtle)', margin: 0 };
const box = { border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)', background: 'var(--surface-card)' };
const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, padding: '12px 16px', background: 'none', border: 'none', borderBottom: '2px solid var(--border-default)', cursor: 'pointer', textAlign: 'left', width: '100%',
  font: 'var(--type-body)', fontSize: 'var(--text-body-l)', fontWeight: 800, color: 'var(--text-ink)' };

const SAY = {
  offline: 'Gerade kein Internet. Versuch es später noch einmal.',
  unbekannt: 'Zu diesem Code gibt es keine Sicherung.',
  kaputt: 'Das ist keine lesbare SPUR-Sicherung.',
  neuer: 'Diese Sicherung stammt aus einer neueren Version. Öffne spur einmal neu und versuch es dann wieder.',
  genug: 'Das waren zu viele Versuche für heute. Morgen geht es wieder.',
  kurz: 'Der Code hat 20 Zeichen. Da fehlt noch etwas.',
  lang: 'Der Code hat 20 Zeichen. Das sind zu viele.',
  falsch: 'In dem Code ist ein Tippfehler. Schau noch einmal genau hin.',
};
const say = (e) => SAY[e?.message || e] || 'Das hat nicht geklappt. Versuch es später noch einmal.';

/** "heute, 14:05" · "gestern, 21:30" · "24. Dezember, 08:10" */
export function when(iso) {
  if (!iso) return 'noch nie';
  const d = new Date(iso);
  const ago = daysBetween(dayKey(d), dayKey());
  const day = ago === 0 ? 'heute' : ago === 1 ? 'gestern' : d.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
  return `${day}, ${d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}`;
}

function Note({ children, bad }) {
  return children ? <p role="status" style={{ font: 'var(--type-body)', fontWeight: 700, color: bad ? 'var(--spur-coral-shade)' : 'var(--text-link)', margin: 0 }}>{children}</p> : null;
}

/** Ein- und ausschalten, Code ansehen, Datei. */
export function BackupSheet({ open, onClose, onRestore }) {
  const { state, dev } = useStore();
  const b = useBackup();
  const [step, setStep] = useState('main'); // main | off
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { text, bad }
  useEffect(() => { if (open) { setStep('main'); setNote(null); } }, [open]);

  const run = async (fn, done) => {
    setBusy(true); setNote(null);
    try { const r = await fn(); if (done) setNote(typeof done === 'function' ? done(r) : { text: done }); return true; }
    catch (e) { setNote({ text: say(e), bad: true }); return false; }
    finally { setBusy(false); }
  };
  const copy = () => run(() => navigator.clipboard.writeText(showCode(b.code)), 'Code kopiert.');
  const save = () => run(() => saveBackupFile(state), (ok) => (ok ? { text: 'Datei gespeichert.' } : null));

  const files = (
    <div style={{ ...box, overflow: 'hidden', flex: '0 0 auto' }}>
      {b && b.problem !== 'anderes' && <button type="button" style={row} disabled={busy} onClick={() => run(() => syncBackup(state, { force: true }), (m) => (m.problem ? { text: say(m.problem), bad: true } : { text: 'Gesichert.' }))}>Jetzt sichern<Icon name="check" /></button>}
      <button type="button" style={row} disabled={busy} onClick={save}>Als Datei speichern<Icon name="chevron-right" /></button>
      <button type="button" style={{ ...row, borderBottom: 'none' }} disabled={busy} onClick={onRestore}>Stand zurückholen<Icon name="chevron-right" /></button>
    </div>
  );

  if (step === 'off' && b) {
    return (
      <Sheet open={open} contentKey="backup-off" title="Sicherung ausschalten?" onClose={() => setStep('main')}>
        <p style={{ ...text, color: 'var(--text-ink)', marginTop: -8 }}>Die Sicherung am Server wird gelöscht und dein Code gilt nicht mehr. Dein Stand auf diesem Gerät bleibt.</p>
        <Note bad>{note?.text}</Note>
        <div className="stack" style={{ gap: 10 }}>
          <Button variant="wrong" full disabled={busy} onClick={async () => { if (await run(stopBackup)) setStep('main'); }}>Ausschalten und löschen</Button>
          <Button variant="ghost" size="md" full onClick={() => { setNote(null); setStep('main'); }}>Doch nicht</Button>
        </div>
      </Sheet>
    );
  }

  if (!b) {
    return (
      <Sheet open={open} contentKey="backup-start" title="Sicherung" onClose={onClose}>
        <p style={lead}>Dein Stand liegt nur auf diesem Gerät. Mit der Sicherung holst du ihn nach einem Handywechsel oder Neuinstallieren mit einem Code zurück.</p>
        <Button full disabled={busy || !!dev} onClick={() => run(() => startBackup(state))}>{busy ? 'Einen Moment …' : 'Sicherung einschalten'}</Button>
        <Note bad={note?.bad}>{note?.text}</Note>
        {files}
        <p style={small}>Die Sicherung wird hier am Gerät verschlüsselt. Am Server kann sie niemand lesen. Dein Name ist nicht dabei, in der Datei schon.</p>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} contentKey="backup-on" title="Sicherung" onClose={onClose}>
      <p style={lead}>Zuletzt gesichert: {when(b.at)}. Nach dem Üben passiert das von selbst.</p>
      {b.problem === 'anderes' && (
        <div className="stack" style={{ ...box, gap: 10, padding: 16 }}>
          <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: 'var(--text-ink)' }}>Auf einem anderen Gerät ging es weiter</span>
          <p style={text}>Dort wurde mit demselben Code gesichert. Welcher Stand soll gelten?</p>
          <Button size="md" full disabled={busy} onClick={onRestore}>Anderen Stand ansehen</Button>
          <Button size="md" variant="secondary" full disabled={busy} onClick={() => run(() => keepMine(state), 'Der Stand von hier gilt.')}>Den von hier behalten</Button>
        </div>
      )}
      {b.problem && b.problem !== 'anderes' && !note && <Note bad>Die letzte Sicherung hat nicht geklappt. spur versucht es von selbst wieder.</Note>}
      <div className="stack" style={{ ...box, gap: 12, padding: 16, alignItems: 'center', background: 'var(--surface-sunken)' }}>
        <span style={{ font: 'var(--type-label)', fontWeight: 800, color: 'var(--text-muted)' }}>Dein Code</span>
        <Code code={b.code} />
        <Button size="md" variant="secondary" full onClick={copy}>Code kopieren</Button>
      </div>
      <Note bad={note?.bad}>{note?.text}</Note>
      <p style={text}>Schreib ihn auf oder leg ihn in deinen Passwort-Manager. Ohne Code lässt sich die Sicherung nicht öffnen.</p>
      {files}
      <Button variant="ghost" size="md" full onClick={() => { setNote(null); setStep('off'); }}>Sicherung ausschalten</Button>
      <p style={small}>Die Sicherung wird hier am Gerät verschlüsselt. Am Server kann sie niemand lesen. Dein Name ist nicht dabei, in der Datei schon.</p>
    </Sheet>
  );
}

/** Der Code in vier Fünfergruppen, zwei pro Zeile: gut zum Abschreiben. */
function Code({ code }) {
  return (
    <span aria-label={[...code].join(' ')} style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: '4px 22px', font: '800 24px/1.3 ui-monospace, Menlo, monospace', letterSpacing: 2, color: 'var(--text-ink)', userSelect: 'text', WebkitUserSelect: 'text' }}>
      {showCode(code).split('-').map((g, i) => <span key={i}>{g}</span>)}
    </span>
  );
}

/** Was in einem Stand steckt, in zwei Zeilen. */
function Summary({ title, state, at }) {
  const d = describe(state);
  return (
    <div className="stack" style={{ ...box, gap: 2, padding: '12px 16px' }}>
      <span style={{ font: 'var(--type-label)', fontWeight: 800, color: 'var(--text-muted)' }}>{title}{at ? ` · ${when(at)}` : ''}</span>
      <span style={{ font: 'var(--type-headline)', fontWeight: 900, color: 'var(--text-ink)' }}>{d.known} Dinge gemerkt, {d.xp} Federn</span>
      <span style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)' }}>Serie {days(d.streak)} · längste {days(d.longest)}</span>
    </div>
  );
}

/** Zurückholen: Code oder Datei → ansehen → übernehmen. onDone(true) nach dem Übernehmen. */
export function RestoreSheet({ open, onClose, onDone }) {
  const { state, setSettings, replaceState, dev } = useStore();
  const b = useBackup();
  const [code, setCode] = useState('');
  const [found, setFound] = useState(null);
  const [done, setDone] = useState(null); // { before, undo } nach dem Übernehmen
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [name, setName] = useState('');
  const [push, setPush] = useState(null);
  const input = useRef(null);
  const fresh = !state.onboarded;
  useEffect(() => {
    if (!open) return;
    setFound(null); setDone(null); setError(null); setBusy(false); setName(''); setPush(null);
    setCode(b ? showCode(b.code) : '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn) => {
    setBusy(true); setError(null);
    try { return await fn(); } catch (e) { setError(say(e)); return null; } finally { setBusy(false); }
  };
  const look = async (old = false) => {
    const bad = codeProblem(code);
    if (bad) { setError(say(bad)); return; }
    const f = await run(() => fetchBackup(code, { old }));
    if (f) setFound(f);
  };
  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const f = await run(() => readBackupFile(file));
    if (f) setFound(f);
  };
  const take = async () => {
    const r = await run(() => adopt(found, state, replaceState));
    if (r) setDone(r);
  };
  const finish = () => {
    if (cleanName(name)) setSettings({ name: cleanName(name) });
    onDone(true);
  };

  if (done) {
    const needsPush = state.settings.reminder && pushSupported() && Notification.permission !== 'granted';
    const allow = async () => {
      const perm = await requestNotificationPermission();
      if (perm === 'granted') { enablePush(state); setPush('Mitteilungen sind an.'); }
      else setPush('Mitteilungen sind blockiert. Du kannst sie in den Geräte-Einstellungen erlauben.');
    };
    return (
      <Sheet open={open} contentKey="restore-done" title="Alles wieder da" onClose={finish}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: -4 }}>
          <Mascot pose="cheering" size={84} />
          <p style={{ ...text, flex: 1 }}>{describe(state).known} Dinge gemerkt, {state.progress.xp} Federn. Es geht dort weiter, wo du warst.</p>
        </div>
        {!state.settings.name && found.pack.named && (
          <TextField label="Dein Name war nicht in der Sicherung. Wie heißt du?" value={name} onChange={(e) => setName(e.target.value)} rows={1} placeholder="Dein Vorname" maxLength={24} autoComplete="given-name" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
        )}
        {(needsPush || push) && (
          <div className="stack" style={{ ...box, gap: 10, padding: 16 }}>
            <p style={{ ...text, color: 'var(--text-ink)' }}>{push || 'Mitteilungen musst du auf diesem Gerät neu erlauben.'}</p>
            {!push && <Button size="md" variant="secondary" full onClick={allow}>Mitteilungen erlauben</Button>}
          </div>
        )}
        <div className="stack" style={{ gap: 10 }}>
          <Button full onClick={finish}>Weiter</Button>
          {done.before.onboarded && <Button variant="ghost" size="md" full onClick={async () => { await done.undo(); setDone(null); setFound(null); }}>Rückgängig machen</Button>}
        </div>
      </Sheet>
    );
  }

  if (found) {
    return (
      <Sheet open={open} contentKey={`restore-look-${found.old ? 'alt' : 'neu'}`} title={fresh ? 'Gefunden' : 'Diesen Stand übernehmen?'} onClose={() => setFound(null)}>
        <div className="stack" style={{ gap: 10, marginTop: -4 }}>
          <Summary title={found.old ? 'Ältere Sicherung' : found.code ? 'Sicherung' : 'Datei'} state={found.pack.state} at={found.at} />
          {!fresh && <Summary title="Jetzt auf diesem Gerät" state={state} />}
        </div>
        {!fresh && <p style={text}>Die Sicherung ersetzt den Stand auf diesem Gerät.{b && found.code && b.code !== found.code ? ' Ab dann wird unter dem eingegebenen Code gesichert, dein bisheriger Code wird nicht mehr aktualisiert.' : ''}</p>}
        <Note bad>{error}</Note>
        <div className="stack" style={{ gap: 10 }}>
          <Button full disabled={busy} onClick={take}>{busy ? 'Einen Moment …' : 'Übernehmen'}</Button>
          {found.oldAt && <Button variant="secondary" size="md" full disabled={busy} onClick={() => look(true)}>Ältere ansehen ({when(found.oldAt)})</Button>}
          <Button variant="ghost" size="md" full onClick={() => setFound(null)}>Zurück</Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} contentKey="restore" title="Stand zurückholen" onClose={onClose}>
      <p style={lead}>Gib den Code ein, den du beim Einschalten der Sicherung bekommen hast.</p>
      <TextField value={code} onChange={(e) => { setCode(e.target.value); setError(null); }} rows={2} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" aria-label="Wiederherstellungs-Code"
        state={error ? 'wrong' : 'default'} autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go"
        hint="Groß oder klein, mit oder ohne Striche ist egal." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); look(); } }} />
      <Note bad>{error}</Note>
      <div className="stack" style={{ gap: 10 }}>
        <Button full disabled={busy || !code.trim() || !!dev} onClick={() => look()}>{busy ? 'Einen Moment …' : 'Sicherung suchen'}</Button>
        <Button variant="secondary" full disabled={busy || !!dev} onClick={() => input.current.click()}>Aus Datei laden</Button>
      </div>
      <input ref={input} type="file" accept=".json,application/json" onChange={pickFile} hidden aria-label="Sicherungsdatei" />
    </Sheet>
  );
}
