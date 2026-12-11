import React, { useEffect, useRef } from 'react';
import { ThemeId } from '../types';

interface AsciiAmbientBackdropProps {
  theme: ThemeId;
  enabled: boolean;
}

const AMBIENT_GLYPHS = ' ·.:-=+*';

/**
 * Full-Viewport Whisper-Quiet Generative ASCII Atmospheric Backdrop
 * Inspired by ertdfgcvb/play.core & Serial Experiments Lain / BLAME! monochrome atmosphere.
 * Runs at a gentle 16fps (~0.04–0.08 alpha) so the entire workspace breathes inside
 * an interactive ASCII field with zero readability distraction.
 */
export const AsciiAmbientBackdrop: React.FC<AsciiAmbientBackdropProps> = ({ theme, enabled }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ x: -1, y: -1 });

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const onMove = (e: PointerEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let raf = 0;
    let last = 0;
    const isLight = theme === 'paper';

    const draw = (now: number) => {
      // Serene ~5.5fps meditative breathing field — zero visual restlessness
      if (now - last >= 180) {
        last = now;
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || window.innerHeight;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.clearRect(0, 0, w, h);

        const cellW = 20;
        const cellH = 24;
        const cols = Math.ceil(w / cellW);
        const rows = Math.ceil(h / cellH);
        const t = now * 0.00018;
        const mx = mouseRef.current.x;
        const my = mouseRef.current.y;

        ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isLight ? 'rgba(15, 15, 18, 0.052)' : 'rgba(235, 238, 250, 0.042)';

        for (let r = 0; r < rows; r++) {
          const y = r * cellH;
          for (let c = 0; c < cols; c++) {
            const x = c * cellW;
            // Slow harmonic topographic field
            const v1 = Math.sin(c * 0.14 + t) * Math.cos(r * 0.12 - t * 0.6);
            const v2 = Math.sin((c + r) * 0.08 - t * 0.85);
            let field = (v1 + v2) * 0.5;

            // Gentle, calm ripple around cursor
            if (mx >= 0) {
              const dist = Math.hypot(x - mx, y - my);
              if (dist < 160) {
                field += Math.sin(dist * 0.065 - t * 2.2) * (1 - dist / 160) * 0.55;
              }
            }

            const norm = Math.max(0, Math.min(1, (field + 1) * 0.5));
            const idx = Math.floor(norm * AMBIENT_GLYPHS.length);
            const ch = AMBIENT_GLYPHS[Math.min(AMBIENT_GLYPHS.length - 1, idx)];
            if (ch !== ' ') {
              ctx.fillText(ch, x, y);
            }
          }
        }
      }
      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.cancelAnimationFrame(raf);
    };
  }, [theme, enabled]);

  if (!enabled) return null;

  return <canvas ref={canvasRef} className="mo-ambient-ascii-bg" aria-hidden="true" />;
};
