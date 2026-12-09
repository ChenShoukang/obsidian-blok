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
import { SortableBentoItem } from '../components/SortableBentoItem';
import {
  BentoSpan,
  ByokConfig,
  ClipItem,
  CompanionMode,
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
} from '../types';
import { buildRealHeatmap, getIsoWeekAndYearProgress } from '../utils/dateMetrics';
import { isCardDue } from '../utils/fsrs';
import { OracleModule } from './OracleModule';

interface OverviewModuleProps {
  theme: ThemeId;
  memos: MemoItem[];
  shelf: ShelfItem[];
  clips: ClipItem[];
  cards: ReviewCard[];
  todos: TodoItem[];
  homeBlocks: HomeBlockConfig[];
  onUpdateHomeBlocks: (next: HomeBlockConfig[]) => void;
  onResetHomeBlocks: () => void;
  companionMode: CompanionMode;
  setCompanionMode: (m: CompanionMode) => void;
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
  { id: 'cat', label: '宠物' },
  { id: 'bonsai', label: '种树' },
  { id: 'waves', label: '光环' },
];

const BLOCK_LABELS: Record<HomeBlockId, string> = {
  clock: '时钟速记',
  companion: '宠物与种树',
  stats: '数据概览',
  heatmap: '活跃矩阵',
  todos: '今日待办',
  'recent-memos': '近期笔记',
  'recent-shelf': '近期影音',
  oracle: 'AI 助手',
};

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  theme,
  memos,
  shelf,
  clips,
  cards,
  todos,
  homeBlocks,
  onUpdateHomeBlocks,
  onResetHomeBlocks,
  companionMode,
  setCompanionMode,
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
    () => buildRealHeatmap(memos, clips, cards),
    [memos, clips, cards]
  );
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

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const secStep = Math.round((now.getSeconds() / 59) * 26);
  const secRuler = '━'.repeat(secStep) + '●' + '┄'.repeat(26 - secStep);

  const renderBlockBody = (block: HomeBlockConfig) => {
    switch (block.id) {
      case 'clock':
        return (
          <div className="mo-clock-block">
            <div>
              <div className="mo-hero-eyebrow">
                <span className="mo-live-dot" />
                <span>
                  {now.toISOString().slice(0, 10)} · {WEEKDAYS[now.getDay()]} · 第 {isoWeek} 周 ({yearPct}%)
                </span>
              </div>

              <div className="mo-clock-display">
                <span className="mo-clock-hm">
                  {hh}:{mm}
                </span>
                <span className="mo-clock-sec">:{ss}</span>
              </div>

              <div className="mo-pulse-ruler">
                <span className="mo-accent">{secRuler.slice(0, secStep + 1)}</span>
                <span>{secRuler.slice(secStep + 1)}</span>
              </div>
            </div>

            <form onSubmit={handleQuickSubmit} style={{ display: 'flex', gap: 8 }}>
              <input
                className="mo-input"
                placeholder="随手记一条笔记，支持 #标签..."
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
              <div className="mo-stat-label">笔记</div>
              <div className="mo-stat-val">
                {String(memos.length).padStart(2, '0')}
                <span className="mo-muted" style={{ fontSize: 12, marginLeft: 5 }}>条</span>
              </div>
            </div>
            <div className="mo-stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('shelf')}>
              <div className="mo-stat-label">影音</div>
              <div className="mo-stat-val">
                {String(shelf.length).padStart(2, '0')}
                <span className="mo-muted" style={{ fontSize: 12, marginLeft: 5 }}>部</span>
              </div>
            </div>
            <div className="mo-stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('review')}>
              <div className="mo-stat-label">待复习</div>
              <div className="mo-stat-val">
                <span className={dueCount > 0 ? 'mo-accent' : ''}>
                  {String(dueCount).padStart(2, '0')}
                </span>
                <span className="mo-muted" style={{ fontSize: 12, marginLeft: 5 }}>张</span>
              </div>
            </div>
            <div className="mo-stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('clips')}>
              <div className="mo-stat-label">未读阅读</div>
              <div className="mo-stat-val">
                {String(unreadClips).padStart(2, '0')}
                <span className="mo-muted" style={{ fontSize: 12, marginLeft: 5 }}>篇</span>
              </div>
            </div>
          </div>
        );

      case 'heatmap':
        return (
          <AsciiBox
            title="活跃矩阵"
            glyph="▦"
            rightSlot={
              <span className="mo-muted mo-mono" style={{ fontSize: 11 }}>
                {hoverDay ? `${hoverDay.date} · ${hoverDay.count} 条` : '过去 52 周记录分布'}
              </span>
            }
          >
            <div className="mo-heatmap-scroll">
              <div className="mo-heatmap-grid">
                {weeks.map((week, wi) => (
                  <div className="mo-heat-col" key={wi}>
                    {week.map((day) => (
                      <div
                        key={day.date}
                        className="mo-heat-cell"
                        data-lv={day.level}
                        onMouseEnter={() => setHoverDay({ date: day.date, count: day.count })}
                        onMouseLeave={() => setHoverDay(null)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </AsciiBox>
        );

      case 'todos':
        return (
          <AsciiBox
            title="今日待办"
            glyph="☑"
            rightSlot={
              <span className="mo-muted mo-mono" style={{ fontSize: 11 }}>
                {doneTodos} / {todos.length}
              </span>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {todos.length === 0 ? (
                <div className="mo-muted" style={{ padding: '14px 4px', fontSize: 12.5 }}>
                  暂无待办
                </div>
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
                        {t.done ? '[x]' : '[ ]'}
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

            <form onSubmit={handleTodoSubmit} style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <input
                className="mo-input"
                placeholder="添加新待办..."
                value={todoDraft}
                onChange={(e) => setTodoDraft(e.target.value)}
              />
              <button type="submit" className="mo-btn">
                添加
              </button>
            </form>
          </AsciiBox>
        );

      case 'recent-memos':
        return (
          <AsciiBox
            title="近期笔记"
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
                <div className="mo-muted" style={{ padding: '14px 4px', fontSize: 12.5 }}>
                  暂无笔记
                </div>
              ) : (
                memos.slice(0, 3).map((m, idx) => (
                  <div
                    key={m.id}
                    style={{
                      paddingTop: idx === 0 ? 0 : 12,
                      borderTop: idx === 0 ? 'none' : '1px solid var(--mo-border)',
                    }}
                  >
                    <div className="mo-memo-meta" style={{ marginBottom: 4 }}>
                      <span>
                        {m.mood} {m.createdAt.slice(5, 16).replace('T', ' ')}
                      </span>
                      <span>{m.tags.map((t) => `#${t}`).join(' ')}</span>
                    </div>
                    <div className="mo-memo-content" style={{ fontSize: 13 }}>
                      {m.content}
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
                <div className="mo-muted" style={{ padding: '14px 4px', fontSize: 12.5 }}>
                  暂无影音记录
                </div>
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
                      borderTop: idx === 0 ? 'none' : '1px solid var(--mo-border)',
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
            : `${visibleBlocks.length} 个主页积木`}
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

      {/* Block Library Dock (Spring Smooth Unfold) */}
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
