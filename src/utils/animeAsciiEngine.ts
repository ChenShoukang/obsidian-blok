import { ANIME_ART_CLOSEUP, ANIME_ART_FULL } from '../data/animeArtAssets';
import { AnimeColorTone, AnimeSceneId, AsciiShaderStyle, ThemeId } from '../types';

/**
 * Pure Character-Based Anime ASCII / 2x4 Unicode Braille / Halftone Art Engine
 *
 * Inspired by:
 * - blackwolf365/best-image-to-braille-converter (edge-aware 2x4 Unicode Braille U+2800)
 * - juanlouisr/anime-colorscripts & chafa (tasteful multi-tone terminal character coloring)
 * - ertdfgcvb/play.core (live interactive character fields)
 *
 * Strictly 100% character/dot-matrix ASCII art (zero raw raster bitmap overlay).
 * Applies Sobel edge-enhancement + contrast shaping before Braille/ASCII quantization
 * so anime eyes, hair strands, and silhouettes stay razor-sharp in pure text glyphs.
 */

const BRAILLE_BITS: readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const ASCII_RAMP = ' .·:;-=+*#%@';

export const ANIME_SCENE_LIST: {
  id: Exclude<AnimeSceneId, 'custom'>;
  label: string;
  code: string;
}[] = [
  { id: 'shrine', label: '银月少女', code: '01' },
  { id: 'girl', label: '星眸特写', code: '02' },
  { id: 'cyber', label: '雨夜少女', code: '03' },
  { id: 'mecha', label: '幻梦棱镜', code: '04' },
];

export const SHADER_STYLE_LIST: { id: AsciiShaderStyle; label: string }[] = [
  { id: 'braille', label: '盲文' },
  { id: 'ascii', label: '字符' },
  { id: 'halftone', label: '网点' },
];

export const ANIME_TONE_LIST: { id: AnimeColorTone; label: string }[] = [
  { id: 'prism', label: '星彩' },
  { id: 'moon', label: '月蓝' },
  { id: 'sakura', label: '樱粉' },
  { id: 'mono', label: '黑白' },
];

interface AsciiPalette {
  // 3-stop luminous gradient across the character art (dark bg)
  darkStops: [string, string, string];
  // 3-stop rich editorial ink gradient across the character art (light paper bg)
  lightStops: [string, string, string];
  // Edge highlight accent for crisp anime eyes & contour characters
  darkEdge: string;
  lightEdge: string;
}

const ASCII_PALETTES: Record<AnimeColorTone, AsciiPalette> = {
  prism: {
    // Soft luminous cyber-anime gradient: ice cyan -> pearl sakura -> lavender
    darkStops: ['#7dd3fc', '#f5c2d9', '#c4b5fd'],
    lightStops: ['#1d4ed8', '#be185d', '#6d28d9'],
    darkEdge: '#f8fafc',
    lightEdge: '#0f172a',
  },
  moon: {
    darkStops: ['#60a5fa', '#bae6fd', '#818cf8'],
    lightStops: ['#1e3a8a', '#0284c7', '#4338ca'],
    darkEdge: '#f0f9ff',
    lightEdge: '#0c1e3a',
  },
  sakura: {
    darkStops: ['#f472b6', '#fbcfe8', '#c084fc'],
    lightStops: ['#9d174d', '#db2777', '#7e22ce'],
    darkEdge: '#fff1f2',
    lightEdge: '#4c0519',
  },
  mono: {
    darkStops: ['#a3a3a3', '#f5f5f5', '#b8b8b8'],
    lightStops: ['#404040', '#0a0a0a', '#525252'],
    darkEdge: '#ffffff',
    lightEdge: '#000000',
  },
};

let fullArtImg: HTMLImageElement | null = null;
let closeupArtImg: HTMLImageElement | null = null;

function getBuiltInImage(kind: 'full' | 'closeup'): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (kind === 'full') {
    if (!fullArtImg) {
      fullArtImg = new Image();
      fullArtImg.src = ANIME_ART_FULL;
    }
    return fullArtImg;
  }
  if (!closeupArtImg) {
    closeupArtImg = new Image();
    closeupArtImg.src = ANIME_ART_CLOSEUP;
  }
  return closeupArtImg;
}

if (typeof Image !== 'undefined') {
  getBuiltInImage('full');
  getBuiltInImage('closeup');
}

/**
 * Enhances anime ink lines & facial features via fast 3x3 Sobel + unsharp edge carving,
 * preventing flat bright cheeks from washing out eyes and bangs in Braille/ASCII characters.
 */
function enhanceAnimeLuminance(
  rawLuma: Uint8Array,
  w: number,
  h: number
): { luma: Uint8Array; edges: Uint8Array } {
  const luma = new Uint8Array(w * h);
  const edges = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(w - 1, x + 1);
      const idx = y * w + x;
      const c = rawLuma[idx];

      // 3x3 Sobel gradient magnitude for crisp anime lineart detection
      const tl = rawLuma[ym * w + xm];
      const tc = rawLuma[ym * w + x];
      const tr = rawLuma[ym * w + xp];
      const ml = rawLuma[y * w + xm];
      const mr = rawLuma[y * w + xp];
      const bl = rawLuma[yp * w + xm];
      const bc = rawLuma[yp * w + x];
      const br = rawLuma[yp * w + xp];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.min(255, Math.round(Math.hypot(gx, gy) * 0.42));
      edges[idx] = mag;

      // Carve dark anime ink lines crisply while preserving smooth highlight shading
      const avg = (tl + tc + tr + ml + mr + bl + bc + br) / 8;
      const localContrast = c + (c - avg) * 0.65;
      // Slightly soften flat bright areas so eyes & hair ink contours stand out in Braille
      const shaped = localContrast * 0.86 + (mag > 48 && c > 60 ? mag * 0.25 : 0);
      luma[idx] = Math.max(0, Math.min(255, Math.round(shaped)));
    }
  }
  return { luma, edges };
}

export function luminanceToBrailleLines(
  luma: Uint8Array,
  srcW: number,
  srcH: number,
  cols: number,
  rows: number,
  useDither = true
): string[] {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      let code = 0x2800;
      for (let py = 0; py < 4; py++) {
        const y = Math.min(srcH - 1, r * 4 + py);
        for (let px = 0; px < 2; px++) {
          const x = Math.min(srcW - 1, c * 2 + px);
          const v = luma[y * srcW + x];
          const threshold = useDither ? ((BAYER_4X4[y & 3][x & 3] + 0.5) / 16) * 232 + 16 : 120;
          if (v > threshold) {
            code |= BRAILLE_BITS[py][px];
          }
        }
      }
      line += String.fromCharCode(code);
    }
    lines.push(line);
  }
  return lines;
}

export function luminanceToAsciiLines(
  luma: Uint8Array,
  srcW: number,
  srcH: number,
  cols: number,
  rows: number
): string[] {
  const lines: string[] = [];
  const scaleX = srcW / cols;
  const scaleY = srcH / rows;
  for (let r = 0; r < rows; r++) {
    let line = '';
    const y = Math.min(srcH - 1, Math.floor((r + 0.5) * scaleY));
    for (let c = 0; c < cols; c++) {
      const x = Math.min(srcW - 1, Math.floor((c + 0.5) * scaleX));
      const v = luma[y * srcW + x];
      const idx = Math.min(ASCII_RAMP.length - 1, Math.floor((v / 255) * ASCII_RAMP.length));
      line += ASCII_RAMP[idx];
    }
    lines.push(line);
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  shiftX: number,
  shiftY: number,
  alignRight = true
): void {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (imgRatio > boxRatio) {
    dh = h;
    dw = h * imgRatio;
    dx = alignRight ? w - dw : (w - dw) * 0.5;
  } else {
    dw = w;
    dh = w / imgRatio;
    dy = (h - dh) * 0.5;
  }
  ctx.drawImage(img, dx + shiftX, dy + shiftY, dw, dh);
}

export function drawAnimeSceneToOffscreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: AnimeSceneId,
  t: number,
  pointerX: number,
  pointerY: number,
  customImage: HTMLImageElement | null
): void {
  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const px = pointerX * 3.5;
  const py = pointerY * 2 + Math.sin(t * 1.1) * 1.1;

  if (scene === 'custom' && customImage && customImage.complete && customImage.naturalWidth > 0) {
    drawCoverImage(ctx, customImage, w, h, px, py, false);
    ctx.restore();
    return;
  }

  const useCloseup = scene === 'girl' || scene === 'mecha';
  const baseImg = getBuiltInImage(useCloseup ? 'closeup' : 'full');

  if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
    drawCoverImage(ctx, baseImg, w, h, px, py, true);
  }

  if (scene === 'shrine' || scene === 'girl') {
    const count = scene === 'girl' ? 18 : 22;
    for (let i = 0; i < count; i++) {
      const sx = ((w * 0.44 + ((i * 53 + t * (6 + (i % 4) * 2)) % (w * 0.56))) + w) % w;
      const sy = (i * 29 + t * (3.5 + (i % 3) * 1.5) + Math.sin(t * 1.4 + i) * 4) % h;
      const pulse = 0.35 + 0.65 * Math.sin(t * 2.6 + i * 1.9);
      ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(2)})`;
      if (i % 4 === 0) {
        ctx.fillRect(sx - 2, sy, 5, 1);
        ctx.fillRect(sx, sy - 2, 1, 5);
      } else {
        ctx.fillRect(sx, sy, 1.8, 1.8);
      }
    }
  } else if (scene === 'cyber') {
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 36; i++) {
      const rx = w * 0.38 + ((i * 23 + t * 28) % (w * 0.66));
      const ry = ((i * 31 + t * 115) % (h + 24)) - 12;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 13);
      ctx.stroke();
    }
  } else if (scene === 'mecha') {
    const cx = w * 0.74 + pointerX * 4;
    const cy = h * 0.5 + pointerY * 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, h * 0.62, h * 0.22, -0.32 + Math.sin(t * 0.5) * 0.08, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, h * 0.76, h * 0.28, 0.24 - Math.sin(t * 0.4) * 0.06, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 14; i++) {
      const a = t * 0.45 + (i / 14) * Math.PI * 2;
      const sx = cx + Math.cos(a) * h * 0.68;
      const sy = cy + Math.sin(a) * h * 0.28;
      if (sx > w * 0.36 && sx < w - 2 && sy > 2 && sy < h - 2) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 1.5, sy, 4, 1);
        ctx.fillRect(sx, sy - 1.5, 1, 4);
      }
    }
  }

  ctx.restore();
}

/**
 * Pure ASCII / Braille / Halftone renderer with tasteful multi-tone anime character coloring.
 * Zero raw bitmap overlay — every single pixel is rendered as crisp typographic ASCII / Braille / Halftone!
 */
export function renderAnimeFrameToCanvas(
  displayCtx: CanvasRenderingContext2D,
  displayW: number,
  displayH: number,
  offscreenCanvas: HTMLCanvasElement,
  scene: AnimeSceneId,
  style: AsciiShaderStyle,
  theme: ThemeId,
  t: number,
  pointerNormX: number,
  pointerNormY: number,
  customImage: HTMLImageElement | null,
  panoramicFade = false,
  tone: AnimeColorTone = 'prism'
): void {
  const isLight = theme === 'paper';
  const bg = isLight ? '#f5f5f5' : '#070707';
  const pal = ASCII_PALETTES[tone] || ASCII_PALETTES.prism;
  const isCustomColor = scene === 'custom' && tone !== 'mono';

  displayCtx.fillStyle = bg;
  displayCtx.fillRect(0, 0, displayW, displayH);

  const fontSize = style === 'braille' ? 10.6 : 8.8;
  const charW = style === 'braille' ? 6.2 : 5.3;
  const lineH = style === 'braille' ? 11.2 : 9.4;

  const cols = Math.max(40, Math.min(168, Math.floor((displayW - 8) / charW)));
  const rows = Math.max(12, Math.min(32, Math.floor((displayH - 8) / lineH)));

  const srcW = cols * 2;
  const srcH = rows * 4;
  if (offscreenCanvas.width !== srcW || offscreenCanvas.height !== srcH) {
    offscreenCanvas.width = srcW;
    offscreenCanvas.height = srcH;
  }
  const offCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  if (!offCtx) return;

  drawAnimeSceneToOffscreen(offCtx, srcW, srcH, scene, t, pointerNormX, pointerNormY, customImage);
  const imgData = offCtx.getImageData(0, 0, srcW, srcH).data;
  const rawLuma = new Uint8Array(srcW * srcH);
  for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
    rawLuma[p] = Math.round(imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114);
  }

  // Edge-aware anime contrast shaping so eyes, lashes, hair strands & moon stay ultra-sharp!
  const { luma, edges } = enhanceAnimeLuminance(rawLuma, srcW, srcH);

  const startX = Math.floor((displayW - cols * charW) / 2);
  const startY = Math.floor((displayH - rows * lineH) / 2);

  // Build sweeping anime color gradient across the character art
  const grad = displayCtx.createLinearGradient(displayW * 0.44, 0, displayW, displayH);
  const stops = isLight ? pal.lightStops : pal.darkStops;
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.5, stops[1]);
  grad.addColorStop(1, stops[2]);

  if (style === 'halftone') {
    const maxR = Math.min(charW, lineH) * 0.46;
    for (let r = 0; r < rows; r++) {
      const sy = Math.min(srcH - 1, Math.floor((r + 0.5) * 4));
      for (let c = 0; c < cols; c++) {
        const sx = Math.min(srcW - 1, Math.floor((c + 0.5) * 2));
        const pIdx = sy * srcW + sx;
        const v = luma[pIdx] / 255;
        if (v < 0.08) continue;
        if (isCustomColor) {
          const off4 = pIdx * 4;
          displayCtx.fillStyle = `rgb(${imgData[off4]},${imgData[off4 + 1]},${imgData[off4 + 2]})`;
        } else {
          displayCtx.fillStyle = edges[pIdx] > 85 ? (isLight ? pal.lightEdge : pal.darkEdge) : grad;
        }
        const rad = Math.sqrt(v) * maxR;
        displayCtx.beginPath();
        displayCtx.arc(
          startX + (c + 0.5) * charW,
          startY + (r + 0.5) * lineH,
          rad,
          0,
          Math.PI * 2
        );
        displayCtx.fill();
      }
    }
  } else {
    const lines =
      style === 'braille'
        ? luminanceToBrailleLines(luma, srcW, srcH, cols, rows, true)
        : luminanceToAsciiLines(luma, srcW, srcH, cols, rows);

    displayCtx.font = `${fontSize}px "JetBrains Mono", "Cascadia Mono", ui-monospace, monospace`;
    displayCtx.textBaseline = 'top';

    if (isCustomColor) {
      // True per-cell RGB colored ASCII / Braille for uploaded anime images!
      for (let r = 0; r < lines.length; r++) {
        const sy = Math.min(srcH - 1, Math.floor((r + 0.5) * 4));
        const rowStr = lines[r];
        for (let c = 0; c < rowStr.length; c++) {
          const ch = rowStr[c];
          if (ch === ' ' || ch === '\u2800') continue;
          const sx = Math.min(srcW - 1, Math.floor((c + 0.5) * 2));
          const off4 = (sy * srcW + sx) * 4;
          displayCtx.fillStyle = `rgb(${imgData[off4]},${imgData[off4 + 1]},${imgData[off4 + 2]})`;
          displayCtx.fillText(ch, startX + c * charW, startY + r * lineH);
        }
      }
    } else {
      // Base multi-tone anime colored character layer
      displayCtx.fillStyle = grad;
      for (let r = 0; r < lines.length; r++) {
        displayCtx.fillText(lines[r], startX, startY + r * lineH);
      }

      // Crisp edge-accent pass on high-detail anime contour cells (eyes, crescent moon, hair rim)
      displayCtx.fillStyle = isLight ? pal.lightEdge : pal.darkEdge;
      for (let r = 0; r < lines.length; r++) {
        const sy = Math.min(srcH - 1, Math.floor((r + 0.5) * 4));
        const rowStr = lines[r];
        for (let c = 0; c < rowStr.length; c++) {
          const ch = rowStr[c];
          if (ch === ' ' || ch === '\u2800') continue;
          const sx = Math.min(srcW - 1, Math.floor((c + 0.5) * 2));
          if (edges[sy * srcW + sx] > 92) {
            displayCtx.fillText(ch, startX + c * charW, startY + r * lineH);
          }
        }
      }
    }
  }

  // Drifting colored ASCII starlight glyphs (✦ ✧ ⋆) woven into the negative space
  displayCtx.font = '11px "JetBrains Mono", ui-monospace, monospace';
  displayCtx.textBaseline = 'top';
  const sparkChars = ['✦', '✧', '·', '⋆'];
  for (let i = 0; i < 10; i++) {
    const sx =
      ((displayW * 0.4 + ((i * 71 + t * (8 + (i % 3) * 3)) % (displayW * 0.58))) + displayW) %
      displayW;
    const sy = (i * 41 + t * (4 + (i % 4) * 2) + Math.sin(t * 1.3 + i) * 5) % (displayH - 32);
    const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7));
    displayCtx.save();
    displayCtx.globalAlpha = alpha;
    displayCtx.fillStyle = stops[i % stops.length];
    displayCtx.fillText(sparkChars[i % sparkChars.length], sx, sy);
    displayCtx.restore();
  }

  if (panoramicFade) {
    const fade = displayCtx.createLinearGradient(0, 0, displayW * 0.62, 0);
    if (isLight) {
      fade.addColorStop(0, 'rgba(245, 245, 245, 0.99)');
      fade.addColorStop(0.56, 'rgba(245, 245, 245, 0.88)');
      fade.addColorStop(1, 'rgba(245, 245, 245, 0)');
    } else {
      fade.addColorStop(0, 'rgba(7, 7, 7, 0.99)');
      fade.addColorStop(0.56, 'rgba(7, 7, 7, 0.88)');
      fade.addColorStop(1, 'rgba(7, 7, 7, 0)');
    }
    displayCtx.fillStyle = fade;
    displayCtx.fillRect(0, 0, displayW * 0.64, displayH);
  }
}

export function exportAnimeSceneAsText(
  scene: AnimeSceneId,
  style: AsciiShaderStyle,
  customImage: HTMLImageElement | null,
  cols = 68,
  rows = 24
): string {
  const off = document.createElement('canvas');
  const srcW = cols * 2;
  const srcH = rows * 4;
  off.width = srcW;
  off.height = srcH;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  drawAnimeSceneToOffscreen(ctx, srcW, srcH, scene, 1.2, 0, 0, customImage);
  const imgData = ctx.getImageData(0, 0, srcW, srcH).data;
  const rawLuma = new Uint8Array(srcW * srcH);
  for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
    rawLuma[p] = Math.round(imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114);
  }
  const { luma } = enhanceAnimeLuminance(rawLuma, srcW, srcH);

  const lines =
    style === 'ascii'
      ? luminanceToAsciiLines(luma, srcW, srcH, cols, rows)
      : luminanceToBrailleLines(luma, srcW, srcH, cols, rows, true);

  return lines.join('\n');
}
