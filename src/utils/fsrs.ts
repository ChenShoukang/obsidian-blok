/**
 * Lightweight FSRS-4.5 Spaced Repetition Scheduler (inspired by open-spaced-repetition / bz-review)
 * Rating: 1 = 重来 (Again), 2 = 困难 (Hard), 3 = 良好 (Good), 4 = 容易 (Easy)
 */

import { ReviewCard } from '../types';

export type FsrsRating = 1 | 2 | 3 | 4;

// Standard FSRS-4.5 default weights (compact subset for stability & difficulty updates)
const INIT_S: Record<FsrsRating, number> = {
  1: 0.4,
  2: 1.2,
  3: 3.2,
  4: 7.5,
};

const INIT_D: Record<FsrsRating, number> = {
  1: 7.2,
  2: 6.1,
  3: 4.9,
  4: 3.2,
};

export interface FsrsSchedulePreview {
  rating: FsrsRating;
  label: string;
  intervalDays: number;
  intervalLabel: string;
  nextStability: number;
  nextDifficulty: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function formatInterval(days: number): string {
  if (days < 1 / 24) return `${Math.max(5, Math.round(days * 24 * 60))} 分钟`;
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} 小时`;
  if (days < 30) return `${Math.round(days)} 天`;
  if (days < 365) return `${(days / 30).toFixed(1)} 月`;
  return `${(days / 365).toFixed(1)} 年`;
}

export function computeRetrievability(card: ReviewCard, now: Date = new Date()): number {
  if (!card.lastReview || card.stability <= 0) return 0.9;
  const elapsedDays = Math.max(
    0,
    (now.getTime() - new Date(card.lastReview).getTime()) / (1000 * 60 * 60 * 24)
  );
  // Power forgetting curve: R(t, S) = (1 + t / (9 * S))^-1
  return 1 / (1 + elapsedDays / (9 * Math.max(0.1, card.stability)));
}

export function previewFsrsSchedules(
  card: ReviewCard,
  now: Date = new Date()
): FsrsSchedulePreview[] {
  const labels: Record<FsrsRating, string> = {
    1: '重来',
    2: '困难',
    3: '良好',
    4: '容易',
  };

  const ratings: FsrsRating[] = [1, 2, 3, 4];
  const r = computeRetrievability(card, now);

  return ratings.map((rating) => {
    let nextS: number;
    let nextD: number;

    if (card.reps === 0) {
      nextS = INIT_S[rating];
      nextD = INIT_D[rating];
    } else {
      nextD = clamp(card.difficulty - 0.65 * (rating - 3), 1, 10);
      if (rating === 1) {
        // Lapse: stability drops
        nextS = Math.max(0.25, card.stability * 0.25);
      } else {
        const hardPenalty = rating === 2 ? 0.62 : 1;
        const easyBonus = rating === 4 ? 1.45 : 1;
        const growthFactor =
          1 +
          Math.exp(0.95) *
            (11 - nextD) *
            Math.pow(Math.max(0.1, card.stability), -0.18) *
            (Math.exp(0.85 * (1 - r)) - 1 + 0.35) *
            hardPenalty *
            easyBonus;
        nextS = clamp(card.stability * growthFactor, 0.5, 3650);
      }
    }

    const intervalDays = rating === 1 ? 10 / (24 * 60) : Math.max(1, nextS);

    return {
      rating,
      label: labels[rating],
      intervalDays,
      intervalLabel: formatInterval(intervalDays),
      nextStability: Number(nextS.toFixed(2)),
      nextDifficulty: Number(nextD.toFixed(2)),
    };
  });
}

export function applyFsrsRating(
  card: ReviewCard,
  rating: FsrsRating,
  now: Date = new Date()
): ReviewCard {
  const previews = previewFsrsSchedules(card, now);
  const chosen = previews.find((p) => p.rating === rating) || previews[2];
  const nextDue = new Date(now.getTime() + chosen.intervalDays * 24 * 60 * 60 * 1000);

  return {
    ...card,
    stability: chosen.nextStability,
    difficulty: chosen.nextDifficulty,
    reps: card.reps + 1,
    lapses: rating === 1 ? card.lapses + 1 : card.lapses,
    lastReview: now.toISOString(),
    due: nextDue.toISOString(),
  };
}

export function isCardDue(card: ReviewCard, now: Date = new Date()): boolean {
  return new Date(card.due).getTime() <= now.getTime();
}
