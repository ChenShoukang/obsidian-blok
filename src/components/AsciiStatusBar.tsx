import React from 'react';
import { ModuleId } from '../types';
import { renderSparkline } from '../utils/asciiArt';

interface AsciiStatusBarProps {
  activeLabel: string;
  vaultName: string;
  vaultNoteCount: number | null;
  pendingTodos: number;
  dueCards: number;
  focusSeries: number[];
  todayFocusMinutes: number;
  pomoRunning: boolean;
  pomoDisplay: string;
  onOpenCommand: () => void;
  onNavigate: (m: ModuleId) => void;
}

/**
 * Neovim / tmux / btop inspired bottom monochrome TUI statusline.
 */
export const AsciiStatusBar: React.FC<AsciiStatusBarProps> = ({
  activeLabel,
  vaultName,
  vaultNoteCount,
  pendingTodos,
  dueCards,
  focusSeries,
  todayFocusMinutes,
  pomoRunning,
  pomoDisplay,
  onOpenCommand,
  onNavigate,
}) => {
  const spark = renderSparkline(focusSeries, 'bar');

  return (
    <footer className="mo-statusbar mo-mono" aria-label="状态栏">
      <div className="mo-sb-group">
        <span className="mo-sb-mode">{pomoRunning ? 'FOCUS' : 'NORMAL'}</span>
        <span className="mo-sb-item mo-sb-strong">{activeLabel}</span>
        <span className="mo-sb-sep">│</span>
        <span className="mo-sb-item">
          {vaultName}
          {vaultNoteCount !== null ? ` · ${vaultNoteCount} 篇` : ''}
        </span>
      </div>

      <div className="mo-sb-group">
        <button
          type="button"
          className="mo-sb-btn"
          onClick={() => onNavigate('overview')}
          title="查看今日待办"
        >
          待办 {pendingTodos}
        </button>
        <span className="mo-sb-sep">│</span>
        <button
          type="button"
          className="mo-sb-btn"
          onClick={() => onNavigate('review')}
          title="前往复习队列"
        >
          复习 {dueCards}
        </button>
        <span className="mo-sb-sep">│</span>
        <span className="mo-sb-item" title={`近 7 日专注趋势 · 今日 ${todayFocusMinutes} 分钟`}>
          专注 <span className="mo-sb-spark">{spark}</span> {todayFocusMinutes}m
        </span>
        <span className="mo-sb-sep">│</span>
        <span className="mo-sb-item">{pomoDisplay}</span>
        <button type="button" className="mo-sb-cmd" onClick={onOpenCommand}>
          [Ctrl+K]
        </button>
      </div>
    </footer>
  );
};
