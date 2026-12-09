import {
  SEED_CLIPS,
  SEED_FEEDS,
  SEED_MEMOS,
  SEED_REVIEW_CARDS,
  SEED_SHELF,
  SEED_TODOS,
} from '../data/seedData';
import {
  ByokConfig,
  ClipItem,
  CompanionMode,
  HomeBlockConfig,
  MemoItem,
  PetSpecies,
  PosterRenderMode,
  ReviewCard,
  RssFeed,
  ShelfItem,
  ThemeId,
  TodoItem,
  TreeSpecies,
} from '../types';

export const DEFAULT_HOME_BLOCKS: HomeBlockConfig[] = [
  { id: 'clock', span: 6, visible: true },
  { id: 'companion', span: 6, visible: true },
  { id: 'stats', span: 12, visible: true },
  { id: 'heatmap', span: 12, visible: true },
  { id: 'todos', span: 6, visible: true },
  { id: 'recent-memos', span: 6, visible: true },
  { id: 'recent-shelf', span: 6, visible: false },
  { id: 'oracle', span: 12, visible: true },
];
import { EncryptedVaultBlob } from '../utils/cryptoVault';

export interface PersistedState {
  theme: ThemeId;
  crt: boolean;
  pinOracleToHome: boolean;
  homeBlocks: HomeBlockConfig[];
  companionMode: CompanionMode;
  petSpecies: PetSpecies;
  treeSpecies: TreeSpecies;
  floatingPet: boolean;
  posterMode: PosterRenderMode;
  growthPoints: number;
  todos: TodoItem[];
  memos: MemoItem[];
  shelf: ShelfItem[];
  clips: ClipItem[];
  feeds: RssFeed[];
  reviewCards: ReviewCard[];
  encryptedVault: EncryptedVaultBlob | null;
  vaultCount: number;
  byokConfig: ByokConfig;
  baseFolder: string;
}

export const DEFAULT_PERSISTED_STATE: PersistedState = {
  theme: 'void',
  crt: false,
  pinOracleToHome: true,
  homeBlocks: DEFAULT_HOME_BLOCKS,
  companionMode: 'cat',
  petSpecies: 'cat',
  treeSpecies: 'sakura',
  floatingPet: false,
  posterMode: 'ascii',
  growthPoints: 5,
  todos: SEED_TODOS,
  memos: SEED_MEMOS,
  shelf: SEED_SHELF,
  clips: SEED_CLIPS,
  feeds: SEED_FEEDS,
  reviewCards: SEED_REVIEW_CARDS,
  encryptedVault: null,
  vaultCount: 4,
  byokConfig: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
  baseFolder: 'Blok',
};

export interface StorageAdapter {
  mode: 'obsidian' | 'browser';
  vaultName: string;
  loadState: () => Promise<PersistedState>;
  saveState: (state: PersistedState) => Promise<void>;
  fetchText?: (url: string) => Promise<string>;
  syncMonthlyVolumeMd?: (volume: string, items: MemoItem[], baseFolder: string) => Promise<void>;
  syncShelfIndexMd?: (shelf: ShelfItem[], baseFolder: string) => Promise<void>;
  syncClipsMd?: (clips: ClipItem[], baseFolder: string) => Promise<void>;
  syncReviewCardsMd?: (cards: ReviewCard[], baseFolder: string) => Promise<void>;
  syncEncryptedVaultFile?: (blob: EncryptedVaultBlob, baseFolder: string) => Promise<void>;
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
    'title: "剪藏与订阅归档"',
    'type: blok-clips',
    `count: ${clips.length}`,
    `updated: ${new Date().toISOString().slice(0, 10)}`,
    '---',
    '',
    '# 剪藏与订阅归档',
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

const STORAGE_KEY = 'blok-state-v5';

export function createBrowserStorageAdapter(): StorageAdapter {
  return {
    mode: 'browser',
    vaultName: '本地库',
    async loadState(): Promise<PersistedState> {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...DEFAULT_PERSISTED_STATE };
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_PERSISTED_STATE,
          ...parsed,
          byokConfig: {
            ...DEFAULT_PERSISTED_STATE.byokConfig,
            ...(parsed.byokConfig || {}),
          },
        };
      } catch {
        return { ...DEFAULT_PERSISTED_STATE };
      }
    },
    async saveState(state: PersistedState): Promise<void> {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    },
  };
}
