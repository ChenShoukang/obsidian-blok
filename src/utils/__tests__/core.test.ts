import { describe, expect, it } from 'vitest';
import {
  buildMonthlyVolumeMarkdown,
  mergeWithDefaults,
  parseMonthlyVolumeMarkdown,
} from '../../storage/vaultAdapter';
import { MemoItem, ReviewCard } from '../../types';
import { decryptVaultData, encryptVaultData } from '../cryptoVault';
import { buildRealHeatmap, getIsoWeekAndYearProgress } from '../dateMetrics';
import { applyFsrsRating, computeRetrievability, previewFsrsSchedules } from '../fsrs';

describe('FSRS Spaced Repetition Engine', () => {
  const freshCard: ReviewCard = {
    id: 'test-1',
    deck: '测试',
    front: 'Q',
    back: 'A',
    stability: 0,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    due: '2026-12-09T00:00:00Z',
  };

  it('produces monotonically increasing intervals from Again -> Easy', () => {
    const previews = previewFsrsSchedules(freshCard, new Date('2026-12-09T10:00:00Z'));
    expect(previews).toHaveLength(4);
    expect(previews[0].intervalDays).toBeLessThan(previews[1].intervalDays);
    expect(previews[1].intervalDays).toBeLessThan(previews[2].intervalDays);
    expect(previews[2].intervalDays).toBeLessThan(previews[3].intervalDays);
  });

  it('increases stability on Good and records lapse on Again', () => {
    const now = new Date('2026-12-09T10:00:00Z');
    const afterGood = applyFsrsRating(freshCard, 3, now);
    expect(afterGood.reps).toBe(1);
    expect(afterGood.stability).toBeGreaterThan(2);

    const afterLapse = applyFsrsRating(afterGood, 1, new Date('2026-12-12T10:00:00Z'));
    expect(afterLapse.lapses).toBe(1);
    expect(afterLapse.stability).toBeLessThan(afterGood.stability);
  });

  it('decays retrievability smoothly over time', () => {
    const card: ReviewCard = {
      ...freshCard,
      stability: 5,
      lastReview: '2026-12-01T00:00:00Z',
    };
    const rDay1 = computeRetrievability(card, new Date('2026-12-02T00:00:00Z'));
    const rDay20 = computeRetrievability(card, new Date('2026-12-21T00:00:00Z'));
    expect(rDay1).toBeGreaterThan(rDay20);
    expect(rDay1).toBeLessThanOrEqual(1);
    expect(rDay20).toBeGreaterThan(0);
  });
});

describe('WebCrypto AES-256-GCM Vault', () => {
  it('encrypts and decrypts payloads accurately and rejects wrong passphrases', async () => {
    const secretPayload = JSON.stringify([{ title: 'GitHub', secret: 'top-secret-999' }]);
    const blob = await encryptVaultData(secretPayload, 'StrongPass!123');
    expect(blob.alg).toBe('AES-256-GCM');
    expect(blob.ciphertext).not.toContain('top-secret-999');

    const restored = await decryptVaultData(blob, 'StrongPass!123');
    expect(restored).toBe(secretPayload);

    await expect(decryptVaultData(blob, 'WrongPass!')).rejects.toThrow();
  });
});

describe('Monthly Volume Markdown Two-Way Sync', () => {
  it('round-trips MemoItem entries cleanly through Markdown', () => {
    const sample: MemoItem[] = [
      {
        id: 'm1',
        content: '第一条笔记测试内容',
        tags: ['设计', '生活'],
        mood: '✦',
        createdAt: '2026-12-09T14:30:00+08:00',
        volume: '2026-12',
      },
      {
        id: 'm2',
        content: '第二条安静的夜晚随笔',
        tags: ['夜思'],
        mood: '☾',
        createdAt: '2026-12-08T22:15:00+08:00',
        volume: '2026-12',
      },
    ];

    const md = buildMonthlyVolumeMarkdown('2026-12', sample);
    const parsed = parseMonthlyVolumeMarkdown(md, '2026-12');
    expect(parsed).toHaveLength(2);
    expect(parsed[0].content).toBe('第一条笔记测试内容');
    expect(parsed[0].mood).toBe('✦');
    expect(parsed[0].tags).toEqual(['设计', '生活']);
    expect(parsed[1].content).toBe('第二条安静的夜晚随笔');
  });
});

describe('Real Date Metrics & State Reconciliation', () => {
  it('computes ISO week and aggregates real activity heatmap counts', () => {
    const ref = new Date('2026-12-09T12:00:00');
    const { isoWeek, yearPct } = getIsoWeekAndYearProgress(ref);
    expect(isoWeek).toBe(50);
    expect(yearPct).toBeGreaterThan(90);

    const heat = buildRealHeatmap(
      [
        {
          id: 'm1',
          content: 'a',
          tags: [],
          mood: '☀',
          createdAt: '2026-12-09T10:00:00',
          volume: '2026-12',
        },
        {
          id: 'm2',
          content: 'b',
          tags: [],
          mood: '☀',
          createdAt: '2026-12-09T11:00:00',
          volume: '2026-12',
        },
      ],
      [],
      [],
      ref
    );
    expect(heat).toHaveLength(364);
    const todayCell = heat[heat.length - 1];
    expect(todayCell.date).toBe('2026-12-09');
    expect(todayCell.count).toBe(2);
    expect(todayCell.level).toBe(2);
  });

  it('reconciles legacy persisted state cleanly without dropping new Bento blocks', () => {
    const merged = mergeWithDefaults({
      theme: 'amber',
      homeBlocks: [{ id: 'clock', span: 6, visible: true }],
    });
    expect(merged.theme).toBe('void'); // normalized to pure B&W
    expect(merged.homeBlocks.length).toBeGreaterThanOrEqual(8);
  });
});
