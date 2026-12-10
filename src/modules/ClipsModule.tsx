import React, { useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { AsciiEmptyState } from '../components/AsciiEmptyState';
import { ClipItem, RssFeed } from '../types';
import { ASCII_EMPTY_ART } from '../utils/asciiArt';
import { parseRssXml } from '../utils/mediaSearch';
import { extractReadableArticleFromHtml } from '../utils/webClipper';

interface ClipsModuleProps {
  clips: ClipItem[];
  feeds: RssFeed[];
  fetchText?: (url: string) => Promise<string>;
  onAddClip: (clip: ClipItem) => void;
  onToggleRead: (id: string) => void;
  onDeleteClip: (id: string) => void;
  onAddFeed: (feed: RssFeed) => void;
  onUpdateFeedFetched: (id: string, dateStr: string) => void;
  onDeleteFeed: (id: string) => void;
  onConvertToCard: (clip: ClipItem, customExcerpt?: string) => void;
  onOpenVaultFile?: (path: string) => Promise<void>;
}

export const ClipsModule: React.FC<ClipsModuleProps> = ({
  clips,
  feeds,
  fetchText,
  onAddClip,
  onToggleRead,
  onDeleteClip,
  onAddFeed,
  onUpdateFeedFetched,
  onDeleteFeed,
  onConvertToCard,
  onOpenVaultFile,
}) => {
  const [tab, setTab] = useState<'all' | 'unread' | 'clip' | 'rss'>('all');
  const [showAddClip, setShowAddClip] = useState(false);
  const [showAddFeed, setShowAddFeed] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string>('');
  const [quickUrl, setQuickUrl] = useState('');
  const [clippingUrl, setClippingUrl] = useState(false);
  const [readingClip, setReadingClip] = useState<ClipItem | null>(null);

  // Clip form
  const [clipTitle, setClipTitle] = useState('');
  const [clipUrl, setClipUrl] = useState('');
  const [clipExcerpt, setClipExcerpt] = useState('');
  const [clipTags, setClipTags] = useState('');

  // Feed form
  const [feedTitle, setFeedTitle] = useState('');
  const [feedUrl, setFeedUrl] = useState('');

  const unreadCount = useMemo(() => clips.filter((c) => !c.read).length, [clips]);

  const filtered = useMemo(() => {
    return clips.filter((c) => {
      if (tab === 'unread') return !c.read;
      if (tab === 'clip') return c.kind === 'clip';
      if (tab === 'rss') return c.kind === 'rss';
      return true;
    });
  }, [clips, tab]);

  const handleSaveClip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clipTitle.trim()) return;
    let host = '网页剪藏';
    try {
      if (clipUrl.trim()) host = new URL(clipUrl.trim()).hostname.replace(/^www\./, '');
    } catch {
      // keep default source label
    }
    const tags = clipTags
      .split(/[,，\s#]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    onAddClip({
      id: `c-${Date.now()}`,
      title: clipTitle.trim(),
      url: clipUrl.trim(),
      source: host,
      excerpt: clipExcerpt.trim() || clipTitle.trim(),
      tags: tags.length ? tags : ['剪藏'],
      kind: 'clip',
      read: false,
      savedAt: new Date().toISOString().slice(0, 10),
    });

    setClipTitle('');
    setClipUrl('');
    setClipExcerpt('');
    setClipTags('');
    setShowAddClip(false);
  };

  const handleQuickWebClip = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUrl = quickUrl.trim();
    if (!targetUrl || clippingUrl) return;
    setClippingUrl(true);
    setSyncMsg('');
    try {
      const html = fetchText
        ? await fetchText(targetUrl)
        : await fetch(targetUrl).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.text();
          });
      const extracted = extractReadableArticleFromHtml(html, targetUrl);
      onAddClip({
        id: `c-${Date.now()}`,
        title: extracted.title,
        url: targetUrl,
        source: extracted.source,
        excerpt: extracted.excerpt,
        fullText: extracted.fullText,
        tags: ['网页剪藏', extracted.source],
        kind: 'clip',
        read: false,
        savedAt: new Date().toISOString().slice(0, 10),
      });
      setQuickUrl('');
      setSyncMsg(`✓ 已抓取正文并归档：「${extracted.title}」`);
    } catch {
      setSyncMsg('× 网页抓取失败（请检查链接或改用「+ 收藏文章」手动填入）');
    } finally {
      setClippingUrl(false);
    }
  };

  const handleCreateFeed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedTitle.trim() || !feedUrl.trim()) return;
    onAddFeed({
      id: `f-${Date.now()}`,
      title: feedTitle.trim(),
      url: feedUrl.trim(),
    });
    setFeedTitle('');
    setFeedUrl('');
    setShowAddFeed(false);
  };

  const handleFetchFeed = async (feed: RssFeed) => {
    setSyncingId(feed.id);
    setSyncMsg('');
    try {
      const xml = fetchText
        ? await fetchText(feed.url)
        : await fetch(feed.url).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.text();
          });

      const articles = parseRssXml(xml);
      const existingUrls = new Set(clips.map((c) => c.url));
      let added = 0;

      articles.slice(0, 5).forEach((art, idx) => {
        if (art.url && existingUrls.has(art.url)) return;
        onAddClip({
          id: `rss-${Date.now()}-${idx}`,
          title: art.title,
          url: art.url,
          source: feed.title,
          excerpt: art.excerpt,
          tags: ['RSS', feed.title],
          kind: 'rss',
          read: false,
          savedAt: art.publishedAt,
        });
        added++;
      });

      onUpdateFeedFetched(feed.id, new Date().toISOString().slice(0, 10));
      setSyncMsg(`✓ ${feed.title}：拉取 ${added} 篇新文章`);
    } catch {
      setSyncMsg(`× ${feed.title} 拉取失败`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleFetchAllFeeds = async () => {
    if (syncingAll || feeds.length === 0) return;
    setSyncingAll(true);
    let okCount = 0;
    for (const f of feeds) {
      setSyncingId(f.id);
      try {
        const xml = fetchText
          ? await fetchText(f.url)
          : await fetch(f.url).then((r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              return r.text();
            });
        const articles = parseRssXml(xml);
        const existingUrls = new Set(clips.map((c) => c.url));
        articles.slice(0, 4).forEach((art, idx) => {
          if (art.url && existingUrls.has(art.url)) return;
          onAddClip({
            id: `rss-${Date.now()}-${okCount}-${idx}`,
            title: art.title,
            url: art.url,
            source: f.title,
            excerpt: art.excerpt,
            tags: ['RSS', f.title],
            kind: 'rss',
            read: false,
            savedAt: art.publishedAt,
          });
        });
        onUpdateFeedFetched(f.id, new Date().toISOString().slice(0, 10));
        okCount++;
      } catch {
        // continue remaining feeds
      }
    }
    setSyncingId(null);
    setSyncingAll(false);
    setSyncMsg(`✓ 已完成刷新：${okCount} / ${feeds.length} 个订阅源`);
  };

  return (
    <div className="mo-container">
      {/* Quick Web Clipper Bar */}
      <AsciiBox title="一键网页剪藏" code="CLIPPER" glyph="✂">
        <form onSubmit={(e) => void handleQuickWebClip(e)} style={{ display: 'flex', gap: 8 }}>
          <input
            className="mo-input"
            placeholder="> 粘贴任意文章链接 (https://...) 自动提取正文并存为库内 .md ..."
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
          />
          <button
            type="submit"
            className="mo-btn mo-btn-primary"
            disabled={clippingUrl || !quickUrl.trim()}
            style={{ whiteSpace: 'nowrap' }}
          >
            {clippingUrl ? '抓取中...' : '抓取正文 ↵'}
          </button>
        </form>
      </AsciiBox>

      {/* RSS Subscription Strip */}
      <AsciiBox
        title={`RSS 订阅源（${feeds.length}）`}
        code="FEEDS"
        glyph="◎"
        rightSlot={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="mo-btn mo-btn-sm"
              disabled={syncingAll || feeds.length === 0}
              onClick={() => void handleFetchAllFeeds()}
            >
              {syncingAll ? '刷新中...' : '全部刷新'}
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm"
              onClick={() => setShowAddFeed((v) => !v)}
            >
              {showAddFeed ? '收起' : '+ 添加订阅'}
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-primary"
              onClick={() => setShowAddClip((v) => !v)}
            >
              {showAddClip ? '收起' : '+ 收藏文章'}
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {feeds.length === 0 ? (
            <span className="mo-muted" style={{ fontSize: 12 }}>
              暂无订阅源，点击右上角「+ 添加订阅」
            </span>
          ) : (
            feeds.map((f) => (
              <div
                key={f.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '5px 10px',
                  border: '1px solid var(--mo-border)',
                  background: 'var(--mo-bg)',
                  fontSize: 12,
                }}
              >
                <strong>{f.title}</strong>
                {f.lastFetched && (
                  <span className="mo-muted mo-mono" style={{ fontSize: 10 }}>
                    {f.lastFetched.slice(5)}
                  </span>
                )}
                <button
                  type="button"
                  className="mo-btn mo-btn-sm"
                  style={{ padding: '2px 7px' }}
                  disabled={syncingId === f.id}
                  onClick={() => handleFetchFeed(f)}
                >
                  {syncingId === f.id ? '拉取中...' : '刷新'}
                </button>
                <button
                  type="button"
                  className="mo-btn mo-btn-sm mo-btn-ghost"
                  style={{ padding: '2px 5px' }}
                  onClick={() => onDeleteFeed(f.id)}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>

        {syncMsg && (
          <div className="mo-accent" style={{ fontSize: 11.5, marginTop: 10 }}>
            {syncMsg}
          </div>
        )}

        {showAddFeed && (
          <form
            onSubmit={handleCreateFeed}
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px dashed var(--mo-border)',
              display: 'grid',
              gridTemplateColumns: '1fr 1.6fr auto',
              gap: 8,
            }}
          >
            <input
              className="mo-input"
              placeholder="订阅源名称"
              value={feedTitle}
              onChange={(e) => setFeedTitle(e.target.value)}
              required
            />
            <input
              className="mo-input"
              placeholder="RSS / Atom XML 地址"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              required
            />
            <button type="submit" className="mo-btn mo-btn-primary">
              订阅 ↵
            </button>
          </form>
        )}

        {showAddClip && (
          <form
            onSubmit={handleSaveClip}
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px dashed var(--mo-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                className="mo-input"
                placeholder="文章标题"
                value={clipTitle}
                onChange={(e) => setClipTitle(e.target.value)}
                required
              />
              <input
                className="mo-input"
                placeholder="原文链接 (https://...)"
                value={clipUrl}
                onChange={(e) => setClipUrl(e.target.value)}
              />
            </div>
            <textarea
              className="mo-textarea"
              rows={2}
              placeholder="核心摘录或笔记..."
              value={clipExcerpt}
              onChange={(e) => setClipExcerpt(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="mo-input"
                placeholder="标签（空格或逗号分隔）"
                value={clipTags}
                onChange={(e) => setClipTags(e.target.value)}
              />
              <button type="submit" className="mo-btn mo-btn-primary" style={{ whiteSpace: 'nowrap' }}>
                保存收藏 ↵
              </button>
            </div>
          </form>
        )}
      </AsciiBox>

      {/* Filter Bar */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'all', label: `全部 (${clips.length})` },
            { id: 'unread', label: `未读 (${unreadCount})` },
            { id: 'clip', label: '文章收藏' },
            { id: 'rss', label: 'RSS 订阅' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mo-icon-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Article / Clip Stream */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {filtered.length === 0 ? (
          <AsciiBox title="收件箱" code="INBOX" glyph="∅">
            <AsciiEmptyState
              art={ASCII_EMPTY_ART.reading}
              title="阅读收件箱为空"
              subtitle="在上方粘贴网页链接一键抓取正文，或添加 RSS 订阅源"
              actionLabel="+ 手动收藏"
              onAction={() => setShowAddClip(true)}
              secondaryLabel="+ 添加 RSS"
              onSecondary={() => setShowAddFeed(true)}
            />
          </AsciiBox>
        ) : (
          filtered.map((item) => (
            <article
              key={item.id}
              className="mo-memo-card"
              style={{ opacity: item.read ? 0.68 : 1 }}
            >
              <div className="mo-memo-meta">
                <span>
                  <span className={item.read ? 'mo-muted' : 'mo-accent'}>
                    {item.read ? '○ 已读' : '● 未读'}
                  </span>{' '}
                  · {item.source} · {item.savedAt}
                </span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {item.tags.map((t) => (
                    <span key={t} className="mo-pill">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    {item.title} ↗
                  </a>
                ) : (
                  item.title
                )}
              </div>

              <div className="mo-memo-content" style={{ fontSize: 12.5, color: 'var(--mo-fg-soft)' }}>
                {item.excerpt}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 8,
                  marginTop: 10,
                  paddingTop: 8,
                  borderTop: '1px dashed var(--mo-border)',
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  className="mo-btn mo-btn-sm"
                  onClick={() => setReadingClip(item)}
                >
                  阅读器 ▤
                </button>
                {item.notePath && onOpenVaultFile && (
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm"
                    onClick={() => void onOpenVaultFile(item.notePath!)}
                  >
                    打开 .md ↗
                  </button>
                )}
                <button
                  type="button"
                  className="mo-btn mo-btn-sm"
                  onClick={() => onToggleRead(item.id)}
                >
                  {item.read ? '标为未读' : '标为已读'}
                </button>
                <button
                  type="button"
                  className="mo-btn mo-btn-sm"
                  onClick={() => onConvertToCard(item)}
                >
                  转为复习卡 ❖
                </button>
                <button
                  type="button"
                  className="mo-btn mo-btn-sm mo-btn-ghost"
                  onClick={() => onDeleteClip(item.id)}
                >
                  [×]
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Inline ASCII-Framed Distraction-Free Reader Modal */}
      {readingClip && (
        <div className="mo-overlay" onClick={() => setReadingClip(null)}>
          <div className="mo-modal mo-reader-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mo-box-header">
              <div className="mo-box-title" style={{ overflow: 'hidden' }}>
                <span className="mo-box-glyph">▤</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{readingClip.title}</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {readingClip.notePath && onOpenVaultFile && (
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm"
                    onClick={() => void onOpenVaultFile(readingClip.notePath!)}
                  >
                    在库中打开 ↗
                  </button>
                )}
                <button
                  type="button"
                  className="mo-btn mo-btn-sm"
                  onClick={() => setReadingClip(null)}
                >
                  关闭
                </button>
              </div>
            </div>
            <div className="mo-reader-body">
              <div className="mo-mono mo-muted" style={{ fontSize: 11 }}>
                {readingClip.source} · {readingClip.savedAt} · 点击任意段落可一键转为 FSRS 复习卡
              </div>
              {(readingClip.fullText || readingClip.excerpt)
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para, idx) => (
                  <div
                    key={idx}
                    className="mo-reader-para"
                    onClick={() => {
                      onConvertToCard(readingClip, para.replace(/^##\s*/, ''));
                      setReadingClip(null);
                    }}
                    title="点击此段落转为复习卡"
                    style={{ cursor: 'pointer' }}
                  >
                    {para}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
