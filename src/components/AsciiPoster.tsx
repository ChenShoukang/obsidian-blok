import React, { useEffect, useRef } from 'react';
import { MediaCategory, PosterRenderMode, ShelfItem, ThemeId } from '../types';

interface AsciiPosterProps {
  item: ShelfItem;
  mode: PosterRenderMode;
  theme: ThemeId;
}

interface ThemePosterColors {
  bg: [number, number, number];
  fg: [number, number, number];
  accent: [number, number, number];
  bgHex: string;
  fgHex: string;
  accentHex: string;
}

const POSTER_THEMES: Record<ThemeId, ThemePosterColors> = {
  void: {
    bg: [7, 7, 7],
    fg: [218, 218, 218],
    accent: [255, 255, 255],
    bgHex: '#070707',
    fgHex: '#d4d4d4',
    accentHex: '#ffffff',
  },
  paper: {
    bg: [245, 245, 245],
    fg: [38, 38, 38],
    accent: [10, 10, 10],
    bgHex: '#f5f5f5',
    fgHex: '#262626',
    accentHex: '#0a0a0a',
  },
  amber: {
    bg: [7, 7, 7],
    fg: [218, 218, 218],
    accent: [255, 255, 255],
    bgHex: '#070707',
    fgHex: '#d4d4d4',
    accentHex: '#ffffff',
  },
};

const CAT_CN: Record<MediaCategory, string> = {
  book: '读书',
  cinema: '观影',
  game: '游戏',
};

const MODE_CN: Record<PosterRenderMode, string> = {
  ascii: '字符画',
  dither: '点阵',
  raw: '原图',
};

// 4x4 Ordered Bayer Halftone Threshold Matrix (architectural clean stippling)
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export const AsciiPoster: React.FC<AsciiPosterProps> = ({ item, mode, theme }) => {
  const stylizedRef = useRef<HTMLCanvasElement | null>(null);
  const rawRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const rawCanvas = rawRef.current;
    const styledCanvas = stylizedRef.current;
    if (!rawCanvas || !styledCanvas) return;

    const W = 240;
    const H = 320;
    rawCanvas.width = W;
    rawCanvas.height = H;
    styledCanvas.width = W;
    styledCanvas.height = H;

    const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true });
    const styledCtx = styledCanvas.getContext('2d');
    if (!rawCtx || !styledCtx) return;

    const applyFilter = () => {
      const palette = POSTER_THEMES[theme];
      try {
        if (mode === 'raw') {
          styledCtx.drawImage(rawCanvas, 0, 0);
        } else if (mode === 'ascii') {
          renderAsciiMatrix(rawCtx, styledCtx, W, H, palette);
        } else {
          renderBayerHalftone(rawCtx, styledCtx, W, H, palette);
        }
      } catch {
        // Fallback if an external URL lacks CORS headers in browser preview
        drawProceduralPoster(rawCtx, W, H, item.posterSeed, item.title);
        if (mode === 'ascii') renderAsciiMatrix(rawCtx, styledCtx, W, H, palette);
        else if (mode === 'dither') renderBayerHalftone(rawCtx, styledCtx, W, H, palette);
        else styledCtx.drawImage(rawCanvas, 0, 0);
      }
    };

    if (item.customImageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        rawCtx.fillStyle = '#111';
        rawCtx.fillRect(0, 0, W, H);
        rawCtx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        applyFilter();
      };
      img.onerror = () => {
        drawProceduralPoster(rawCtx, W, H, item.posterSeed, item.title);
        applyFilter();
      };
      img.src = item.customImageUrl;
    } else {
      drawProceduralPoster(rawCtx, W, H, item.posterSeed, item.title);
      applyFilter();
    }
  }, [item.posterSeed, item.customImageUrl, item.title, mode, theme]);

  return (
    <div className="mo-poster-stage">
      <canvas ref={stylizedRef} />
      <canvas
        ref={rawRef}
        className={`mo-poster-raw ${mode !== 'raw' ? 'reveal-on-hover' : ''}`}
        style={mode === 'raw' ? { opacity: 1 } : undefined}
      />
      <span className="mo-poster-badge">{CAT_CN[item.category]}</span>
      <span className="mo-poster-mode-tag">{MODE_CN[mode]}</span>
    </div>
  );
};

/* ---------- High-Contrast Fine-Grain Editorial ASCII Matrix ---------- */
function renderAsciiMatrix(
  srcCtx: CanvasRenderingContext2D,
  dstCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: ThemePosterColors
) {
  const imgData = srcCtx.getImageData(0, 0, w, h).data;
  const padX = 8;
  const padY = 8;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const cellW = 5.6;
  const cellH = 8.4;
  const cols = Math.floor(innerW / cellW);
  const rows = Math.floor(innerH / cellH);
  const offsetX = Math.floor((w - cols * cellW) / 2);
  const offsetY = Math.floor((h - rows * cellH) / 2);
  const isLightBg = palette.bg[0] > 180;
  const ramp = isLightBg ? '@#%*=+:-· ' : ' ·:-+=*%#@';

  dstCtx.fillStyle = palette.bgHex;
  dstCtx.fillRect(0, 0, w, h);
  dstCtx.font = '600 8px "JetBrains Mono", ui-monospace, monospace';
  dstCtx.textBaseline = 'top';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = Math.min(w - 1, Math.floor((c / cols) * w));
      const py = Math.min(h - 1, Math.floor((r / rows) * h));
      const idx = (py * w + px) * 4;
      const red = imgData[idx];
      const green = imgData[idx + 1];
      const blue = imgData[idx + 2];

      let lum = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      lum = Math.max(0, Math.min(1, (lum - 0.5) * 1.18 + 0.5));

      const sat = (Math.max(red, green, blue) - Math.min(red, green, blue)) / 255;
      const charIdx = Math.min(ramp.length - 1, Math.max(0, Math.floor(lum * ramp.length)));
      const ch = ramp[charIdx];
      if (ch === ' ') continue;

      dstCtx.fillStyle =
        sat > 0.4 && lum > 0.28 && lum < 0.86 ? palette.accentHex : palette.fgHex;
      dstCtx.fillText(ch, offsetX + c * cellW, offsetY + r * cellH);
    }
  }
}

/* ---------- 4x4 Ordered Bayer Halftone (Crisp Print Stipple) ---------- */
function renderBayerHalftone(
  srcCtx: CanvasRenderingContext2D,
  dstCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: ThemePosterColors
) {
  const scale = 2;
  const dw = Math.floor(w / scale);
  const dh = Math.floor(h / scale);
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const out = dstCtx.createImageData(w, h);
  const isLightBg = palette.bg[0] > 180;

  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const idx = (y * scale * w + x * scale) * 4;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
      const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      const isAccent = sat > 0.42 && r > b + 20;

      const useInk = isLightBg ? lum < threshold : lum > threshold;
      const color = useInk
        ? isAccent
          ? palette.accent
          : palette.fg
        : palette.bg;

      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const oi = ((y * scale + sy) * w + (x * scale + sx)) * 4;
          out.data[oi] = color[0];
          out.data[oi + 1] = color[1];
          out.data[oi + 2] = color[2];
          out.data[oi + 3] = 255;
        }
      }
    }
  }

  dstCtx.putImageData(out, 0, 0);
}

function drawProceduralPoster(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: ShelfItem['posterSeed'],
  title: string
) {
  ctx.save();

  if (seed === 'dune') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1d1612');
    grad.addColorStop(0.5, '#c97834');
    grad.addColorStop(1, '#f3c681');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#fff1d0';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.34, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d1c12';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.65);
    ctx.quadraticCurveTo(w * 0.35, h * 0.5, w, h * 0.72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();

    ctx.fillStyle = '#120b08';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.8);
    ctx.quadraticCurveTo(w * 0.65, h * 0.64, w, h * 0.84);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
  } else if (seed === 'threebody') {
    ctx.fillStyle = '#070a14';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(130, 195, 255, 0.55)';
    ctx.lineWidth = 2;
    [44, 78, 114].forEach((r, idx) => {
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.45, r, r * 0.45, idx * 0.5 - 0.3, 0, Math.PI * 2);
      ctx.stroke();
    });

    const suns: [number, number, number, string][] = [
      [w * 0.32, h * 0.34, 24, '#ff6b35'],
      [w * 0.68, h * 0.42, 16, '#ffd166'],
      [w * 0.5, h * 0.58, 12, '#7ce8ff'],
    ];
    suns.forEach(([x, y, r, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (seed === 'disco') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1f2b38');
    grad.addColorStop(0.45, '#9d4436');
    grad.addColorStop(1, '#e8b058');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#141920';
    ctx.fillRect(28, 42, 92, 170);
    ctx.fillStyle = '#f2d398';
    ctx.beginPath();
    ctx.arc(146, 118, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(62, 152, 134, 52);
  } else if (seed === 'blade') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#141114');
    grad.addColorStop(0.55, '#d96926');
    grad.addColorStop(1, '#ffba52');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#120e10';
    ctx.fillRect(18, 92, 54, 230);
    ctx.fillRect(166, 76, 58, 244);
    ctx.fillStyle = '#291c18';
    ctx.fillRect(88, 146, 62, 174);

    ctx.fillStyle = '#090708';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.72, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.5 - 11, h * 0.75, 22, 65);
  } else if (seed === 'wukong') {
    ctx.fillStyle = '#141210';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#b83227';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.36, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#26211d';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.45, h * 0.52);
    ctx.lineTo(w, h);
    ctx.fill();

    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.85);
    ctx.lineTo(w * 0.78, h * 0.16);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ebe5d8';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1d1c1a';
    ctx.fillRect(24, 34, 192, 110);
    ctx.fillStyle = '#d6452b';
    ctx.beginPath();
    ctx.arc(120, 176, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1c1a';
    ctx.fillRect(24, 244, 192, 18);
  }

  ctx.restore();
}
