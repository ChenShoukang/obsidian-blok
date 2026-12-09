import React, { useEffect, useRef, useState } from 'react';
import { CompanionMode, ThemeId } from '../types';

interface AsciiCompanionCanvasProps {
  mode: CompanionMode;
  theme: ThemeId;
  growthPoints: number;
  onInteract: () => void;
}

interface Palette {
  bg: string;
  glow: string;
  fg: string;
  fgSoft: string;
  muted: string;
  accent: string;
  leaf: string;
}

const PALETTES: Record<ThemeId, Palette> = {
  void: {
    bg: '#090a0c',
    glow: 'rgba(76, 195, 138, 0.12)',
    fg: '#edf0f5',
    fgSoft: '#98a2b3',
    muted: '#454d5c',
    accent: '#4cc38a',
    leaf: '#4cc38a',
  },
  paper: {
    bg: '#f7f8fa',
    glow: 'rgba(59, 108, 232, 0.08)',
    fg: '#111318',
    fgSoft: '#4e5666',
    muted: '#adb5c4',
    accent: '#3b6ce8',
    leaf: '#1f8a5b',
  },
  amber: {
    bg: '#101311',
    glow: 'rgba(138, 184, 150, 0.13)',
    fg: '#e6ece7',
    fgSoft: '#9aa89e',
    muted: '#49544c',
    accent: '#8ab896',
    leaf: '#8ab896',
  },
};

const MODE_LABELS: Record<CompanionMode, string> = {
  waves: '3D 光环',
  bonsai: '枯山盆景',
  cat: '像素猫',
};

export const AsciiCompanionCanvas: React.FC<AsciiCompanionCanvasProps> = ({
  mode,
  theme,
  growthPoints,
  onInteract,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [statusMsg, setStatusMsg] = useState<string>('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const palette = PALETTES[theme];
    const startTime = performance.now();

    const draw = (now: number) => {
      const t = (now - startTime) * 0.001;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(220, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle atmospheric radial glow behind the ASCII sculpture
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, 8, w * 0.5, h * 0.5, Math.max(w, h) * 0.55);
      rad.addColorStop(0, palette.glow);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      if (pulseRef.current > 0) {
        pulseRef.current = Math.max(0, pulseRef.current - 0.018);
      }

      const ptr = pointerRef.current;

      if (mode === 'waves') {
        render3DTorus(ctx, w, h, t, palette, pulseRef.current, ptr);
      } else if (mode === 'bonsai') {
        renderZenBonsai(ctx, w, h, t, palette, growthPoints, pulseRef.current);
      } else {
        renderPixelNeko(ctx, w, h, t, palette, pulseRef.current, ptr);
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [mode, theme, growthPoints]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current = { x: nx, y: ny };
  };

  const handleMouseLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
  };

  const handleClick = () => {
    pulseRef.current = 1;
    onInteract();
    if (mode === 'bonsai') setStatusMsg('浇水 +1');
    else if (mode === 'cat') setStatusMsg('♥ 亲密 +1');
    else setStatusMsg('脉冲响应');
    window.setTimeout(() => setStatusMsg(''), 1500);
  };

  return (
    <div
      className="mo-canvas-wrap"
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <canvas ref={canvasRef} />
      <div className="mo-canvas-hud">
        <span>
          {MODE_LABELS[mode]} · LV.{String(Math.floor(growthPoints / 3) + 1).padStart(2, '0')}
        </span>
        <span className="mo-accent">{statusMsg}</span>
      </div>
    </div>
  );
};

/* ---------- Mode 1: High-Density 3D Shaded ASCII Torus ---------- */
function render3DTorus(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  pulse: number,
  ptr: { x: number; y: number }
) {
  const cellW = 7.2;
  const cellH = 11.4;
  const cols = Math.floor(w / cellW);
  const rows = Math.floor(h / cellH);
  const total = cols * rows;

  const zBuf = new Float32Array(total);
  const lumBuf = new Float32Array(total);
  const hasPixel = new Uint8Array(total);

  const A = t * 0.65 + ptr.y * 0.55 + pulse * 0.85;
  const B = t * 0.42 + ptr.x * 0.65;
  const cosA = Math.cos(A);
  const sinA = Math.sin(A);
  const cosB = Math.cos(B);
  const sinB = Math.sin(B);

  const R1 = 0.85 + pulse * 0.08;
  const R2 = 1.9;
  const K2 = 5.8;
  const scaleX = Math.min(cols * 0.42, rows * 0.78);
  const scaleY = scaleX * 0.6;

  for (let theta = 0; theta < Math.PI * 2; theta += 0.075) {
    const costheta = Math.cos(theta);
    const sintheta = Math.sin(theta);

    for (let phi = 0; phi < Math.PI * 2; phi += 0.038) {
      const cosphi = Math.cos(phi);
      const sinphi = Math.sin(phi);

      const circleX = R2 + R1 * costheta;
      const circleY = R1 * sintheta;

      const x =
        circleX * (cosB * cosphi + sinA * sinB * sinphi) - circleY * cosA * sinB;
      const y =
        circleX * (sinB * cosphi - sinA * cosB * sinphi) + circleY * cosA * cosB;
      const z = K2 + cosA * circleX * sinphi + circleY * sinA;
      const ooz = 1 / z;

      const xp = Math.floor(cols * 0.48 + scaleX * ooz * x * 1.32);
      const yp = Math.floor(rows * 0.55 - scaleY * ooz * y * 1.32);

      const L =
        cosphi * costheta * sinB -
        cosA * costheta * sinphi -
        sinA * sintheta +
        cosB * (cosA * sintheta - costheta * sinA * sinphi);

      if (xp >= 0 && xp < cols && yp >= 0 && yp < rows) {
        const idx = yp * cols + xp;
        if (ooz > zBuf[idx]) {
          zBuf[idx] = ooz;
          lumBuf[idx] = L;
          hasPixel[idx] = 1;
        }
      }
    }
  }

  const ramp = '·.:-=+*#%@';
  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (!hasPixel[idx]) continue;

      const normL = Math.max(0, Math.min(1, (lumBuf[idx] + 0.38) / 1.68));
      const ch = ramp[Math.min(ramp.length - 1, Math.floor(normL * ramp.length))];

      if (normL > 0.78) ctx.fillStyle = p.accent;
      else if (normL > 0.42) ctx.fillStyle = p.fg;
      else ctx.fillStyle = p.muted;

      ctx.fillText(ch, x * cellW + 2, y * cellH + 2);
    }
  }
}

/* ---------- Mode 2: Zen Ink Bonsai ---------- */
function renderZenBonsai(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  growth: number,
  pulse: number
) {
  const cellW = 7.6;
  const cellH = 11.6;
  const cols = Math.floor(w / cellW);
  const rows = Math.floor((h - 14) / cellH);

  const grid: { ch: string; color: string }[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ ch: ' ', color: p.fg }))
  );

  const put = (x: number, y: number, ch: string, color: string) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 1 && ix < cols - 1 && iy >= 1 && iy < rows - 1) {
      grid[iy][ix] = { ch, color };
    }
  };

  const groundY = rows - 2;
  for (let x = 4; x < cols - 4; x++) {
    const wave = Math.sin(x * 0.32 + t * 0.5) > 0 ? '┄' : '·';
    put(x, groundY, wave, p.muted);
  }

  for (let i = 0; i < 10; i++) {
    const px = ((i * 41 + t * (3.2 + (i % 3) * 0.6)) % (cols - 4)) + 2;
    const py = ((i * 17 + t * 1.1 + Math.sin(t * 1.4 + i) * 1.5) % (rows - 4)) + 1;
    put(px, py, i % 3 === 0 ? '✿' : '·', i % 3 === 0 ? p.accent : p.muted);
  }

  const baseX = Math.floor(cols * 0.46);
  const baseY = rows - 3;
  const pot1 = '╭───────────────╮';
  const pot2 = '╰────═══◈═══────╯';
  const ps = baseX - Math.floor(pot1.length / 2);
  for (let i = 0; i < pot1.length; i++) {
    put(ps + i, baseY, pot1[i], p.fgSoft);
    put(ps + i, baseY + 1, pot2[i], p.muted);
  }

  const maxDepth = Math.min(5, 3 + Math.floor(growth / 5));
  const sway = Math.sin(t * 1.1) * 0.05 + pulse * Math.sin(t * 16) * 0.05;

  const drawBranch = (
    x: number,
    y: number,
    angle: number,
    len: number,
    depth: number,
    seed: number
  ) => {
    let cx = x;
    let cy = y;
    const steps = Math.max(2, Math.round(len));

    for (let s = 0; s < steps; s++) {
      const a = angle + sway * (maxDepth - depth + 1) * 0.55;
      cx += Math.cos(a) * 0.95;
      cy += Math.sin(a) * 0.72;
      const glyph =
        Math.abs(Math.cos(a)) < 0.28 ? '│' : Math.cos(a) > 0 ? '╱' : '╲';
      put(cx, cy, depth > 2 ? glyph : '~', p.fg);
    }

    if (depth <= 1) {
      const foliage = ['░', '▒', '*', '&', '✿'];
      const rx = 3.4 + Math.min(1.8, growth * 0.08);
      const ry = 1.7 + Math.min(0.8, growth * 0.04);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
          if (d < 1) {
            const hVal = Math.abs(Math.sin((seed + dx * 11 + dy * 7) * 1.9));
            const isFlower = hVal > 0.8 || (pulse > 0.25 && hVal > 0.62);
            const ch = isFlower ? '✿' : foliage[Math.floor(hVal * 4)];
            put(cx + dx, cy + dy, ch, isFlower ? p.accent : p.leaf);
          }
        }
      }
      return;
    }

    drawBranch(cx, cy, angle - 0.52 + (seed % 3) * 0.03, len * 0.74, depth - 1, seed * 1.7 + 2);
    drawBranch(cx, cy, angle + 0.42 - (seed % 2) * 0.04, len * 0.76, depth - 1, seed * 2.1 + 5);
  };

  drawBranch(baseX, baseY - 0.6, -Math.PI / 2 + 0.16, Math.min(6.0, 4.1 + growth * 0.1), maxDepth, 9);

  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y][x];
      if (cell.ch !== ' ') {
        ctx.fillStyle = cell.color;
        ctx.fillText(cell.ch, x * cellW + 3, y * cellH + 3);
      }
    }
  }
}

/* ---------- Mode 3: High-Res Pixel-Block Geometric Cat ---------- */
function renderPixelNeko(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  pulse: number,
  ptr: { x: number; y: number }
) {
  const PW = 28;
  const PH = 24;
  const pix: number[][] = Array.from({ length: PH }, () => Array(PW).fill(0));

  const set = (x: number, y: number, v: number) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 0 && ix < PW && iy >= 0 && iy < PH) pix[iy][ix] = v;
  };

  const breath = Math.sin(t * 2.2) > 0.35 ? 1 : 0;

  for (let i = 0; i < 4; i++) {
    for (let dx = 0; dx <= i; dx++) {
      set(8 + dx, 2 + i + breath, 1);
      set(18 - dx, 2 + i + breath, 1);
    }
  }
  set(9, 4 + breath, 2);
  set(17, 4 + breath, 2);

  for (let y = 6; y <= 12; y++) {
    const pad = y === 6 || y === 12 ? 1 : 0;
    for (let x = 7 + pad; x <= 19 - pad; x++) {
      set(x, y + breath, 1);
    }
  }

  for (let y = 13; y <= 20; y++) {
    const halfW = y < 16 ? 5 : 6;
    for (let x = 13 - halfW; x <= 13 + halfW; x++) {
      set(x, y, 1);
    }
  }
  for (let x = 9; x <= 17; x++) set(x, 21, 1);
  set(13, 21, 0);

  const tailSwing = Math.round(Math.sin(t * 2.8) * 1.6);
  const tailPts: [number, number][] = [
    [20, 20],
    [21, 19],
    [22, 18],
    [23, 16],
    [23 + Math.sign(tailSwing), 14],
    [22 + tailSwing, 12],
    [21 + tailSwing, 11],
  ];
  tailPts.forEach(([tx, ty]) => {
    set(tx, ty, 1);
    set(tx + 1, ty, 1);
  });

  const blink = Math.sin(t * 1.55) > 0.94;
  const eyeShift = ptr.x > 0.3 ? 1 : ptr.x < -0.3 ? -1 : 0;
  const eyeY = 9 + breath;

  if (pulse > 0.12) {
    set(10, eyeY, 2);
    set(11, eyeY - 1, 2);
    set(15, eyeY - 1, 2);
    set(16, eyeY, 2);
  } else if (blink) {
    set(10, eyeY, 3);
    set(11, eyeY, 3);
    set(15, eyeY, 3);
    set(16, eyeY, 3);
  } else {
    set(10 + eyeShift, eyeY, 2);
    set(10 + eyeShift, eyeY + 1, 2);
    set(15 + eyeShift, eyeY, 2);
    set(15 + eyeShift, eyeY + 1, 2);
  }

  const charW = 8.8;
  const charH = 14.5;
  const totalW = PW * charW;
  const totalH = (PH / 2) * charH;
  const ox = Math.floor((w - totalW) / 2);
  const oy = Math.floor((h - totalH) / 2) - 4;

  ctx.font = '600 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';

  for (let row = 0; row < PH; row += 2) {
    for (let col = 0; col < PW; col++) {
      const top = pix[row][col];
      const bot = pix[row + 1]?.[col] ?? 0;
      if (top === 0 && bot === 0) continue;

      const x = ox + col * charW;
      const y = oy + (row / 2) * charH;

      const colorFor = (v: number) =>
        v === 2 ? p.accent : v === 3 ? p.muted : p.fg;

      if (top === bot) {
        ctx.fillStyle = colorFor(top);
        ctx.fillText('█', x, y);
      } else if (top !== 0 && bot === 0) {
        ctx.fillStyle = colorFor(top);
        ctx.fillText('▀', x, y);
      } else if (top === 0 && bot !== 0) {
        ctx.fillStyle = colorFor(bot);
        ctx.fillText('▄', x, y);
      } else {
        ctx.fillStyle = colorFor(top);
        ctx.fillText('▀', x, y);
        ctx.fillStyle = colorFor(bot);
        ctx.fillText('▄', x, y);
      }
    }
  }

  if (pulse > 0.05) {
    ctx.fillStyle = p.accent;
    for (let i = 0; i < 4; i++) {
      const hx = ox + 70 + i * 32 + Math.sin(t * 6 + i) * 8;
      const hy = oy + 12 - (1 - pulse) * 34 - i * 4;
      ctx.fillText('♥', hx, hy);
    }
  }
}
