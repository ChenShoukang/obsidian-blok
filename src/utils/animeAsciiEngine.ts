import { AnimeSceneId, AsciiShaderStyle, ThemeId } from '../types';

/**
 * Real-Time Monochrome Anime ASCII / Unicode Braille / Manga Screentone Engine
 *
 * Inspired by:
 * - blackwolf365/best-image-to-braille-converter (2x4 Unicode Braille U+2800 subpixel rasterizer)
 * - ertdfgcvb/play.core (real-time interactive character-field rendering)
 * - NieR:Automata YoRHa & Japanese B&W Manga Screentone aesthetics
 */

// 2x4 Braille dot bitmask layout (U+2800..U+28FF)
const BRAILLE_BITS: readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

// 4x4 Ordered Bayer threshold matrix (0..15) for crisp manga screentone dithering
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const ASCII_RAMP = ' .·:-=+*#%@█';

export const ANIME_SCENE_LIST: {
  id: Exclude<AnimeSceneId, 'custom'>;
  label: string;
  jp: string;
  quote: string;
}[] = [
  { id: 'girl', label: '终端少女', jp: 'UNIT·01', quote: '「おかえり。今日の記録、始めよう」' },
  { id: 'shrine', label: '樱夜鸟居', jp: 'MOON·02', quote: '「月影と桜、静かな夜の書斎」' },
  { id: 'cyber', label: '雨夜新都', jp: 'CITY·03', quote: '「雨音のターミナル · 接続良好」' },
  { id: 'mecha', label: '零号机甲', jp: 'EVA·04', quote: '「SYNC RATE 99.4% · 稼働中」' },
];

export const SHADER_STYLE_LIST: { id: AsciiShaderStyle; label: string }[] = [
  { id: 'braille', label: '盲文' },
  { id: 'ascii', label: '字符' },
  { id: 'halftone', label: '网点' },
];

/**
 * Pure function: converts a grayscale luminance buffer (0..255, width = cols*2, height = rows*4)
 * into high-resolution Unicode Braille art lines (each char = 2x4 subpixels!).
 */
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
          const threshold = useDither ? ((BAYER_4X4[y & 3][x & 3] + 0.5) / 16) * 235 + 10 : 120;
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

/**
 * Pure function: converts a grayscale luminance buffer into standard ASCII density art lines.
 */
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

/**
 * Draws a high-contrast white-on-black procedural Anime / Manga scene onto an offscreen canvas.
 * Brightness values (0 = pure black bg, 255 = pure white ink/highlight) feed directly into
 * the Braille / ASCII / Manga Screentone rasterizer!
 */
export function drawAnimeSceneToOffscreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: AnimeSceneId,
  t: number,
  pointerX: number, // -1..1
  pointerY: number, // -1..1
  customImage: HTMLImageElement | null
): void {
  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  if (scene === 'custom' && customImage && customImage.complete && customImage.naturalWidth > 0) {
    // Cover-fit user's custom anime artwork into offscreen buffer with subtle contrast boost
    const imgRatio = customImage.naturalWidth / customImage.naturalHeight;
    const boxRatio = w / h;
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (imgRatio > boxRatio) {
      dh = h;
      dw = h * imgRatio;
      dx = (w - dw) * 0.5;
    } else {
      dw = w;
      dh = w / imgRatio;
      dy = (h - dh) * 0.5;
    }
    ctx.drawImage(customImage, dx + pointerX * 3, dy + pointerY * 2, dw, dh);

    // Subtle animated anime sparkle & wave glint overlay
    for (let i = 0; i < 8; i++) {
      const sx = ((i * 37 + t * 14) % (w - 8)) + 4;
      const sy = ((i * 23 + Math.sin(t + i) * 10 + h) % (h - 8)) + 4;
      const pulse = 0.4 + 0.6 * Math.sin(t * 3 + i * 1.7);
      ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(2)})`;
      ctx.fillRect(sx - 2, sy, 5, 1);
      ctx.fillRect(sx, sy - 2, 1, 5);
    }
    ctx.restore();
    return;
  }

  if (scene === 'girl') {
    // =========================================================================
    // SCENE 01: 终端少女 (Monochrome Manga / YoRHa Cyber-Girl Portrait)
    // =========================================================================
    const cx = w * 0.5 + pointerX * 4;
    const cy = h * 0.49 + Math.sin(t * 1.6) * 1.4 + pointerY * 2;
    const breeze = Math.sin(t * 2.1) * 3.2;

    // Subtle radial anime halo behind head (gives halftone aura)
    const halo = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy - 6, w * 0.42);
    halo.addColorStop(0, 'rgba(255,255,255,0.34)');
    halo.addColorStop(0.55, 'rgba(255,255,255,0.11)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Orbital ring behind character (YoRHa / Cyber aesthetic)
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4, w * 0.34, h * 0.38, -0.22 + Math.sin(t * 0.6) * 0.04, 0, Math.PI * 2);
    ctx.stroke();

    // Floating manga speed-lines at top corners
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(6 + i * 7, 4);
      ctx.lineTo(18 + i * 6, 18);
      ctx.stroke();
    }

    // Back hair volume (flowing bob silhouette with swaying tips)
    ctx.fillStyle = '#c8c8c8';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 26);
    ctx.bezierCurveTo(cx - 42, cy - 10, cx - 44 + breeze, cy + 20, cx - 34 + breeze * 1.3, cy + 36);
    ctx.lineTo(cx - 18 + breeze * 0.6, cy + 32);
    ctx.lineTo(cx + 18 + breeze * 0.6, cy + 32);
    ctx.lineTo(cx + 35 + breeze * 1.2, cy + 36);
    ctx.bezierCurveTo(cx + 44 + breeze, cy + 18, cx + 42, cy - 10, cx + 26, cy - 26);
    ctx.bezierCurveTo(cx + 14, cy - 38, cx - 14, cy - 38, cx - 26, cy - 26);
    ctx.closePath();
    ctx.fill();

    // Shoulders & high-collar YoRHa / sailor-tech jacket
    ctx.fillStyle = '#858585';
    ctx.beginPath();
    ctx.moveTo(cx - 38, h + 2);
    ctx.quadraticCurveTo(cx - 32, cy + 28, cx - 12, cy + 24);
    ctx.lineTo(cx + 12, cy + 24);
    ctx.quadraticCurveTo(cx + 32, cy + 28, cx + 38, h + 2);
    ctx.closePath();
    ctx.fill();

    // White collar lapel V-accent
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 24);
    ctx.lineTo(cx, cy + 40);
    ctx.lineTo(cx + 14, cy + 24);
    ctx.stroke();

    // Neck
    ctx.fillStyle = '#efefef';
    ctx.fillRect(cx - 5, cy + 14, 10, 14);

    // Face contour (classic pointed anime chin)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 21, cy - 12);
    ctx.bezierCurveTo(cx - 21, cy + 6, cx - 12, cy + 18, cx, cy + 20);
    ctx.bezierCurveTo(cx + 12, cy + 18, cx + 21, cy + 6, cx + 21, cy - 12);
    ctx.bezierCurveTo(cx + 21, cy - 27, cx - 21, cy - 27, cx - 21, cy - 12);
    ctx.closePath();
    ctx.fill();

    // Anime eyes (expressive, blink every ~4s, subtle mouse tracking)
    const blinkCycle = t % 4.2;
    const isBlinking = blinkCycle > 4.02;
    const eyeShiftX = pointerX * 1.8;
    const eyeShiftY = pointerY * 1.0;

    [-10, 10].forEach((offsetX) => {
      const ex = cx + offsetX;
      const ey = cy - 1;
      if (isBlinking) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ex - 5, ey + 1);
        ctx.quadraticCurveTo(ex, ey + 4, ex + 5, ey + 1);
        ctx.stroke();
      } else {
        // Upper lash arch
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 5.5, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Specular manga catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1.6 + eyeShiftX * 0.4, ey - 2 + eyeShiftY * 0.4, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(ex + 1.2 + eyeShiftX * 0.3, ey + 1.6, 1.5, 1.5);
      }
    });

    // Delicate anime mouth
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 3.2, cy + 10.5);
    ctx.quadraticCurveTo(cx, cy + 12.2, cx + 3.2, cy + 10.5);
    ctx.stroke();

    // Sweeping anime bangs (hime-cut / cyber-bob fringe over forehead)
    ctx.fillStyle = '#181818';
    ctx.beginPath();
    ctx.moveTo(cx - 27, cy - 16);
    ctx.bezierCurveTo(cx - 24, cy - 38, cx + 24, cy - 38, cx + 27, cy - 16);
    // Jagged manga fringe locks
    ctx.lineTo(cx + 22, cy - 6);
    ctx.lineTo(cx + 15, cy - 14);
    ctx.lineTo(cx + 9, cy - 4);
    ctx.lineTo(cx + 2, cy - 15);
    ctx.lineTo(cx - 5, cy - 4);
    ctx.lineTo(cx - 13, cy - 14);
    ctx.lineTo(cx - 21, cy - 5);
    ctx.closePath();
    ctx.fill();

    // Glossy anime hair highlight arc (angel ring!)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy - 16, 18, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Cyber-Anime Headphones & glowing ear-cup rings
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 29, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();

    [-28, 28].forEach((hx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx + hx - 4, cy - 10, 8, 18, 3);
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.fillRect(cx + hx - 1.5, cy - 5, 3, 8);
    });

    // Floating monochrome sparkles / data dust
    for (let i = 0; i < 12; i++) {
      const angle = t * 0.55 + i * ((Math.PI * 2) / 12);
      const rad = 46 + Math.sin(t * 1.4 + i) * 14;
      const sx = cx + Math.cos(angle) * rad * 1.35;
      const sy = cy + Math.sin(angle) * rad * 0.72;
      if (sx > 2 && sx < w - 2 && sy > 2 && sy < h - 2) {
        const bright = 150 + Math.round(105 * Math.sin(t * 2.5 + i));
        ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
        if (i % 3 === 0) {
          ctx.fillRect(sx - 2, sy, 5, 1);
          ctx.fillRect(sx, sy - 2, 1, 5);
        } else {
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
    }
  } else if (scene === 'shrine') {
    // =========================================================================
    // SCENE 02: 樱夜鸟居 (Anime Giant Full Moon + Shinto Torii + Falling Petals)
    // =========================================================================
    const moonX = w * 0.5 + pointerX * 5;
    const moonY = h * 0.36 + pointerY * 2;
    const moonR = Math.min(w, h) * 0.34;

    // Sky gradient glow around giant full moon
    const skyGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, w * 0.65);
    skyGlow.addColorStop(0, 'rgba(255,255,255,0.42)');
    skyGlow.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    skyGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = skyGlow;
    ctx.fillRect(0, 0, w, h);

    // Giant Full Moon
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle moon craters (manga tone variation)
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.28, moonY - moonR * 0.15, moonR * 0.22, 0, Math.PI * 2);
    ctx.arc(moonX + moonR * 0.25, moonY + moonR * 0.12, moonR * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Distant mountain range silhouette
    const horizon = h * 0.72;
    ctx.fillStyle = '#383838';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.quadraticCurveTo(w * 0.18, horizon - 20, w * 0.38, horizon - 4);
    ctx.quadraticCurveTo(w * 0.68, horizon - 24, w, horizon - 6);
    ctx.lineTo(w, horizon);
    ctx.closePath();
    ctx.fill();

    // Water surface + shimmering moonlit reflection lines
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, horizon, w, h - horizon);
    for (let y = horizon + 3; y < h; y += 3) {
      const progress = (y - horizon) / (h - horizon);
      const halfSpan = moonR * (1.05 - progress * 0.55) + Math.sin(t * 3 + y * 0.6) * 6;
      ctx.fillStyle = `rgba(255,255,255,${(0.75 - progress * 0.35).toFixed(2)})`;
      ctx.fillRect(moonX - halfSpan, y, halfSpan * 2, 1.4);
    }

    // Iconic Shinto Torii Gate Silhouette (stark black against the bright full moon!)
    const tx = w * 0.5;
    const base = horizon + 2;
    ctx.fillStyle = '#000000';
    // Two main pillars
    ctx.fillRect(tx - 24, base - 52, 6, 54);
    ctx.fillRect(tx + 18, base - 52, 6, 54);
    // Lower tie beam (Nuki)
    ctx.fillRect(tx - 34, base - 38, 68, 5);
    // Center strut (Gakuzuka)
    ctx.fillRect(tx - 3, base - 52, 6, 16);
    // Curved upper lintel (Kasagi)
    ctx.beginPath();
    ctx.moveTo(tx - 44, base - 55);
    ctx.quadraticCurveTo(tx, base - 48, tx + 44, base - 55);
    ctx.lineTo(tx + 40, base - 47);
    ctx.quadraticCurveTo(tx, base - 43, tx - 40, base - 47);
    ctx.closePath();
    ctx.fill();

    // Crisp white rim-light along Torii top edge
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tx - 42, base - 55);
    ctx.quadraticCurveTo(tx, base - 48, tx + 42, base - 55);
    ctx.stroke();

    // Sweeping anime sakura branch from upper-right corner
    const sway = Math.sin(t * 1.8) * 3;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w + 4, 8);
    ctx.quadraticCurveTo(w * 0.78, 16 + sway, w * 0.62, 26 + sway * 1.3);
    ctx.stroke();

    // Drifting luminous sakura petals
    for (let i = 0; i < 18; i++) {
      const px = ((w - ((t * (16 + (i % 5) * 4) + i * 29) % (w + 16))) + w) % w;
      const py = (t * (10 + (i % 4) * 3) + i * 19 + Math.sin(t * 2 + i) * 5) % h;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(px, py, 2.4, 1.3, t + i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (scene === 'cyber') {
    // =========================================================================
    // SCENE 03: 雨夜新都 (Neo-Tokyo Cyberpunk Skyline + Diagonal Manga Rain)
    // =========================================================================
    // Atmospheric foggy glow along skyline horizon
    const fog = ctx.createLinearGradient(0, 0, 0, h);
    fog.addColorStop(0, '#090909');
    fog.addColorStop(0.58, '#4a4a4a');
    fog.addColorStop(1, '#101010');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);

    // Giant orbital halo / crescent moon in upper left
    const mx = w * 0.24 + pointerX * 3;
    const my = h * 0.25 + pointerY * 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx, my, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#161616';
    ctx.beginPath();
    ctx.arc(mx + 6, my - 3, 14, 0, Math.PI * 2);
    ctx.fill();

    // Layered Cyberpunk Skyscrapers (deterministic architectural skyline)
    const towers = [
      { x: 4, w: 18, h: 48 },
      { x: 24, w: 14, h: 66 },
      { x: 42, w: 24, h: 40 },
      { x: 70, w: 20, h: 78 },
      { x: 94, w: 16, h: 56 },
      { x: 114, w: 26, h: 70 },
      { x: 144, w: 18, h: 52 },
      { x: 166, w: 22, h: 62 },
    ];

    const scaleX = w / 192;
    const scaleY = h / 112;

    towers.forEach((b, idx) => {
      const bx = b.x * scaleX + pointerX * (idx % 2 === 0 ? 1.5 : 3);
      const bw = b.w * scaleX;
      const bh = b.h * scaleY;
      const by = h - bh;

      // Dark tower silhouette
      ctx.fillStyle = '#080808';
      ctx.fillRect(bx, by, bw, bh);

      // Crisp white architectural rim
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);

      // Spire antenna with blinking aviation strobe
      if (idx % 2 === 1) {
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.5, by);
        ctx.lineTo(bx + bw * 0.5, by - 14 * scaleY);
        ctx.stroke();
        if (Math.sin(t * 4 + idx * 2) > 0.1) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx + bw * 0.5, by - 14 * scaleY, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Lit cyber window grid
      for (let wy = by + 5; wy < h - 4; wy += 6) {
        for (let wx = bx + 3; wx < bx + bw - 4; wx += 5) {
          const hash = Math.sin(wx * 12.9898 + wy * 78.233 + idx) * 43758.5453;
          if (hash - Math.floor(hash) > 0.52) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(wx, wy, 2.4, 2.2);
          }
        }
      }
    });

    // Diagonal falling anime rain streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 34; i++) {
      const rx = ((i * 19 + t * 28) % (w + 24)) - 12;
      const ry = ((i * 31 + t * 115) % (h + 20)) - 10;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 11);
      ctx.stroke();
    }
  } else {
    // =========================================================================
    // SCENE 04: 零号机甲 (EVA / Mecha Tactical Bust + Scanning Optic Visor)
    // =========================================================================
    const cx = w * 0.5 + pointerX * 3;
    const cy = h * 0.58 + Math.sin(t * 1.4) * 1.2 + pointerY * 1.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.84, 0.84);
    ctx.translate(-cx, -cy);

    // Dramatic manga radial speed-lines
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t * 0.12;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 28);
      ctx.lineTo(cx + Math.cos(a) * w * 0.65, cy + Math.sin(a) * h * 0.75);
      ctx.stroke();
    }

    // Mecha Armored Shoulders / Pylons
    ctx.fillStyle = '#686868';
    ctx.beginPath();
    ctx.moveTo(cx - 56, h + 16);
    ctx.lineTo(cx - 46, cy + 4);
    ctx.lineTo(cx - 24, cy + 16);
    ctx.lineTo(cx + 24, cy + 16);
    ctx.lineTo(cx + 46, cy + 4);
    ctx.lineTo(cx + 56, h + 16);
    ctx.closePath();
    ctx.fill();

    // Sweeping V-Fin Horn Crest
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.lineTo(cx - 42, cy - 38);
    ctx.lineTo(cx - 30, cy - 20);
    ctx.lineTo(cx, cy - 11);
    ctx.lineTo(cx + 30, cy - 20);
    ctx.lineTo(cx + 42, cy - 38);
    ctx.closePath();
    ctx.fill();

    // Central Crown Crest
    ctx.beginPath();
    ctx.moveTo(cx, cy - 39);
    ctx.lineTo(cx - 5.5, cy - 17);
    ctx.lineTo(cx + 5.5, cy - 17);
    ctx.closePath();
    ctx.fill();

    // Angular Mecha Helmet & Faceplate
    ctx.fillStyle = '#d4d4d4';
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 18);
    ctx.lineTo(cx + 24, cy - 18);
    ctx.lineTo(cx + 20, cy + 16);
    ctx.lineTo(cx, cy + 28);
    ctx.lineTo(cx - 20, cy + 16);
    ctx.closePath();
    ctx.fill();

    // Dark Visor Slit
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 4);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx + 20, cy - 4);
    ctx.lineTo(cx + 16, cy + 7);
    ctx.lineTo(cx, cy + 11);
    ctx.lineTo(cx - 16, cy + 7);
    ctx.closePath();
    ctx.fill();

    // Glowing Scanning Optic Core (sweeps side-to-side like a mono-eye / EVA visor)
    const scanX = cx + Math.sin(t * 2.6) * 10 + pointerX * 4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(scanX, cy + 3, 5.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tactical HUD Target Reticle Brackets
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    const rx = 56;
    const ry = 36;
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy - ry + 10);
    ctx.lineTo(cx - rx, cy - ry);
    ctx.lineTo(cx - rx + 12, cy - ry);
    ctx.moveTo(cx + rx - 12, cy + ry);
    ctx.lineTo(cx + rx, cy + ry);
    ctx.lineTo(cx + rx, cy + ry - 10);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders the offscreen anime scene onto the visible monochrome Canvas in one of 3 ASCII art styles
 * (`braille`, `ascii`, `halftone`) AND returns the pure-text snapshot on demand for copying/export!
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
  customImage: HTMLImageElement | null
): void {
  const isLight = theme === 'paper';
  const bg = isLight ? '#f5f5f5' : '#070707';
  const fg = isLight ? '#0a0a0a' : '#f5f5f5';
  const fgSoft = isLight ? '#525252' : '#8c8c8c';

  displayCtx.fillStyle = bg;
  displayCtx.fillRect(0, 0, displayW, displayH);

  // Subtle manga screentone corner accents
  displayCtx.fillStyle = isLight ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.035)';
  for (let y = 8; y < displayH - 28; y += 12) {
    for (let x = 8; x < displayW - 8; x += 12) {
      displayCtx.fillRect(x, y, 1, 1);
    }
  }

  // Compute crisp character grid inside safe padding (above bottom control pills)
  const padX = 12;
  const padTop = 30;
  const padBottom = 38;
  const availW = Math.max(120, displayW - padX * 2);
  const availH = Math.max(80, displayH - padTop - padBottom);

  const fontSize = style === 'braille' ? 11.5 : 9.5;
  const charW = style === 'braille' ? 6.8 : 5.8;
  const lineH = style === 'braille' ? 12.2 : 10.2;

  const cols = Math.max(24, Math.min(84, Math.floor(availW / charW)));
  const rows = Math.max(10, Math.min(24, Math.floor(availH / lineH)));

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
  const luma = new Uint8Array(srcW * srcH);
  for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
    luma[p] = Math.round(imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114);
  }

  const startX = Math.floor((displayW - cols * charW) / 2);
  const startY = padTop + Math.floor((availH - rows * lineH) / 2);

  if (style === 'halftone') {
    // Crisp Japanese Manga Halftone Screentone circles!
    const stepX = availW / cols;
    const stepY = availH / rows;
    const maxR = Math.min(stepX, stepY) * 0.48;
    displayCtx.fillStyle = fg;
    for (let r = 0; r < rows; r++) {
      const sy = Math.min(srcH - 1, Math.floor((r + 0.5) * 4));
      for (let c = 0; c < cols; c++) {
        const sx = Math.min(srcW - 1, Math.floor((c + 0.5) * 2));
        const v = luma[sy * srcW + sx] / 255;
        if (v < 0.08) continue;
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
    displayCtx.fillStyle = fg;

    for (let r = 0; r < lines.length; r++) {
      displayCtx.fillText(lines[r], startX, startY + r * lineH);
    }
  }

  // Editorial manga micro-caption & registration marks at top-left
  const sceneMeta = ANIME_SCENE_LIST.find((s) => s.id === scene);
  const tagText = sceneMeta ? `${sceneMeta.jp} // ${sceneMeta.label}` : 'CUSTOM // 二次元画廊';
  displayCtx.font = '10px "JetBrains Mono", ui-monospace, monospace';
  displayCtx.textBaseline = 'top';
  displayCtx.fillStyle = fgSoft;
  displayCtx.fillText(`「 ${tagText} 」`, 12, 10);
}

/**
 * Exports the current anime scene (or custom uploaded anime artwork) as copy-ready pure text
 * Unicode Braille or ASCII art for pasting directly into Obsidian Markdown notes!
 */
export function exportAnimeSceneAsText(
  scene: AnimeSceneId,
  style: AsciiShaderStyle,
  customImage: HTMLImageElement | null,
  cols = 56,
  rows = 22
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
  const luma = new Uint8Array(srcW * srcH);
  for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
    luma[p] = Math.round(imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114);
  }

  const lines =
    style === 'ascii'
      ? luminanceToAsciiLines(luma, srcW, srcH, cols, rows)
      : luminanceToBrailleLines(luma, srcW, srcH, cols, rows, true);

  return lines.join('\n');
}
