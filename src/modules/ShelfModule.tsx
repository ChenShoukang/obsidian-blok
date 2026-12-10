import { LayoutGroup, m } from 'motion/react';
import React, { useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { AsciiEmptyState } from '../components/AsciiEmptyState';
import { AsciiPoster } from '../components/AsciiPoster';
import { MediaCategory, MediaStatus, PosterRenderMode, ShelfItem, ThemeId } from '../types';
import { ASCII_EMPTY_ART, renderAsciiBar } from '../utils/asciiArt';
import { MediaSearchHit, searchOnlineMedia } from '../utils/mediaSearch';

interface ShelfModuleProps {
  theme: ThemeId;
  shelf: ShelfItem[];
  posterMode: PosterRenderMode;
  setPosterMode: (mode: PosterRenderMode) => void;
  fetchImageAsDataUrl?: (url: string) => Promise<string | undefined>;
  onAddShelfItem: (item: ShelfItem) => void;
  onUpdateShelfItem: (item: ShelfItem) => void;
  onDeleteShelfItem: (id: string) => void;
  onOpenShelfNote?: (item: ShelfItem) => Promise<void>;
}

const STATUS_CN: Record<MediaStatus, string> = {
  active: '进行中',
  done: '已完成',
  wishlist: '想看/想玩',
};

const NEXT_STATUS: Record<MediaStatus, MediaStatus> = {
  wishlist: 'active',
  active: 'done',
  done: 'wishlist',
};

const CAT_CN: Record<MediaCategory, string> = {
  book: '读书',
  cinema: '观影',
  game: '游戏',
};

const RENDER_TABS: { id: PosterRenderMode; label: string }[] = [
  { id: 'ascii', label: '字符画' },
  { id: 'dither', label: '点阵' },
  { id: 'raw', label: '原图' },
];

export const ShelfModule: React.FC<ShelfModuleProps> = ({
  theme,
  shelf,
  posterMode,
  setPosterMode,
  fetchImageAsDataUrl,
  onAddShelfItem,
  onUpdateShelfItem,
  onDeleteShelfItem,
  onOpenShelfNote,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | MediaCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MediaStatus>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [editingItem, setEditingItem] = useState<ShelfItem | null>(null);
  const [shareItem, setShareItem] = useState<ShelfItem | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);

  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupHits, setLookupHits] = useState<MediaSearchHit[]>([]);
  const [lookupErr, setLookupErr] = useState('');

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [category, setCategory] = useState<MediaCategory>('cinema');
  const [status, setStatus] = useState<MediaStatus>('done');
  const [rating, setRating] = useState(5);
  const [hoursInput, setHoursInput] = useState('');
  const [review, setReview] = useState('');
  const [customImageUrl, setCustomImageUrl] = useState<string | undefined>(undefined);

  const filtered = useMemo(
    () =>
      shelf.filter(
        (s) =>
          (catFilter === 'all' || s.category === catFilter) &&
          (statusFilter === 'all' || s.status === statusFilter)
      ),
    [shelf, catFilter, statusFilter]
  );

  const games = useMemo(
    () => shelf.filter((s) => s.category === 'game' && (s.hoursPlayed || 0) > 0),
    [shelf]
  );
  const maxHours = Math.max(1, ...games.map((g) => g.hoursPlayed || 0));

  const resetForm = () => {
    setEditingItem(null);
    setTitle('');
    setSubtitle('');
    setYear(String(new Date().getFullYear()));
    setCategory('cinema');
    setStatus('done');
    setRating(5);
    setHoursInput('');
    setReview('');
    setCustomImageUrl(undefined);
    setLookupQuery('');
    setLookupHits([]);
    setLookupErr('');
  };

  const openEdit = (item: ShelfItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setSubtitle(item.subtitle);
    setYear(item.year);
    setCategory(item.category);
    setStatus(item.status);
    setRating(item.rating);
    setHoursInput(item.hoursPlayed ? String(item.hoursPlayed) : '');
    setReview(item.review);
    setCustomImageUrl(item.customImageUrl);
    setShowAdd(true);
  };

  const handleOnlineSearch = async () => {
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    setLookupErr('');
    try {
      const hits = await searchOnlineMedia(lookupQuery.trim(), category);
      setLookupHits(hits);
      if (hits.length === 0) setLookupErr('未检索到匹配结果');
    } catch {
      setLookupErr('在线检索失败');
    } finally {
      setLookupLoading(false);
    }
  };

  const applyHit = async (hit: MediaSearchHit) => {
    setTitle(hit.title);
    setSubtitle(hit.subtitle);
    setYear(hit.year);
    setCategory(hit.category);
    setLookupHits([]);

    if (hit.coverUrl) {
      // Cache cover as CORS-safe local DataURL when running inside Obsidian
      if (fetchImageAsDataUrl) {
        const localDataUrl = await fetchImageAsDataUrl(hit.coverUrl);
        setCustomImageUrl(localDataUrl || hit.coverUrl);
      } else {
        setCustomImageUrl(hit.coverUrl);
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsedHours = category === 'game' ? Number(hoursInput) || 0 : undefined;
    const progressLabel =
      category === 'game'
        ? `${(parsedHours || 0).toFixed(1)} 小时 · ${STATUS_CN[status]}`
        : category === 'book'
          ? status === 'done'
            ? '已读完'
            : status === 'active'
              ? '在读'
              : '想读'
          : status === 'done'
            ? '看过'
            : status === 'active'
              ? '在看'
              : '想看';

    if (editingItem) {
      onUpdateShelfItem({
        ...editingItem,
        title: title.trim(),
        subtitle: subtitle.trim() || '个人收藏',
        category,
        status,
        rating,
        year: year.trim() || String(new Date().getFullYear()),
        review: review.trim() || '已收纳入库。',
        progressLabel,
        hoursPlayed: parsedHours,
        customImageUrl,
      });
    } else {
      onAddShelfItem({
        id: `s-${Date.now()}`,
        title: title.trim(),
        subtitle: subtitle.trim() || '个人收藏',
        category,
        status,
        rating,
        year: year.trim() || String(new Date().getFullYear()),
        review: review.trim() || '已收纳入库。',
        progressLabel,
        hoursPlayed: parsedHours,
        posterSeed: category === 'book' ? 'design' : category === 'game' ? 'disco' : 'dune',
        customImageUrl,
      });
    }

    resetForm();
    setShowAdd(false);
  };

  const cycleStatus = (item: ShelfItem) => {
    const nextStatus = NEXT_STATUS[item.status];
    onUpdateShelfItem({
      ...item,
      status: nextStatus,
      progressLabel:
        item.category === 'game' && item.hoursPlayed
          ? `${item.hoursPlayed.toFixed(1)} 小时 · ${STATUS_CN[nextStatus]}`
          : STATUS_CN[nextStatus],
    });
  };

  const buildAsciiReviewCard = (item: ShelfItem): string => {
    const stars = '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating);
    const width = 42;
    const line = '─'.repeat(width);
    const pad = (text: string) => `│ ${text}`;
    return [
      `╭${line}╮`,
      pad(`blok 归档卡 · ${CAT_CN[item.category]}`),
      `├${line}┤`,
      pad(`作品：${item.title}`),
      pad(`创作者：${item.subtitle} (${item.year})`),
      pad(`评分：${stars}  (${item.rating}.0 / 5.0)`),
      pad(`进度：${item.progressLabel}`),
      `├${line}┤`,
      pad(`短评：${item.review}`),
      `╰${line}╯`,
    ].join('\n');
  };

  return (
    <div className="mo-container">
      <AsciiBox
        title="书影音游"
        glyph="◫"
        rightSlot={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <LayoutGroup id="blok-poster-mode">
              <div className="mo-segmented">
                {RENDER_TABS.map((tab) => {
                  const active = posterMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`mo-seg-btn ${active ? 'active' : ''}`}
                      onClick={() => setPosterMode(tab.id)}
                    >
                      {active && (
                        <m.span
                          layoutId="poster-mode-pill"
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
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-primary"
              onClick={() => {
                if (showAdd) {
                  setShowAdd(false);
                  resetForm();
                } else {
                  resetForm();
                  setShowAdd(true);
                }
              }}
            >
              {showAdd ? '收起' : '+ 新增 / 检索'}
            </button>
          </div>
        }
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['all', 'book', 'cinema', 'game'] as const).map((c) => (
              <button
                key={c}
                type="button"
                className={`mo-icon-btn ${catFilter === c ? 'active' : ''}`}
                onClick={() => setCatFilter(c)}
              >
                {c === 'all' ? `全部 (${shelf.length})` : CAT_CN[c]}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['all', 'active', 'done', 'wishlist'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`mo-tag ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'all' ? '全部状态' : STATUS_CN[st]}
              </button>
            ))}
          </div>
        </div>

        {showAdd && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px dashed var(--mo-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {!editingItem && (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select
                    className="mo-select"
                    style={{ width: 110 }}
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MediaCategory)}
                  >
                    <option value="cinema">观影</option>
                    <option value="book">读书</option>
                    <option value="game">游戏</option>
                  </select>
                  <input
                    className="mo-input"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder={`在线检索${CAT_CN[category]}自动填充海报与信息...`}
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleOnlineSearch();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="mo-btn"
                    disabled={lookupLoading}
                    onClick={() => void handleOnlineSearch()}
                  >
                    {lookupLoading ? '检索中...' : '在线匹配 ⌕'}
                  </button>
                </div>

                {lookupErr && <div className="mo-muted" style={{ fontSize: 11.5 }}>{lookupErr}</div>}

                {lookupHits.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                      gap: 8,
                    }}
                  >
                    {lookupHits.map((hit, i) => (
                      <button
                        key={i}
                        type="button"
                        className="mo-btn"
                        style={{
                          justifyContent: 'space-between',
                          textAlign: 'left',
                          padding: '8px 10px',
                          fontWeight: 400,
                        }}
                        onClick={() => void applyHit(hit)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {hit.title}
                          </div>
                          <div className="mo-muted" style={{ fontSize: 10.5 }}>
                            {hit.subtitle} · {hit.year}
                          </div>
                        </div>
                        <span className="mo-accent">+</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            <form
              onSubmit={handleSubmit}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 10,
              }}
            >
              <input
                className="mo-input"
                placeholder="作品名称"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <input
                className="mo-input"
                placeholder="作者 / 导演 / 工作室"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
              <input
                className="mo-input"
                placeholder="年份"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
              <select
                className="mo-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as MediaStatus)}
              >
                <option value="done">已完成</option>
                <option value="active">进行中</option>
                <option value="wishlist">想看 / 想玩</option>
              </select>
              <select
                className="mo-select"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {'★'.repeat(r)} ({r} 分)
                  </option>
                ))}
              </select>
              {category === 'game' && (
                <input
                  className="mo-input"
                  type="number"
                  step="0.5"
                  placeholder="游玩时长（小时）"
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                />
              )}
              <input
                className="mo-input"
                placeholder="一句话短评..."
                value={review}
                onChange={(e) => setReview(e.target.value)}
                style={{ gridColumn: '1 / -1' }}
              />
              <div
                style={{
                  gridColumn: '1 / -1',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <label className="mo-btn mo-btn-sm" style={{ cursor: 'pointer' }}>
                  上传本地封面图
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                  />
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {customImageUrl && <span className="mo-accent">✓ 封面已就绪</span>}
                  <button type="submit" className="mo-btn mo-btn-primary">
                    {editingItem ? '更新条目 ↵' : '保存入库 ↵'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </AsciiBox>

      {(catFilter === 'all' || catFilter === 'game') && games.length > 0 && (
        <AsciiBox title="Steam 游戏时长排行" code="HOURS" glyph="▮">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {games
              .slice()
              .sort((a, b) => (b.hoursPlayed || 0) - (a.hoursPlayed || 0))
              .map((g) => {
                const hrs = g.hoursPlayed || 0;
                const ratio = Math.max(0.06, hrs / maxHours);
                return (
                  <div
                    key={g.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '150px 1fr 74px',
                      alignItems: 'center',
                      gap: 14,
                      fontSize: 12.5,
                    }}
                  >
                    <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {g.title}
                    </span>
                    <span className="mo-mono" style={{ fontSize: 11.5, letterSpacing: '-0.02em', overflow: 'hidden' }}>
                      [{renderAsciiBar(ratio, 24, 'block')}]
                    </span>
                    <span className="mo-muted mo-mono" style={{ textAlign: 'right', fontSize: 11.5 }}>
                      {hrs.toFixed(1)} h
                    </span>
                  </div>
                );
              })}
          </div>
        </AsciiBox>
      )}

      {filtered.length === 0 ? (
        <AsciiBox title="书影音游" code="SHELF" glyph="∅">
          <AsciiEmptyState
            art={ASCII_EMPTY_ART.shelf}
            title="书影音游架为空"
            subtitle="支持 Open Library 与 iTunes 零密钥检索封面，并实时渲染为字符画 / 点阵海报"
            actionLabel="+ 新增 / 在线检索"
            onAction={() => setShowAdd(true)}
          />
        </AsciiBox>
      ) : (
        <div className="mo-shelf-grid">
          {filtered.map((item) => (
            <article key={item.id} className="mo-poster-card">
              <AsciiPoster item={item} mode={posterMode} theme={theme} />
              <div className="mo-poster-info">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <div className="mo-poster-title">{item.title}</div>
                  <span className="mo-accent mo-mono" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                    {'★'.repeat(item.rating)}
                    {'☆'.repeat(5 - item.rating)}
                  </span>
                </div>
                <div className="mo-muted" style={{ fontSize: 11 }}>
                  {item.subtitle} · {item.year} · {item.progressLabel}
                </div>
                <div className="mo-poster-review">{item.review}</div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 8,
                    borderTop: '1px solid var(--mo-border)',
                    marginTop: 4,
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    className="mo-pill"
                    style={{ cursor: 'pointer' }}
                    onClick={() => cycleStatus(item)}
                    title="点击切换状态"
                  >
                    {STATUS_CN[item.status]}
                  </button>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {onOpenShelfNote && (
                      <button
                        type="button"
                        className="mo-btn mo-btn-sm mo-btn-ghost"
                        onClick={() => void onOpenShelfNote(item)}
                        title="在 Obsidian 创建/打开专属读书影评笔记"
                      >
                        笔记↗
                      </button>
                    )}
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => openEdit(item)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => {
                        setShareItem(item);
                        setCopiedCard(false);
                      }}
                    >
                      卡片
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => onDeleteShelfItem(item.id)}
                      title="删除"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {shareItem && (
        <div className="mo-overlay" onClick={() => setShareItem(null)}>
          <div className="mo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mo-box-header">
              <span>◈ 字符评鉴卡</span>
              <button type="button" className="mo-btn mo-btn-sm" onClick={() => setShareItem(null)}>
                关闭
              </button>
            </div>
            <div className="mo-box-body">
              <pre
                className="mo-selectable mo-mono"
                style={{
                  margin: 0,
                  padding: 14,
                  background: 'var(--mo-bg)',
                  border: '1px solid var(--mo-border)',
                  borderRadius: 'var(--mo-radius-sm)',
                  fontSize: 12,
                  lineHeight: 1.5,
                  overflowX: 'auto',
                }}
              >
                {buildAsciiReviewCard(shareItem)}
              </pre>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button
                  type="button"
                  className="mo-btn mo-btn-primary"
                  onClick={() => {
                    navigator.clipboard?.writeText(buildAsciiReviewCard(shareItem));
                    setCopiedCard(true);
                  }}
                >
                  {copiedCard ? '✓ 已复制' : '复制卡片'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
