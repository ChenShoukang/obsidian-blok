import React from 'react';

interface AsciiBoxProps {
  title: string;
  glyph?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export const AsciiBox: React.FC<AsciiBoxProps> = ({
  title,
  glyph = '◈',
  rightSlot,
  children,
  className = '',
  noPadding = false,
}) => {
  return (
    <section className={`mo-box ${className}`}>
      <header className="mo-box-header">
        <div className="mo-box-title">
          <span className="mo-box-glyph">{glyph}</span>
          <span>{title}</span>
        </div>
        {rightSlot && <div>{rightSlot}</div>}
      </header>
      <div className={noPadding ? '' : 'mo-box-body'}>{children}</div>
    </section>
  );
};
