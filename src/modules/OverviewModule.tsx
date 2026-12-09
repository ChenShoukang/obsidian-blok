import React, { useEffect, useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { AsciiCompanionCanvas } from '../components/AsciiCompanionCanvas';
import { generateHeatmapData } from '../data/seedData';
import {
  ByokConfig,
  ClipItem,
  CompanionMode,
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
import { isCardDue } from '../utils/fsrs';
import { OracleModule } from './OracleModule';

interface OverviewModuleProps {
  theme: ThemeId;
  memos: MemoItem[];
  shelf: ShelfItem[];
  clips: ClipItem[];
  cards: ReviewCard[];
  todos: TodoItem[];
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
  setOracleMessages: React.Dispatch<React.SetStateAction<OracleMessage[]>>;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const COMPANION_TABS: { id: CompanionMode; label: string }[] = [
  { id: 'cat', label: '宠物' },
  { id: 'bonsai', label: '种树' },
  { id: 'waves', label: '光环' },
];

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  theme,
  memos,
  shelf,
  clips,
  cards,
  todos,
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
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [quickText, setQuickText] = useState('');
  const [todoDraft, setTodoDraft] = useState('');
  const [hoverDay, setHoverDay] = useState<{ date: string; count: number } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const heatmap = useMemo(() => generateHeatmapData(Math.max(0, memos.length - 6)), [memos.length]);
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

  return (
    <div className="mo-container">
      {/* Unified Modern Hero Stage: Editorial Clock + Full-Bleed Generative ASCII Art */}
      <section className="mo-hero-stage">
        <div className="mo-hero-left">
          <div>
            <div className="mo-hero-eyebrow">
              <span className="mo-live-dot" />
              <span>
                {now.toISOString().slice(0, 10)} · {WEEKDAYS[now.getDay()]} · 第 50 周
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
              placeholder="随手记一条日记或闪念，支持 #标签..."
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
            />
            <button type="submit" className="mo-btn mo-btn-primary">
              记录
            </button>
          </form>
        </div>

        <div className="mo-hero-right">
          <div className="mo-canvas-controls">
            <div className="mo-segmented">
              {COMPANION_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`mo-seg-btn ${companionMode === tab.id ? 'active' : ''}`}
                  onClick={() => setCompanionMode(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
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
      </section>

      {/* Clean KPI Bento Strip */}
      <div className="mo-stats-strip">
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

      {/* Activity Heatmap */}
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

      {/* Bottom Bento Row: Clean Borderless Todo List + Recent Memos */}
      <div className="mo-two-col">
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
            {todos.map((t) => (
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
            ))}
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

        <AsciiBox
          title="近期笔记"
          glyph="≡"
          rightSlot={
            <button type="button" className="mo-btn mo-btn-sm mo-btn-ghost" onClick={() => onNavigate('stream')}>
              全部 →
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {memos.slice(0, 3).map((m, idx) => (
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
            ))}
          </div>
        </AsciiBox>
      </div>

      {/* Optional Embedded AI Assistant inside Home */}
      {pinOracleToHome ? (
        <OracleModule
          memos={memos}
          shelf={shelf}
          config={byokConfig}
          onConfigChange={onByokChange}
          messages={oracleMessages}
          setMessages={setOracleMessages}
          compact
          pinnedOnHome={pinOracleToHome}
          onTogglePinHome={onTogglePinOracle}
          onExpandFull={() => onNavigate('oracle')}
        />
      ) : (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="mo-btn mo-btn-sm mo-btn-ghost" onClick={onTogglePinOracle}>
            + 在主页显示 AI 助手
          </button>
        </div>
      )}
    </div>
  );
};
