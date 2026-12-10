import {
  SEED_CLIPS,
  SEED_FEEDS,
  SEED_MEMOS,
  SEED_REVIEW_CARDS,
  SEED_SHELF,
  SEED_TODOS,
} from '../data/seedData';
import {
  AnimeColorTone,
  AnimeSceneId,
  AsciiShaderStyle,
  ByokConfig,
  ClipItem,
  CompanionMode,
  FocusSession,
  HabitItem,
  HomeBlockConfig,
  MemoItem,
  OracleMessage,
  PetSpecies,
  PosterRenderMode,
  ReviewCard,
  RssFeed,
  ShelfItem,
  ThemeId,
  TodoItem,
  TreeSpecies,
  VaultFileSummary,
  VaultSearchHit,
  VaultTaskItem,
} from '../types';
import { EncryptedVaultBlob } from '../utils/cryptoVault';

export const DEFAULT_HOME_BLOCKS: HomeBlockConfig[] = [
  { id: 'clock', span: 12, visible: true },
  { id: 'stats', span: 12, visible: true },
  { id: 'vault-files', span: 6, visible: true },
  { id: 'todos', span: 6, visible: true },
  { id: 'habits', span: 6, visible: true },
  { id: 'recent-memos', span: 6, visible: true },
  { id: 'heatmap', span: 12, visible: true },
  { id: 'companion', span: 6, visible: false },
  { id: 'recent-shelf', span: 6, visible: false },
  { id: 'oracle', span: 12, visible: true },
];

export const INITIAL_ORACLE_MESSAGES: OracleMessage[] = [
  {
    id: 'init-1',
    role: 'assistant',
    timestamp: '就绪',
    content: '◈ 助手已就绪，可直接提问或配置模型接口。',
    citations: [],
  },
];

export interface PersistedState {
  layoutVersion?: number;
  theme: ThemeId;
  crt: boolean;
  screentone: boolean;
  pinOracleToHome: boolean;
  homeBlocks: HomeBlockConfig[];
  companionMode: CompanionMode;
  animeScene: AnimeSceneId;
  asciiShader: AsciiShaderStyle;
  animeTone: AnimeColorTone;
  customAnimeArt: string;
  petSpecies: PetSpecies;
  treeSpecies: TreeSpecies;
  floatingPet: boolean;
  posterMode: PosterRenderMode;
  growthPoints: number;
  todos: TodoItem[];
  habits: HabitItem[];
  focusLogs: FocusSession[];
  pinnedNotes: string[];
  memos: MemoItem[];
  shelf: ShelfItem[];
  clips: ClipItem[];
  feeds: RssFeed[];
  reviewCards: ReviewCard[];
  encryptedVault: EncryptedVaultBlob | null;
  vaultCount: number;
  byokConfig: ByokConfig;
  oracleMessages: OracleMessage[];
  baseFolder: string;
}

export const DEFAULT_PERSISTED_STATE: PersistedState = {
  layoutVersion: 5,
  theme: 'void',
  crt: false,
  screentone: true,
  pinOracleToHome: true,
  homeBlocks: DEFAULT_HOME_BLOCKS,
  companionMode: 'anime',
  animeScene: 'girl',
  asciiShader: 'braille',
  animeTone: 'prism',
  customAnimeArt: '',
  petSpecies: 'cat',
  treeSpecies: 'sakura',
  floatingPet: false,
  posterMode: 'ascii',
  growthPoints: 0,
  todos: SEED_TODOS,
  habits: [],
  focusLogs: [],
  pinnedNotes: [],
  memos: SEED_MEMOS,
  shelf: SEED_SHELF,
  clips: SEED_CLIPS,
  feeds: SEED_FEEDS,
  reviewCards: SEED_REVIEW_CARDS,
  encryptedVault: null,
  vaultCount: 0,
  byokConfig: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
  oracleMessages: INITIAL_ORACLE_MESSAGES,
  baseFolder: 'Blok',
};

export interface StorageAdapter {
  mode: 'obsidian' | 'browser';
  vaultName: string;
  loadState: () => Promise<PersistedState>;
  saveState: (state: PersistedState) => Promise<void>;
  fetchText?: (url: string) => Promise<string>;
  fetchImageAsDataUrl?: (url: string) => Promise<string | undefined>;
  syncMonthlyVolumeMd?: (volume: string, items: MemoItem[], baseFolder: string) => Promise<void>;
  readMonthlyVolumeMd?: (volume: string, baseFolder: string) => Promise<MemoItem[]>;
  syncShelfIndexMd?: (shelf: ShelfItem[], baseFolder: string) => Promise<void>;
  syncClipsMd?: (clips: ClipItem[], baseFolder: string) => Promise<void>;
  syncReviewCardsMd?: (cards: ReviewCard[], baseFolder: string) => Promise<void>;
  syncEncryptedVaultFile?: (blob: EncryptedVaultBlob, baseFolder: string) => Promise<void>;
  // Deep Obsidian Vault bridge (v2.0)
  listVaultFiles?: () => Promise<{ totalNotes: number; recentFiles: VaultFileSummary[] }>;
  openVaultFile?: (path: string) => Promise<void>;
  createAndOpenVaultNote?: (folder: string, title: string, content: string) => Promise<string>;
  scanVaultTasks?: (limit?: number) => Promise<VaultTaskItem[]>;
  toggleVaultTask?: (filePath: string, line: number) => Promise<boolean>;
  scanVaultFlashcards?: () => Promise<
    Array<{ front: string; back: string; deck: string; sourcePath: string }>
  >;
  searchVaultNotes?: (query: string, limit?: number) => Promise<VaultSearchHit[]>;
  saveClipMarkdownNote?: (clip: ClipItem, baseFolder: string) => Promise<string>;
  saveShelfMarkdownNote?: (item: ShelfItem, baseFolder: string) => Promise<string>;
}

export function buildMonthlyVolumeMarkdown(volume: string, items: MemoItem[]): string {
  const [y, m] = volume.split('-');
  const title = `${y} 年 ${Number(m)} 月卷`;
  const lines = [
    '---',
    `title: "${title}"`,
    `type: blok-volume`,
    `volume: "${volume}"`,
    `entries: ${items.length}`,
    `updated: ${new Date().toISOString().slice(0, 10)}`,
    '---',
    '',
    `# ${title}`,
    '',
    ...items.flatMap((entry) => [
      `## ${entry.createdAt.slice(0, 16).replace('T', ' ')} [${entry.mood}]`,
      entry.content,
      entry.tags.length > 0 ? entry.tags.map((t) => `#${t}`).join(' ') : '',
      '',
      '---',
      '',
    ]),
  ];
  return lines.join('\n');
}

/**
 * Parses a Blok monthly volume Markdown file back into structured MemoItem entries
 * for safe two-way sync with manual Obsidian edits.
 */
export function parseMonthlyVolumeMarkdown(markdown: string, volume: string): MemoItem[] {
  const withoutFrontmatter = markdown.replace(/^---[\s\S]*?---\s*/, '');
  const sections = withoutFrontmatter.split(/\n---\s*\n/);
  const items: MemoItem[] = [];

  sections.forEach((rawBlock, idx) => {
    const headerMatch = rawBlock.match(/##\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s+\[([^\]]+)\]/);
    if (!headerMatch) return;

    const timestampRaw = headerMatch[1].replace(' ', 'T') + ':00';
    const rawMood = headerMatch[2].trim();
    const mood: MemoItem['mood'] =
      rawMood === '☀' || rawMood === '☁' || rawMood === '✦' || rawMood === '☾'
        ? rawMood
        : '☀';

    const bodyStart = (headerMatch.index ?? 0) + headerMatch[0].length;
    const bodyLines = rawBlock
      .slice(bodyStart)
      .trim()
      .split('\n')
      .map((l) => l.trimEnd());

    let tags: string[] = [];
    const lastLine = bodyLines[bodyLines.length - 1] || '';
    if (/^(#[\u4e00-\u9fa5A-Za-z0-9_-]+\s*)+$/.test(lastLine.trim())) {
      tags = Array.from(lastLine.matchAll(/#([\u4e00-\u9fa5A-Za-z0-9_-]+)/g)).map((m) => m[1]);
      bodyLines.pop();
    }

    const content = bodyLines.join('\n').trim();
    if (!content) return;

    if (tags.length === 0) {
      tags = Array.from(content.matchAll(/#([\u4e00-\u9fa5A-Za-z0-9_-]+)/g)).map((m) => m[1]);
    }

    items.push({
      id: `md-${volume}-${idx}-${timestampRaw}`,
      content,
      tags: tags.length > 0 ? Array.from(new Set(tags)) : ['日常'],
      mood,
      createdAt: timestampRaw,
      volume,
    });
  });

  return items;
}

export function buildShelfIndexMarkdown(shelf: ShelfItem[]): string {
  const catCn: Record<ShelfItem['category'], string> = {
    book: '读书',
    cinema: '观影',
    game: '游戏',
  };
  const lines = [
    '---',
    'title: "书影音游归档"',
    'type: blok-shelf',
    `count: ${shelf.length}`,
    `updated: ${new Date().toISOString().slice(0, 10)}`,
    '---',
    '',
    '# 书影音游归档',
    '',
    '| 分类 | 作品 | 创作者 | 评分 | 进度 | 短评 |',
    '| :--- | :--- | :--- | :---: | :--- | :--- |',
    ...shelf.map(
      (s) =>
        `| ${catCn[s.category]} | ${s.title} | ${s.subtitle} | ${'★'.repeat(s.rating)} | ${s.progressLabel} | ${s.review.replace(/\|/g, '｜')} |`
    ),
    '',
  ];
  return lines.join('\n');
}

export function buildClipsMarkdown(clips: ClipItem[]): string {
  const lines = [
    '---',
    'title: "阅读与订阅归档"',
    'type: blok-clips',
    `count: ${clips.length}`,
    `updated: ${new Date().toISOString().slice(0, 10)}`,
    '---',
    '',
    '# 阅读与订阅归档',
    '',
    ...clips.flatMap((c) => [
      `## [${c.read ? 'x' : ' '}] ${c.title}`,
      `- 来源：${c.source} · ${c.savedAt}`,
      c.url ? `- 链接：${c.url}` : '',
      `> ${c.excerpt}`,
      c.tags.length ? c.tags.map((t) => `#${t}`).join(' ') : '',
      '',
    ]),
  ];
  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
}

export function buildReviewCardsMarkdown(cards: ReviewCard[]): string {
  const lines = [
    '---',
    'title: "FSRS 复习卡片库"',
    'type: blok-review',
    `count: ${cards.length}`,
    `updated: ${new Date().toISOString().slice(0, 10)}`,
    '---',
    '',
    '# FSRS 复习卡片库',
    '',
    ...cards.flatMap((c) => [
      `## [${c.deck}] ${c.front}`,
      `${c.back}`,
      `- 下次复习：${c.due.slice(0, 10)} · 稳定度 ${c.stability}d · 难度 ${c.difficulty}`,
      '',
      '---',
      '',
    ]),
  ];
  return lines.join('\n');
}

export function mergeWithDefaults(parsed: Partial<PersistedState> | null): PersistedState {
  if (!parsed) return { ...DEFAULT_PERSISTED_STATE };

  // Reconcile homeBlocks; auto-upgrade pre-v3 split clock+companion into unified Panoramic Masthead
  const isLegacyLayout = !parsed.layoutVersion || parsed.layoutVersion < 3;
  const isPreV5 = !parsed.layoutVersion || parsed.layoutVersion < 5;
  const savedBlocks =
    !isLegacyLayout && Array.isArray(parsed.homeBlocks)
      ? parsed.homeBlocks
      : DEFAULT_HOME_BLOCKS;
  const knownIds = new Set(savedBlocks.map((b) => b.id));
  const reconciledBlocks = [
    ...savedBlocks,
    ...DEFAULT_HOME_BLOCKS.filter((def) => !knownIds.has(def.id)),
  ];

  return {
    ...DEFAULT_PERSISTED_STATE,
    ...parsed,
    layoutVersion: 5,
    theme: parsed.theme === 'paper' ? 'paper' : 'void',
    companionMode: isLegacyLayout ? 'anime' : parsed.companionMode || 'anime',
    animeScene: isPreV5 ? 'girl' : parsed.animeScene || 'girl',
    asciiShader:
      isPreV5 || !parsed.asciiShader || (parsed.asciiShader as string) === 'ink'
        ? 'braille'
        : parsed.asciiShader,
    animeTone:
      isPreV5 || !parsed.animeTone || (parsed.animeTone as string) === 'violet'
        ? 'prism'
        : parsed.animeTone,
    homeBlocks: reconciledBlocks,
    habits: Array.isArray(parsed.habits) ? parsed.habits : [],
    focusLogs: Array.isArray(parsed.focusLogs) ? parsed.focusLogs : [],
    pinnedNotes: Array.isArray(parsed.pinnedNotes) ? parsed.pinnedNotes : [],
    byokConfig: {
      ...DEFAULT_PERSISTED_STATE.byokConfig,
      ...(parsed.byokConfig || {}),
    },
    oracleMessages:
      Array.isArray(parsed.oracleMessages) && parsed.oracleMessages.length > 0
        ? parsed.oracleMessages
        : INITIAL_ORACLE_MESSAGES,
  };
}

const STORAGE_KEY = 'blok-state-v7';

export function createBrowserStorageAdapter(): StorageAdapter {
  return {
    mode: 'browser',
    vaultName: '本地库',
    async loadState(): Promise<PersistedState> {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...DEFAULT_PERSISTED_STATE };
        return mergeWithDefaults(JSON.parse(raw) as Partial<PersistedState>);
      } catch {
        return { ...DEFAULT_PERSISTED_STATE };
      }
    },
    async saveState(state: PersistedState): Promise<void> {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore browser quota limit
      }
    },
  };
}
