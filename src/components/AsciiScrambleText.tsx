import React, { useEffect, useState } from 'react';

const SCRAMBLE_GLYPHS = '░▒▓█─│┌┐└┘◈◇·';

interface AsciiScrambleTextProps {
  text: string;
  className?: string;
}

/**
 * Brief monochrome ASCII glyph decode animation on text changes (140ms).
 * Automatically bypassed when prefers-reduced-motion is enabled.
 */
export const AsciiScrambleText: React.FC<AsciiScrambleTextProps> = ({ text, className = '' }) => {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(text);
      return;
    }

    let frame = 0;
    const totalFrames = 6;
    const timer = window.setInterval(() => {
      frame++;
      if (frame >= totalFrames) {
        setDisplay(text);
        window.clearInterval(timer);
        return;
      }
      const revealCount = Math.floor((frame / totalFrames) * text.length);
      let next = '';
      for (let i = 0; i < text.length; i++) {
        if (i < revealCount || text[i] === ' ') {
          next += text[i];
        } else {
          next += SCRAMBLE_GLYPHS[(frame * 3 + i * 5) % SCRAMBLE_GLYPHS.length];
        }
      }
      setDisplay(next);
    }, 24);

    return () => window.clearInterval(timer);
  }, [text]);

  return <span className={className}>{display}</span>;
};
