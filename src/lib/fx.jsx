// Effekte für Feiern (R.2): Konfetti auf einer Leinwand und kurze Vibration.
// Beides entfällt bei "Bewegung reduzieren". Vibration gibt es nur auf Android
// (iOS-Safari kennt navigator.vibrate nicht), dort bleibt es einfach still.
import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './motion.js';

export const CONFETTI = ['#FFBF1F', '#5B4BE1', '#20B879', '#FF4B4B', '#1CA2EF', '#FF9600'];

/** Kurzes Vibrieren, z. B. buzz([30, 40, 30]). */
export function buzz(pattern) {
  if (prefersReducedMotion()) return;
  try { navigator.vibrate?.(pattern); } catch { /* nicht unterstützt */ }
}

/**
 * Leinwand über dem ganzen Screen. bursts: [{ at: ms, x: 0..1, y: px von oben, n, colors }].
 * Jede Salve fliegt nach oben auseinander und fällt mit Schwerkraft, Stücke flattern (Drehung
 * und gestauchte Höhe).
 */
export function Confetti({ bursts }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || prefersReducedMotion()) return undefined;
    const cx = cv.getContext('2d');
    let parts = [];
    let raf = 0;
    const size = () => {
      const r = cv.getBoundingClientRect();
      const d = window.devicePixelRatio || 1;
      cv.width = r.width * d; cv.height = r.height * d;
      cx.setTransform(d, 0, 0, d, 0, 0);
    };
    size();
    const loop = () => {
      const W = cv.clientWidth; const H = cv.clientHeight;
      cx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.22; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life += 1;
        cx.save();
        cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, Math.cos(p.life * 0.18));
        cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cx.restore();
      }
      parts = parts.filter((p) => p.y < H + 30 && p.life < 260);
      raf = parts.length ? requestAnimationFrame(loop) : 0;
    };
    const fire = ({ x = 0.5, y = 250, n = 90, colors = CONFETTI }) => {
      const X = cv.clientWidth * x;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
        const v = 6 + Math.random() * 7;
        parts.push({ x: X, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
          w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: colors[i % colors.length], life: 0 });
      }
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const timers = bursts.map((b) => setTimeout(() => fire(b), b.at || 0));
    window.addEventListener('resize', size);
    return () => { timers.forEach(clearTimeout); cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 }} />;
}
