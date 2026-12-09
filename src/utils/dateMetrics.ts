import { ClipItem, MemoItem, ReviewCard } from '../types';

export interface HeatmapDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

/**
 * Computes standard ISO-8601 week number (1..53) and current year progress percentage.
 */
export function getIsoWeekAndYearProgress(date: Date = new Date()): {
  isoWeek: number;
  yearPct: number;
} {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const isoWeek = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);

  const startOfYear = new Date(date.getFullYear(), 0, 1).getTime();
  const endOfYear = new Date(date.getFullYear() + 1, 0, 1).getTime();
  const yearPct = Math.min(
    100,
    Math.max(1, Math.round(((date.getTime() - startOfYear) / (endOfYear - startOfYear)) * 100))
  );

  return { isoWeek, yearPct };
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Builds a genuine 52-week (364-day) activity matrix aggregated directly from real user records:
 * Memos, Saved Clips/RSS, and Reviewed Cards.
 */
export function buildRealHeatmap(
  memos: MemoItem[],
  clips: ClipItem[],
  cards: ReviewCard[],
  referenceDate: Date = new Date()
): HeatmapDay[] {
  const counts = new Map<string, number>();

  const bump = (isoPrefix?: string) => {
    if (!isoPrefix || isoPrefix.length < 10) return;
    const key = isoPrefix.slice(0, 10);
    counts.set(key, (counts.get(key) || 0) + 1);
  };

  memos.forEach((m) => bump(m.createdAt));
  clips.forEach((c) => bump(c.savedAt));
  cards.forEach((r) => bump(r.lastReview));

  const days = 364;
  const result: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const key = toLocalIsoDate(d);
    const count = counts.get(key) || 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count === 1 ? 1 : count <= 2 ? 2 : count <= 4 ? 3 : 4;
    result.push({ date: key, count, level });
  }
  return result;
}
