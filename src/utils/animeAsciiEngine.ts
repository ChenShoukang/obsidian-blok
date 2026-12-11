import {
  ANIME_ART_CRIMSON,
  ANIME_ART_CRIMSON_CLOSE,
  ANIME_ART_SILVER,
  ANIME_ART_SILVER_CLOSE,
} from '../data/animeArtAssets';
import { AnimeColorTone, AnimeSceneId, AsciiShaderStyle, ThemeId } from '../types';

/**
 * Pure Character-Based Anime ASCII / Atkinson Braille / Chafa Half-Block Engine
 *
 * Combines three proven open-source terminal art pipelines with exact aspect-ratio correction:
 * 1. Atkinson Error-Diffusion 2x4 Unicode Braille (U+2800..U+28FF) + true per-cell RGB color
 * 2. High-density Typographic ASCII (Acerola selective rim edges + smooth luminance ramp)
 * 3. Chafa / Fastfetch 1x2 Unicode Half-Block ('▀' U+2580) with top/bottom true RGB color
 *
 * Strictly 100% pure character/glyph rendering (zero raw raster bitmap overlay).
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

const ASCII_RAMP = ' .·:;-=+*#%@';
const SHIMMER_GLYPHS = ['✦', '✧', '/', '\\', '+', '·', '*'];

export const ANIME_SCENE_LIST: {
  id: Exclude<AnimeSceneId, 'custom'>;
  label: string;
  code: string;
}[] = [
  { id: 'girl', label: '绯音少女', code: '01' },
  { id: 'shrine', label: '星眸少女', code: '02' },
  { id: 'mecha', label: '绯夜特写', code: '03' },
  { id: 'cyber', label: '银发特写', code: '04' },
];

export const SHADER_STYLE_LIST: { id: AsciiShaderStyle; label: string }[] = [
  { id: 'braille', label: '盲文' },
  { id: 'ascii', label: '字符' },
  { id: 'halftone', label: '色块' },
];

export const ANIME_TONE_LIST: { id: AnimeColorTone; label: string }[] = [
  { id: 'prism', label: '原彩' },
  { id: 'moon', label: '月蓝' },
  { id: 'sakura', label: '樱粉' },
  { id: 'mono', label: '黑白' },
];

type BuiltInKey = 'silver' | 'crimson' | 'silverClose' | 'crimsonClose';

const builtInCache: Partial<Record<BuiltInKey, HTMLImageElement>> = {};

const BUILT_IN_SOURCES: Record<BuiltInKey, string> = {
  silver: ANIME_ART_SILVER,
  crimson: ANIME_ART_CRIMSON,
  silverClose: ANIME_ART_SILVER_CLOSE,
  crimsonClose: ANIME_ART_CRIMSON_CLOSE,
};

function getBuiltInImage(key: BuiltInKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!builtInCache[key]) {
    const img = new Image();
    img.src = BUILT_IN_SOURCES[key];
    builtInCache[key] = img;
  }
  return builtInCache[key]!;
}

if (typeof Image !== 'undefined') {
  (Object.keys(BUILT_IN_SOURCES) as BuiltInKey[]).forEach((k) => getBuiltInImage(k));
}

function sceneToAssetKey(scene: AnimeSceneId): BuiltInKey {
  switch (scene) {
    case 'girl':
      return 'crimson';
    case 'shrine':
      return 'silver';
    case 'mecha':
      return 'crimsonClose';
    case 'cyber':
      return 'silverClose';
    default:
      return 'crimson';
  }
}

/**
 * Computes luminance + 3x3 Sobel directional gradients + local dark-ink stroke detector.
 */
function analyzeAnimeField(
  rgba: Uint8ClampedArray,
  w: number,
  h: number
): {
  luma: Uint8Array;
  edgeMag: Uint8Array;
  edgeAngle: Float32Array;
  darkInk: Uint8Array;
} {
  const n = w * h;
  const raw = new Uint8Array(n);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    raw[p] = Math.round(rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114);
  }

  const luma = new Uint8Array(n);
  const edgeMag = new Uint8Array(n);
  const edgeAngle = new Float32Array(n);
  const darkInk = new Uint8Array(n);

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      const idx = y * w + x;
      const c = raw[idx];

      const tl = raw[ym * w + xm];
      const tc = raw[ym * w + x];
      const tr = raw[ym * w + xp];
      const ml = raw[y * w + xm];
      const mr = raw[y * w + xp];
      const bl = raw[yp * w + xm];
      const bc = raw[yp * w + x];
      const br = raw[yp * w + xp];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.min(255, Math.round(Math.hypot(gx, gy) * 0.36));
      edgeMag[idx] = mag;
      edgeAngle[idx] = Math.atan2(gy, gx);

      const avg = (tl + tc + tr + ml + mr + bl + bc + br) * 0.125;
      const ink = avg > 24 ? Math.max(0, Math.min(255, Math.round((avg - c) * 2.0))) : 0;
      darkInk[idx] = ink;

      // Preserve delicate anime shadows & facial lines without clipping bright cheeks
      const sharpened = c + (c - avg) * 0.45 - ink * 0.2;
      luma[idx] = Math.max(0, Math.min(255, Math.round(sharpened)));
    }
  }

  return { luma, edgeMag, edgeAngle, darkInk };
}

function angleToEdgeGlyph(gradAngle: number): string {
  let t = gradAngle + Math.PI * 0.5;
  while (t < 0) t += Math.PI;
  while (t >= Math.PI) t -= Math.PI;
  const deg = (t * 180) / Math.PI;
  if (deg < 22.5 || deg >= 157.5) return '─';
  if (deg < 67.5) return '\\';
  if (deg < 112.5) return '|';
  return '/';
}

/**
 * Bill Atkinson's error-diffusion dithering into 2x4 Unicode Braille characters.
 */
export function luminanceToBrailleLines(
  luma: Uint8Array,
  srcW: number,
  srcH: number,
  cols: number,
  rows: number,
  useDither = true
): string[] {
  const work = new Float32Array(srcW * srcH);
  for (let i = 0; i < luma.length; i++) work[i] = luma[i];

  const bin = new Uint8Array(srcW * srcH);
  const threshold = 88;

  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const idx = y * srcW + x;
      const oldVal = work[idx];
      const on = oldVal > threshold ? 255 : 0;
      bin[idx] = on ? 1 : 0;
      if (useDither && oldVal > 12) {
        const err = (oldVal - on) / 8;
        if (x + 1 < srcW) work[idx + 1] += err;
        if (x + 2 < srcW) work[idx + 2] += err;
        if (y + 1 < srcH) {
          if (x > 0) work[(y + 1) * srcW + x - 1] += err;
          work[(y + 1) * srcW + x] += err;
          if (x + 1 < srcW) work[(y + 1) * srcW + x + 1] += err;
        }
        if (y + 2 < srcH) {
          work[(y + 2) * srcW + x] += err;
        }
      }
    }
  }

  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      let code = 0x2800;
      for (let py = 0; py < 4; py++) {
        const y = Math.min(srcH - 1, r * 4 + py);
        for (let px = 0; px < 2; px++) {
          const x = Math.min(srcW - 1, c * 2 + px);
          if (bin[y * srcW + x]) {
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

function resolveCellColor(
  r: number,
  g: number,
  b: number,
  luma: number,
  isEdge: boolean,
  isLight: boolean,
  tone: AnimeColorTone
): string {
  if (tone === 'mono') {
    if (isLight) {
      const v = Math.max(12, Math.min(132, Math.round(148 - luma * 0.54 - (isEdge ? 24 : 0))));
      return `rgb(${v},${v},${v})`;
    }
    const v = Math.max(88, Math.min(252, Math.round(94 + luma * 0.64 + (isEdge ? 22 : 0))));
    return `rgb(${v},${v},${v})`;
  }

  if (tone === 'moon') {
    if (isLight) {
      const k = Math.min(1, luma / 255);
      return `rgb(${Math.round(28 + (1 - k) * 28)},${Math.round(76 + k * 34)},${Math.round(154 + k * 42)})`;
    }
    const k = Math.min(1, luma / 255);
    const boost = isEdge ? 22 : 0;
    return `rgb(${Math.min(255, Math.round(88 + k * 116 + boost))},${Math.min(255, Math.round(166 + k * 78 + boost))},${Math.min(255, Math.round(236 + k * 19))})`;
  }

  if (tone === 'sakura') {
    if (isLight) {
      const k = Math.min(1, luma / 255);
      return `rgb(${Math.round(166 + k * 28)},${Math.round(36 + k * 34)},${Math.round(94 + k * 34)})`;
    }
    const k = Math.min(1, luma / 255);
    const boost = isEdge ? 20 : 0;
    return `rgb(${Math.min(255, Math.round(212 + k * 43))},${Math.min(255, Math.round(124 + k * 88 + boost))},${Math.min(255, Math.round(174 + k * 64 + boost))})`;
  }

  // 'prism' (原彩) — Authentic chafa/fastfetch true-color anime pixel sampling
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
  const mid = (maxC + minC) * 0.5;

  if (!isLight) {
    const satBoost = 1.24;
    let nr = mid + (r - mid) * satBoost;
    let ng = mid + (g - mid) * satBoost;
    let nb = mid + (b - mid) * satBoost;
    const lift = luma < 72 ? 32 : 12;
    const edgeLift = isEdge ? 16 : 0;
    nr = Math.max(0, Math.min(255, Math.round(nr + lift + edgeLift)));
    ng = Math.max(0, Math.min(255, Math.round(ng + lift + edgeLift)));
    nb = Math.max(0, Math.min(255, Math.round(nb + lift + edgeLift)));
    return `rgb(${nr},${ng},${nb})`;
  }

  // Light mode editorial ink: preserves true anime hues cleanly on warm archival paper
  const inkBoost = sat > 0.14 ? 1.45 : 1.0;
  const nr = Math.max(0, Math.min(255, mid + (r - mid) * inkBoost));
  const ng = Math.max(0, Math.min(255, mid + (g - mid) * inkBoost));
  const nb = Math.max(0, Math.min(255, mid + (b - mid) * inkBoost));
  const scale = isEdge ? 0.5 : 0.62;
  const ir = Math.max(12, Math.min(182, Math.round(nr * scale)));
  const ig = Math.max(12, Math.min(172, Math.round(ng * scale)));
  const ib = Math.max(18, Math.min(192, Math.round(nb * scale)));
  return `rgb(${ir},${ig},${ib})`;
}

/**
 * Draws the portrait onto the offscreen sampling canvas with EXACT geometric aspect-ratio
 * correction (`pixelAspect = subPixelH / subPixelW`) so portraits NEVER stretch or squish
 * in Braille, ASCII, or Chafa Half-Block modes!
 */
function drawPortraitToOffscreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pixelAspect: number,
  scene: AnimeSceneId,
  t: number,
  pointerX: number,
  pointerY: number,
  customImage: HTMLImageElement | null,
  panoramic: boolean
): void {
  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const img =
    scene === 'custom' && customImage && customImage.complete && customImage.naturalWidth > 0
      ? customImage
      : getBuiltInImage(sceneToAssetKey(scene));

  const shiftX = pointerX * (panoramic ? 2.2 : 1.6);
  // Keep portrait rock-steady when idle so Atkinson Braille dots NEVER jitter/buzz!
  const shiftY = pointerY * 1.2;

  if (img && img.complete && img.naturalWidth > 0) {
    // True geometric ratio in offscreen pixel units
    const imgRatio = (img.naturalWidth / Math.max(1, img.naturalHeight)) * pixelAspect;
    if (panoramic) {
      // Anchor gracefully below the top-right rail with generous right breathing room
      const dh = h * 0.92;
      const dw = dh * imgRatio;
      const dx = Math.max(w * 0.48, w - dw - w * 0.045);
      const dy = h - dh + h * 0.025;
      ctx.drawImage(img, dx + shiftX, dy + shiftY, dw, dh);
    } else {
      const boxRatio = w / Math.max(1, h);
      let dw = w;
      let dh = h;
      if (imgRatio > boxRatio) {
        dw = w * 0.92;
        dh = dw / imgRatio;
      } else {
        dh = h * 0.94;
        dw = dh * imgRatio;
      }
      ctx.drawImage(img, (w - dw) * 0.5 + shiftX, (h - dh) * 0.5 + shiftY, dw, dh);
    }
  }

  ctx.restore();
}

/**
 * Main Pure-Character Anime Renderer:
 * - 'braille'  : Silky high-density 2x4 Unicode Braille with Atkinson dithering + true per-cell RGB
 * - 'ascii'    : Ultra-crisp aspect-corrected typographic ASCII + selective Acerola rim contours
 * - 'halftone' : Authentic Chafa/Fastfetch 1x2 Unicode Half-Block ('▀') mosaic with true dual-RGB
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
  const bg = isLight ? '#fcfcfb' : '#181715';

  displayCtx.fillStyle = bg;
  displayCtx.fillRect(0, 0, displayW, displayH);

  // Subtle warm studio gallery depth behind the anime portrait (mirrors archival paper warmth!)
  if (panoramicFade) {
    const rad = displayCtx.createRadialGradient(
      displayW * 0.78,
      displayH * 0.48,
      displayH * 0.08,
      displayW * 0.78,
      displayH * 0.48,
      displayW * 0.36
    );
    if (isLight) {
      rad.addColorStop(0, 'rgba(20, 18, 15, 0.024)');
      rad.addColorStop(1, 'rgba(20, 18, 15, 0)');
    } else {
      rad.addColorStop(0, 'rgba(255, 246, 232, 0.045)');
      rad.addColorStop(0.55, 'rgba(255, 246, 232, 0.016)');
      rad.addColorStop(1, 'rgba(24, 23, 21, 0)');
    }
    displayCtx.fillStyle = rad;
    displayCtx.fillRect(0, 0, displayW, displayH);
  }

  // Calibrated typographic cell geometry per render mode
  const charW = style === 'braille' ? 5.0 : style === 'halftone' ? 5.2 : 4.5;
  const lineH = style === 'braille' ? 8.4 : style === 'halftone' ? 8.8 : 7.4;
  const fontSize = style === 'braille' ? 9.6 : style === 'halftone' ? 8.8 : 7.4;

  const cols = Math.max(48, Math.min(220, Math.floor((displayW - 6) / charW)));
  const rows = Math.max(20, Math.min(48, Math.floor((displayH - 6) / lineH)));

  // Exact offscreen sampling grid & geometric pixelAspect correction!
  const subX = style === 'braille' ? 2 : 1;
  const subY = style === 'braille' ? 4 : style === 'halftone' ? 2 : 1;
  const srcW = cols * subX;
  const srcH = rows * subY;
  // Each offscreen pixel maps to (charW / subX) wide by (lineH / subY) tall on screen
  const pixelAspect = (lineH / subY) / (charW / subX);

  if (offscreenCanvas.width !== srcW || offscreenCanvas.height !== srcH) {
    offscreenCanvas.width = srcW;
    offscreenCanvas.height = srcH;
  }
  const offCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  if (!offCtx) return;

  drawPortraitToOffscreen(
    offCtx,
    srcW,
    srcH,
    pixelAspect,
    scene,
    t,
    pointerNormX,
    pointerNormY,
    customImage,
    panoramicFade
  );

  const imgData = offCtx.getImageData(0, 0, srcW, srcH).data;
  const { luma, edgeMag, edgeAngle, darkInk } = analyzeAnimeField(imgData, srcW, srcH);

  const startX = Math.floor((displayW - cols * charW) * 0.5);
  const startY = Math.floor((displayH - rows * lineH) * 0.5);

  const pointerActive = Math.abs(pointerNormX) > 0.001 || Math.abs(pointerNormY) > 0.001;
  const cursorCol = ((pointerNormX + 1) * 0.5) * cols;
  const cursorRow = ((pointerNormY + 1) * 0.5) * rows;

  displayCtx.font = `${fontSize}px "JetBrains Mono", "Cascadia Mono", ui-monospace, monospace`;
  displayCtx.textBaseline = 'top';

  if (style === 'braille') {
    const lines = luminanceToBrailleLines(luma, srcW, srcH, cols, rows, true);
    for (let r = 0; r < rows; r++) {
      const sy = Math.min(srcH - 1, r * 4 + 2);
      const rowStr = lines[r];
      const py = startY + r * lineH;
      for (let c = 0; c < cols; c++) {
        const ch = rowStr[c];
        if (ch === '\u2800') continue;
        const sx = Math.min(srcW - 1, c * 2 + 1);
        const pIdx = sy * srcW + sx;
        const lv = luma[pIdx];
        if (lv < 14 && edgeMag[pIdx] < 36) continue;

        const off4 = pIdx * 4;
        const isEdge = edgeMag[pIdx] > 76 || darkInk[pIdx] > 56;
        let drawCh = ch;
        let color = resolveCellColor(
          imgData[off4],
          imgData[off4 + 1],
          imgData[off4 + 2],
          lv,
          isEdge,
          isLight,
          tone
        );

        if (pointerActive) {
          const dist = Math.hypot((c - cursorCol) * 0.65, r - cursorRow);
          if (dist < 3.8 && ((c * 13 + r * 7 + Math.floor(t * 2.2)) % 9 === 0)) {
            drawCh = SHIMMER_GLYPHS[(c + r + Math.floor(t * 2.0)) % SHIMMER_GLYPHS.length];
            color = isLight ? '#0f172a' : '#f4f4f5';
          }
        }

        displayCtx.fillStyle = color;
        displayCtx.fillText(drawCh, startX + c * charW, py);
      }
    }
  } else if (style === 'halftone') {
    // Authentic Chafa / Fastfetch 1x2 Unicode Half-Block ('▀') True-Color Terminal Mosaic
    const cellGap = 0.65;
    const halfH = (lineH - cellGap) * 0.5;
    const drawW = charW - cellGap;
    for (let r = 0; r < rows; r++) {
      const py = startY + r * lineH;
      const topY = r * 2;
      const botY = Math.min(srcH - 1, topY + 1);
      for (let c = 0; c < cols; c++) {
        const topIdx = topY * srcW + c;
        const botIdx = botY * srcW + c;
        const topL = luma[topIdx];
        const botL = luma[botIdx];
        if (topL < 14 && botL < 14) continue;

        const px = startX + c * charW;
        if (topL >= 14) {
          const o4 = topIdx * 4;
          displayCtx.fillStyle = resolveCellColor(
            imgData[o4],
            imgData[o4 + 1],
            imgData[o4 + 2],
            topL,
            edgeMag[topIdx] > 80,
            isLight,
            tone
          );
          displayCtx.fillRect(px, py, drawW, halfH);
        }
        if (botL >= 14) {
          const o4 = botIdx * 4;
          displayCtx.fillStyle = resolveCellColor(
            imgData[o4],
            imgData[o4 + 1],
            imgData[o4 + 2],
            botL,
            edgeMag[botIdx] > 80,
            isLight,
            tone
          );
          displayCtx.fillRect(px, py + halfH, drawW, halfH);
        }
      }
    }
  } else {
    // Aspect-corrected, ultra-clean Typographic ASCII with selective Acerola silhouette contours
    for (let r = 0; r < rows; r++) {
      const py = startY + r * lineH;
      for (let c = 0; c < cols; c++) {
        const pIdx = r * srcW + c;
        const lv = luma[pIdx];
        const em = edgeMag[pIdx];
        const ink = darkInk[pIdx];
        if (lv < 14 && em < 36) continue;

        const off4 = pIdx * 4;
        let ch: string;
        const isSilhouetteEdge = em > 125 && lv > 28;
        if (isSilhouetteEdge) {
          ch = angleToEdgeGlyph(edgeAngle[pIdx]);
        } else if (ink > 72 && lv > 24) {
          ch = ink > 120 ? '#' : ':';
        } else {
          const idx = Math.min(
            ASCII_RAMP.length - 1,
            Math.max(1, Math.floor((lv / 255) * ASCII_RAMP.length))
          );
          ch = ASCII_RAMP[idx];
        }

        let color = resolveCellColor(
          imgData[off4],
          imgData[off4 + 1],
          imgData[off4 + 2],
          lv,
          isSilhouetteEdge || ink > 72,
          isLight,
          tone
        );

        if (pointerActive) {
          const dist = Math.hypot((c - cursorCol) * 0.65, r - cursorRow);
          if (dist < 3.8 && ((c * 11 + r * 5 + Math.floor(t * 2.2)) % 8 === 0)) {
            ch = SHIMMER_GLYPHS[(c + r + Math.floor(t * 2.0)) % SHIMMER_GLYPHS.length];
            color = isLight ? '#0f172a' : '#f4f4f5';
          }
        }

        displayCtx.fillStyle = color;
        displayCtx.fillText(ch, startX + c * charW, py);
      }
    }
  }

  // Quiet drifting ASCII starlight in the middle breathing space
  displayCtx.font = '10px "JetBrains Mono", ui-monospace, monospace';
  const starAccent =
    tone === 'mono'
      ? isLight
        ? '#525252'
        : '#a3a3a3'
      : tone === 'sakura'
        ? isLight
          ? '#be185d'
          : '#f472b6'
        : isLight
          ? '#0284c7'
          : '#7dd3fc';

  const sparkGlyphs = ['·', '⋆', '✧', '·', '✦'];
  for (let i = 0; i < 6; i++) {
    const sx =
      displayW * 0.44 + (((i * 79 + t * (1.8 + (i % 3) * 0.7)) % (displayW * 0.48)) + displayW * 0.48) % (displayW * 0.48);
    const sy = (i * 43 + t * (0.9 + (i % 3) * 0.5) + Math.sin(t * 0.45 + i) * 3) % (displayH - 18);
    const alpha = 0.12 + 0.24 * (0.5 + 0.5 * Math.sin(t * 0.75 + i * 2.1));
    displayCtx.save();
    displayCtx.globalAlpha = alpha;
    displayCtx.fillStyle = starAccent;
    displayCtx.fillText(sparkGlyphs[i % sparkGlyphs.length], sx, sy);
    displayCtx.restore();
  }

  if (panoramicFade) {
    const fade = displayCtx.createLinearGradient(0, 0, displayW * 0.52, 0);
    if (isLight) {
      fade.addColorStop(0, 'rgba(252, 252, 251, 0.99)');
      fade.addColorStop(0.72, 'rgba(252, 252, 251, 0.92)');
      fade.addColorStop(1, 'rgba(252, 252, 251, 0)');
    } else {
      fade.addColorStop(0, 'rgba(24, 23, 21, 0.99)');
      fade.addColorStop(0.72, 'rgba(24, 23, 21, 0.92)');
      fade.addColorStop(1, 'rgba(24, 23, 21, 0)');
    }
    displayCtx.fillStyle = fade;
    displayCtx.fillRect(0, 0, displayW * 0.54, displayH);
  }
}

export function exportAnimeSceneAsText(
  scene: AnimeSceneId,
  style: AsciiShaderStyle,
  customImage: HTMLImageElement | null,
  cols = 72,
  rows = 28
): string {
  const off = document.createElement('canvas');
  const subX = style === 'braille' ? 2 : 1;
  const subY = style === 'braille' ? 4 : style === 'halftone' ? 2 : 1;
  const srcW = cols * subX;
  const srcH = rows * subY;
  const pixelAspect = style === 'braille' ? 0.84 : style === 'halftone' ? 0.85 : 1.65;
  off.width = srcW;
  off.height = srcH;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  drawPortraitToOffscreen(ctx, srcW, srcH, pixelAspect, scene, 1.0, 0, 0, customImage, false);
  const imgData = ctx.getImageData(0, 0, srcW, srcH).data;
  const { luma, edgeMag, edgeAngle } = analyzeAnimeField(imgData, srcW, srcH);

  if (style === 'braille') {
    return luminanceToBrailleLines(luma, srcW, srcH, cols, rows, true).join('\n');
  }

  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      if (style === 'halftone') {
        const topL = luma[r * 2 * srcW + c];
        const botL = luma[Math.min(srcH - 1, r * 2 + 1) * srcW + c];
        if (topL < 14 && botL < 14) line += ' ';
        else if (topL >= 88 && botL >= 88) line += '█';
        else if (topL >= 88) line += '▀';
        else if (botL >= 88) line += '▄';
        else line += '░';
      } else {
        const idx = r * srcW + c;
        const lv = luma[idx];
        if (lv < 14 && edgeMag[idx] < 36) {
          line += ' ';
        } else if (edgeMag[idx] > 125 && lv > 28) {
          line += angleToEdgeGlyph(edgeAngle[idx]);
        } else {
          const ci = Math.min(ASCII_RAMP.length - 1, Math.max(1, Math.floor((lv / 255) * ASCII_RAMP.length)));
          line += ASCII_RAMP[ci];
        }
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}
