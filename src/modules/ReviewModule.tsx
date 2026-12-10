import React, { useEffect, useMemo, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { AsciiEmptyState } from '../components/AsciiEmptyState';
import { MemoItem, ReviewCard } from '../types';
import { ASCII_EMPTY_ART } from '../utils/asciiArt';
import {
  applyFsrsRating,
  computeRetrievability,
  FsrsRating,
  isCardDue,
  previewFsrsSchedules,
} from '../utils/fsrs';

interface ReviewModuleProps {
  cards: ReviewCard[];
  memos: MemoItem[];
  onUpdateCard: (card: ReviewCard) => void;
  onAddCard: (front: string, back: string, deck: string, sourcePath?: string) => void;
  onDeleteCard: (id: string) => void;
  onScanVaultCards?: () => Promise<number>;
  onOpenVaultFile?: (path: string) => Promise<void>;
}

export const ReviewModule: React.FC<ReviewModuleProps> = ({
  cards,
  memos,
  onUpdateCard,
  onAddCard,
  onDeleteCard,
  onScanVaultCards,
  onOpenVaultFile,
}) => {
  const [selectedDeck, setSelectedDeck] = useState<string>('全部');
  const [revealed, setRevealed] = useState(false);
  const [reviewedToday, setReviewedToday] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [showList, setShowList] = useState(false);
  const [scanningVault, setScanningVault] = useState(false);

  const [editingCard, setEditingCard] = useState<ReviewCard | null>(null);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [deck, setDeck] = useState('知识盒');

  const decks = useMemo(() => {
    const set = new Set<string>();
    cards.forEach((c) => set.add(c.deck));
    return ['全部', ...Array.from(set)];
  }, [cards]);

  const deckCards = useMemo(
    () => (selectedDeck === '全部' ? cards : cards.filter((c) => c.deck === selectedDeck)),
    [cards, selectedDeck]
  );

  const dueCards = useMemo(() => deckCards.filter((c) => isCardDue(c)), [deckCards]);
  const currentCard = dueCards[0] || null;

  const schedules = useMemo(
    () => (currentCard ? previewFsrsSchedules(currentCard) : []),
    [currentCard]
  );

  const handleRate = (rating: FsrsRating) => {
    if (!currentCard) return;
    const updated = applyFsrsRating(currentCard, rating);
    onUpdateCard(updated);
    setRevealed(false);
    setReviewedToday((n) => n + 1);
  };

  // Keyboard shortcuts: Space to reveal, 1-4 to rate
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!currentCard) return;

      if (e.code === 'Space' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as FsrsRating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentCard, revealed]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    if (editingCard) {
      onUpdateCard({
        ...editingCard,
        front: front.trim(),
        back: back.trim(),
        deck: deck.trim() || '知识盒',
      });
      setEditingCard(null);
    } else {
      onAddCard(front.trim(), back.trim(), deck.trim() || '知识盒');
    }
    setFront('');
    setBack('');
    setShowAdd(false);
  };

  const openEditCard = (card: ReviewCard) => {
    setEditingCard(card);
    setFront(card.front);
    setBack(card.back);
    setDeck(card.deck);
    setShowAdd(true);
  };

  const handleImportLatestMemo = () => {
    const m = memos[0];
    if (!m) return;
    setFront(`回顾 #${m.tags[0] || '日记'}（${m.createdAt.slice(0, 10)}）核心要点：`);
    setBack(m.content);
    setDeck(m.tags[0] || '日记摘录');
    setShowAdd(true);
  };

  const totalSession = reviewedToday + dueCards.length;
  const doneRatio = totalSession > 0 ? reviewedToday / totalSession : 1;
  const filled = Math.round(doneRatio * 18);
  const progressBar = '▓'.repeat(filled) + '░'.repeat(18 - filled);

  return (
    <div className="mo-container">
      {/* Header & Deck Filter */}
      <AsciiBox
        title="FSRS 间隔复习"
        code="FSRS·4.5"
        glyph="❖"
        rightSlot={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {onScanVaultCards && (
              <button
                type="button"
                className="mo-btn mo-btn-sm"
                disabled={scanningVault}
                onClick={async () => {
                  setScanningVault(true);
                  try {
                    await onScanVaultCards();
                  } finally {
                    setScanningVault(false);
                  }
                }}
                title="自动扫描库内 .md 中的「问题 :: 答案」与「==挖空==」"
              >
                {scanningVault ? '扫描中...' : '从库扫描 ::'}
              </button>
            )}
            <button type="button" className="mo-btn mo-btn-sm" onClick={handleImportLatestMemo}>
              从日记制卡
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm"
              onClick={() => setShowList((v) => !v)}
            >
              {showList ? '返回复习' : `卡片库 (${cards.length})`}
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-primary"
              onClick={() => setShowAdd((v) => !v)}
            >
              {showAdd ? '收起' : '+ 新建卡片'}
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
            {decks.map((d) => (
              <button
                key={d}
                type="button"
                className={`mo-tag ${selectedDeck === d ? 'active' : ''}`}
                onClick={() => {
                  setSelectedDeck(d);
                  setRevealed(false);
                }}
              >
                {d}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="mo-accent">{progressBar}</span>
            <span className="mo-muted">
              待复习 {dueCards.length} · 已完成 {reviewedToday}
            </span>
          </div>
        </div>

        {showAdd && (
          <form
            onSubmit={handleCreate}
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px dashed var(--mo-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 10 }}>
              <input
                className="mo-input"
                placeholder="正面：问题 / 概念"
                value={front}
                onChange={(e) => setFront(e.target.value)}
                required
              />
              <input
                className="mo-input"
                placeholder="卡组名称"
                value={deck}
                onChange={(e) => setDeck(e.target.value)}
              />
            </div>
            <textarea
              className="mo-textarea"
              rows={3}
              placeholder="背面：答案 / 笔记要点"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              {editingCard && (
                <button
                  type="button"
                  className="mo-btn"
                  onClick={() => {
                    setEditingCard(null);
                    setFront('');
                    setBack('');
                    setShowAdd(false);
                  }}
                >
                  取消
                </button>
              )}
              <button type="submit" className="mo-btn mo-btn-primary">
                {editingCard ? '保存修改 ↵' : '加入复习队列 ↵'}
              </button>
            </div>
          </form>
        )}
      </AsciiBox>

      {/* Main Flashcard Stage or All-Cards List */}
      {showList ? (
        <AsciiBox title={`全部记忆卡片（${deckCards.length} 张）`} glyph="≡" noPadding>
          <div>
            {deckCards.map((c) => {
              const due = isCardDue(c);
              return (
                <div
                  key={c.id}
                  style={{
                    padding: '13px 16px',
                    borderBottom: '1px dashed var(--mo-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 14,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                      <span className="mo-pill">{c.deck}</span>
                      <span className={due ? 'mo-accent' : 'mo-muted'} style={{ fontSize: 11 }}>
                        {due ? '待复习' : `下次：${c.due.slice(0, 10)}`} · S={c.stability}d · D={c.difficulty}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{c.front}</div>
                    <div className="mo-muted" style={{ fontSize: 12 }}>{c.back}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {c.sourcePath && onOpenVaultFile && (
                      <button
                        type="button"
                        className="mo-btn mo-btn-sm mo-btn-ghost"
                        onClick={() => void onOpenVaultFile(c.sourcePath!)}
                        title={`打开原笔记 ${c.sourcePath}`}
                      >
                        原笔记 ↗
                      </button>
                    )}
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => openEditCard(c)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => onDeleteCard(c.id)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </AsciiBox>
      ) : currentCard ? (
        <AsciiBox
          title={`卡组 · ${currentCard.deck}`}
          code="CARD"
          glyph="◈"
          rightSlot={
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {currentCard.sourcePath && onOpenVaultFile && (
                <button
                  type="button"
                  className="mo-btn mo-btn-sm"
                  onClick={() => void onOpenVaultFile(currentCard.sourcePath!)}
                >
                  打开原笔记 ↗
                </button>
              )}
              <span className="mo-muted mo-mono" style={{ fontSize: 11 }}>
                稳定度 {currentCard.stability}d · 难度 {currentCard.difficulty} · 留存率{' '}
                {Math.round(computeRetrievability(currentCard) * 100)}%
              </span>
            </div>
          }
        >
          <div style={{ maxWidth: 680, margin: '12px auto', minHeight: 220, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20 }}>
            <div>
              <div className="mo-muted" style={{ fontSize: 11, marginBottom: 8 }}>
                问题 · FRONT
              </div>
              <div
                className="mo-selectable"
                style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.75 }}
              >
                {currentCard.front}
              </div>

              {revealed && (
                <div
                  style={{
                    marginTop: 22,
                    paddingTop: 18,
                    borderTop: '1px dashed var(--mo-border-strong)',
                  }}
                >
                  <div className="mo-accent" style={{ fontSize: 11, marginBottom: 8 }}>
                    答案 · BACK
                  </div>
                  <div
                    className="mo-selectable"
                    style={{ fontSize: 14, lineHeight: 1.85, color: 'var(--mo-fg-soft)' }}
                  >
                    {currentCard.back}
                  </div>
                </div>
              )}
            </div>

            {!revealed ? (
              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 10 }}>
                <button
                  type="button"
                  className="mo-btn mo-btn-primary"
                  style={{ padding: '9px 28px' }}
                  onClick={() => setRevealed(true)}
                >
                  显示答案 [Space]
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 10,
                  paddingTop: 10,
                }}
              >
                {schedules.map((s) => (
                  <button
                    key={s.rating}
                    type="button"
                    className={`mo-btn ${s.rating === 3 ? 'mo-btn-primary' : ''}`}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'center',
                      padding: '10px 8px',
                      gap: 3,
                    }}
                    onClick={() => handleRate(s.rating)}
                  >
                    <span>
                      [{s.rating}] {s.label}
                    </span>
                    <span style={{ fontSize: 10.5, opacity: 0.78 }}>{s.intervalLabel}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </AsciiBox>
      ) : (
        <AsciiBox title={cards.length === 0 ? '暂无卡片' : '今日队列已清空'} code="QUEUE" glyph={cards.length === 0 ? '∅' : '✓'}>
          {cards.length === 0 ? (
            <AsciiEmptyState
              art={ASCII_EMPTY_ART.review}
              title="复习卡片库为空"
              subtitle="在任意 Obsidian 笔记写「问题 :: 答案」或「==挖空==」即可一键扫描制卡"
              actionLabel="+ 新建卡片"
              onAction={() => setShowAdd(true)}
              secondaryLabel={onScanVaultCards ? '从库扫描 :: 卡片' : undefined}
              onSecondary={
                onScanVaultCards
                  ? () => {
                      void onScanVaultCards();
                    }
                  : undefined
              }
            />
          ) : (
            <div style={{ textAlign: 'center', padding: '32px 12px' }}>
              <pre className="mo-ascii-art" style={{ marginBottom: 14 }}>{`┌──────────────────────┐
│   ✓  今日复习已完成   │
└──────────────────────┘`}</pre>
              <div className="mo-muted" style={{ fontSize: 12 }}>
                本卡组所有到期卡片均已按 FSRS-4.5 算法重新排期。
              </div>
            </div>
          )}
        </AsciiBox>
      )}
    </div>
  );
};
