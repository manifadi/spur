import { Wordmark } from '../ds/core.jsx';

/** 2b App-Start (Figma B1): Rabenindigo, Miro, Wortmarke, Untertitel, drei goldene Punkte. */
export function Splash() {
  return (
    <div className="screen" style={{ background: 'var(--surface-splash)', alignItems: 'center', justifyContent: 'center' }} aria-label="spur lädt">
      <img src={`${import.meta.env.BASE_URL}assets/mascot/miro-neutral.webp`} alt="" width={150} height={150} draggable={false}
        className="a-popin" style={{ width: 150, height: 150, objectFit: 'contain', marginBottom: 6 }} />
      <span className="a-rise"><Wordmark size={46} inverse /></span>
      <span className="a-rise" style={{ font: 'var(--weight-bold, 800) 16px var(--font-display)', color: 'rgba(255,255,255,.75)', marginTop: 4, animationDelay: '120ms' }}>
        Gedächtnis fürs echte Leben
      </span>
      <div style={{ position: 'absolute', bottom: 'calc(72px + env(safe-area-inset-bottom))', display: 'flex', gap: 7 }}>
        {[0, 160, 320].map((d) => (
          <span key={d} style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--spur-amber)', animation: `spur-dots 1100ms var(--ease-sine) ${d}ms infinite` }} />
        ))}
      </div>
    </div>
  );
}
