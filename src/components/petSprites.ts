import { PetSpecies, ThemeId } from '../types';

export type PetPose = 'idle' | 'walk1' | 'walk2' | 'drag' | 'happy' | 'sleep';

export interface PetMeta {
  id: PetSpecies;
  name: string;
  sound: string;
}

export const PET_LIST: PetMeta[] = [
  { id: 'cat', name: '小黑猫', sound: '喵~' },
  { id: 'shiba', name: '柴犬', sound: '汪!' },
  { id: 'fox', name: '小狐狸', sound: '嘤~' },
  { id: 'bot', name: '小机甲', sound: '哔哔◈' },
];

export interface PetColorMap {
  body: string;
  secondary: string; // belly / muzzle / tail-tip
  accent: string; // eyes / collar / visor glow
  detail: string; // muted / outline / sleep zzz
}

export function getPetColors(species: PetSpecies, theme: ThemeId): PetColorMap {
  const isLight = theme === 'paper';

  // Pure high-contrast monochrome palette for all 4 pets (Playdate / Sumi-ink aesthetic)
  if (species === 'shiba') {
    return {
      body: isLight ? '#2c2c2c' : '#d6d6d6',
      secondary: isLight ? '#d8d8d8' : '#737373',
      accent: isLight ? '#0a0a0a' : '#ffffff',
      detail: isLight ? '#ffffff' : '#0a0a0a',
    };
  }
  if (species === 'fox') {
    return {
      body: isLight ? '#1f1f1f' : '#e0e0e0',
      secondary: isLight ? '#bdbdbd' : '#858585',
      accent: isLight ? '#0a0a0a' : '#ffffff',
      detail: isLight ? '#f5f5f5' : '#0a0a0a',
    };
  }
  if (species === 'bot') {
    return {
      body: isLight ? '#141414' : '#e5e5e5',
      secondary: isLight ? '#666666' : '#7a7a7a',
      accent: isLight ? '#ffffff' : '#ffffff',
      detail: isLight ? '#0a0a0a' : '#111111',
    };
  }
  // Sleek Cat
  return {
    body: isLight ? '#121212' : '#f0f0f0',
    secondary: isLight ? '#6b6b6b' : '#7d7d7d',
    accent: isLight ? '#ffffff' : '#111111',
    detail: isLight ? '#f5f5f5' : '#0a0a0a',
  };
}

/**
 * Generates an 18x16 pixel matrix for the chosen pet species and pose.
 * Cell codes: 0=empty, 1=body, 2=secondary, 3=accent, 4=detail
 */
export function buildPetMatrix(
  species: PetSpecies,
  pose: PetPose,
  t: number,
  facingLeft: boolean
): number[][] {
  const W = 18;
  const H = 16;
  const m: number[][] = Array.from({ length: H }, () => Array(W).fill(0));

  const set = (x: number, y: number, v: number) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 0 && ix < W && iy >= 0 && iy < H) m[iy][ix] = v;
  };

  const rect = (x0: number, y0: number, x1: number, y1: number, v: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) set(x, y, v);
    }
  };

  const blink = pose === 'idle' && Math.sin(t * 1.7) > 0.93;
  const bob = pose === 'idle' && Math.sin(t * 3.1) > 0.4 ? 1 : 0;

  if (species === 'bot') {
    // Cute retro desktop robot
    const hoverY = pose === 'drag' ? 0 : Math.round(Math.sin(t * 3.4) * 0.8);
    // Antenna
    set(9, 1 + hoverY, 3);
    set(9, 2 + hoverY, 2);
    // Head / Screen chassis
    rect(4, 3 + hoverY, 14, 10 + hoverY, 1);
    rect(5, 4 + hoverY, 13, 9 + hoverY, 4); // dark screen bezel
    // Side ears
    rect(3, 6 + hoverY, 3, 8 + hoverY, 2);
    rect(15, 6 + hoverY, 15, 8 + hoverY, 2);
    // Screen Eyes / Expression
    const ey = 6 + hoverY;
    if (pose === 'drag') {
      // > < surprised eyes
      set(6, ey, 3);
      set(7, ey + 1, 3);
      set(6, ey + 2, 3);
      set(12, ey, 3);
      set(11, ey + 1, 3);
      set(12, ey + 2, 3);
    } else if (pose === 'happy') {
      // ^ ^ glowing eyes
      set(6, ey + 1, 3);
      set(7, ey, 3);
      set(8, ey + 1, 3);
      set(10, ey + 1, 3);
      set(11, ey, 3);
      set(12, ey + 1, 3);
    } else if (pose === 'sleep' || blink) {
      rect(6, ey + 1, 8, ey + 1, 2);
      rect(10, ey + 1, 12, ey + 1, 2);
    } else {
      rect(6, ey, 7, ey + 1, 3);
      rect(11, ey, 12, ey + 1, 3);
    }
    // Compact lower torso + feet
    rect(6, 11 + hoverY, 12, 13 + hoverY, 2);
    if (pose === 'walk1') {
      set(7, 14, 1);
      set(12, 13, 1);
    } else if (pose === 'walk2') {
      set(7, 13, 1);
      set(12, 14, 1);
    } else if (pose === 'drag') {
      set(7, 14, 1);
      set(11, 14, 1);
    } else {
      rect(7, 14, 8, 14, 1);
      rect(10, 14, 11, 14, 1);
    }
  } else if (pose === 'sleep') {
    // Curled up sleeping ball for cat / shiba / fox
    rect(4, 9, 13, 13, 1);
    rect(5, 8, 12, 8, 1);
    // Ears tucked
    set(5, 7, 1);
    set(6, 7, 1);
    set(10, 7, 1);
    // Belly / cheek patch
    rect(6, 11, 10, 13, 2);
    // Closed eyes
    rect(6, 10, 7, 10, 4);
    rect(9, 10, 10, 10, 4);
    // Curled tail
    rect(13, 11, 15, 13, 1);
    if (species === 'fox') rect(14, 11, 15, 12, 2);
  } else {
    // Standing / Walking / Dragged quadruped (cat, shiba, fox)
    const yOff = pose === 'drag' ? -1 : bob;

    // Ears
    if (species === 'fox') {
      // Tall pointy fox ears
      set(5, 1 + yOff, 1);
      rect(5, 2 + yOff, 6, 3 + yOff, 1);
      set(6, 3 + yOff, 2);
      set(11, 1 + yOff, 1);
      rect(10, 2 + yOff, 11, 3 + yOff, 1);
      set(10, 3 + yOff, 2);
    } else if (species === 'shiba') {
      // Triangular shiba ears
      set(5, 2 + yOff, 1);
      rect(5, 3 + yOff, 6, 3 + yOff, 1);
      set(11, 2 + yOff, 1);
      rect(10, 3 + yOff, 11, 3 + yOff, 1);
    } else {
      // Cat ears with accent inner triangle
      set(5, 2 + yOff, 1);
      rect(5, 3 + yOff, 6, 3 + yOff, 1);
      set(6, 3 + yOff, 3);
      set(11, 2 + yOff, 1);
      rect(10, 3 + yOff, 11, 3 + yOff, 1);
      set(10, 3 + yOff, 3);
    }

    // Head (x: 4..12, y: 4..8)
    rect(4, 4 + yOff, 12, 8 + yOff, 1);
    // Soft cheeks/muzzle for shiba & fox
    if (species === 'shiba' || species === 'fox') {
      rect(5, 7 + yOff, 11, 8 + yOff, 2);
      set(8, 7 + yOff, 4); // cute little nose
    }

    // Eyes
    const ey = 6 + yOff;
    if (pose === 'drag') {
      set(6, ey, 3);
      set(10, ey, 3);
      set(8, ey + 1, 3); // surprised open mouth
    } else if (pose === 'happy') {
      set(5, ey, 3);
      set(6, ey - 1, 3);
      set(10, ey - 1, 3);
      set(11, ey, 3);
    } else if (blink) {
      set(6, ey, 2);
      set(10, ey, 2);
    } else {
      const eyeCol = species === 'cat' ? 3 : 4;
      set(6, ey, eyeCol);
      set(10, ey, eyeCol);
    }

    // Body (x: 5..12, y: 9..13)
    rect(5, 9, 12, 12, 1);
    if (species === 'shiba' || species === 'fox') {
      rect(6, 10, 10, 12, 2); // light chest
    } else {
      rect(7, 10, 9, 12, 2); // sleek chest sheen
    }

    // Collar accent
    rect(6, 9, 10, 9, 3);

    // Legs (animated walk / dangling when dragged!)
    if (pose === 'drag') {
      // Dangling paws kicking slightly
      const kick = Math.sin(t * 14) > 0 ? 1 : 0;
      rect(5, 13, 6, 14 + kick, 1);
      rect(10, 13, 11, 14 + (1 - kick), 1);
    } else if (pose === 'walk1') {
      rect(5, 13, 6, 14, 1);
      rect(9, 13, 10, 13, 1);
      rect(11, 13, 12, 14, 1);
    } else if (pose === 'walk2') {
      rect(6, 13, 7, 13, 1);
      rect(8, 13, 9, 14, 1);
      rect(10, 13, 11, 13, 1);
    } else {
      rect(6, 13, 7, 14, 1);
      rect(10, 13, 11, 14, 1);
    }

    // Tail (species-specific!)
    const wag = Math.round(Math.sin(t * (pose === 'happy' ? 10 : 3.2)));
    if (species === 'fox') {
      // Lush bushy fox tail with light tip
      rect(13, 10, 15, 12, 1);
      rect(14, 8 + wag, 16, 10 + wag, 1);
      rect(15, 7 + wag, 16, 8 + wag, 2);
    } else if (species === 'shiba') {
      // Cute curled shiba tail
      rect(13, 9, 14, 11, 1);
      set(14, 8 + Math.min(0, wag), 1);
      set(13, 8, 2);
    } else {
      // Sleek vertical swishing cat tail
      set(13, 11, 1);
      set(14, 10, 1);
      set(14 + (wag > 0 ? 1 : 0), 8, 1);
      set(14 + wag, 6, 1);
    }
  }

  // Flip horizontally if facing left
  if (facingLeft) {
    return m.map((row) => [...row].reverse());
  }
  return m;
}

/**
 * Renders a pet pixel matrix onto a Canvas2D context using crisp Unicode half-blocks (▀ ▄ █)
 */
export function drawPetHalfBlocks(
  ctx: CanvasRenderingContext2D,
  matrix: number[][],
  originX: number,
  originY: number,
  charW: number,
  charH: number,
  colors: PetColorMap
) {
  const H = matrix.length;
  const W = matrix[0].length;
  const colorFor = (v: number) =>
    v === 1 ? colors.body : v === 2 ? colors.secondary : v === 3 ? colors.accent : colors.detail;

  ctx.font = `700 ${Math.round(charH * 0.96)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'top';

  for (let row = 0; row < H; row += 2) {
    for (let col = 0; col < W; col++) {
      const top = matrix[row][col];
      const bot = matrix[row + 1]?.[col] ?? 0;
      if (top === 0 && bot === 0) continue;

      const x = originX + col * charW;
      const y = originY + (row / 2) * charH;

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
}
