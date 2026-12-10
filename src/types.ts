export type ThemeId = 'paper' | 'amber' | 'void';

export type ModuleId =
  | 'overview'
  | 'stream'
  | 'shelf'
  | 'clips'
  | 'review'
  | 'vault'
  | 'oracle';

export type CompanionMode = 'anime' | 'cat' | 'bonsai' | 'waves';

export type AnimeSceneId = 'girl' | 'shrine' | 'cyber' | 'mecha' | 'custom';

export type AsciiShaderStyle = 'braille' | 'ascii' | 'halftone';

export type AnimeColorTone = 'prism' | 'moon' | 'sakura' | 'mono';

export type PetSpecies = 'cat' | 'shiba' | 'fox' | 'bot';

export type TreeSpecies = 'pine' | 'sakura' | 'ginkgo';

export type HomeBlockId =
  | 'clock'
  | 'companion'
  | 'stats'
  | 'vault-files'
  | 'todos'
  | 'habits'
  | 'heatmap'
  | 'recent-memos'
  | 'recent-shelf'
  | 'oracle';

export type BentoSpan = 4 | 6 | 8 | 12;

export interface HomeBlockConfig {
  id: HomeBlockId;
  span: BentoSpan;
  visible: boolean;
}

export type PosterRenderMode = 'ascii' | 'dither' | 'raw';

export type MediaCategory = 'book' | 'cinema' | 'game';

export type MediaStatus = 'active' | 'done' | 'wishlist';

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface HabitItem {
  id: string;
  name: string;
  dates: string[]; // YYYY-MM-DD
  createdAt: string;
}

export interface FocusSession {
  id: string;
  label: string;
  minutes: number;
  date: string; // YYYY-MM-DD
  endedAt: string;
}

export interface VaultFileSummary {
  path: string;
  basename: string;
  folder: string;
  mtime: number;
  size: number;
}

export interface VaultTaskItem {
  id: string;
  filePath: string;
  fileName: string;
  line: number;
  text: string;
  done: boolean;
}

export interface VaultSearchHit {
  path: string;
  basename: string;
  snippet: string;
  score: number;
}

export interface MemoItem {
  id: string;
  content: string;
  tags: string[];
  mood: '☀' | '☁' | '✦' | '☾';
  createdAt: string;
  volume: string;
}

export interface ShelfItem {
  id: string;
  title: string;
  subtitle: string;
  category: MediaCategory;
  status: MediaStatus;
  rating: number;
  year: string;
  review: string;
  progressLabel: string;
  hoursPlayed?: number;
  posterSeed: 'dune' | 'threebody' | 'disco' | 'blade' | 'wukong' | 'design';
  customImageUrl?: string;
  notePath?: string;
}

export interface ClipItem {
  id: string;
  title: string;
  url: string;
  source: string;
  excerpt: string;
  fullText?: string;
  notePath?: string;
  tags: string[];
  kind: 'rss' | 'clip';
  read: boolean;
  savedAt: string;
}

export interface RssFeed {
  id: string;
  title: string;
  url: string;
  lastFetched?: string;
}

export interface ReviewCard {
  id: string;
  front: string;
  back: string;
  deck: string;
  sourcePath?: string;
  // FSRS memory state
  stability: number; // days
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  due: string; // ISO date string
  lastReview?: string;
}

export interface VaultEntry {
  id: string;
  title: string;
  category: 'LOGIN' | 'API_KEY' | 'RECOVERY' | 'NOTE';
  username: string;
  secret: string;
  updatedAt: string;
}

export interface OracleMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
  citationPaths?: Record<string, string>;
  timestamp: string;
}

export interface ByokConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}
