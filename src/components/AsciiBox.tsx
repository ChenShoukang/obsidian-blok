import React from 'react';

interface AsciiBoxProps {
  title: string;
  glyph?: string;
  code?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

/**
 * Architectural Monochrome TUI Frame (inspired by WebTUI & SRCL Sacred Computer)
 * Renders crisp corner reticles (┌ ┐ └ ┘) and a hairline rule connecting title & controls.
 */
export const AsciiBox: React.FC<AsciiBoxProps> = ({
  title,
  glyph = '◈',
  code,
  rightSlot,
  children,
  className = '',
  noPadding = false,
}) => {
  return (
    <section className={`mo-box ${className}`}>
      <span className="mo-corner mo-corner-tl" aria-hidden="true">┌</span>
      <span className="mo-corner mo-corner-tr" aria-hidden="true">┐</span>
      <span className="mo-corner mo-corner-bl" aria-hidden="true">└</span>
      <span className="mo-corner mo-corner-br" aria-hidden="true">┘</span>
      <header className="mo-box-header">
        <div className="mo-box-title">
          <span className="mo-box-glyph">{glyph}</span>
          {code && <span className="mo-box-code mo-mono">{code}</span>}
          <span>{title}</span>
        </div>
        <span className="mo-box-rule" aria-hidden="true" />
        {rightSlot && <div className="mo-box-right">{rightSlot}</div>}
      </header>
      <div className={noPadding ? '' : 'mo-box-body'}>{children}</div>
    </section>
  );
};
