/**
 * Unified Generative ASCII & TUI Rendering Primitives
 * Inspired by WebTUI, Sacred Computer (SRCL), btop, and tty-clock.
 * Pure monochrome Unicode glyphs — zero color dependencies.
 */

// Crisp 3-line half-block architectural numerals for the live Hero Clock
const BIG_DIGITS: Record<string, [string, string, string]> = {
  '0': ['█▀█', '█ █', '▀▀▀'],
  '1': ['▀█ ', ' █ ', '▀▀▀'],
  '2': ['▀▀█', '█▀▀', '▀▀▀'],
  '3': ['▀▀█', ' ▀█', '▀▀▀'],
  '4': ['█ █', '▀▀█', '  ▀'],
  '5': ['█▀▀', '▀▀█', '▀▀▀'],
  '6': ['█▀▀', '█▀█', '▀▀▀'],
  '7': ['▀▀█', '  █', '  ▀'],
  '8': ['█▀█', '█▀█', '▀▀▀'],
  '9': ['█▀█', '▀▀█', '▀▀▀'],
  ':': [' ▄ ', ' ▀ ', '   '],
  ' ': ['   ', '   ', '   '],
};

export function renderBigClockLines(timeStr: string): [string, string, string] {
  const row0: string[] = [];
  const row1: string[] = [];
  const row2: string[] = [];

  for (const ch of timeStr) {
    const glyph = BIG_DIGITS[ch] || BIG_DIGITS[' '];
    row0.push(glyph[0]);
    row1.push(glyph[1]);
    row2.push(glyph[2]);
  }

  return [row0.join(' '), row1.join(' '), row2.join(' ')];
}

export function renderAsciiBar(
  ratio: number,
  width = 16,
  style: 'block' | 'shade' | 'thin' = 'block'
): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const filled = Math.round(clamped * width);
  const empty = Math.max(0, width - filled);
  if (style === 'shade') {
    return `${'▓'.repeat(filled)}${'░'.repeat(empty)}`;
  }
  if (style === 'thin') {
    return `${'━'.repeat(filled)}${'─'.repeat(empty)}`;
  }
  return `${'█'.repeat(filled)}${'░'.repeat(empty)}`;
}

const SPARK_BARS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
const BRAILLE_STEPS = ['⠀', '⠄', '⠆', '⠇', '⠏', '⠟', '⠿', '⣿'];

export function renderSparkline(values: number[], mode: 'bar' | 'braille' = 'bar'): string {
  if (values.length === 0) return mode === 'braille' ? '⠀⠀⠀⠀⠀⠀' : '▁▁▁▁▁▁▁';
  const max = Math.max(1, ...values);
  const glyphs = mode === 'braille' ? BRAILLE_STEPS : SPARK_BARS;
  return values
    .map((v) => {
      if (v <= 0) return glyphs[0];
      const idx = Math.min(glyphs.length - 1, Math.max(1, Math.round((v / max) * (glyphs.length - 1))));
      return glyphs[idx];
    })
    .join('');
}

export const HEAT_GLYPHS: readonly ['·', '░', '▒', '▓', '█'] = ['·', '░', '▒', '▓', '█'];

export function computeHabitStreak(dates: string[], referenceDate: Date = new Date()): number {
  if (dates.length === 0) return 0;
  const set = new Set(dates);
  const toIso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const cursor = new Date(referenceDate);
  // If today isn't checked yet, still count streak ending yesterday
  if (!set.has(toIso(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (set.has(toIso(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getLastNDates(n: number, referenceDate: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    out.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  }
  return out;
}

// Curated clean monochrome ASCII art illustrations for empty states
export const ASCII_EMPTY_ART = {
  notes: [
    '       ✦   /\\_/\\   ✧',
    '  ┌───────( ˘ω˘ )──────┐',
    '  │  NOTES             │',
    '  │  ▒▒  ░░░░░░░░░░ ✎  │',
    '  └────────────────────┘',
  ].join('\n'),
  shelf: [
    '  ┌──────────────────────┐',
    '  │ ◉   SHELF ARCHIVE  ◉ │',
    '  │ [ ░░░ ]══════[ ▓▓▓ ] │',
    '  │  ✦  BOOK / FILM / GM │',
    '  └──────────────────────┘',
  ].join('\n'),
  reading: [
    '      ☾     ╭─╮   (( ◈ ))',
    '     ✧     ╭╯ ╰╮    │',
    '  ┌────────┴───┴────┴────┐',
    '  │  RSS / WEB CLIPPER   │',
    '  └──────────────────────┘',
  ].join('\n'),
  review: [
    '      ✦  ┌───────────────┐',
    '       ┌─┴─────────────┐ │',
    '       │ ◈ Q :: A      ├─┘',
    '       │   FSRS-4.5    │',
    '       └───────────────┘',
  ].join('\n'),
  habits: [
    '  ┌──────────────────────┐',
    '  │  DAILY HABITS        │',
    '  │ [×] [×] [·] [×]  ▲   │',
    '  │ ▁ ▃ ▅ ▇ █ ▆ ▄  ✦     │',
    '  └──────────────────────┘',
  ].join('\n'),
  vaultFiles: [
    '  ┌─ VAULT/ ─────────────┐',
    '  │ ├─ ◈ 日记卷.md       │',
    '  │ └─ ◇ 笔记.md         │',
    '  └──────────────────────┘',
  ].join('\n'),
  todos: [
    '  ┌─ TASKS ──────────────┐',
    '  │ [ ] ───────────────  │',
    '  │ [×] ─────────  DONE  │',
    '  └──────────────────────┘',
  ].join('\n'),
} as const;
