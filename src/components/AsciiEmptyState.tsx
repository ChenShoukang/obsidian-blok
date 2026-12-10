import React from 'react';

interface AsciiEmptyStateProps {
  art: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export const AsciiEmptyState: React.FC<AsciiEmptyStateProps> = ({
  art,
  title,
  subtitle,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => {
  return (
    <div className="mo-ascii-empty">
      <pre className="mo-ascii-empty-art mo-mono" aria-hidden="true">
        {art}
      </pre>
      <div className="mo-ascii-empty-title">{title}</div>
      {subtitle && <div className="mo-ascii-empty-sub">{subtitle}</div>}
      {(actionLabel || secondaryLabel) && (
        <div className="mo-ascii-empty-actions">
          {actionLabel && onAction && (
            <button type="button" className="mo-btn mo-btn-primary mo-btn-sm" onClick={onAction}>
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button type="button" className="mo-btn mo-btn-sm" onClick={onSecondary}>
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
