import React, { useEffect, useRef, useState } from 'react';
import { PetSpecies, ThemeId } from '../types';
import { buildPetMatrix, drawPetHalfBlocks, getPetColors, PET_LIST, PetPose } from './petSprites';

interface FloatingPetProps {
  species: PetSpecies;
  theme: ThemeId;
  onPetInteract: () => void;
}

/**
 * Global roaming & freely draggable ASCII pixel pet (inspired by vscode-pets & yeshimei/bz)
 */
export const FloatingPet: React.FC<FloatingPetProps> = ({
  species,
  theme,
  onPetInteract,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: Math.max(260, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 200),
    y: (typeof window !== 'undefined' ? window.innerHeight : 760) - 108,
  }));
  const [bubble, setBubble] = useState<string>('');

  const stateRef = useRef({
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    dragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
    dragMoved: false,
    facingLeft: true,
    pose: 'idle' as PetPose,
    aiTimer: 2.5,
    happyUntil: 0,
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const s = stateRef.current;
      if (!s.dragging) return;
      s.dragMoved = true;
      const nx = Math.max(8, Math.min(window.innerWidth - 116, e.clientX - s.dragOffsetX));
      const ny = Math.max(8, Math.min(window.innerHeight - 100, e.clientY - s.dragOffsetY));
      s.vx = (nx - s.x) * 0.35;
      s.vy = (ny - s.y) * 0.35;
      s.facingLeft = nx < s.x ? true : nx > s.x ? false : s.facingLeft;
      s.x = nx;
      s.y = ny;
      setPos({ x: nx, y: ny });
    };

    const onUp = () => {
      const s = stateRef.current;
      if (!s.dragging) return;
      s.dragging = false;
      if (!s.dragMoved) {
        // Gentle click -> pet!
        s.happyUntil = performance.now() + 1600;
        const meta = PET_LIST.find((p) => p.id === species);
        setBubble(`♥ ${meta?.sound || ''}`);
        onPetInteract();
        window.setTimeout(() => setBubble(''), 1500);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [species, onPetInteract]);

  useEffect(() => {
    let animId = 0;
    let last = performance.now();
    const start = last;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      const s = stateRef.current;
      const floorY = window.innerHeight - 102;

      if (!s.dragging) {
        // Gravity toward bottom floor of viewport
        if (s.y < floorY - 1 || Math.abs(s.vy) > 0.4) {
          s.vy += 1200 * dt;
          s.x = Math.max(8, Math.min(window.innerWidth - 116, s.x + s.vx * dt * 20));
          s.y += s.vy * dt;
          if (s.y >= floorY) {
            s.y = floorY;
            s.vy = Math.abs(s.vy) > 140 ? -s.vy * 0.28 : 0;
            s.vx *= 0.4;
          }
          setPos({ x: s.x, y: s.y });
        } else {
          // Autonomous roaming along bottom floor
          s.y = floorY;
          s.aiTimer -= dt;
          if (s.aiTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.48) {
              s.vx = (Math.random() > 0.5 ? 1 : -1) * (36 + Math.random() * 26);
              s.facingLeft = s.vx < 0;
              s.aiTimer = 2.2 + Math.random() * 3;
            } else if (roll < 0.8) {
              s.vx = 0;
              s.pose = 'idle';
              s.aiTimer = 2 + Math.random() * 2.5;
            } else {
              s.vx = 0;
              s.pose = 'sleep';
              s.aiTimer = 3.5 + Math.random() * 3;
            }
          }

          if (Math.abs(s.vx) > 2) {
            s.x += s.vx * dt;
            if (s.x < 16) {
              s.x = 16;
              s.vx = Math.abs(s.vx);
              s.facingLeft = false;
            } else if (s.x > window.innerWidth - 120) {
              s.x = window.innerWidth - 120;
              s.vx = -Math.abs(s.vx);
              s.facingLeft = true;
            }
            setPos({ x: s.x, y: s.y });
          }
        }
      }

      // Decide active sprite pose
      let pose: PetPose = s.pose;
      if (s.dragging) pose = 'drag';
      else if (now < s.happyUntil) pose = 'happy';
      else if (Math.abs(s.vx) > 2 && s.y >= floorY - 2) {
        pose = Math.floor(t * 6) % 2 === 0 ? 'walk1' : 'walk2';
      } else if (s.pose !== 'sleep') {
        pose = 'idle';
      }

      // Paint sprite onto transparent mini canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const W = 112;
          const H = 92;
          if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
            canvas.width = W * dpr;
            canvas.height = H * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, W, H);

          const colors = getPetColors(species, theme);
          const matrix = buildPetMatrix(species, pose, t, s.facingLeft);
          drawPetHalfBlocks(ctx, matrix, 8, 12, 5.4, 9.2, colors);

          if (pose === 'sleep') {
            ctx.fillStyle = colors.accent;
            ctx.font = '600 10px "JetBrains Mono", monospace';
            const zy = 6 + Math.sin(t * 2) * 3;
            ctx.fillText('zZz', 74, zy);
          }
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [species, theme]);

  return (
    <div
      style={{
        position: 'fixed',
        left: pos.x,
        top: pos.y,
        width: 112,
        height: 92,
        zIndex: 420,
        cursor: 'grab',
        touchAction: 'none',
        userSelect: 'none',
      }}
      title="按住拖动宠物，点击互动"
      onPointerDown={(e) => {
        const s = stateRef.current;
        s.dragging = true;
        s.dragMoved = false;
        s.vx = 0;
        s.vy = 0;
        s.dragOffsetX = e.clientX - s.x;
        s.dragOffsetY = e.clientY - s.y;
      }}
    >
      {bubble && (
        <div
          className="mo-mono"
          style={{
            position: 'absolute',
            top: -16,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '2px 8px',
            borderRadius: 99,
            background: 'var(--mo-surface-elevated)',
            border: '1px solid var(--mo-border-strong)',
            color: 'var(--mo-accent)',
            fontSize: 10.5,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {bubble}
        </div>
      )}
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
};
