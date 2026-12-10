import React, { useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import {
  ByokConfig,
  ClipItem,
  MemoItem,
  OracleMessage,
  ReviewCard,
  ShelfItem,
  TodoItem,
  VaultSearchHit,
} from '../types';
import { getIsoWeekAndYearProgress } from '../utils/dateMetrics';
import { isCardDue } from '../utils/fsrs';

interface OracleModuleProps {
  memos: MemoItem[];
  shelf: ShelfItem[];
  todos: TodoItem[];
  clips: ClipItem[];
  cards: ReviewCard[];
  config: ByokConfig;
  onConfigChange: (next: ByokConfig) => void;
  messages: OracleMessage[];
  setMessages: (updater: OracleMessage[] | ((prev: OracleMessage[]) => OracleMessage[])) => void;
  onClearMessages: () => void;
  onSearchVaultNotes?: (query: string) => Promise<VaultSearchHit[]>;
  onOpenVaultFile?: (path: string) => Promise<void>;
  onSaveReplyToNote?: (content: string) => Promise<void>;
  compact?: boolean;
  pinnedOnHome?: boolean;
  onTogglePinHome?: () => void;
  onExpandFull?: () => void;
}

export const OracleModule: React.FC<OracleModuleProps> = ({
  memos,
  shelf,
  todos,
  clips,
  cards,
  config,
  onConfigChange,
  messages,
  setMessages,
  onClearMessages,
  onSearchVaultNotes,
  onOpenVaultFile,
  onSaveReplyToNote,
  compact = false,
  pinnedOnHome = true,
  onTogglePinHome,
  onExpandFull,
}) => {
  const [showConfig, setShowConfig] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);

  const synthesizeLocalReply = (
    prompt: string,
    vaultHits: VaultSearchHit[]
  ): { text: string; citations: string[]; citationPaths: Record<string, string> } => {
    const citationPaths: Record<string, string> = {};
    vaultHits.forEach((h) => {
      citationPaths[`[[${h.basename}]]`] = h.path;
    });
    const { isoWeek } = getIsoWeekAndYearProgress();
    const topTags = Array.from(new Set(memos.flatMap((m) => m.tags))).slice(0, 5);
    const totalHours = shelf.reduce((acc, s) => acc + (s.hoursPlayed || 0), 0);
    const topRated = shelf.filter((s) => s.rating === 5).map((s) => `《${s.title}》`);
    const latestMemo = memos[0];
    const pendingTodos = todos.filter((t) => !t.done);
    const dueCards = cards.filter((c) => isCardDue(c)).length;
    const unreadClips = clips.filter((c) => !c.read).length;

    if (prompt.includes('周报') || prompt.includes('复盘')) {
      return {
        text: [
          '┌──────────────────────────────────────────────┐',
          `│  个人周报 · ${new Date().getFullYear()} 年第 ${String(isoWeek).padStart(2, '0')} 周                  │`,
          '└──────────────────────────────────────────────┘',
          '',
          '一、记录与主题',
          `    累计记录 ${memos.length} 条笔记，高频标签：${topTags.map((t) => `#${t}`).join(' ') || '暂无'}。`,
          `    最新思考：「${latestMemo?.content.slice(0, 44) || '持续沉淀中'}…」`,
          '',
          '二、阅读、复习与影音',
          `    · 书影音游：${shelf.length} 部（五星偏爱：${topRated.slice(0, 3).join('、') || '暂无'}，游戏 ${totalHours.toFixed(1)}h）`,
          `    · 未读文章：${unreadClips} 篇 · 待复习卡片：${dueCards} 张`,
          '',
          '三、待推进事项',
          ...(pendingTodos.length > 0
            ? pendingTodos.slice(0, 3).map((t) => `    [ ] ${t.text}`)
            : ['    [×] 今日待办已全部清空']),
        ].join('\n'),
        citations: ['[[笔记]]', '[[待办]]', '[[影音]]', ...vaultHits.slice(0, 2).map((h) => `[[${h.basename}]]`)],
        citationPaths,
      };
    }

    if (prompt.includes('口味') || prompt.includes('书影音')) {
      return {
        text: [
          '◈ 书影音游偏好分析',
          '',
          `五星高分集中于：${topRated.join(' / ') || '暂无评分记录'}。`,
          '· 风格特征：偏爱强世界观建筑感、克制氛围与深度文本叙事。',
          '· 延伸片单与书单：',
          '  1. [观影] 《降临》',
          '  2. [游戏] 《肯塔基零号公路》',
          '  3. [读书] 《看不见的城市》',
        ].join('\n'),
        citations: shelf.slice(0, 3).map((s) => `[[${s.title}]]`),
        citationPaths,
      };
    }

    if (vaultHits.length > 0) {
      return {
        text: [
          `◈ 库内检索 · 「${prompt}」（命中 ${vaultHits.length} 篇）`,
          '',
          ...vaultHits.flatMap((h, i) => [
            `${i + 1}. [[${h.basename}]]（${h.path}）`,
            `   > ${h.snippet}`,
            '',
          ]),
        ].join('\n'),
        citations: vaultHits.map((h) => `[[${h.basename}]]`),
        citationPaths,
      };
    }

    return {
      text: [
        `◈ 笔记库检索 · 「${prompt}」`,
        '',
        `最相关记录位于 ${latestMemo?.volume || '当前卷'}.md：`,
        `> ${latestMemo?.content || '暂无记录'}`,
        '',
        `当前还有 ${pendingTodos.length} 项未完成待办、${dueCards} 张到期复习卡与 ${unreadClips} 篇未读阅读。`,
      ].join('\n'),
      citations: ['[[笔记]]', '[[阅读]]', '[[复习]]'],
      citationPaths,
    };
  };

  const streamSimulatedReply = (
    fullText: string,
    citations: string[],
    citationPaths?: Record<string, string>
  ) => {
    const id = `a-${Date.now()}`;
    const timestamp = new Date().toTimeString().slice(0, 8);
    setMessages((prev) => [
      ...prev,
      { id, role: 'assistant', content: '', citations, citationPaths, timestamp },
    ]);

    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 8;
      const slice = fullText.slice(0, idx);
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, content: slice } : m))
      );
      if (idx >= fullText.length) {
        window.clearInterval(timer);
        setStreaming(false);
      }
    }, 16);
  };

  const handleSend = async (promptText?: string) => {
    const q = (promptText ?? input).trim();
    if (!q || streaming) return;

    const userMsg: OracleMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: new Date().toTimeString().slice(0, 8),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!promptText) setInput('');
    setStreaming(true);

    // Search actual Obsidian Vault notes for real grounded context
    const vaultHits = onSearchVaultNotes ? await onSearchVaultNotes(q) : [];
    const vaultCitationPaths: Record<string, string> = {};
    vaultHits.forEach((h) => {
      vaultCitationPaths[`[[${h.basename}]]`] = h.path;
    });

    if (config.apiKey.trim()) {
      const assistantId = `a-${Date.now()}`;
      const timestamp = new Date().toTimeString().slice(0, 8);

      try {
        const contextSummary = [
          ...(vaultHits.length > 0
            ? [
                '【Obsidian 库相关笔记】',
                ...vaultHits.map((h) => `- [[${h.basename}]] (${h.path}): ${h.snippet}`),
              ]
            : []),
          '【近期笔记】',
          ...memos.slice(0, 8).map((m) => `- [${m.createdAt.slice(0, 10)}] ${m.content}`),
          '【今日待办】',
          ...todos.map((t) => `- [${t.done ? 'x' : ' '}] ${t.text}`),
          '【书影音游】',
          ...shelf.slice(0, 8).map((s) => `- [${s.category}] ${s.title} (${s.rating}星): ${s.review}`),
          '【阅读收藏】',
          ...clips.slice(0, 5).map((c) => `- [${c.read ? '已读' : '未读'}] ${c.title}: ${c.excerpt}`),
          `【复习队列】共 ${cards.length} 张卡，今日待复习 ${cards.filter((c) => isCardDue(c)).length} 张。`,
        ].join('\n');

        const res = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey.trim()}`,
          },
          body: JSON.stringify({
            model: config.model || 'gpt-4o-mini',
            stream: true,
            messages: [
              {
                role: 'system',
                content:
                  '你是个人知识库助手，请用简洁、克制的中文纯文本风格回答，结合以下个人实时数据与库内笔记。\n\n' +
                  contextSummary,
              },
              { role: 'user', content: q },
            ],
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const contentType = res.headers.get('content-type') || '';
        const citations = [
          `[[${config.model}]]`,
          ...vaultHits.map((h) => `[[${h.basename}]]`),
        ];
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: 'assistant',
            content: '',
            citations,
            citationPaths: vaultCitationPaths,
            timestamp,
          },
        ]);

        // True SSE streaming parser
        if (contentType.includes('text/event-stream') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let fullReply = '';

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const payload = line.slice(5).trim();
              if (payload === '[DONE]') continue;
              try {
                const json = JSON.parse(payload);
                const delta = json?.choices?.[0]?.delta?.content;
                if (typeof delta === 'string') {
                  fullReply += delta;
                  const snap = fullReply;
                  setMessages((prev) =>
                    prev.map((m) => (m.id === assistantId ? { ...m, content: snap } : m))
                  );
                }
              } catch {
                // Ignore partial JSON chunk
              }
            }
          }
          setStreaming(false);
          return;
        }

        // Fallback if endpoint ignored stream:true and returned standard JSON
        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content || '无返回内容';
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m))
        );
        setStreaming(false);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        streamSimulatedReply(`接口请求失败（${msg}）`, ['[[错误]]']);
        return;
      }
    }

    const { text, citations, citationPaths } = synthesizeLocalReply(q, vaultHits);
    streamSimulatedReply(text, citations, citationPaths);
  };

  const card = (
    <AsciiBox
      title="AI 助手"
      code="ORACLE"
      glyph="✦"
      rightSlot={
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="mo-pill mo-pill-accent">
            {config.apiKey ? config.model : '本地索引'}
          </span>
          <button
            type="button"
            className="mo-btn mo-btn-sm"
            onClick={() => setShowConfig((v) => !v)}
          >
            {showConfig ? '收起配置' : '配置'}
          </button>
          {messages.length > 1 && (
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-ghost"
              onClick={onClearMessages}
            >
              清空
            </button>
          )}
          {compact && onExpandFull && (
            <button type="button" className="mo-btn mo-btn-sm" onClick={onExpandFull}>
              全屏 ↗
            </button>
          )}
          {onTogglePinHome && (
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-ghost"
              onClick={onTogglePinHome}
            >
              {compact ? '移出主页' : pinnedOnHome ? '已置入主页 ✓' : '置入主页'}
            </button>
          )}
        </div>
      }
    >
      {showConfig && (
        <div
          style={{
            marginBottom: 14,
            padding: 12,
            borderRadius: 'var(--mo-radius-sm)',
            background: 'var(--mo-bg)',
            border: '1px solid var(--mo-border)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 10,
          }}
        >
          <div>
            <div className="mo-muted" style={{ fontSize: 11, marginBottom: 4 }}>
              接口地址 (Base URL)
            </div>
            <input
              className="mo-input"
              value={config.baseUrl}
              onChange={(e) => onConfigChange({ ...config, baseUrl: e.target.value })}
              placeholder="https://api.deepseek.com/v1"
            />
          </div>
          <div>
            <div className="mo-muted" style={{ fontSize: 11, marginBottom: 4 }}>
              模型名称
            </div>
            <input
              className="mo-input"
              value={config.model}
              onChange={(e) => onConfigChange({ ...config, model: e.target.value })}
              placeholder="deepseek-chat"
            />
          </div>
          <div>
            <div className="mo-muted" style={{ fontSize: 11, marginBottom: 4 }}>
              API Key
            </div>
            <input
              className="mo-input"
              type="password"
              value={config.apiKey}
              onChange={(e) => onConfigChange({ ...config, apiKey: e.target.value })}
              placeholder="sk-..."
            />
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {[
          '生成本周生活周报',
          '分析我的书影音游口味',
          '串联近期笔记里的核心想法',
        ].map((preset) => (
          <button
            key={preset}
            type="button"
            className="mo-tag"
            onClick={() => void handleSend(preset)}
            disabled={streaming}
          >
            ▸ {preset}
          </button>
        ))}
      </div>

      <div
        className="mo-oracle-log"
        style={compact ? { minHeight: 160, maxHeight: 260 } : undefined}
      >
        {messages.map((m) => (
          <div key={m.id} className={`mo-msg ${m.role}`}>
            <div className="mo-memo-meta" style={{ marginBottom: 6 }}>
              <strong className={m.role === 'assistant' ? 'mo-accent' : ''}>
                {m.role === 'user' ? '> 我' : '◈ 助手'}
              </strong>
              <span>{m.timestamp}</span>
            </div>
            <div className="mo-msg-body">{m.content}</div>
            <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {m.citations?.map((c) => {
                  const targetPath = m.citationPaths?.[c];
                  return targetPath && onOpenVaultFile ? (
                    <button
                      key={c}
                      type="button"
                      className="mo-task-source-btn"
                      onClick={() => void onOpenVaultFile(targetPath)}
                      title={`打开 ${targetPath}`}
                    >
                      {c} ↗
                    </button>
                  ) : (
                    <span key={c} className="mo-pill">
                      {c}
                    </span>
                  );
                })}
              </div>
              {m.role === 'assistant' && m.content.trim() && onSaveReplyToNote && (
                <button
                  type="button"
                  className="mo-btn mo-btn-sm mo-btn-ghost"
                  onClick={() => void onSaveReplyToNote(m.content)}
                >
                  存为笔记 ↗
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        style={{ display: 'flex', gap: 8, marginTop: 12 }}
      >
        <input
          className="mo-input"
          placeholder="向个人笔记库提问..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={streaming}
        />
        <button type="submit" className="mo-btn mo-btn-primary" disabled={streaming}>
          {streaming ? '输出中...' : '发送'}
        </button>
      </form>
    </AsciiBox>
  );

  return compact ? card : <div className="mo-container">{card}</div>;
};
