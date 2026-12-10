import React, { useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { AsciiEmptyState } from '../components/AsciiEmptyState';
import { MemoItem } from '../types';
import { ASCII_EMPTY_ART } from '../utils/asciiArt';

interface StreamModuleProps {
  memos: MemoItem[];
  onAddMemo: (content: string, mood: MemoItem['mood']) => void;
  onUpdateMemo: (id: string, content: string, mood: MemoItem['mood']) => void;
  onDeleteMemo: (id: string) => void;
  onSyncFromVault?: (volume: string) => Promise<void>;
  onOpenVolumeInVault?: (volume: string) => Promise<void>;
  onPromoteToTodo?: (text: string) => void;
  onPromoteToCard?: (memo: MemoItem) => void;
}

const QUICK_TEMPLATES: { label: string; text: string; mood: MemoItem['mood'] }[] = [
  { label: '日终复盘', text: '#复盘 今日完成：\n今日收获：\n明日首要：', mood: '☾' },
  { label: '灵感速记', text: '#灵感 ', mood: '✦' },
  { label: '阅读摘录', text: '#摘录 「」—— ', mood: '☀' },
];

const MOODS: { glyph: MemoItem['mood']; label: string }[] = [
  { glyph: '☀', label: '晴朗' },
  { glyph: '✦', label: '灵感' },
  { glyph: '☁', label: '平静' },
  { glyph: '☾', label: '夜思' },
];

function formatVolumeLabel(vol: string): string {
  const [y, m] = vol.split('-');
  return `${y} 年 ${Number(m)} 月卷`;
}

export const StreamModule: React.FC<StreamModuleProps> = ({
  memos,
  onAddMemo,
  onUpdateMemo,
  onDeleteMemo,
  onSyncFromVault,
  onOpenVolumeInVault,
  onPromoteToTodo,
  onPromoteToCard,
}) => {
  const [draft, setDraft] = useState('');
  const [mood, setMood] = useState<MemoItem['mood']>('☀');
  const [activeTag, setActiveTag] = useState<string>('全部');
  const [query, setQuery] = useState('');
  const [showRawModal, setShowRawModal] = useState(false);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editMood, setEditMood] = useState<MemoItem['mood']>('☀');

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

  const latestVolume = groupedVolumes[0]?.[0] || new Date().toISOString().slice(0, 7);

  const obsidianMarkdown = useMemo(() => {
    const items = memos.filter((m) => m.volume === latestVolume);
    const lines = [
      '---',
      `title: ${formatVolumeLabel(latestVolume)}`,
      `entries: ${items.length}`,
      `updated: ${new Date().toISOString().slice(0, 10)}`,
      '---',
      '',
      `# ${formatVolumeLabel(latestVolume)}`,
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
  }, [memos, latestVolume]);

  const handlePost = () => {
    if (!draft.trim()) return;
    onAddMemo(draft.trim(), mood);
    setDraft('');
  };

  const startEdit = (m: MemoItem) => {
    setEditingId(m.id);
    setEditDraft(m.content);
    setEditMood(m.mood);
  };

  const commitEdit = () => {
    if (!editingId || !editDraft.trim()) return;
    onUpdateMemo(editingId, editDraft.trim(), editMood);
    setEditingId(null);
  };

  const handleDownloadMd = () => {
    const blob = new Blob([obsidianMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `日记卷-${latestVolume}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mo-container">
      <AsciiBox
        title="写笔记"
        code="STREAM"
        glyph="✎"
        rightSlot={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {onOpenVolumeInVault && (
              <button
                type="button"
                className="mo-btn mo-btn-sm"
                onClick={() => void onOpenVolumeInVault(latestVolume)}
              >
                在库中打开 ↗
              </button>
            )}
            {onSyncFromVault && (
              <button
                type="button"
                className="mo-btn mo-btn-sm"
                onClick={() => void onSyncFromVault(latestVolume)}
              >
                从库读取
              </button>
            )}
            <button type="button" className="mo-btn mo-btn-sm" onClick={() => setShowRawModal(true)}>
              查看源码
            </button>
            <button type="button" className="mo-btn mo-btn-sm" onClick={handleDownloadMd}>
              导出 .MD ↓
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              className="mo-tag"
              onClick={() => {
                setDraft(tpl.text);
                setMood(tpl.mood);
              }}
            >
              + {tpl.label}
            </button>
          ))}
        </div>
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
        <AsciiBox title="月度卷册" code="ARCHIVE" glyph="∅">
          <AsciiEmptyState
            art={ASCII_EMPTY_ART.notes}
            title="暂无笔记记录"
            subtitle="在上方直接写下想法，或点「+ 日终复盘」套用模板，自动同步至 Blok/日记卷/"
          />
        </AsciiBox>
      ) : (
        groupedVolumes.map(([volume, items]) => (
          <div key={volume} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="mo-volume-divider">
              <span>
                ◈ {formatVolumeLabel(volume)}（{items.length} 条）
              </span>
            </div>
            {items.map((m) => {
              const isEditing = editingId === m.id;
              return (
                <article key={m.id} className="mo-memo-card">
                  <div className="mo-memo-meta">
                    <span>
                      <strong className="mo-accent">[{m.mood}]</strong>{' '}
                      {m.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                      {m.tags.map((t) => (
                        <span key={t} className="mo-tag" onClick={() => setActiveTag(t)}>
                          #{t}
                        </span>
                      ))}
                      {!isEditing && onPromoteToTodo && (
                        <button
                          type="button"
                          className="mo-btn mo-btn-sm mo-btn-ghost"
                          onClick={() => onPromoteToTodo(m.content.slice(0, 80))}
                          title="转为今日待办"
                        >
                          →待办
                        </button>
                      )}
                      {!isEditing && onPromoteToCard && (
                        <button
                          type="button"
                          className="mo-btn mo-btn-sm mo-btn-ghost"
                          onClick={() => onPromoteToCard(m)}
                          title="转为 FSRS 复习卡"
                        >
                          →复习卡
                        </button>
                      )}
                      {!isEditing && (
                        <button
                          type="button"
                          className="mo-btn mo-btn-sm mo-btn-ghost"
                          onClick={() => startEdit(m)}
                        >
                          编辑
                        </button>
                      )}
                      <button
                        type="button"
                        className="mo-btn mo-btn-sm mo-btn-ghost"
                        onClick={() => onDeleteMemo(m.id)}
                        title="删除"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                      <textarea
                        className="mo-textarea"
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                            e.preventDefault();
                            commitEdit();
                          }
                        }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {MOODS.map((md) => (
                            <button
                              key={md.glyph}
                              type="button"
                              className={`mo-icon-btn ${editMood === md.glyph ? 'active' : ''}`}
                              onClick={() => setEditMood(md.glyph)}
                            >
                              {md.glyph}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="mo-btn mo-btn-sm" onClick={() => setEditingId(null)}>
                            取消
                          </button>
                          <button type="button" className="mo-btn mo-btn-sm mo-btn-primary" onClick={commitEdit}>
                            保存
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mo-memo-content">{m.content}</div>
                  )}
                </article>
              );
            })}
          </div>
        ))
      )}

      {showRawModal && (
        <div className="mo-overlay" onClick={() => setShowRawModal(false)}>
          <div className="mo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mo-box-header">
              <span>◈ 月度卷册 Markdown</span>
              <button type="button" className="mo-btn mo-btn-sm" onClick={() => setShowRawModal(false)}>
                关闭
              </button>
            </div>
            <div className="mo-box-body">
              <pre
                className="mo-selectable mo-mono"
                style={{
                  margin: 0,
                  padding: 12,
                  background: 'var(--mo-bg)',
                  border: '1px solid var(--mo-border)',
                  borderRadius: 'var(--mo-radius-sm)',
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
