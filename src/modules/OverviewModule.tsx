import {
  closestCenter,
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
} from '@dnd-kit/sortable';
import { AnimatePresence, LayoutGroup, m } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { AsciiCompanionCanvas } from '../components/AsciiCompanionCanvas';
import { AsciiEmptyState } from '../components/AsciiEmptyState';
import { SortableBentoItem } from '../components/SortableBentoItem';
import {
  AnimeSceneId,
  AsciiShaderStyle,
  BentoSpan,
  ByokConfig,
  ClipItem,
  CompanionMode,
  FocusSession,
  HabitItem,
  HomeBlockConfig,
  HomeBlockId,
  MediaCategory,
  MemoItem,
  ModuleId,
  OracleMessage,
  PetSpecies,
  ReviewCard,
  ShelfItem,
  ThemeId,
  TodoItem,
  TreeSpecies,
  VaultFileSummary,
  VaultSearchHit,
  VaultTaskItem,
} from '../types';
import {
  ASCII_EMPTY_ART,
  computeHabitStreak,
  getLastNDates,
  HEAT_GLYPHS,
  renderAsciiBar,
  renderBigClockLines,
  renderSparkline,
} from '../utils/asciiArt';
import {
  buildLast7DaysFocusSeries,
  buildRealHeatmap,
  getIsoWeekAndYearProgress,
  toLocalIsoDate,
} from '../utils/dateMetrics';
import { isCardDue } from '../utils/fsrs';
import { OracleModule } from './OracleModule';

interface OverviewModuleProps {
  theme: ThemeId;
  memos: MemoItem[];
  shelf: ShelfItem[];
  clips: ClipItem[];
  cards: ReviewCard[];
  todos: TodoItem[];
  habits: HabitItem[];
  focusLogs: FocusSession[];
  pinnedNotes: string[];
  vaultTotalNotes: number | null;
  vaultFiles: VaultFileSummary[];
  vaultTasks: VaultTaskItem[];
  onRefreshVault?: () => Promise<void>;
  onOpenVaultFile?: (path: string) => Promise<void>;
  onCreateVaultNote?: (title: string) => Promise<void>;
  onToggleVaultTask?: (task: VaultTaskItem) => Promise<void>;
  onTogglePinNote: (path: string) => void;
  onAddHabit: (name: string) => void;
  onToggleHabitDate: (habitId: string, isoDate: string) => void;
  onDeleteHabit: (habitId: string) => void;
  onSearchVaultNotes?: (query: string) => Promise<VaultSearchHit[]>;
  onSaveOracleReplyToNote?: (content: string) => Promise<void>;
  homeBlocks: HomeBlockConfig[];
  onUpdateHomeBlocks: (next: HomeBlockConfig[]) => void;
  onResetHomeBlocks: () => void;
  companionMode: CompanionMode;
  setCompanionMode: (m: CompanionMode) => void;
  animeScene: AnimeSceneId;
  setAnimeScene: (s: AnimeSceneId) => void;
  asciiShader: AsciiShaderStyle;
  setAsciiShader: (st: AsciiShaderStyle) => void;
  customAnimeArt: string;
  onOpenGallery: () => void;
  petSpecies: PetSpecies;
  setPetSpecies: (s: PetSpecies) => void;
  treeSpecies: TreeSpecies;
  setTreeSpecies: (s: TreeSpecies) => void;
  floatingPet: boolean;
  onToggleFloatingPet: () => void;
  growthPoints: number;
  onGrow: () => void;
  onResetGrowth: () => void;
  onQuickMemo: (text: string) => void;
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onNavigate: (m: ModuleId) => void;
  pinOracleToHome: boolean;
  onTogglePinOracle: () => void;
  byokConfig: ByokConfig;
  onByokChange: (c: ByokConfig) => void;
  oracleMessages: OracleMessage[];
  setOracleMessages: (
    updater: OracleMessage[] | ((prev: OracleMessage[]) => OracleMessage[])
  ) => void;
  onClearOracleMessages: () => void;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const CAT_CN: Record<MediaCategory, string> = {
  book: '读书',
  cinema: '观影',
  game: '游戏',
};

const COMPANION_TABS: { id: CompanionMode; label: string }[] = [
  { id: 'anime', label: '艺廊' },
  { id: 'cat', label: '宠物' },
  { id: 'bonsai', label: '种树' },
  { id: 'waves', label: '光环' },
];

const BLOCK_LABELS: Record<HomeBlockId, string> = {
  clock: '时钟速记',
  companion: '宠物与种树',
  stats: '数据概览',
  'vault-files': '库内文档',
  todos: '待办与任务',
  habits: '习惯打卡',
  heatmap: '活跃矩阵',
  'recent-memos': '近期笔记',
  'recent-shelf': '近期影音',
  oracle: 'AI 助手',
};

function formatRelativeTime(ms: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  theme,
  memos,
  shelf,
  clips,
  cards,
  todos,
  habits,
  focusLogs,
  pinnedNotes,
  vaultTotalNotes,
  vaultFiles,
  vaultTasks,
  onRefreshVault,
  onOpenVaultFile,
  onCreateVaultNote,
  onToggleVaultTask,
  onTogglePinNote,
  onAddHabit,
  onToggleHabitDate,
  onDeleteHabit,
  onSearchVaultNotes,
  onSaveOracleReplyToNote,
  homeBlocks,
  onUpdateHomeBlocks,
  onResetHomeBlocks,
  companionMode,
  setCompanionMode,
  animeScene,
  setAnimeScene,
  asciiShader,
  setAsciiShader,
  customAnimeArt,
  onOpenGallery,
  petSpecies,
  setPetSpecies,
  treeSpecies,
  setTreeSpecies,
  floatingPet,
  onToggleFloatingPet,
  growthPoints,
  onGrow,
  onResetGrowth,
  onQuickMemo,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onNavigate,
  pinOracleToHome,
  onTogglePinOracle,
  byokConfig,
  onByokChange,
  oracleMessages,
  setOracleMessages,
  onClearOracleMessages,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [quickText, setQuickText] = useState('');
  const [todoDraft, setTodoDraft] = useState('');
  const [todoTab, setTodoTab] = useState<'local' | 'vault'>('local');
  const [habitDraft, setHabitDraft] = useState('');
  const [fileQuery, setFileQuery] = useState('');
  const [fileTab, setFileTab] = useState<'recent' | 'pinned'>('recent');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [showNewNote, setShowNewNote] = useState(false);
  const [hoverDay, setHoverDay] = useState<{ date: string; count: number } | null>(null);
  const [editMode, setEditMode] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const heatmap = useMemo(
    () => buildRealHeatmap(memos, clips, cards, now, habits, focusLogs),
    [memos, clips, cards, habits, focusLogs, now.toDateString()]
  );
  const focus7d = useMemo(
    () => buildLast7DaysFocusSeries(focusLogs, now),
    [focusLogs, now.toDateString()]
  );
  const last7Dates = useMemo(() => getLastNDates(7, now), [now.toDateString()]);
  const todayIso = useMemo(() => toLocalIsoDate(now), [now.toDateString()]);

  const { isoWeek, yearPct } = useMemo(() => getIsoWeekAndYearProgress(now), [now]);
  const weeks = useMemo(() => {
    const cols: typeof heatmap[] = [];
    for (let i = 0; i < heatmap.length; i += 7) {
      cols.push(heatmap.slice(i, i + 7));
    }
    return cols;
  }, [heatmap]);

  const dueCount = useMemo(() => cards.filter((c) => isCardDue(c)).length, [cards]);
  const unreadClips = useMemo(() => clips.filter((c) => !c.read).length, [clips]);
  const doneTodos = useMemo(() => todos.filter((t) => t.done).length, [todos]);
  const pinnedSet = useMemo(() => new Set(pinnedNotes), [pinnedNotes]);

  const filteredVaultFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    const base =
      fileTab === 'pinned'
        ? vaultFiles.filter((f) => pinnedSet.has(f.path))
        : vaultFiles;
    if (!q) return base.slice(0, 8);
    return base
      .filter(
        (f) =>
          f.basename.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [vaultFiles, fileQuery, fileTab, pinnedSet]);

  const todayHabitsDone = useMemo(
    () => habits.filter((h) => h.dates.includes(todayIso)).length,
    [habits, todayIso]
  );

  const visibleBlocks = useMemo(
    () => homeBlocks.filter((b) => b.visible),
    [homeBlocks]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = homeBlocks.findIndex((b) => b.id === active.id);
    const newIdx = homeBlocks.findIndex((b) => b.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    onUpdateHomeBlocks(arrayMove(homeBlocks, oldIdx, newIdx));
  };

  const changeSpan = (id: HomeBlockId, span: BentoSpan) => {
    onUpdateHomeBlocks(homeBlocks.map((b) => (b.id === id ? { ...b, span } : b)));
  };

  const toggleBlockVisible = (id: HomeBlockId) => {
    if (id === 'oracle') {
      onTogglePinOracle();
      return;
    }
    onUpdateHomeBlocks(
      homeBlocks.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b))
    );
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    onQuickMemo(quickText.trim());
    setQuickText('');
  };

  const handleTodoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoDraft.trim()) return;
    onAddTodo(todoDraft.trim());
    setTodoDraft('');
  };

  const handleHabitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitDraft.trim()) return;
    onAddHabit(habitDraft.trim());
    setHabitDraft('');
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !onCreateVaultNote) return;
    await onCreateVaultNote(newNoteTitle.trim());
    setNewNoteTitle('');
    setShowNewNote(false);
  };

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const bigClock = useMemo(() => renderBigClockLines(`${hh}:${mm}`), [hh, mm]);
  const yearBar = renderAsciiBar(yearPct / 100, 18, 'block');
  const secBar = renderAsciiBar(now.getSeconds() / 59, 18, 'thin');

  const renderBlockBody = (block: HomeBlockConfig) => {
    switch (block.id) {
      case 'clock':
        return (
          <div className="mo-clock-block">
            <span className="mo-corner mo-corner-tl" aria-hidden="true">┌</span>
            <span className="mo-corner mo-corner-tr" aria-hidden="true">┐</span>
            <span className="mo-corner mo-corner-bl" aria-hidden="true">└</span>
            <span className="mo-corner mo-corner-br" aria-hidden="true">┘</span>
            <div>
              <div className="mo-hero-eyebrow" style={{ justifyContent: 'space-between', width: '100%' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <span className="mo-live-dot" />
                  <span>
                    {todayIso} · {WEEKDAYS[now.getDay()]} · W{String(isoWeek).padStart(2, '0')}
                  </span>
                </span>
                <span className="mo-mono">:{ss}</span>
              </div>

              <pre className="mo-ascii-clock-pre" aria-label={`${hh}:${mm}:${ss}`}>
                {bigClock.join('\n')}
              </pre>

              <div className="mo-ascii-meter-line" style={{ marginTop: 10 }}>
                <span>
                  YR <span className="mo-ascii-meter-bar">[{yearBar}]</span> {yearPct}%
                </span>
                <span className="mo-muted">{secBar}</span>
              </div>
            </div>

            <form onSubmit={handleQuickSubmit} style={{ display: 'flex', gap: 8 }}>
              <input
                className="mo-input"
                placeholder="> 随手记一条笔记，支持 #标签..."
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
              />
              <button type="submit" className="mo-btn mo-btn-primary">
                记录
              </button>
            </form>
          </div>
        );

      case 'companion':
        return (
          <div className="mo-companion-block">
            <span className="mo-corner mo-corner-tl" aria-hidden="true">┌</span>
            <span className="mo-corner mo-corner-tr" aria-hidden="true">┐</span>
            <span className="mo-corner mo-corner-bl" aria-hidden="true">└</span>
            <span className="mo-corner mo-corner-br" aria-hidden="true">┘</span>
            <div className="mo-canvas-controls">
              <LayoutGroup id="blok-companion-tabs">
                <div className="mo-segmented">
                  {COMPANION_TABS.map((tab) => {
                    const active = companionMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        className={`mo-seg-btn ${active ? 'active' : ''}`}
                        onClick={() => setCompanionMode(tab.id)}
                      >
                        {active && (
                          <m.span
                            layoutId="companion-tab-pill"
                            className="mo-seg-active-bg"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          />
                        )}
                        <span className="mo-seg-label">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
            </div>
            <AsciiCompanionCanvas
              mode={companionMode}
              theme={theme}
              growthPoints={growthPoints}
              animeScene={animeScene}
              asciiShader={asciiShader}
              customAnimeArt={customAnimeArt}
              onSelectAnimeScene={setAnimeScene}
              onSelectAsciiShader={setAsciiShader}
              onOpenGallery={onOpenGallery}
              petSpecies={petSpecies}
              treeSpecies={treeSpecies}
              floatingPet={floatingPet}
              onSelectPet={setPetSpecies}
              onSelectTree={setTreeSpecies}
              onToggleFloatingPet={onToggleFloatingPet}
              onInteract={onGrow}
              onResetGrowth={onResetGrowth}
            />
          </div>
        );

      case 'stats':
        return (
          <div className={block.span <= 6 ? 'mo-stats-grid-2' : 'mo-stats-grid-4'}>
            <div className="mo-stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('stream')}>
              <div className="mo-stat-label mo-mono">
                {vaultTotalNotes !== null ? 'VAULT / 笔记' : 'NOTES / 笔记'}
              </div>
              <div className="mo-stat-val">
                {String(vaultTotalNotes !== null ? vaultTotalNotes : memos.length).padStart(2, '0')}
                <span className="mo-muted" style={{ fontSize: 11.5, marginLeft: 5 }}>
                  {vaultTotalNotes !== null ? `篇 · 卷 ${memos.length}` : '条'}
                </span>
              </div>
            </div>
            <div className="mo-stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('review')}>
              <div className="mo-stat-label mo-mono">FSRS / 待复习</div>
              <div className="mo-stat-val">
                <span className={dueCount > 0 ? 'mo-accent' : ''}>
                  {String(dueCount).padStart(2, '0')}
                </span>
                <span className="mo-muted" style={{ fontSize: 11.5, marginLeft: 5 }}>
                  / {cards.length} 张
                </span>
              </div>
            </div>
            <div className="mo-stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('clips')}>
              <div className="mo-stat-label mo-mono">READ / 未读</div>
              <div className="mo-stat-val">
                {String(unreadClips).padStart(2, '0')}
                <span className="mo-muted" style={{ fontSize: 11.5, marginLeft: 5 }}>
                  篇 · 影音 {shelf.length}
                </span>
              </div>
            </div>
            <div className="mo-stat-card">
              <div className="mo-stat-label mo-mono">FOCUS / 7日专注</div>
              <div className="mo-stat-val" style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <span>
                  {String(focus7d.todayMinutes).padStart(2, '0')}
                  <span className="mo-muted" style={{ fontSize: 11.5, marginLeft: 4 }}>m</span>
                </span>
                <span className="mo-mono" style={{ fontSize: 14, letterSpacing: '0.06em' }}>
                  {renderSparkline(focus7d.minutes, 'bar')}
                </span>
              </div>
            </div>
          </div>
        );

      case 'vault-files':
        return (
          <AsciiBox
            title="库内文档"
            code="VAULT·書庫"
            glyph="▤"
            rightSlot={
              <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                <button
                  type="button"
                  className={`mo-tag ${fileTab === 'recent' ? 'active' : ''}`}
                  onClick={() => setFileTab('recent')}
                >
                  最近
                </button>
                <button
                  type="button"
                  className={`mo-tag ${fileTab === 'pinned' ? 'active' : ''}`}
                  onClick={() => setFileTab('pinned')}
                >
                  置顶 {pinnedNotes.length}
                </button>
                {onCreateVaultNote && (
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm"
                    onClick={() => setShowNewNote((v) => !v)}
                  >
                    + 新建
                  </button>
                )}
                {onRefreshVault && (
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm mo-btn-ghost"
                    onClick={() => void onRefreshVault()}
                    title="刷新库文件"
                  >
                    ↻
                  </button>
                )}
              </div>
            }
          >
            {showNewNote && onCreateVaultNote && (
              <form
                onSubmit={(e) => void handleCreateNoteSubmit(e)}
                style={{ display: 'flex', gap: 6, marginBottom: 10 }}
              >
                <input
                  className="mo-input"
                  placeholder="输入新笔记标题并直接打开..."
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="mo-btn mo-btn-primary mo-btn-sm">
                  创建
                </button>
              </form>
            )}

            {vaultFiles.length > 0 && (
              <input
                className="mo-input"
                style={{ marginBottom: 8 }}
                placeholder="筛选库内笔记名或目录..."
                value={fileQuery}
                onChange={(e) => setFileQuery(e.target.value)}
              />
            )}

            {filteredVaultFiles.length === 0 ? (
              <AsciiEmptyState
                art={ASCII_EMPTY_ART.vaultFiles}
                title={
                  vaultTotalNotes === null
                    ? '连接 Obsidian 库后自动显示真实文档'
                    : fileTab === 'pinned'
                      ? '暂无置顶笔记'
                      : '未找到匹配文档'
                }
                subtitle={
                  vaultTotalNotes === null
                    ? '在 Obsidian 中启用 blok 即可 1 键直达任意 .md 笔记'
                    : '点击任意文档旁的 ☆ 可置顶常用笔记'
                }
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {filteredVaultFiles.map((f) => {
                  const isPinned = pinnedSet.has(f.path);
                  return (
                    <div key={f.path} className="mo-vault-file-row">
                      <button
                        type="button"
                        className="mo-vault-file-btn"
                        onClick={() => onOpenVaultFile && void onOpenVaultFile(f.path)}
                      >
                        <span className="mo-mono mo-muted">├─</span>
                        <span className="mo-vault-file-name">{f.basename}</span>
                      </button>
                      <span className="mo-vault-file-folder">{f.folder}</span>
                      <span className="mo-mono mo-muted" style={{ fontSize: 10.5, minWidth: 28, textAlign: 'right' }}>
                        {formatRelativeTime(f.mtime)}
                      </span>
                      <button
                        type="button"
                        className="mo-btn mo-btn-sm mo-btn-ghost"
                        onClick={() => onTogglePinNote(f.path)}
                        title={isPinned ? '取消置顶' : '置顶笔记'}
                      >
                        {isPinned ? '★' : '☆'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </AsciiBox>
        );

      case 'todos':
        return (
          <AsciiBox
            title="待办与任务"
            code="TASKS·任務"
            glyph="☑"
            rightSlot={
              <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                <button
                  type="button"
                  className={`mo-tag ${todoTab === 'local' ? 'active' : ''}`}
                  onClick={() => setTodoTab('local')}
                >
                  快捷 {doneTodos}/{todos.length}
                </button>
                <button
                  type="button"
                  className={`mo-tag ${todoTab === 'vault' ? 'active' : ''}`}
                  onClick={() => setTodoTab('vault')}
                >
                  库任务 {vaultTasks.length}
                </button>
              </div>
            }
          >
            {todoTab === 'local' ? (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {todos.length === 0 ? (
                    <AsciiEmptyState
                      art={ASCII_EMPTY_ART.todos}
                      title="今日待办已清空"
                      subtitle="在下方添加待办，或切到「库任务」同步全库 - [ ] 事项"
                    />
                  ) : (
                    todos.map((t) => (
                      <div key={t.id} className="mo-todo-row" onClick={() => onToggleTodo(t.id)}>
                        <span
                          style={{
                            textDecoration: t.done ? 'line-through' : 'none',
                            color: t.done ? 'var(--mo-muted)' : 'var(--mo-fg)',
                            fontSize: 13,
                          }}
                        >
                          <span
                            className={`mo-mono ${t.done ? 'mo-muted' : 'mo-accent'}`}
                            style={{ marginRight: 10, fontWeight: 600 }}
                          >
                            {t.done ? '[×]' : '[ ]'}
                          </span>
                          {t.text}
                        </span>
                        <button
                          type="button"
                          className="mo-btn mo-btn-sm mo-btn-ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTodo(t.id);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleTodoSubmit} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <input
                    className="mo-input"
                    placeholder="> 添加快捷待办..."
                    value={todoDraft}
                    onChange={(e) => setTodoDraft(e.target.value)}
                  />
                  <button type="submit" className="mo-btn">
                    添加
                  </button>
                </form>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {vaultTasks.length === 0 ? (
                  <AsciiEmptyState
                    art={ASCII_EMPTY_ART.todos}
                    title="未扫描到未完成的库内任务"
                    subtitle="在任意 Obsidian 笔记写入 - [ ] 任务内容，勾选可直接写回原文件"
                    actionLabel={onRefreshVault ? '↻ 重新扫描' : undefined}
                    onAction={onRefreshVault ? () => void onRefreshVault() : undefined}
                  />
                ) : (
                  vaultTasks.slice(0, 10).map((vt) => (
                    <div
                      key={vt.id}
                      className="mo-todo-row"
                      onClick={() => onToggleVaultTask && void onToggleVaultTask(vt)}
                    >
                      <span style={{ fontSize: 13, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <span className="mo-mono mo-accent" style={{ marginRight: 8, fontWeight: 600 }}>
                          [ ]
                        </span>
                        {vt.text}
                      </span>
                      <button
                        type="button"
                        className="mo-task-source-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOpenVaultFile) void onOpenVaultFile(vt.filePath);
                        }}
                        title={`打开 ${vt.filePath}`}
                      >
                        [[{vt.fileName}]]
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </AsciiBox>
        );

      case 'habits': {
        const habitRatio = habits.length > 0 ? todayHabitsDone / habits.length : 0;
        return (
          <AsciiBox
            title="习惯打卡"
            code="HABITS·習慣"
            glyph="▲"
            rightSlot={
              <span className="mo-mono mo-muted" style={{ fontSize: 11 }}>
                [{renderAsciiBar(habitRatio, 8, 'shade')}] {todayHabitsDone}/{habits.length}
              </span>
            }
          >
            {habits.length === 0 ? (
              <AsciiEmptyState
                art={ASCII_EMPTY_ART.habits}
                title="建立每日微习惯"
                subtitle="每天勾选自动累积连续天数并同步点亮 52 周活跃矩阵"
              />
            ) : (
              <div>
                <div
                  className="mo-mono mo-muted"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) auto auto auto',
                    gap: 10,
                    fontSize: 10,
                    paddingBottom: 6,
                    borderBottom: '1px solid var(--mo-border)',
                  }}
                >
                  <span>习惯</span>
                  <div className="mo-habit-cells">
                    {last7Dates.map((d) => (
                      <span key={d} style={{ width: 24, textAlign: 'center' }}>
                        {d.slice(8)}
                      </span>
                    ))}
                  </div>
                  <span style={{ minWidth: 44, textAlign: 'right' }}>连续</span>
                  <span style={{ width: 24 }} />
                </div>
                {habits.map((h) => {
                  const dateSet = new Set(h.dates);
                  const streak = computeHabitStreak(h.dates, now);
                  return (
                    <div key={h.id} className="mo-habit-row">
                      <span className="mo-habit-name" title={h.name}>
                        {h.name}
                      </span>
                      <div className="mo-habit-cells">
                        {last7Dates.map((d) => {
                          const done = dateSet.has(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              className={`mo-habit-cell ${done ? 'done' : ''}`}
                              onClick={() => onToggleHabitDate(h.id, d)}
                              title={`${h.name} · ${d}`}
                            >
                              {done ? '×' : '·'}
                            </button>
                          );
                        })}
                      </div>
                      <span className="mo-habit-streak">▲ {streak}d</span>
                      <button
                        type="button"
                        className="mo-btn mo-btn-sm mo-btn-ghost"
                        onClick={() => onDeleteHabit(h.id)}
                        title="删除习惯"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleHabitSubmit} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <input
                className="mo-input"
                placeholder="> 添加每日习惯（如 阅读 30 分钟 / 运动）..."
                value={habitDraft}
                onChange={(e) => setHabitDraft(e.target.value)}
              />
              <button type="submit" className="mo-btn">
                添加
              </button>
            </form>
          </AsciiBox>
        );
      }

      case 'heatmap':
        return (
          <AsciiBox
            title="活跃矩阵"
            code="MATRIX·記録"
            glyph="▦"
            rightSlot={
              <span className="mo-muted mo-mono" style={{ fontSize: 11 }}>
                {hoverDay
                  ? `${hoverDay.date} · ${hoverDay.count} 项`
                  : `· ░ ▒ ▓ █  近 52 周（笔记·阅读·复习·习惯·专注）`}
              </span>
            }
          >
            <div className="mo-heatmap-scroll">
              <div className="mo-heatmap-grid">
                {weeks.map((week, wi) => (
                  <div className="mo-heat-col" key={wi}>
                    {week.map((day) => (
                      <span
                        key={day.date}
                        className="mo-heat-ascii-cell"
                        data-level={day.level}
                        onMouseEnter={() => setHoverDay({ date: day.date, count: day.count })}
                        onMouseLeave={() => setHoverDay(null)}
                      >
                        {HEAT_GLYPHS[day.level]}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </AsciiBox>
        );

      case 'recent-memos':
        return (
          <AsciiBox
            title="近期笔记"
            code="STREAM"
            glyph="≡"
            rightSlot={
              <button
                type="button"
                className="mo-btn mo-btn-sm mo-btn-ghost"
                onClick={() => onNavigate('stream')}
              >
                全部 →
              </button>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {memos.length === 0 ? (
                <AsciiEmptyState
                  art={ASCII_EMPTY_ART.notes}
                  title="暂无笔记"
                  subtitle="在时钟速记框写下第一条，自动归档至月度 Markdown 卷"
                  actionLabel="[ 写笔记 ]"
                  onAction={() => onNavigate('stream')}
                />
              ) : (
                memos.slice(0, 3).map((memo, idx) => (
                  <div
                    key={memo.id}
                    style={{
                      paddingTop: idx === 0 ? 0 : 12,
                      borderTop: idx === 0 ? 'none' : '1px dashed var(--mo-border)',
                    }}
                  >
                    <div className="mo-memo-meta" style={{ marginBottom: 4 }}>
                      <span>
                        {memo.mood} {memo.createdAt.slice(5, 16).replace('T', ' ')}
                      </span>
                      <span>{memo.tags.map((t) => `#${t}`).join(' ')}</span>
                    </div>
                    <div className="mo-memo-content" style={{ fontSize: 13 }}>
                      {memo.content}
                    </div>
                  </div>
                ))
              )}
            </div>
          </AsciiBox>
        );

      case 'recent-shelf':
        return (
          <AsciiBox
            title="近期影音"
            code="SHELF"
            glyph="◫"
            rightSlot={
              <button
                type="button"
                className="mo-btn mo-btn-sm mo-btn-ghost"
                onClick={() => onNavigate('shelf')}
              >
                海报墙 →
              </button>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {shelf.length === 0 ? (
                <AsciiEmptyState
                  art={ASCII_EMPTY_ART.shelf}
                  title="暂无影音记录"
                  actionLabel="[ 添加作品 ]"
                  onAction={() => onNavigate('shelf')}
                />
              ) : (
                shelf.slice(0, 4).map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      paddingTop: idx === 0 ? 0 : 10,
                      borderTop: idx === 0 ? 'none' : '1px dashed var(--mo-border)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        <span className="mo-accent mo-mono" style={{ fontSize: 11, marginRight: 6 }}>
                          [{CAT_CN[item.category]}]
                        </span>
                        {item.title}
                      </div>
                      <div className="mo-muted" style={{ fontSize: 11.5 }}>
                        {item.subtitle} · {item.progressLabel}
                      </div>
                    </div>
                    <span className="mo-accent mo-mono" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                      {'★'.repeat(item.rating)}
                      {'☆'.repeat(5 - item.rating)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </AsciiBox>
        );

      case 'oracle':
        return (
          <OracleModule
            memos={memos}
            shelf={shelf}
            todos={todos}
            clips={clips}
            cards={cards}
            config={byokConfig}
            onConfigChange={onByokChange}
            messages={oracleMessages}
            setMessages={setOracleMessages}
            onClearMessages={onClearOracleMessages}
            onSearchVaultNotes={onSearchVaultNotes}
            onOpenVaultFile={onOpenVaultFile}
            onSaveReplyToNote={onSaveOracleReplyToNote}
            compact
            pinnedOnHome={pinOracleToHome}
            onTogglePinHome={onTogglePinOracle}
            onExpandFull={() => onNavigate('oracle')}
          />
        );
    }
  };

  return (
    <div className="mo-container">
      {/* Slim Bento Layout Action Strip */}
      <div className="mo-bento-bar">
        <span className="mo-muted mo-mono" style={{ fontSize: 11.5 }}>
          {editMode
            ? '拖动 ⋮⋮ 排序 · 点击比例调整积木宽度 · 点击 × 隐藏'
            : `[ ${String(visibleBlocks.length).padStart(2, '0')} / ${homeBlocks.length} 积木 ]`}
        </span>

        <div style={{ display: 'flex', gap: 8 }}>
          {editMode && (
            <button type="button" className="mo-btn mo-btn-sm" onClick={onResetHomeBlocks}>
              重置默认
            </button>
          )}
          <button
            type="button"
            className={`mo-btn mo-btn-sm ${editMode ? 'mo-btn-primary' : ''}`}
            onClick={() => setEditMode((v) => !v)}
          >
            {editMode ? '完成布局 ✓' : '⊞ 编辑布局'}
          </button>
        </div>
      </div>

      {/* Block Library Dock */}
      <AnimatePresence initial={false}>
        {editMode && (
          <m.div
            key="bento-dock"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div className="mo-bento-dock">
              <div className="mo-bento-dock-row">
                <span style={{ fontSize: 12, fontWeight: 600 }}>积木库（点击添加或隐藏）</span>
                <span className="mo-muted mo-mono" style={{ fontSize: 11 }}>
                  {visibleBlocks.length} / {homeBlocks.length} 已启用
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {homeBlocks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`mo-tag ${b.visible ? 'active' : ''}`}
                    onClick={() => toggleBlockVisible(b.id)}
                  >
                    {b.visible ? '✓ ' : '+ '}
                    {BLOCK_LABELS[b.id]}
                  </button>
                ))}
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* 12-Column Sortable Bento Grid */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={visibleBlocks.map((b) => b.id)} strategy={rectSortingStrategy}>
          <div className="mo-bento-grid">
            {visibleBlocks.map((block) => (
              <SortableBentoItem
                key={block.id}
                id={block.id}
                label={BLOCK_LABELS[block.id]}
                span={block.span}
                editMode={editMode}
                onChangeSpan={(span) => changeSpan(block.id, span)}
                onHide={() => toggleBlockVisible(block.id)}
              >
                {renderBlockBody(block)}
              </SortableBentoItem>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};
