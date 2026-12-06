// 4.3 Auffrischen nach langer Pause (Figma-Reihe „Auffrischen“ A1/A2). Vor den Wiederholungen
// erzählt Miro kurz, wen du wo getroffen hast und worum es ging, ohne die abgefragten Details
// (sonst würde aus Erinnern bloßes Wiedererkennen). „Ich weiß noch alles“ springt direkt zu
// den Fragen.
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { Button } from '../ds/Button.jsx';
import { Icon } from '../ds/Icon.jsx';
import { Mascot } from '../ds/feedback.jsx';
import { Face } from './Tabs.jsx';
import { portraitOf } from '../engine/world.js';
import { WORLD, personTone } from '../lib/voice.js';
import { sounds } from '../lib/sound.js';

const asset = (f) => `${import.meta.env.BASE_URL}assets/${f}`;
const rise = (d) => ({ animation: `spur-rise 360ms var(--ease-out) ${d}ms both` });
const chip = { display: 'inline-block', padding: '5px 11px', borderRadius: 999, font: 'var(--type-overline)', fontWeight: 900, letterSpacing: '.08em' };

/** Szene des Ortes mit der Figur; ohne Bilder eine farbige Fläche mit großem Kopf. */
function RecapScene({ topic }) {
  const { place, character } = topic;
  const scene = place?.scene;
  // Ohne eigenes Bild steht die erste Figur des Ortes mit Porträt in der Szene (wie im Viertel).
  const star = character?.portrait?.length ? character : place?.people.map((id) => WORLD.byId.get(id)).find((c) => c?.portrait?.length);
  const src = star && portraitOf(star, 'neutral');
  if (scene && src) {
    const s = scene.stand;
    return (
      <div aria-hidden="true" style={{ position: 'relative', height: '100%', overflow: 'hidden', background: '#FBE9D2' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, aspectRatio: '3 / 4', transform: 'translateY(-12%)' }}>
          <img src={asset(scene.back)} alt="" style={layer} />
          <img src={asset(src)} alt="" style={{ position: 'absolute', left: `${(s.x - s.w / 2) * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%` }} />
          <img src={asset(scene.front)} alt="" style={layer} />
        </div>
      </div>
    );
  }
  const t = personTone(character?.id || 'x');
  return (
    <div aria-hidden="true" style={{ height: '100%', background: t.soft, display: 'grid', placeItems: 'center' }}>
      {character && <Face character={character} size={140} />}
    </div>
  );
}
const layer = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

export function Refresh({ days, topics, onDone }) {
  const { state } = useStore();
  const [i, setI] = useState(-1);
  const tap = () => { if (state.settings.sounds) sounds.select(); };
  const people = [];
  for (const t of topics) if (t.character && !people.some((p) => p.character.id === t.character.id)) people.push(t);
  const names = people.map((p) => p.character.name);
  const nameList = names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}` : names[0] || 'deine Leute';

  if (i < 0) {
    return (
      <div className="screen">
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
          padding: 'calc(28px + env(safe-area-inset-top)) var(--gutter-screen) 0' }}>
          <span style={{ ...chip, background: 'var(--accent-xp-soft)', color: 'var(--badge-amber-fg)', ...rise(0) }}>{days} TAGE PAUSE</span>
          <span className="a-popin" style={{ display: 'inline-flex', marginTop: 8 }}><Mascot pose="listening" size={170} /></span>
          <h1 style={{ font: 'var(--weight-black) 28px/1.15 var(--font-display)', color: 'var(--text-ink)', margin: '6px 0 6px', textWrap: 'balance', ...rise(150) }}>Schön, dass du wieder da bist!</h1>
          <p style={{ font: 'var(--type-body-l)', color: 'var(--text-muted)', margin: 0, maxWidth: 310, ...rise(220) }}>
            Bevor du {nameList} wiedersiehst: kurz auffrischen, was bisher geschah?
          </p>
          <div style={{ width: '100%', marginTop: 18, border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)', padding: '4px 14px', textAlign: 'left', ...rise(300) }}>
            {people.slice(0, 4).map((p, k) => {
              const n = topics.filter((t) => t.character?.id === p.character.id).length;
              return (
                <div key={p.character.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: k ? '2px solid var(--border-default)' : 'none' }}>
                  <Face character={p.character} size={44} />
                  <span className="stack" style={{ gap: 1 }}>
                    <span style={{ font: 'var(--type-headline)', fontWeight: 900 }}>{p.character.name}{p.place ? ` · ${p.place.name}` : ''}</span>
                    <span style={{ font: 'var(--type-label)', fontWeight: 600, color: 'var(--text-muted)' }}>{n} {n === 1 ? 'Geschichte' : 'Geschichten'}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-subtle)', margin: '12px 0 0', ...rise(380) }}>
            <Icon name="lock" size={14} strokeWidth={2.6} /> Die Antworten verrate ich nicht, die fragen sie dich selbst.
          </p>
        </div>
        <div style={{ padding: '18px var(--gutter-screen) calc(20px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 8, ...rise(450) }}>
          <Button full onClick={() => { tap(); setI(0); }}>Auffrischen · 1 Min.</Button>
          <Button variant="ghost" size="md" full onClick={onDone}>Ich weiß noch alles</Button>
        </div>
      </div>
    );
  }

  const t = topics[i];
  const last = i === topics.length - 1;
  return (
    <div className="screen">
      <div style={{ position: 'relative', height: '42%', flex: '0 0 auto' }}>
        <div key={t.itemId} className="a-fade" style={{ position: 'absolute', inset: 0 }}><RecapScene topic={t} /></div>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 'calc(14px + env(safe-area-inset-top))', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, display: 'flex', gap: 4 }} aria-label={`${i + 1} von ${topics.length}`}>
            {topics.map((x, k) => <span key={x.itemId} style={{ flex: 1, height: 5, borderRadius: 3, background: k <= i ? '#fff' : 'rgba(255,255,255,.45)', boxShadow: '0 1px 2px rgba(0,0,0,.15)' }} />)}
          </div>
          <button type="button" onClick={onDone} style={{ border: 0, background: 'rgba(0,0,0,.28)', color: '#fff', borderRadius: 999, padding: '6px 11px', font: 'var(--type-overline)', fontWeight: 900, letterSpacing: '.06em', cursor: 'pointer' }}>
            ÜBERSPRINGEN
          </button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', marginTop: -20, position: 'relative', background: 'var(--surface-card)', borderRadius: '24px 24px 0 0', padding: '20px var(--gutter-screen) 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ ...chip, background: 'var(--spur-brand-soft)', color: 'var(--spur-brand-shade)' }}>WAS BISHER GESCHAH</span>
          <span style={{ font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-subtle)' }}>{t.character?.name || ''}{t.title ? ` · ${t.title}` : ''}</span>
        </div>
        <div key={t.itemId} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 16, ...rise(80) }}>
          <span style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--spur-brand-soft)', overflow: 'hidden', flex: '0 0 auto', display: 'grid', placeItems: 'center' }}>
            <Mascot pose="head" size={52} interactive={false} />
          </span>
          <div style={{ flex: 1, border: '2px solid var(--border-default)', borderRadius: 'var(--radius-lg)', padding: '10px 14px' }}>
            <div style={{ font: 'var(--type-overline)', fontWeight: 900, color: 'var(--spur-brand)', letterSpacing: '.06em' }}>MIRO ERZÄHLT</div>
            <p style={{ font: 'var(--type-body-l)', fontWeight: 700, color: 'var(--text-ink)', margin: '4px 0 0', lineHeight: 1.45 }}>{t.text}</p>
          </div>
        </div>
        <p style={{ display: 'flex', alignItems: 'center', gap: 6, font: 'var(--type-label)', fontWeight: 700, color: 'var(--text-subtle)', margin: '14px 0 0' }}>
          <Icon name="lock" size={14} strokeWidth={2.6} /> Wie alt, wie viel, wer: das fragt {t.character?.name || 'man'} dich gleich.
        </p>
      </div>
      <div style={{ padding: '14px var(--gutter-screen) calc(20px + env(safe-area-inset-bottom))', background: 'var(--surface-card)' }}>
        <Button full onClick={() => { tap(); if (last) onDone(); else setI(i + 1); }}>{last ? 'Zu den Fragen' : 'Weiter'}</Button>
      </div>
    </div>
  );
}
