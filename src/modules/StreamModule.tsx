import React, { useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { MemoItem } from '../types';

interface StreamModuleProps {
  memos: MemoItem[];
  onAddMemo: (content: string, mood: MemoItem['mood']) => void;
  onDeleteMemo: (id: string) => void;
}

const MOODS: { glyph: MemoItem['mood']; label: string }[] = [
  { glyph: '☀', label: '晴朗' },
  { glyph: '⚡', label: '灵感' },
  { glyph: '☁', label: '平静' },
  { glyph: '☾', label: '夜思' },
];

function formatVolumeLabel(vol: string): string {
  const [y, m] = vol.split('-');
  return `${y} 年 ${Number(m)} 月卷`;
}

export const StreamModule: React.FC<StreamModuleProps> = ({ memos, onAddMemo, onDeleteMemo }) => {
  const [draft, setDraft] = useState('');
  const [mood, setMood] = useState<MemoItem['mood']>('☀');
  const [activeTag, setActiveTag] = useState<string>('全部');
  const [query, setQuery] = useState('');
  const [showRawModal, setShowRawModal] = useState(false);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    memos.forEach((m) => m.tags.forEach((t) => set.add(t)));
    return ['全部', ...Array.from(set)];
  }, [memos]);

  const filtered = useMemo(() => {
    return memos.filter((m) => {
      const matchTag = activeTag === '全部' || m.tags.includes(activeTag);
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        m.content.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q));
      return matchTag && matchQuery;
    });
  }, [memos, activeTag, query]);

  const groupedVolumes = useMemo(() => {
    const map = new Map<string, MemoItem[]>();
    filtered.forEach((m) => {
      const arr = map.get(m.volume) || [];
      arr.push(m);
      map.set(m.volume, arr);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const obsidianMarkdown = useMemo(() => {
    const latestVol = groupedVolumes[0]?.[0] || '2026-12';
    const items = memos.filter((m) => m.volume === latestVol);
    const lines = [
      '---',
      `title: ${formatVolumeLabel(latestVol)}`,
      `entries: ${items.length}`,
      `updated: ${new Date().toISOString().slice(0, 10)}`,
      '---',
      '',
      `# ${formatVolumeLabel(latestVol)}`,
      '',
      ...items.flatMap((m) => [
        `## ${m.createdAt.slice(0, 16).replace('T', ' ')} [${m.mood}]`,
        `${m.content}`,
        m.tags.length ? m.tags.map((t) => `#${t}`).join(' ') : '',
        '',
        '---',
        '',
      ]),
    ];
    return lines.join('\n');
  }, [memos, groupedVolumes]);

  const handlePost = () => {
    if (!draft.trim()) return;
    onAddMemo(draft.trim(), mood);
    setDraft('');
  };

  const handleDownloadMd = () => {
    const blob = new Blob([obsidianMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `日记卷-${groupedVolumes[0]?.[0] || '2026-12'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mo-container">
      <AsciiBox
        title="写笔记"
        glyph="✎"
        rightSlot={
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="mo-btn mo-btn-sm" onClick={() => setShowRawModal(true)}>
              查看源码
            </button>
            <button type="button" className="mo-btn mo-btn-sm" onClick={handleDownloadMd}>
              导出 .MD ↓
            </button>
          </div>
        }
      >
        <textarea
          className="mo-textarea"
          rows={3}
          placeholder="写下此刻的想法，输入 #标签 自动归类，Ctrl + Enter 提交..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              handlePost();
            }
          }}
        />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span className="mo-muted" style={{ fontSize: 11 }}>
              心情
            </span>
            {MOODS.map((m) => (
              <button
                key={m.glyph}
                type="button"
                className={`mo-icon-btn ${mood === m.glyph ? 'active' : ''}`}
                onClick={() => setMood(m.glyph)}
              >
                {m.glyph} {m.label}
              </button>
            ))}
          </div>
          <button type="button" className="mo-btn mo-btn-primary" onClick={handlePost}>
            归档 ↵
          </button>
        </div>
      </AsciiBox>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`mo-tag ${activeTag === tag ? 'active' : ''}`}
              onClick={() => setActiveTag(tag)}
            >
              {tag === '全部' ? '全部' : `#${tag}`}
            </button>
          ))}
        </div>
        <div style={{ width: 220 }}>
          <input
            className="mo-input"
            style={{ padding: '5px 10px', fontSize: 12 }}
            placeholder="搜索关键词..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {groupedVolumes.length === 0 ? (
        <AsciiBox title="月度卷册" glyph="∅">
          <div className="mo-muted" style={{ textAlign: 'center', padding: '24px 0' }}>
            暂无匹配的记录
          </div>
        </AsciiBox>
      ) : (
        groupedVolumes.map(([volume, items]) => (
          <div key={volume} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="mo-volume-divider">
              <span>
                ◈ {formatVolumeLabel(volume)}（{items.length} 条）
              </span>
            </div>
            {items.map((m) => (
              <article key={m.id} className="mo-memo-card">
                <div className="mo-memo-meta">
                  <span>
                    <strong className="mo-accent">[{m.mood}]</strong>{' '}
                    {m.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {m.tags.map((t) => (
                      <span key={t} className="mo-tag" onClick={() => setActiveTag(t)}>
                        #{t}
                      </span>
                    ))}
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => onDeleteMemo(m.id)}
                      title="删除"
                    >
                      [×]
                    </button>
                  </div>
                </div>
                <div className="mo-memo-content">{m.content}</div>
              </article>
            ))}
          </div>
        ))
      )}

      {showRawModal && (
        <div className="mo-overlay" onClick={() => setShowRawModal(false)}>
          <div className="mo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mo-box-header">
              <span>◈ 月度卷册 Markdown</span>
              <button type="button" className="mo-btn mo-btn-sm" onClick={() => setShowRawModal(false)}>
                关闭 [×]
              </button>
            </div>
            <div className="mo-box-body">
              <pre
                className="mo-selectable"
                style={{
                  margin: 0,
                  padding: 12,
                  background: 'var(--mo-bg)',
                  border: '1px solid var(--mo-border)',
                  maxHeight: '55vh',
                  overflow: 'auto',
                  fontSize: 12,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {obsidianMarkdown}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
