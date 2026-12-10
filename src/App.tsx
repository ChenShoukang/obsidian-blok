import { AnimatePresence, domAnimation, LayoutGroup, LazyMotion, m, MotionConfig } from 'motion/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimeGalleryModal } from './components/AnimeGalleryModal';
import { AsciiAmbientBackdrop } from './components/AsciiAmbientBackdrop';
import { AsciiScrambleText } from './components/AsciiScrambleText';
import { AsciiStatusBar } from './components/AsciiStatusBar';
import { FloatingPet } from './components/FloatingPet';
import { SEED_VAULT } from './data/seedData';
import { ClipsModule } from './modules/ClipsModule';
import { OracleModule } from './modules/OracleModule';
import { OverviewModule } from './modules/OverviewModule';
import { ReviewModule } from './modules/ReviewModule';
import { ShelfModule } from './modules/ShelfModule';
import { StreamModule } from './modules/StreamModule';
import { VaultModule } from './modules/VaultModule';
import {
  DEFAULT_HOME_BLOCKS,
  DEFAULT_PERSISTED_STATE,
  INITIAL_ORACLE_MESSAGES,
  PersistedState,
  StorageAdapter,
} from './storage/vaultAdapter';
import {
  AnimeColorTone,
  AnimeSceneId,
  AsciiShaderStyle,
  ByokConfig,
  ClipItem,
  CompanionMode,
  HomeBlockConfig,
  MemoItem,
  ModuleId,
  OracleMessage,
  PetSpecies,
  PosterRenderMode,
  ReviewCard,
  RssFeed,
  ShelfItem,
  ThemeId,
  TreeSpecies,
  VaultFileSummary,
  VaultTaskItem,
} from './types';
import { EncryptedVaultBlob } from './utils/cryptoVault';
import { buildLast7DaysFocusSeries, toLocalIsoDate } from './utils/dateMetrics';
import { isCardDue } from './utils/fsrs';

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

const NAV_ITEMS: { id: ModuleId; idx: string; label: string; en: string }[] = [
  { id: 'overview', idx: '01', label: '主页', en: 'HOME' },
  { id: 'stream', idx: '02', label: '笔记', en: 'NOTES' },
  { id: 'shelf', idx: '03', label: '影音', en: 'SHELF' },
  { id: 'clips', idx: '04', label: '阅读', en: 'READ' },
  { id: 'review', idx: '05', label: '复习', en: 'REVIEW' },
  { id: 'vault', idx: '06', label: '密码本', en: 'VAULT' },
  { id: 'oracle', idx: '07', label: '助手', en: 'AI' },
];

const THEME_TABS: { id: ThemeId; label: string }[] = [
  { id: 'void', label: '黑' },
  { id: 'paper', label: '白' },
];

const SNAPPY_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
  mass: 0.75,
};

const POMODORO_PRESETS = [15, 25, 45];

interface AppProps {
  adapter: StorageAdapter;
  initialModule?: ModuleId;
}

export const App: React.FC<AppProps> = ({ adapter, initialModule = 'overview' }) => {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(DEFAULT_PERSISTED_STATE);
  const [activeModule, setActiveModule] = useState<ModuleId>(initialModule);

  const [pomoDuration, setPomoDuration] = useState<number>(25 * 60);
  const [pomoLeft, setPomoLeft] = useState<number>(25 * 60);
  const [pomoRunning, setPomoRunning] = useState<boolean>(false);
  const [pomoLabel, setPomoLabel] = useState<string>('深度专注');

  // Real Obsidian Vault live state
  const [vaultTotalNotes, setVaultTotalNotes] = useState<number | null>(null);
  const [vaultFiles, setVaultFiles] = useState<VaultFileSummary[]>([]);
  const [vaultTasks, setVaultTasks] = useState<VaultTaskItem[]>([]);

  const [spinnerIdx, setSpinnerIdx] = useState(0);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [cmdInput, setCmdInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const refreshVaultSnapshot = useCallback(async () => {
    if (adapter.listVaultFiles) {
      try {
        const res = await adapter.listVaultFiles();
        setVaultTotalNotes(res.totalNotes);
        setVaultFiles(res.recentFiles);
      } catch {
        // ignore transient read errors
      }
    }
    if (adapter.scanVaultTasks) {
      try {
        const tasks = await adapter.scanVaultTasks(40);
        setVaultTasks(tasks);
      } catch {
        // ignore
      }
    }
  }, [adapter]);

  useEffect(() => {
    void refreshVaultSnapshot();
  }, [refreshVaultSnapshot]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeModule]);

  useEffect(() => {
    let active = true;
    adapter.loadState().then((loaded) => {
      if (active) {
        setState(loaded);
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, [adapter]);

  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void adapter.saveState(state);
    }, 180);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, hydrated, adapter]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSpinnerIdx((i) => (i + 1) % SPINNER_FRAMES.length);
    }, 140);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!pomoRunning) return;
    const timer = window.setInterval(() => {
      setPomoLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          const mins = Math.max(1, Math.round(pomoDuration / 60));
          const now = new Date();
          setState((s) => ({
            ...s,
            growthPoints: s.growthPoints + 3,
            focusLogs: [
              {
                id: `f-${Date.now()}`,
                label: pomoLabel.trim() || '深度专注',
                minutes: mins,
                date: toLocalIsoDate(now),
                endedAt: now.toISOString(),
              },
              ...s.focusLogs,
            ].slice(0, 400),
          }));
          showToast(`✓ 完成 ${mins}m 专注（${pomoLabel.trim() || '深度专注'}）· 小树 +3`);
          return pomoDuration;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomoRunning, pomoDuration, pomoLabel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  const setTheme = (theme: ThemeId) => setState((s) => ({ ...s, theme }));
  const toggleCrt = () => setState((s) => ({ ...s, crt: !s.crt }));
  const toggleScreentone = () => setState((s) => ({ ...s, screentone: !s.screentone }));
  const setAnimeScene = (animeScene: AnimeSceneId) => setState((s) => ({ ...s, animeScene }));
  const setAsciiShader = (asciiShader: AsciiShaderStyle) => setState((s) => ({ ...s, asciiShader }));
  const setAnimeTone = (animeTone: AnimeColorTone) => setState((s) => ({ ...s, animeTone }));
  const setCustomAnimeArt = (customAnimeArt: string) =>
    setState((s) => ({ ...s, customAnimeArt, animeScene: 'custom', companionMode: 'anime' }));

  const handleSaveAnimeArtToVault = async (title: string, asciiText: string) => {
    if (!adapter.createAndOpenVaultNote) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const md = [
      '---',
      `title: "${title}"`,
      'type: blok-ascii-art',
      `created: ${stamp}`,
      '---',
      '',
      `# ${title}`,
      '',
      '```text',
      asciiText,
      '```',
      '',
    ].join('\n');
    await adapter.createAndOpenVaultNote(`${state.baseFolder}/字符艺廊`, `${title}-${stamp}`, md);
    showToast(`✓ 字符画已保存至 ${state.baseFolder}/字符艺廊/`);
    await refreshVaultSnapshot();
  };

  const togglePinOracle = () =>
    setState((s) => {
      const next = !s.pinOracleToHome;
      const nextBlocks = s.homeBlocks.map((b) =>
        b.id === 'oracle' ? { ...b, visible: next } : b
      );
      showToast(next ? '✓ AI 助手已置入主页' : '已移出主页（可在编辑布局或 07 助手随时开启）');
      return { ...s, pinOracleToHome: next, homeBlocks: nextBlocks };
    });

  const updateHomeBlocks = (homeBlocks: HomeBlockConfig[]) =>
    setState((s) => {
      const oracleBlock = homeBlocks.find((b) => b.id === 'oracle');
      return {
        ...s,
        homeBlocks,
        pinOracleToHome: oracleBlock ? oracleBlock.visible : s.pinOracleToHome,
      };
    });

  const resetHomeBlocks = () => {
    setState((s) => ({
      ...s,
      homeBlocks: DEFAULT_HOME_BLOCKS,
      pinOracleToHome: true,
    }));
    showToast('✓ 主页积木布局已重置');
  };

  const setCompanionMode = (companionMode: CompanionMode) =>
    setState((s) => ({ ...s, companionMode }));
  const setPetSpecies = (petSpecies: PetSpecies) =>
    setState((s) => ({ ...s, petSpecies }));
  const setTreeSpecies = (treeSpecies: TreeSpecies) =>
    setState((s) => ({ ...s, treeSpecies }));
  const toggleFloatingPet = () =>
    setState((s) => {
      const next = !s.floatingPet;
      showToast(next ? '✓ 宠物已放出至全局底部（可自由拖动）' : '宠物已收回画布');
      return { ...s, floatingPet: next };
    });
  const resetGrowth = () => setState((s) => ({ ...s, growthPoints: 0 }));
  const setPosterMode = (posterMode: PosterRenderMode) =>
    setState((s) => ({ ...s, posterMode }));
  const setByokConfig = (byokConfig: ByokConfig) =>
    setState((s) => ({ ...s, byokConfig }));

  // Persisted AI Messages
  const setOracleMessages = (
    updater: OracleMessage[] | ((prev: OracleMessage[]) => OracleMessage[])
  ) => {
    setState((s) => {
      const next = typeof updater === 'function' ? updater(s.oracleMessages) : updater;
      return { ...s, oracleMessages: next };
    });
  };

  const clearOracleMessages = () => {
    setState((s) => ({ ...s, oracleMessages: INITIAL_ORACLE_MESSAGES }));
    showToast('✓ 对话已清空');
  };

  // Todos
  const addTodo = (text: string) => {
    setState((s) => ({
      ...s,
      todos: [...s.todos, { id: `t-${Date.now()}`, text, done: false }],
    }));
  };

  const toggleTodo = (id: string) => {
    setState((s) => {
      const target = s.todos.find((t) => t.id === id);
      const becameDone = target && !target.done;
      return {
        ...s,
        todos: s.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
        growthPoints: becameDone ? s.growthPoints + 1 : s.growthPoints,
      };
    });
  };

  const deleteTodo = (id: string) => {
    setState((s) => ({ ...s, todos: s.todos.filter((t) => t.id !== id) }));
  };

  // Daily Habits
  const addHabit = (name: string) => {
    setState((s) => ({
      ...s,
      habits: [
        ...s.habits,
        {
          id: `h-${Date.now()}`,
          name,
          dates: [],
          createdAt: toLocalIsoDate(new Date()),
        },
      ],
    }));
    showToast(`✓ 已添加习惯「${name}」`);
  };

  const toggleHabitDate = (habitId: string, isoDate: string) => {
    setState((s) => {
      let gained = false;
      const nextHabits = s.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.dates.includes(isoDate);
        if (!exists) gained = true;
        return {
          ...h,
          dates: exists ? h.dates.filter((d) => d !== isoDate) : [...h.dates, isoDate],
        };
      });
      return {
        ...s,
        habits: nextHabits,
        growthPoints: gained ? s.growthPoints + 1 : s.growthPoints,
      };
    });
  };

  const deleteHabit = (habitId: string) => {
    setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== habitId) }));
  };

  // Real Obsidian Vault actions
  const togglePinNote = (path: string) => {
    setState((s) => {
      const exists = s.pinnedNotes.includes(path);
      return {
        ...s,
        pinnedNotes: exists
          ? s.pinnedNotes.filter((p) => p !== path)
          : [path, ...s.pinnedNotes],
      };
    });
  };

  const handleOpenVaultFile = async (path: string) => {
    if (!adapter.openVaultFile) return;
    await adapter.openVaultFile(path);
  };

  const handleCreateVaultNote = async (title: string) => {
    if (!adapter.createAndOpenVaultNote) return;
    const today = toLocalIsoDate(new Date());
    const content = `---\ntitle: "${title.replace(/"/g, '\\"')}"\ncreated: ${today}\n---\n\n# ${title}\n\n`;
    await adapter.createAndOpenVaultNote('', title, content);
    showToast(`✓ 已创建并打开《${title}》`);
    await refreshVaultSnapshot();
  };

  const handleToggleVaultTask = async (task: VaultTaskItem) => {
    if (!adapter.toggleVaultTask) return;
    const ok = await adapter.toggleVaultTask(task.filePath, task.line);
    if (ok) {
      setVaultTasks((prev) => prev.filter((t) => t.id !== task.id));
      setState((s) => ({ ...s, growthPoints: s.growthPoints + 1 }));
      showToast(`✓ 已回写 ${task.fileName}.md`);
    }
  };

  const handleOpenVolumeInVault = async (volume: string) => {
    if (!adapter.openVaultFile) return;
    const path = `${state.baseFolder}/日记卷/${volume}.md`;
    await adapter.openVaultFile(path);
  };

  const handleOpenShelfNote = async (item: ShelfItem) => {
    if (!adapter.saveShelfMarkdownNote) return;
    const notePath = await adapter.saveShelfMarkdownNote(item, state.baseFolder);
    if (item.notePath !== notePath) {
      updateShelfItem({ ...item, notePath });
    }
    showToast(`✓ 已打开《${item.title}》笔记`);
    await refreshVaultSnapshot();
  };

  const handleScanVaultFlashcards = async (): Promise<number> => {
    if (!adapter.scanVaultFlashcards) return 0;
    const found = await adapter.scanVaultFlashcards();
    const existingKeys = new Set(state.reviewCards.map((c) => `${c.front}::${c.back}`));
    const fresh = found.filter((c) => !existingKeys.has(`${c.front}::${c.back}`));
    if (fresh.length === 0) {
      showToast('未发现新的库内 :: 或 ==挖空== 卡片');
      return 0;
    }
    const nowIso = new Date().toISOString();
    const newCards: ReviewCard[] = fresh.map((c, idx) => ({
      id: `rv-${Date.now()}-${idx}`,
      front: c.front,
      back: c.back,
      deck: c.deck,
      sourcePath: c.sourcePath,
      stability: 0,
      difficulty: 5,
      reps: 0,
      lapses: 0,
      due: nowIso,
    }));
    setState((s) => {
      const nextCards = [...newCards, ...s.reviewCards];
      if (adapter.syncReviewCardsMd) {
        void adapter.syncReviewCardsMd(nextCards, s.baseFolder);
      }
      return { ...s, reviewCards: nextCards };
    });
    showToast(`✓ 从库中导入 ${newCards.length} 张新卡片`);
    return newCards.length;
  };

  const handleSaveOracleReplyToNote = async (content: string) => {
    if (!adapter.createAndOpenVaultNote) return;
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '-');
    const title = `助手笔记 ${stamp}`;
    await adapter.createAndOpenVaultNote(
      `${state.baseFolder}/助手笔记`,
      title,
      `---\ntitle: "${title}"\ntype: blok-oracle\n---\n\n${content}\n`
    );
    showToast(`✓ 已保存至 ${state.baseFolder}/助手笔记/`);
    await refreshVaultSnapshot();
  };

  // Memos (Full CRUD + Two-way Vault Markdown Sync)
  const extractTags = (text: string): string[] => {
    const matches = Array.from(text.matchAll(/#([\u4e00-\u9fa5A-Za-z0-9_-]+)/g)).map((x) => x[1]);
    return matches.length > 0 ? Array.from(new Set(matches)) : ['日常'];
  };

  const addMemo = (rawContent: string, mood: MemoItem['mood'] = '☀') => {
    const nowIso = new Date().toISOString();
    const next: MemoItem = {
      id: `m-${Date.now()}`,
      content: rawContent,
      tags: extractTags(rawContent),
      mood,
      createdAt: nowIso,
      volume: nowIso.slice(0, 7),
    };

    setState((s) => {
      const nextMemos = [next, ...s.memos];
      if (adapter.syncMonthlyVolumeMd) {
        const volItems = nextMemos.filter((item) => item.volume === next.volume);
        void adapter.syncMonthlyVolumeMd(next.volume, volItems, s.baseFolder);
      }
      return {
        ...s,
        memos: nextMemos,
        growthPoints: s.growthPoints + 2,
      };
    });
    showToast(`✓ 已归档至 ${next.volume} 卷`);
  };

  const updateMemo = (id: string, content: string, mood: MemoItem['mood']) => {
    setState((s) => {
      let affectedVolume: string | null = null;
      const nextMemos = s.memos.map((item) => {
        if (item.id !== id) return item;
        affectedVolume = item.volume;
        return { ...item, content, mood, tags: extractTags(content) };
      });
      if (affectedVolume && adapter.syncMonthlyVolumeMd) {
        const volItems = nextMemos.filter((item) => item.volume === affectedVolume);
        void adapter.syncMonthlyVolumeMd(affectedVolume, volItems, s.baseFolder);
      }
      return { ...s, memos: nextMemos };
    });
    showToast('✓ 笔记已更新');
  };

  const deleteMemo = (id: string) => {
    setState((s) => {
      const target = s.memos.find((item) => item.id === id);
      const nextMemos = s.memos.filter((item) => item.id !== id);
      if (target && adapter.syncMonthlyVolumeMd) {
        const volItems = nextMemos.filter((item) => item.volume === target.volume);
        void adapter.syncMonthlyVolumeMd(target.volume, volItems, s.baseFolder);
      }
      return { ...s, memos: nextMemos };
    });
    showToast('已删除');
  };

  const syncMemoFromVault = async (volume: string) => {
    if (!adapter.readMonthlyVolumeMd) return;
    const diskItems = await adapter.readMonthlyVolumeMd(volume, state.baseFolder);
    if (diskItems.length === 0) {
      showToast(`未在库中找到 ${volume}.md`);
      return;
    }
    setState((s) => ({
      ...s,
      memos: [...diskItems, ...s.memos.filter((item) => item.volume !== volume)],
    }));
    showToast(`✓ 已从库同步 ${volume}.md（${diskItems.length} 条）`);
  };

  // Shelf (Full CRUD)
  const addShelfItem = (item: ShelfItem) => {
    setState((s) => {
      const nextShelf = [item, ...s.shelf];
      if (adapter.syncShelfIndexMd) {
        void adapter.syncShelfIndexMd(nextShelf, s.baseFolder);
      }
      return {
        ...s,
        shelf: nextShelf,
        growthPoints: s.growthPoints + 3,
      };
    });
    showToast(`✓ 《${item.title}》已入库`);
  };

  const updateShelfItem = (updated: ShelfItem) => {
    setState((s) => {
      const nextShelf = s.shelf.map((item) => (item.id === updated.id ? updated : item));
      if (adapter.syncShelfIndexMd) {
        void adapter.syncShelfIndexMd(nextShelf, s.baseFolder);
      }
      return { ...s, shelf: nextShelf };
    });
    showToast(`✓ 《${updated.title}》已更新`);
  };

  const deleteShelfItem = (id: string) => {
    setState((s) => {
      const nextShelf = s.shelf.filter((item) => item.id !== id);
      if (adapter.syncShelfIndexMd) {
        void adapter.syncShelfIndexMd(nextShelf, s.baseFolder);
      }
      return { ...s, shelf: nextShelf };
    });
    showToast('已移除');
  };

  // Clips & RSS
  const addClip = (clip: ClipItem) => {
    setState((s) => {
      const nextClips = [clip, ...s.clips];
      if (adapter.syncClipsMd) {
        void adapter.syncClipsMd(nextClips, s.baseFolder);
      }
      return { ...s, clips: nextClips, growthPoints: s.growthPoints + 1 };
    });
    if (adapter.saveClipMarkdownNote && clip.fullText) {
      void adapter.saveClipMarkdownNote(clip, state.baseFolder).then((notePath) => {
        setState((s) => ({
          ...s,
          clips: s.clips.map((c) => (c.id === clip.id ? { ...c, notePath } : c)),
        }));
      });
    }
    showToast(`✓ 已保存「${clip.title.slice(0, 14)}」`);
  };

  const toggleClipRead = (id: string) => {
    setState((s) => {
      const nextClips = s.clips.map((c) => (c.id === id ? { ...c, read: !c.read } : c));
      if (adapter.syncClipsMd) {
        void adapter.syncClipsMd(nextClips, s.baseFolder);
      }
      return { ...s, clips: nextClips };
    });
  };

  const deleteClip = (id: string) => {
    setState((s) => {
      const nextClips = s.clips.filter((c) => c.id !== id);
      if (adapter.syncClipsMd) {
        void adapter.syncClipsMd(nextClips, s.baseFolder);
      }
      return { ...s, clips: nextClips };
    });
  };

  const addFeed = (feed: RssFeed) => {
    setState((s) => ({ ...s, feeds: [...s.feeds, feed] }));
    showToast(`✓ 已订阅 ${feed.title}`);
  };

  const updateFeedFetched = (id: string, dateStr: string) => {
    setState((s) => ({
      ...s,
      feeds: s.feeds.map((f) => (f.id === id ? { ...f, lastFetched: dateStr } : f)),
    }));
  };

  const deleteFeed = (id: string) => {
    setState((s) => ({ ...s, feeds: s.feeds.filter((f) => f.id !== id) }));
  };

  // Review Cards (FSRS)
  const addReviewCard = (front: string, back: string, deck: string, sourcePath?: string) => {
    const card: ReviewCard = {
      id: `r-${Date.now()}`,
      front,
      back,
      deck,
      sourcePath,
      stability: 0,
      difficulty: 5,
      reps: 0,
      lapses: 0,
      due: new Date().toISOString(),
    };
    setState((s) => {
      const nextCards = [card, ...s.reviewCards];
      if (adapter.syncReviewCardsMd) {
        void adapter.syncReviewCardsMd(nextCards, s.baseFolder);
      }
      return { ...s, reviewCards: nextCards };
    });
    showToast('✓ 已加入 FSRS 复习队列');
  };

  const updateReviewCard = (updated: ReviewCard) => {
    setState((s) => {
      const nextCards = s.reviewCards.map((c) => (c.id === updated.id ? updated : c));
      if (adapter.syncReviewCardsMd) {
        void adapter.syncReviewCardsMd(nextCards, s.baseFolder);
      }
      return { ...s, reviewCards: nextCards, growthPoints: s.growthPoints + 1 };
    });
  };

  const deleteReviewCard = (id: string) => {
    setState((s) => {
      const nextCards = s.reviewCards.filter((c) => c.id !== id);
      if (adapter.syncReviewCardsMd) {
        void adapter.syncReviewCardsMd(nextCards, s.baseFolder);
      }
      return { ...s, reviewCards: nextCards };
    });
  };

  const convertClipToCard = (clip: ClipItem, customExcerpt?: string) => {
    addReviewCard(
      clip.title,
      customExcerpt || clip.excerpt,
      clip.tags[0] || '阅读摘录',
      clip.notePath
    );
    setActiveModule('review');
  };

  // Vault
  const handleVaultBlobChange = (blob: EncryptedVaultBlob, count: number) => {
    setState((s) => {
      if (adapter.syncEncryptedVaultFile) {
        void adapter.syncEncryptedVaultFile(blob, s.baseFolder);
      }
      return {
        ...s,
        encryptedVault: blob,
        vaultCount: count,
      };
    });
  };

  const executeCommand = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;

    if (cmd.startsWith('/记 ')) {
      addMemo(cmd.slice(3).trim(), '☀');
      setActiveModule('stream');
    } else if (cmd.startsWith('/待办 ')) {
      addTodo(cmd.slice(4).trim());
      setActiveModule('overview');
    } else if (cmd.startsWith('/习惯 ')) {
      addHabit(cmd.slice(4).trim());
      setActiveModule('overview');
    } else if (cmd.startsWith('/新建 ')) {
      void handleCreateVaultNote(cmd.slice(4).trim());
    } else if (cmd === '/白') {
      setTheme('paper');
    } else if (cmd === '/黑') {
      setTheme('void');
    } else if (cmd === '/番茄') {
      setPomoRunning((v) => !v);
    } else if (cmd === '/影音') {
      setActiveModule('shelf');
    } else if (cmd === '/阅读') {
      setActiveModule('clips');
    } else if (cmd === '/复习') {
      setActiveModule('review');
    } else if (cmd === '/密码本') {
      setActiveModule('vault');
    } else if (cmd === '/助手') {
      setActiveModule('oracle');
    } else if (cmd === '/艺廊') {
      setGalleryOpen(true);
    } else if (cmd === '/主页助手') {
      togglePinOracle();
    } else {
      addMemo(cmd, '☀');
    }

    setCmdInput('');
    setCmdOpen(false);
  };

  const {
    theme,
    crt,
    companionMode,
    posterMode,
    growthPoints,
    todos,
    memos,
    shelf,
    clips,
    feeds,
    reviewCards,
    oracleMessages,
  } = state;

  const dueCount = useMemo(() => reviewCards.filter((c) => isCardDue(c)).length, [reviewCards]);
  const unreadClips = useMemo(() => clips.filter((c) => !c.read).length, [clips]);
  const pendingTodoCount = useMemo(
    () => todos.filter((t) => !t.done).length + vaultTasks.length,
    [todos, vaultTasks]
  );
  const focus7d = useMemo(() => buildLast7DaysFocusSeries(state.focusLogs), [state.focusLogs]);
  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) || NAV_ITEMS[0];

  const pomoMin = String(Math.floor(pomoLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomoLeft % 60).padStart(2, '0');
  const pomoRatio = 1 - pomoLeft / Math.max(1, pomoDuration);
  const pomoPct = Math.max(0, Math.min(100, Math.round(pomoRatio * 100)));

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div
          className="mono-os-root"
          data-theme={theme === 'paper' ? 'paper' : 'void'}
          data-crt={crt ? 'true' : 'false'}
          data-tone={state.screentone ? 'true' : 'false'}
        >
          <AsciiAmbientBackdrop theme={theme} enabled={state.screentone} />
          <div className="mo-shell">
            <aside className="mo-sidebar">
              <div>
                <div className="mo-brand-bar">
                  <div className="mo-brand">
                    <span className="mo-brand-dot" />
                    <span>blok</span>
                  </div>
                  <span className="mo-vault-pill">
                    <span className="mo-spinner">{SPINNER_FRAMES[spinnerIdx]}</span>
                    {adapter.vaultName}
                  </span>
                </div>

                <LayoutGroup id="blok-sidebar-nav">
                  <nav className="mo-nav-list">
                    {NAV_ITEMS.map((item) => {
                      const isActive = activeModule === item.id;
                      const badge =
                        item.id === 'review' && dueCount > 0
                          ? String(dueCount)
                          : item.id === 'clips' && unreadClips > 0
                            ? String(unreadClips)
                            : null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`mo-nav-item ${isActive ? 'active' : ''}`}
                          onClick={() => setActiveModule(item.id)}
                        >
                          {isActive && (
                            <m.span
                              layoutId="nav-active-pill"
                              className="mo-nav-active-bg"
                              transition={SNAPPY_SPRING}
                            />
                          )}
                          <span className="mo-nav-left">
                            <span className="mo-nav-idx">{item.idx}</span>
                            <span>{item.label}</span>
                          </span>
                          <span className="mo-nav-right">
                            {badge ? (
                              <span className="mo-nav-badge">{badge}</span>
                            ) : (
                              <span className="mo-nav-jp mo-mono">{item.en}</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                </LayoutGroup>
              </div>

              <div className="mo-sidebar-footer">
                <div className="mo-pomo-widget">
                  <div className="mo-pomo-top">
                    <span className="mo-pomo-label mo-mono">FOCUS</span>
                    <span className="mo-pomo-time">
                      {pomoMin}:{pomoSec}
                    </span>
                  </div>
                  <input
                    className="mo-pomo-tag-input"
                    value={pomoLabel}
                    onChange={(e) => setPomoLabel(e.target.value)}
                    placeholder="专注主题..."
                  />
                  <div className="mo-pomo-track">
                    <div className="mo-pomo-fill" style={{ width: `${pomoPct}%` }} />
                  </div>
                  <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                    {POMODORO_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        className={`mo-canvas-chip ${pomoDuration === mins * 60 ? 'active' : ''}`}
                        style={{ flex: 1, textAlign: 'center' }}
                        onClick={() => {
                          setPomoRunning(false);
                          setPomoDuration(mins * 60);
                          setPomoLeft(mins * 60);
                        }}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`mo-btn mo-btn-sm ${pomoRunning ? '' : 'mo-btn-primary'}`}
                      style={{ flex: 1 }}
                      onClick={() => setPomoRunning((v) => !v)}
                    >
                      {pomoRunning ? '暂停' : '开始'}
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm"
                      onClick={() => {
                        setPomoRunning(false);
                        setPomoLeft(pomoDuration);
                      }}
                    >
                      重置
                    </button>
                  </div>
                </div>

                <div className="mo-sidebar-meta">
                  <span>{vaultTotalNotes !== null ? `库 ${vaultTotalNotes} 篇` : `${memos.length + shelf.length + clips.length} 归档`}</span>
                  <span>v3.1</span>
                </div>
              </div>
            </aside>

            <div className="mo-content-col">
              <header className="mo-topbar">
                <div className="mo-page-title">
                  <span className="mo-page-idx">{currentNav.idx}</span>
                  <AsciiScrambleText text={currentNav.label} className="mo-page-serif" />
                </div>

                <div className="mo-topbar-right">
                  <button
                    type="button"
                    className="mo-cmd-trigger"
                    onClick={() => setCmdOpen(true)}
                  >
                    <span>快捷命令...</span>
                    <span className="mo-kbd">⌘K</span>
                  </button>

                  <LayoutGroup id="blok-theme-switch">
                    <div className="mo-segmented" role="group" aria-label="黑白主题切换">
                      {THEME_TABS.map((t) => {
                        const isActive = (theme === 'paper' ? 'paper' : 'void') === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            className={`mo-seg-btn ${isActive ? 'active' : ''}`}
                            onClick={() => setTheme(t.id)}
                          >
                            {isActive && (
                              <m.span
                                layoutId="theme-pill"
                                className="mo-seg-active-bg"
                                transition={SNAPPY_SPRING}
                              />
                            )}
                            <span className="mo-seg-label">{t.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </LayoutGroup>

                  <button
                    type="button"
                    className="mo-icon-btn"
                    onClick={() => setGalleryOpen(true)}
                    title="打开二次元 ASCII 艺廊与自定义图片转换"
                  >
                    ✦ 艺廊
                  </button>

                  <button
                    type="button"
                    className={`mo-icon-btn ${state.screentone ? 'active' : ''}`}
                    onClick={toggleScreentone}
                    title="切换全局流动 ASCII 氛围场与漫画网点"
                  >
                    氛围场
                  </button>

                  <button
                    type="button"
                    className={`mo-icon-btn ${crt ? 'active' : ''}`}
                    onClick={toggleCrt}
                  >
                    CRT
                  </button>
                </div>
              </header>

              <main className="mo-main" ref={mainRef}>
                <AnimatePresence mode="wait" initial={false}>
                  <m.div
                    key={activeModule}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {activeModule !== 'overview' && (
                      <div className="mo-chapter-head">
                        <div className="mo-chapter-left">
                          <span className="mo-chapter-idx mo-mono">{currentNav.idx}</span>
                          <div>
                            <h1 className="mo-chapter-title">{currentNav.label}</h1>
                            <div className="mo-chapter-sub mo-mono">{currentNav.en}</div>
                          </div>
                        </div>
                        <span className="mo-chapter-rule" aria-hidden="true" />
                      </div>
                    )}
                    {activeModule === 'overview' && (
                      <OverviewModule
                        theme={theme}
                        memos={memos}
                        shelf={shelf}
                        clips={clips}
                        cards={reviewCards}
                        todos={todos}
                        habits={state.habits}
                        focusLogs={state.focusLogs}
                        pinnedNotes={state.pinnedNotes}
                        vaultTotalNotes={vaultTotalNotes}
                        vaultFiles={vaultFiles}
                        vaultTasks={vaultTasks}
                        onRefreshVault={adapter.listVaultFiles ? refreshVaultSnapshot : undefined}
                        onOpenVaultFile={adapter.openVaultFile ? handleOpenVaultFile : undefined}
                        onCreateVaultNote={
                          adapter.createAndOpenVaultNote ? handleCreateVaultNote : undefined
                        }
                        onToggleVaultTask={adapter.toggleVaultTask ? handleToggleVaultTask : undefined}
                        onTogglePinNote={togglePinNote}
                        onAddHabit={addHabit}
                        onToggleHabitDate={toggleHabitDate}
                        onDeleteHabit={deleteHabit}
                        onSearchVaultNotes={adapter.searchVaultNotes}
                        onSaveOracleReplyToNote={
                          adapter.createAndOpenVaultNote ? handleSaveOracleReplyToNote : undefined
                        }
                        homeBlocks={state.homeBlocks}
                        onUpdateHomeBlocks={updateHomeBlocks}
                        onResetHomeBlocks={resetHomeBlocks}
                        companionMode={companionMode}
                        setCompanionMode={setCompanionMode}
                        animeScene={state.animeScene}
                        setAnimeScene={setAnimeScene}
                        asciiShader={state.asciiShader}
                        setAsciiShader={setAsciiShader}
                        animeTone={state.animeTone}
                        setAnimeTone={setAnimeTone}
                        customAnimeArt={state.customAnimeArt}
                        onOpenGallery={() => setGalleryOpen(true)}
                        petSpecies={state.petSpecies}
                        setPetSpecies={setPetSpecies}
                        treeSpecies={state.treeSpecies}
                        setTreeSpecies={setTreeSpecies}
                        floatingPet={state.floatingPet}
                        onToggleFloatingPet={toggleFloatingPet}
                        growthPoints={growthPoints}
                        onGrow={() => setState((s) => ({ ...s, growthPoints: s.growthPoints + 1 }))}
                        onResetGrowth={resetGrowth}
                        onQuickMemo={(text) => addMemo(text, '☀')}
                        onAddTodo={addTodo}
                        onToggleTodo={toggleTodo}
                        onDeleteTodo={deleteTodo}
                        onNavigate={setActiveModule}
                        pinOracleToHome={state.pinOracleToHome}
                        onTogglePinOracle={togglePinOracle}
                        byokConfig={state.byokConfig}
                        onByokChange={setByokConfig}
                        oracleMessages={oracleMessages}
                        setOracleMessages={setOracleMessages}
                        onClearOracleMessages={clearOracleMessages}
                      />
                    )}

                    {activeModule === 'stream' && (
                      <StreamModule
                        memos={memos}
                        onAddMemo={addMemo}
                        onUpdateMemo={updateMemo}
                        onDeleteMemo={deleteMemo}
                        onSyncFromVault={adapter.readMonthlyVolumeMd ? syncMemoFromVault : undefined}
                        onOpenVolumeInVault={
                          adapter.openVaultFile ? handleOpenVolumeInVault : undefined
                        }
                        onPromoteToTodo={(text) => {
                          addTodo(text);
                          showToast('✓ 已转为今日待办');
                        }}
                        onPromoteToCard={(memo) => {
                          addReviewCard(
                            `回顾 #${memo.tags[0] || '日记'}（${memo.createdAt.slice(0, 10)}）`,
                            memo.content,
                            memo.tags[0] || '日记摘录'
                          );
                          setActiveModule('review');
                        }}
                      />
                    )}

                    {activeModule === 'shelf' && (
                      <ShelfModule
                        theme={theme}
                        shelf={shelf}
                        posterMode={posterMode}
                        setPosterMode={setPosterMode}
                        fetchImageAsDataUrl={adapter.fetchImageAsDataUrl}
                        onAddShelfItem={addShelfItem}
                        onUpdateShelfItem={updateShelfItem}
                        onDeleteShelfItem={deleteShelfItem}
                        onOpenShelfNote={
                          adapter.saveShelfMarkdownNote ? handleOpenShelfNote : undefined
                        }
                      />
                    )}

                    {activeModule === 'clips' && (
                      <ClipsModule
                        clips={clips}
                        feeds={feeds}
                        fetchText={adapter.fetchText}
                        onAddClip={addClip}
                        onToggleRead={toggleClipRead}
                        onDeleteClip={deleteClip}
                        onAddFeed={addFeed}
                        onUpdateFeedFetched={updateFeedFetched}
                        onDeleteFeed={deleteFeed}
                        onConvertToCard={convertClipToCard}
                        onOpenVaultFile={adapter.openVaultFile ? handleOpenVaultFile : undefined}
                      />
                    )}

                    {activeModule === 'review' && (
                      <ReviewModule
                        cards={reviewCards}
                        memos={memos}
                        onUpdateCard={updateReviewCard}
                        onAddCard={addReviewCard}
                        onDeleteCard={deleteReviewCard}
                        onScanVaultCards={
                          adapter.scanVaultFlashcards ? handleScanVaultFlashcards : undefined
                        }
                        onOpenVaultFile={adapter.openVaultFile ? handleOpenVaultFile : undefined}
                      />
                    )}

                    {activeModule === 'vault' && (
                      <VaultModule
                        seedEntries={SEED_VAULT}
                        persistedBlob={state.encryptedVault}
                        onBlobChange={handleVaultBlobChange}
                      />
                    )}

                    {activeModule === 'oracle' && (
                      <OracleModule
                        memos={memos}
                        shelf={shelf}
                        todos={todos}
                        clips={clips}
                        cards={reviewCards}
                        config={state.byokConfig}
                        onConfigChange={setByokConfig}
                        messages={oracleMessages}
                        setMessages={setOracleMessages}
                        onClearMessages={clearOracleMessages}
                        onSearchVaultNotes={adapter.searchVaultNotes}
                        onOpenVaultFile={adapter.openVaultFile ? handleOpenVaultFile : undefined}
                        onSaveReplyToNote={
                          adapter.createAndOpenVaultNote ? handleSaveOracleReplyToNote : undefined
                        }
                        pinnedOnHome={state.pinOracleToHome}
                        onTogglePinHome={togglePinOracle}
                      />
                    )}
                  </m.div>
                </AnimatePresence>
              </main>
            </div>
          </div>

          <AsciiStatusBar
            activeLabel={`${currentNav.idx} ${currentNav.label}`}
            vaultName={adapter.vaultName}
            vaultNoteCount={vaultTotalNotes}
            pendingTodos={pendingTodoCount}
            dueCards={dueCount}
            focusSeries={focus7d.minutes}
            todayFocusMinutes={focus7d.todayMinutes}
            pomoRunning={pomoRunning}
            pomoDisplay={`${pomoMin}:${pomoSec}`}
            onOpenCommand={() => setCmdOpen(true)}
            onNavigate={setActiveModule}
          />

          <nav className="mo-mobile-bar" aria-label="底部导航">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`mo-mobile-btn ${activeModule === item.id ? 'active' : ''}`}
                onClick={() => setActiveModule(item.id)}
              >
                {item.label.slice(0, 2)}
              </button>
            ))}
          </nav>

          {state.floatingPet && (
            <FloatingPet
              species={state.petSpecies}
              theme={theme}
              onPetInteract={() => setState((s) => ({ ...s, growthPoints: s.growthPoints + 1 }))}
            />
          )}

          {galleryOpen && (
            <AnimeGalleryModal
              theme={theme}
              scene={state.animeScene}
              shader={state.asciiShader}
              tone={state.animeTone}
              customArtUrl={state.customAnimeArt}
              onSelectScene={setAnimeScene}
              onSelectShader={setAsciiShader}
              onSelectTone={setAnimeTone}
              onUploadCustomArt={setCustomAnimeArt}
              onSaveArtToVault={
                adapter.createAndOpenVaultNote ? handleSaveAnimeArtToVault : undefined
              }
              onClose={() => setGalleryOpen(false)}
            />
          )}

          <AnimatePresence>
            {toast && (
              <m.div
                key={toast}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={SNAPPY_SPRING}
                style={{
                  position: 'fixed',
                  bottom: 24,
                  right: 24,
                  zIndex: 600,
                  padding: '9px 16px',
                  borderRadius: '8px',
                  background: 'var(--mo-fg)',
                  color: 'var(--mo-bg)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
                }}
              >
                {toast}
              </m.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {cmdOpen && (
              <m.div
                className="mo-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={() => setCmdOpen(false)}
              >
                <m.div
                  className="mo-modal"
                  initial={{ opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={SNAPPY_SPRING}
                  onClick={(e) => e.stopPropagation()}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      executeCommand(cmdInput);
                    }}
                    style={{ padding: 14 }}
                  >
                    <input
                      className="mo-input"
                      autoFocus
                      placeholder="输入命令（/待办 ...、/习惯 ...、/新建 ...、/记 ...）或直接回车记闪念..."
                      value={cmdInput}
                      onChange={(e) => setCmdInput(e.target.value)}
                    />
                  </form>
                  <div className="mo-cmd-list">
                    {[
                      { cmd: '/艺廊', desc: '打开二次元 ASCII 艺廊与自定义图转换' },
                      { cmd: '/新建 ', desc: '在 Obsidian 库新建并打开笔记' },
                      { cmd: '/习惯 ', desc: '新增每日打卡习惯' },
                      { cmd: '/待办 ', desc: '新增今日快捷待办' },
                      { cmd: '/黑', desc: '切换至纯黑主题' },
                      { cmd: '/白', desc: '切换至纯白主题' },
                      { cmd: '/番茄', desc: '开始 / 暂停番茄专注' },
                      { cmd: '/影音', desc: '前往书影音游收藏' },
                      { cmd: '/阅读', desc: '前往文章收藏与订阅' },
                      { cmd: '/复习', desc: '开始 FSRS 间隔复习' },
                      { cmd: '/密码本', desc: '前往加密密码本' },
                      { cmd: '/助手', desc: '前往 AI 助手与复盘' },
                      { cmd: '/主页助手', desc: '切换主页内嵌 AI 助手显隐' },
                    ].map((item) => (
                      <button
                        key={item.cmd}
                        type="button"
                        className="mo-cmd-item"
                        onClick={() => {
                          if (item.cmd.endsWith(' ')) {
                            setCmdInput(item.cmd);
                          } else {
                            executeCommand(item.cmd);
                          }
                        }}
                      >
                        <strong className="mo-mono">{item.cmd}</strong>
                        <span className="mo-muted">{item.desc}</span>
                      </button>
                    ))}
                  </div>
                </m.div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
};
