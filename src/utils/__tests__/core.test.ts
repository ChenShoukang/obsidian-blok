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
import { computeHabitStreak, renderAsciiBar, renderBigClockLines, renderSparkline } from '../asciiArt';
import { luminanceToAsciiLines, luminanceToBrailleLines } from '../animeAsciiEngine';
import {
  extractReadableArticleFromHtml,
  extractVaultFlashcardsFromMarkdown,
  parseVaultTasksFromMarkdown,
  scoreVaultNoteRelevance,
  toggleTaskLineInMarkdown,
} from '../webClipper';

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
    expect(merged.homeBlocks.length).toBeGreaterThanOrEqual(10);
    expect(merged.habits).toEqual([]);
    expect(merged.focusLogs).toEqual([]);
  });
});

describe('v2.0 Vault Parsers, Web Clipper & ASCII Primitives', () => {
  it('parses and toggles Markdown tasks while ignoring fenced code blocks', () => {
    const md = [
      '# Today',
      '- [ ] 写完 blok v2.0',
      '```md',
      '- [ ] 代码块里的假任务',
      '```',
      '- [x] 已完成任务',
    ].join('\n');

    const tasks = parseVaultTasksFromMarkdown(md, 'Daily/2026-12-10.md', '2026-12-10');
    expect(tasks).toHaveLength(2);
    expect(tasks[0].text).toBe('写完 blok v2.0');
    expect(tasks[0].done).toBe(false);
    expect(tasks[1].done).toBe(true);

    const toggled = toggleTaskLineInMarkdown(md, tasks[0].line);
    expect(toggled).toContain('- [x] 写完 blok v2.0');
    expect(toggled).toContain('- [ ] 代码块里的假任务');
  });

  it('harvests :: Q&A and ==cloze== flashcards from Vault Markdown', () => {
    const md = [
      '---',
      'title: FSRS 笔记',
      '---',
      '什么是 FSRS :: 自由间隔重复调度算法',
      '端到端加密使用 ==AES-256-GCM== 保证机密性与完整性。',
    ].join('\n');

    const cards = extractVaultFlashcardsFromMarkdown(md, 'Notes/fsrs.md', 'fsrs');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      front: '什么是 FSRS',
      back: '自由间隔重复调度算法',
      sourcePath: 'Notes/fsrs.md',
    });
    expect(cards[1].back).toBe('AES-256-GCM');
    expect(cards[1].front).toContain('【 ____ 】');
  });

  it('extracts clean readable article content from raw HTML', () => {
    const html = `
      <html>
        <head><title>现代 ASCII 设计系统</title><style>.a{color:red}</style></head>
        <body>
          <nav>导航栏忽略内容</nav>
          <article>
            <h1>现代 ASCII 设计系统</h1>
            <p>等宽网格与 Unicode 框线字符能够构建极高辨识度的现代黑白工作台界面。</p>
            <script>alert('ignore me')</script>
          </article>
        </body>
      </html>
    `;
    const res = extractReadableArticleFromHtml(html, 'https://example.com/ascii-ui');
    expect(res.title).toBe('现代 ASCII 设计系统');
    expect(res.source).toBe('example.com');
    expect(res.fullText).toContain('Unicode 框线字符');
    expect(res.fullText).not.toContain('alert');
  });

  it('scores Chinese & English Vault notes accurately and renders ASCII meters/clock/streaks', () => {
    const hit = scoreVaultNoteRelevance(
      '间隔重复 算法',
      'FSRS 间隔重复笔记',
      'FSRS 是一种现代的间隔重复记忆算法，优于 SM-2。'
    );
    expect(hit.score).toBeGreaterThan(6);
    expect(hit.snippet).toContain('间隔重复');

    const clock = renderBigClockLines('12:34');
    expect(clock).toHaveLength(3);
    expect(renderAsciiBar(0.5, 10)).toBe('█████░░░░░');
    expect(renderSparkline([0, 10, 25, 50])).toHaveLength(4);
    expect(
      computeHabitStreak(['2026-12-08', '2026-12-09', '2026-12-10'], new Date('2026-12-10T12:00:00'))
    ).toBe(3);
  });

  it('rasterizes luminance buffers into high-density Unicode Braille and ASCII lines', () => {
    const cols = 4;
    const rows = 2;
    const srcW = cols * 2;
    const srcH = rows * 4;
    const allBright = new Uint8Array(srcW * srcH).fill(255);
    const allDark = new Uint8Array(srcW * srcH).fill(0);

    const brailleBright = luminanceToBrailleLines(allBright, srcW, srcH, cols, rows, false);
    const brailleDark = luminanceToBrailleLines(allDark, srcW, srcH, cols, rows, false);
    expect(brailleBright).toEqual(['⣿⣿⣿⣿', '⣿⣿⣿⣿']);
    expect(brailleDark).toEqual(['⠀⠀⠀⠀', '⠀⠀⠀⠀']);

    const asciiBright = luminanceToAsciiLines(allBright, srcW, srcH, cols, rows);
    expect(asciiBright).toEqual(['████', '████']);
  });
});
