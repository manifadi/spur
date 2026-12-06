// Miro als animierter Vogel aus Teilen (R.2): Körper und zwei Flügel als Bilder
// (public/assets/mascot/rig/, geschnitten aus der Jubel-Pose), Lider und Sterne im Code.
// Bewegungen als CSS-Klassen in app.css (.miro-rig …): flap/calm = Flügel schnell/ruhig,
// hop/idle = Körper hüpft/schwebt, enter = fliegt von unten ein. Bei "Bewegung reduzieren"
// steht alles still (die Pose selbst bleibt jubelnd).

const RIG = (part) => `${import.meta.env.BASE_URL}assets/mascot/rig/miro-jubel-${part}.webp`;
const SPARKS = [[13, 10], [64, 5], [78, 24], [6, 31]];

function Spark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="var(--spur-amber)" d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" />
    </svg>
  );
}

/**
 * wings: 'flap' | 'calm'; body: 'hop' | 'idle' | null; enter: Verzögerung in ms für den
 * Einflug von unten (null = kein Einflug); sparks: funkelnde Sterne um den Kopf.
 */
export function MiroRig({ size = 200, wings = 'flap', body = 'hop', enter = null, sparks = true, style, className }) {
  const cls = ['miro-rig', `w-${wings}`, body && `b-${body}`, enter != null && 'enter', className].filter(Boolean).join(' ');
  return (
    <span className={cls} role="img" aria-label="Miro jubelt"
      style={{ width: size, height: size, ...(enter != null ? { animationDelay: `${enter}ms` } : null), ...style }}>
      <span className="bob">
        <img className="wl" src={RIG('wing-l')} alt="" draggable={false} />
        <img className="wr" src={RIG('wing-r')} alt="" draggable={false} />
        <img src={RIG('body')} alt="" draggable={false} />
        <i className="lid l" /><i className="lid r" />
        {sparks && SPARKS.map(([x, y], i) => (
          <span key={i} className="spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${500 + i * 260}ms` }}><Spark /></span>
        ))}
      </span>
    </span>
  );
}
