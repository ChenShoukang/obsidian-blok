import React, { useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { ByokConfig, MemoItem, OracleMessage, ShelfItem } from '../types';

interface OracleModuleProps {
  memos: MemoItem[];
  shelf: ShelfItem[];
  config: ByokConfig;
  onConfigChange: (next: ByokConfig) => void;
  messages: OracleMessage[];
  setMessages: React.Dispatch<React.SetStateAction<OracleMessage[]>>;
  compact?: boolean;
  pinnedOnHome?: boolean;
  onTogglePinHome?: () => void;
  onExpandFull?: () => void;
}

export const OracleModule: React.FC<OracleModuleProps> = ({
  memos,
  shelf,
  config,
  onConfigChange,
  messages,
  setMessages,
  compact = false,
  pinnedOnHome = true,
  onTogglePinHome,
  onExpandFull,
}) => {
  const [showConfig, setShowConfig] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);

  const synthesizeLocalReply = (prompt: string): { text: string; citations: string[] } => {
    const topTags = Array.from(new Set(memos.flatMap((m) => m.tags))).slice(0, 5);
    const totalHours = shelf.reduce((acc, s) => acc + (s.hoursPlayed || 0), 0);
    const topRated = shelf.filter((s) => s.rating === 5).map((s) => `《${s.title}》`);
    const latestMemo = memos[0];

    if (prompt.includes('周报') || prompt.includes('复盘')) {
      return {
        text: [
          '╭──────────────────────────────────────────────╮',
          '│  个人周报 · 2026 年第 50 周                  │',
          '╰──────────────────────────────────────────────╯',
          '',
          '一、高频主题',
          `    本周累计记录 ${memos.length} 条笔记，主要标签：${topTags.map((t) => `#${t}`).join(' ')}。`,
          `    最近一条思考：「${latestMemo?.content.slice(0, 44) || '持续沉淀中'}…」`,
          '',
          '二、书影音与娱乐',
          `    · 累计归档 ${shelf.length} 部作品，五星偏爱：${topRated.slice(0, 3).join('、') || '暂无'}`,
          `    · 游戏累计游玩：${totalHours.toFixed(1)} 小时`,
          '',
          '三、下周待办建议',
          '    [ ] 梳理 12 月卷中的读书随笔，提炼为长期笔记',
          '    [ ] 继续推进《设计心理学》剩余章节',
        ].join('\n'),
        citations: ['[[2026-12.md]]', '[[设计心理学]]', '[[极乐迪斯科]]'],
      };
    }

    if (prompt.includes('口味') || prompt.includes('书影音')) {
      return {
        text: [
          '◈ 书影音游偏好分析',
          '',
          `五星高分集中于：${topRated.join(' / ')}。`,
          '· 风格特征：偏爱强世界观建筑感、克制氛围与深度文本叙事。',
          '· 延伸片单与书单：',
          '  1. [观影] 《降临》',
          '  2. [游戏] 《肯塔基零号公路》',
          '  3. [读书] 《看不见的城市》',
        ].join('\n'),
        citations: shelf.slice(0, 3).map((s) => `[[${s.title}]]`),
      };
    }

    return {
      text: [
        `◈ 笔记库检索 · 「${prompt}」`,
        '',
        `最相关记录位于 ${latestMemo?.volume || '2026-12'}.md：`,
        `> ${latestMemo?.content || '暂无记录'}`,
      ].join('\n'),
      citations: ['[[2026-12.md]]', '[[2026-11.md]]'],
    };
  };

  const streamReply = (fullText: string, citations: string[]) => {
    const id = `a-${Date.now()}`;
    const timestamp = new Date().toTimeString().slice(0, 8);
    setMessages((prev) => [...prev, { id, role: 'assistant', content: '', citations, timestamp }]);

    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 7;
      const slice = fullText.slice(0, idx);
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, content: slice } : m))
      );
      if (idx >= fullText.length) {
        window.clearInterval(timer);
        setStreaming(false);
      }
    }, 18);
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

    if (config.apiKey.trim()) {
      try {
        const contextSummary = [
          '近期笔记：',
          ...memos.slice(0, 8).map((m) => `- [${m.createdAt.slice(0, 10)}] ${m.content}`),
          '书影音游：',
          ...shelf.map((s) => `- [${s.category}] ${s.title} (${s.rating}星): ${s.review}`),
        ].join('\n');

        const res = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey.trim()}`,
          },
          body: JSON.stringify({
            model: config.model || 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content:
                  '你是个人知识库助手，请用简洁、克制的中文纯文本风格回答，结合以下个人笔记数据。\n\n' +
                  contextSummary,
              },
              { role: 'user', content: q },
            ],
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content || '无返回内容';
        streamReply(reply, [`[[${config.model}]]`]);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        streamReply(`接口请求失败（${msg}）`, ['[[错误]]']);
        return;
      }
    }

    const { text, citations } = synthesizeLocalReply(q);
    streamReply(text, citations);
  };

  const card = (
    <AsciiBox
      title="AI 助手"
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
            onClick={() => handleSend(preset)}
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
            {m.citations && m.citations.length > 0 && (
              <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {m.citations.map((c) => (
                  <span key={c} className="mo-pill">
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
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
