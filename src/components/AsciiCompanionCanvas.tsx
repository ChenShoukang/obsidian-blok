import React, { useEffect, useRef, useState } from 'react';
import { CompanionMode, PetSpecies, ThemeId, TreeSpecies } from '../types';
import { buildPetMatrix, drawPetHalfBlocks, getPetColors, PET_LIST, PetPose } from './petSprites';

interface AsciiCompanionCanvasProps {
  mode: CompanionMode;
  theme: ThemeId;
  growthPoints: number;
  petSpecies: PetSpecies;
  treeSpecies: TreeSpecies;
  floatingPet: boolean;
  onSelectPet: (s: PetSpecies) => void;
  onSelectTree: (s: TreeSpecies) => void;
  onToggleFloatingPet: () => void;
  onInteract: () => void;
  onResetGrowth: () => void;
}

interface Palette {
  bg: string;
  glow: string;
  fg: string;
  fgSoft: string;
  muted: string;
  accent: string;
}

const PALETTES: Record<ThemeId, Palette> = {
  void: {
    bg: '#090a0c',
    glow: 'rgba(76, 195, 138, 0.11)',
    fg: '#edf0f5',
    fgSoft: '#98a2b3',
    muted: '#454d5c',
    accent: '#4cc38a',
  },
  paper: {
    bg: '#f7f8fa',
    glow: 'rgba(59, 108, 232, 0.08)',
    fg: '#111318',
    fgSoft: '#4e5666',
    muted: '#adb5c4',
    accent: '#3b6ce8',
  },
  amber: {
    bg: '#101311',
    glow: 'rgba(138, 184, 150, 0.12)',
    fg: '#e6ece7',
    fgSoft: '#9aa89e',
    muted: '#49544c',
    accent: '#8ab896',
  },
};

const TREE_SPECIES_LIST: { id: TreeSpecies; label: string }[] = [
  { id: 'sakura', label: '樱花' },
  { id: 'pine', label: '青松' },
  { id: 'ginkgo', label: '银杏' },
];

export function getTreeStageInfo(growth: number): {
  stage: number;
  name: string;
  nextThreshold: number;
} {
  if (growth < 3) return { stage: 1, name: '种子', nextThreshold: 3 };
  if (growth < 6) return { stage: 2, name: '破土嫩芽', nextThreshold: 6 };
  if (growth < 10) return { stage: 3, name: '初成幼苗', nextThreshold: 10 };
  if (growth < 16) return { stage: 4, name: '成形小树', nextThreshold: 16 };
  if (growth < 24) return { stage: 5, name: '繁茂盆景', nextThreshold: 24 };
  return { stage: 6, name: '盛花古树', nextThreshold: 24 };
}

function getTreeColors(species: TreeSpecies, theme: ThemeId) {
  const isLight = theme === 'paper';
  if (species === 'sakura') {
    return {
      trunk: isLight ? '#4a3a35' : '#a89288',
      leafPrimary: isLight ? '#d46086' : '#f29cb8',
      leafSecondary: isLight ? '#e88fad' : '#ffd1e0',
      petal: isLight ? '#d46086' : '#f7b2c9',
    };
  }
  if (species === 'ginkgo') {
    return {
      trunk: isLight ? '#4f463c' : '#a69884',
      leafPrimary: isLight ? '#c28b1a' : '#ecc65c',
      leafSecondary: isLight ? '#dfa82c' : '#ffe38f',
      petal: isLight ? '#d49a1e' : '#f5d26b',
    };
  }
  return {
    trunk: isLight ? '#3d3832' : '#9c9286',
    leafPrimary: isLight ? '#1e7d54' : '#4cc38a',
    leafSecondary: isLight ? '#379c6e' : '#7ae0ae',
    petal: isLight ? '#2c8c62' : '#6bd4a1',
  };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ch: string;
  color: string;
}

export const AsciiCompanionCanvas: React.FC<AsciiCompanionCanvasProps> = ({
  mode,
  theme,
  growthPoints,
  petSpecies,
  treeSpecies,
  floatingPet,
  onSelectPet,
  onSelectTree,
  onToggleFloatingPet,
  onInteract,
  onResetGrowth,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<number>(0);
  const waterAnimRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const particlesRef = useRef<Particle[]>([]);
  const torusDragRef = useRef({ active: false, lastX: 0, lastY: 0, rotX: 0, rotY: 0 });

  // Physics state for draggable pet inside the canvas
  const petRef = useRef({
    x: 200,
    y: 165,
    vx: 0,
    vy: 0,
    dragging: false,
    dragMoved: false,
    grabDx: 0,
    grabDy: 0,
    facingLeft: false,
    pose: 'idle' as PetPose,
    aiTimer: 1.8,
    happyUntil: 0,
    initialized: false,
  });

  const [statusMsg, setStatusMsg] = useState<string>('');
  const stageInfo = getTreeStageInfo(growthPoints);

  const spawnBurst = (x: number, y: number, ch: string, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 45,
        vy: -25 - Math.random() * 45,
        life: 1,
        ch,
        color,
      });
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const palette = PALETTES[theme];
    const startTime = performance.now();
    let lastTime = startTime;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = (now - startTime) * 0.001;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(230, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);

      // Soft radial ambient glow
      const rad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.52,
        10,
        w * 0.5,
        h * 0.52,
        Math.max(w, h) * 0.55
      );
      rad.addColorStop(0, palette.glow);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      if (pulseRef.current > 0) pulseRef.current = Math.max(0, pulseRef.current - dt * 1.4);
      if (waterAnimRef.current > 0) waterAnimRef.current = Math.max(0, waterAnimRef.current - dt * 0.9);

      if (mode === 'waves') {
        render3DTorus(
          ctx,
          w,
          h,
          t,
          palette,
          pulseRef.current,
          pointerRef.current,
          torusDragRef.current.rotX,
          torusDragRef.current.rotY
        );
      } else if (mode === 'bonsai') {
        renderGrowingTree(
          ctx,
          w,
          h,
          t,
          palette,
          treeSpecies,
          theme,
          growthPoints,
          pulseRef.current,
          waterAnimRef.current
        );
      } else {
        renderInteractivePetStage(
          ctx,
          w,
          h,
          t,
          dt,
          now,
          palette,
          petSpecies,
          theme,
          petRef.current,
          particlesRef.current
        );
      }

      // Draw & update transient particles (hearts, dust puffs, water splashes)
      ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'top';
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 45 * dt;
        pt.life -= dt * 1.1;
        if (pt.life <= 0) return false;
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.fillText(pt.ch, pt.x, pt.y);
        ctx.globalAlpha = 1;
        return true;
      });

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [mode, theme, growthPoints, petSpecies, treeSpecies]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    if (mode === 'cat') {
      const p = petRef.current;
      const petW = 122;
      const petH = 104;
      const hitPet =
        lx >= p.x - 16 && lx <= p.x + petW + 16 && ly >= p.y - 16 && ly <= p.y + petH + 16;

      if (hitPet) {
        e.currentTarget.setPointerCapture(e.pointerId);
        p.dragging = true;
        p.dragMoved = false;
        p.vx = 0;
        p.vy = 0;
        p.grabDx = lx - p.x;
        p.grabDy = ly - p.y;
      } else {
        // Click empty ground -> call pet over!
        p.facingLeft = lx < p.x + petW / 2;
        p.vx = p.facingLeft ? -85 : 85;
        p.pose = 'walk1';
        p.aiTimer = 1.6;
        spawnBurst(lx, ly, '·', PALETTES[theme].accent, 3);
      }
    } else if (mode === 'waves') {
      e.currentTarget.setPointerCapture(e.pointerId);
      torusDragRef.current.active = true;
      torusDragRef.current.lastX = lx;
      torusDragRef.current.lastY = ly;
    } else if (mode === 'bonsai') {
      triggerWater(lx, ly);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    pointerRef.current = {
      x: (lx / rect.width) * 2 - 1,
      y: (ly / rect.height) * 2 - 1,
    };

    if (mode === 'cat' && petRef.current.dragging) {
      const p = petRef.current;
      p.dragMoved = true;
      const nx = Math.max(8, Math.min(rect.width - 130, lx - p.grabDx));
      const ny = Math.max(24, Math.min(rect.height - 115, ly - p.grabDy));
      p.vx = (nx - p.x) * 14;
      p.vy = (ny - p.y) * 10;
      if (Math.abs(nx - p.x) > 1) p.facingLeft = nx < p.x;
      p.x = nx;
      p.y = ny;
    } else if (mode === 'waves' && torusDragRef.current.active) {
      const td = torusDragRef.current;
      td.rotY += (lx - td.lastX) * 0.014;
      td.rotX += (ly - td.lastY) * 0.014;
      td.lastX = lx;
      td.lastY = ly;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode === 'cat' && petRef.current.dragging) {
      const p = petRef.current;
      p.dragging = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (!p.dragMoved) {
        // Clicked on pet -> pet it!
        p.happyUntil = performance.now() + 1600;
        const meta = PET_LIST.find((item) => item.id === petSpecies);
        setStatusMsg(`♥ ${meta?.sound || '开心'}`);
        spawnBurst(p.x + 60, p.y + 18, '♥', PALETTES[theme].accent, 5);
        onInteract();
        window.setTimeout(() => setStatusMsg(''), 1500);
      }
    } else if (mode === 'waves' && torusDragRef.current.active) {
      torusDragRef.current.active = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      pulseRef.current = 0.7;
    }
  };

  const triggerWater = (cx?: number, cy?: number) => {
    pulseRef.current = 1;
    waterAnimRef.current = 1;
    onInteract();
    const nextStage = getTreeStageInfo(growthPoints + 1);
    setStatusMsg(
      nextStage.stage > stageInfo.stage
        ? `✦ 进阶：${nextStage.name}`
        : `浇水 +1 · ${nextStage.name}`
    );
    if (cx !== undefined && cy !== undefined) {
      spawnBurst(cx, cy, '·', PALETTES[theme].accent, 5);
    }
    window.setTimeout(() => setStatusMsg(''), 1600);
  };

  return (
    <div
      className="mo-canvas-wrap"
      style={{ cursor: mode === 'cat' ? 'grab' : 'pointer', touchAction: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        pointerRef.current = { x: 0, y: 0 };
      }}
    >
      <canvas ref={canvasRef} />

      {/* Interactive Bottom Sub-Toolbar inside Canvas */}
      <div
        className="mo-canvas-hud"
        style={{ pointerEvents: 'auto' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {mode === 'cat' && (
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
            {PET_LIST.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`mo-canvas-chip ${petSpecies === p.id ? 'active' : ''}`}
                onClick={() => onSelectPet(p.id)}
              >
                {p.name}
              </button>
            ))}
            <button
              type="button"
              className={`mo-canvas-chip ${floatingPet ? 'active' : ''}`}
              onClick={onToggleFloatingPet}
              title="把宠物放到整个页面底部自由漫步和拖动"
            >
              {floatingPet ? '全局悬浮 ✓' : '全局悬浮'}
            </button>
          </div>
        )}

        {mode === 'bonsai' && (
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
            {TREE_SPECIES_LIST.map((tr) => (
              <button
                key={tr.id}
                type="button"
                className={`mo-canvas-chip ${treeSpecies === tr.id ? 'active' : ''}`}
                onClick={() => onSelectTree(tr.id)}
              >
                {tr.label}
              </button>
            ))}
            <button
              type="button"
              className="mo-canvas-chip active"
              onClick={() => triggerWater()}
            >
              浇水 +1
            </button>
            <button
              type="button"
              className="mo-canvas-chip"
              onClick={() => {
                onResetGrowth();
                setStatusMsg('已重播种子');
                window.setTimeout(() => setStatusMsg(''), 1400);
              }}
            >
              重种
            </button>
          </div>
        )}

        {mode === 'waves' && (
          <span className="mo-muted" style={{ fontSize: 10.5 }}>
            3D 光环 · 可拖动旋转
          </span>
        )}

        <span className="mo-accent" style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}>
          {statusMsg ||
            (mode === 'bonsai'
              ? `阶段 ${stageInfo.stage}/6 · ${stageInfo.name}`
              : mode === 'cat'
                ? '可拎起拖动'
                : '')}
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
   Mode 1: Interactive Draggable & Autonomous Pixel Pet Playground
   ============================================================================ */
function renderInteractivePetStage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  dt: number,
  now: number,
  p: Palette,
  species: PetSpecies,
  theme: ThemeId,
  pet: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    dragging: boolean;
    facingLeft: boolean;
    pose: PetPose;
    aiTimer: number;
    happyUntil: number;
    initialized: boolean;
  },
  particles: Particle[]
) {
  const charW = 6.8;
  const charH = 11.4;
  const petW = 18 * charW;
  const petH = 8 * charH;
  const floorY = h - petH - 42;

  if (!pet.initialized) {
    pet.x = Math.max(20, (w - petW) * 0.5);
    pet.y = floorY;
    pet.initialized = true;
  }

  // Clamp X if container resized
  pet.x = Math.max(10, Math.min(w - petW - 10, pet.x));

  if (!pet.dragging) {
    // Gravity & bounce when dropped from height
    if (pet.y < floorY - 1 || Math.abs(pet.vy) > 1) {
      pet.vy += 980 * dt;
      pet.x = Math.max(10, Math.min(w - petW - 10, pet.x + pet.vx * dt));
      pet.y += pet.vy * dt;
      if (pet.y >= floorY) {
        pet.y = floorY;
        if (pet.vy > 130) {
          // Soft landing dust puff!
          for (let i = 0; i < 4; i++) {
            particles.push({
              x: pet.x + petW * 0.5 + (Math.random() - 0.5) * 44,
              y: floorY + petH - 6,
              vx: (Math.random() - 0.5) * 55,
              vy: -12 - Math.random() * 20,
              life: 0.65,
              ch: i % 2 === 0 ? '·' : '.',
              color: p.muted,
            });
          }
          pet.vy = -pet.vy * 0.22;
          pet.vx *= 0.35;
        } else {
          pet.vy = 0;
          pet.vx = 0;
        }
      }
    } else {
      pet.y = floorY;
      pet.aiTimer -= dt;
      if (pet.aiTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.52) {
          pet.vx = (Math.random() > 0.5 ? 1 : -1) * (34 + Math.random() * 26);
          pet.facingLeft = pet.vx < 0;
          pet.pose = 'walk1';
          pet.aiTimer = 1.8 + Math.random() * 2.5;
        } else if (roll < 0.82) {
          pet.vx = 0;
          pet.pose = 'idle';
          pet.aiTimer = 2 + Math.random() * 2;
        } else {
          pet.vx = 0;
          pet.pose = 'sleep';
          pet.aiTimer = 3.2 + Math.random() * 2.5;
        }
      }

      if (Math.abs(pet.vx) > 2) {
        pet.x += pet.vx * dt;
        if (pet.x <= 14) {
          pet.x = 14;
          pet.vx = Math.abs(pet.vx);
          pet.facingLeft = false;
        } else if (pet.x >= w - petW - 14) {
          pet.x = w - petW - 14;
          pet.vx = -Math.abs(pet.vx);
          pet.facingLeft = true;
        }
      }
    }
  }

  // Subtle floor horizon line & ambient ground pebbles
  const groundLineY = floorY + petH - 2;
  ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.muted;
  const dashCount = Math.floor((w - 36) / 8);
  ctx.fillText('┄'.repeat(Math.max(10, dashCount)), 18, groundLineY);

  // Subtle ground shadow directly underneath pet (shrinks when lifted high!)
  const heightAboveFloor = Math.max(0, floorY - pet.y);
  const shadowScale = Math.max(0.35, 1 - heightAboveFloor / 180);
  const shadowChars = Math.max(3, Math.round(9 * shadowScale));
  const shadowX = pet.x + (petW - shadowChars * 7) * 0.5;
  ctx.globalAlpha = 0.35 * shadowScale;
  ctx.fillText('═'.repeat(shadowChars), shadowX, groundLineY);
  ctx.globalAlpha = 1;

  // Choose active pose
  let pose: PetPose = pet.pose;
  if (pet.dragging) pose = 'drag';
  else if (now < pet.happyUntil) pose = 'happy';
  else if (Math.abs(pet.vx) > 2 && pet.y >= floorY - 2) {
    pose = Math.floor(t * 6.5) % 2 === 0 ? 'walk1' : 'walk2';
  } else if (pet.pose !== 'sleep') {
    pose = 'idle';
  }

  const colors = getPetColors(species, theme);
  const matrix = buildPetMatrix(species, pose, t, pet.facingLeft);
  drawPetHalfBlocks(ctx, matrix, pet.x, pet.y, charW, charH, colors);

  // Sleeping zZz floaters
  if (pose === 'sleep') {
    ctx.fillStyle = p.accent;
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    const zy = pet.y + 10 + Math.sin(t * 2.2) * 4;
    ctx.fillText('zZz', pet.x + petW - 14, zy);
  }
}

/* ============================================================================
   Mode 2: Fine 6-Stage Small-to-Large Growing Tree (Sakura / Pine / Ginkgo)
   ============================================================================ */
function renderGrowingTree(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  species: TreeSpecies,
  theme: ThemeId,
  growth: number,
  pulse: number,
  waterAnim: number
) {
  const cellW = 7.2;
  const cellH = 11.2;
  const cols = Math.floor(w / cellW);
  const rows = Math.floor((h - 32) / cellH);
  const tc = getTreeColors(species, theme);
  const { stage } = getTreeStageInfo(growth);

  const grid: { ch: string; color: string }[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ ch: ' ', color: p.fg }))
  );

  const put = (x: number, y: number, ch: string, color: string) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 1 && ix < cols - 1 && iy >= 1 && iy < rows - 1) {
      grid[iy][ix] = { ch, color };
    }
  };

  const cx = Math.floor(cols * 0.5);
  const potY = rows - 3;

  // Zen sand base line (from stage 3 onwards)
  if (stage >= 3) {
    for (let x = 4; x < cols - 4; x++) {
      const ch = Math.sin(x * 0.34 + t * 0.4) > 0.15 ? '┄' : '·';
      put(x, potY + 1, ch, p.muted);
    }
  }

  // Ceramic pot (scales gracefully from tiny seed cup to wide bonsai tray!)
  const potInnerW = stage <= 2 ? 9 : stage <= 4 ? 13 : 17;
  const potTop = `╭${'─'.repeat(potInnerW)}╮`;
  const potBot = `╰${'─'.repeat(Math.floor((potInnerW - 3) / 2))}◈${'─'.repeat(Math.ceil((potInnerW - 3) / 2) + 2)}╯`;
  const ps = cx - Math.floor(potTop.length / 2);
  for (let i = 0; i < potTop.length; i++) {
    put(ps + i, potY, potTop[i], p.fgSoft);
    put(ps + i, potY + 1, potBot[i] || '╯', p.muted);
  }
  // Moist soil inside rim
  for (let i = 1; i < potTop.length - 1; i++) {
    put(ps + i, potY, i % 2 === 0 ? '░' : '~', p.muted);
  }

  const sway = Math.sin(t * 1.15) * 0.045 + pulse * Math.sin(t * 16) * 0.04;

  // Stage 1: Seed nestled in soil
  if (stage === 1) {
    put(cx, potY - 1, '●', tc.leafPrimary);
    put(cx - 1, potY, '╭', tc.trunk);
    put(cx + 1, potY, '╮', tc.trunk);
    if (growth >= 2) {
      put(cx, potY - 2, '╵', tc.leafSecondary);
    }
  }
  // Stage 2: Tender twin-leaf sprout
  else if (stage === 2) {
    const lean = Math.round(Math.sin(t * 1.8) * 0.6);
    put(cx, potY - 1, '│', tc.leafPrimary);
    put(cx, potY - 2, '│', tc.leafPrimary);
    put(cx + lean, potY - 3, '│', tc.leafPrimary);
    put(cx + lean - 2, potY - 4, '╭', tc.leafSecondary);
    put(cx + lean - 1, potY - 4, '✿', tc.leafPrimary);
    put(cx + lean + 1, potY - 4, '✿', tc.leafPrimary);
    put(cx + lean + 2, potY - 4, '╮', tc.leafSecondary);
    if (growth >= 5) {
      put(cx + lean, potY - 5, '♣', tc.leafSecondary);
    }
  }
  // Stages 3..6: Fine recursive multi-tier growing tree scaled proportionally to canvas height!
  else {
    const depthByStage = stage === 3 ? 3 : stage === 4 ? 4 : 5;
    const baseLenByStage =
      stage === 3 ? 4.4 : stage === 4 ? 5.8 : stage === 5 ? 7.0 : 8.0;
    const canopyScale =
      stage === 3 ? 0.85 : stage === 4 ? 1.12 : stage === 5 ? 1.35 : 1.55;

    const foliageGlyphs =
      species === 'pine'
        ? ['♣', '*', '#', '%', '░']
        : species === 'ginkgo'
          ? ['✿', '♦', '*', '▒', '░']
          : ['✿', '❀', '*', '░', '▒'];

    const drawBranch = (
      x: number,
      y: number,
      angle: number,
      len: number,
      depth: number,
      seed: number
    ) => {
      let bx = x;
      let by = y;
      const steps = Math.max(2, Math.round(len));

      for (let s = 0; s < steps; s++) {
        const a = angle + sway * (depthByStage - depth + 1) * 0.55;
        bx += Math.cos(a) * 1.15;
        by += Math.sin(a) * 0.72;
        const g =
          Math.abs(Math.cos(a)) < 0.28 ? '│' : Math.cos(a) > 0 ? '╱' : '╲';
        put(bx, by, depth > 2 ? g : '~', tc.trunk);
        if (stage >= 4 && depth === depthByStage && s < 4) {
          put(bx + 1, by, '│', tc.trunk);
        }
        if (stage >= 6 && depth === depthByStage && s < 2) {
          put(bx - 1, by, '╱', tc.trunk);
        }
      }

      if (depth <= 1) {
        const rx = 3.8 * canopyScale;
        const ry = 1.9 * canopyScale;
        const maxDy = Math.ceil(ry);
        const maxDx = Math.ceil(rx);
        for (let dy = -maxDy; dy <= maxDy; dy++) {
          for (let dx = -maxDx; dx <= maxDx; dx++) {
            const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
            if (d < 1) {
              const hv = Math.abs(Math.sin((seed + dx * 13 + dy * 7) * 1.9));
              const isHighlight = hv > 0.64 || (stage === 6 && hv > 0.48);
              const ch = foliageGlyphs[Math.floor(hv * foliageGlyphs.length)];
              put(bx + dx, by + dy, ch, isHighlight ? tc.leafSecondary : tc.leafPrimary);
            }
          }
        }
        return;
      }

      drawBranch(bx, by, angle - 0.54 + (seed % 3) * 0.03, len * 0.73, depth - 1, seed * 1.7 + 2);
      drawBranch(bx, by, angle + 0.48 - (seed % 2) * 0.04, len * 0.75, depth - 1, seed * 2.1 + 5);
      if (stage >= 5 && depth === depthByStage) {
        drawBranch(bx, by, angle - 0.06, len * 0.66, depth - 2, seed + 13);
      }
    };

    drawBranch(cx - (stage >= 5 ? 1 : 0), potY - 0.6, -Math.PI / 2 + 0.12, baseLenByStage, depthByStage, 9);

    // Drifting petals / leaves on mature stages 4..6
    const petalCount = stage === 4 ? 4 : stage === 5 ? 9 : 15;
    for (let i = 0; i < petalCount; i++) {
      const px = ((i * 37 + t * (2.6 + (i % 3) * 0.7)) % (cols - 4)) + 2;
      const py = ((i * 19 + t * 1.2 + Math.sin(t * 1.6 + i) * 1.4) % (rows - 4)) + 1;
      const ch = i % 3 === 0 ? (species === 'pine' ? '·' : '✿') : '·';
      put(px, py, ch, i % 3 === 0 ? tc.petal : p.muted);
    }
  }

  // Animated falling water droplets when watering!
  if (waterAnim > 0.05) {
    const dropProgress = 1 - waterAnim;
    for (let i = 0; i < 6; i++) {
      const dx = cx - 6 + i * 2.5 + Math.sin(i * 4) * 1.2;
      const dy = 2 + dropProgress * (potY - 3) + (i % 2) * 2;
      put(dx, dy, i % 2 === 0 ? '│' : '·', p.accent);
    }
  }

  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y][x];
      if (cell.ch !== ' ') {
        ctx.fillStyle = cell.color;
        ctx.fillText(cell.ch, x * cellW + 3, y * cellH + 4);
      }
    }
  }
}

/* ============================================================================
   Mode 3: Draggable 3D Shaded ASCII Torus
   ============================================================================ */
function render3DTorus(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  pulse: number,
  ptr: { x: number; y: number },
  dragRotX: number,
  dragRotY: number
) {
  const cellW = 7.2;
  const cellH = 11.4;
  const cols = Math.floor(w / cellW);
  const rows = Math.floor((h - 24) / cellH);
  const total = cols * rows;

  const zBuf = new Float32Array(total);
  const lumBuf = new Float32Array(total);
  const hasPixel = new Uint8Array(total);

  const A = t * 0.62 + ptr.y * 0.45 + dragRotX + pulse * 0.7;
  const B = t * 0.4 + ptr.x * 0.55 + dragRotY;
  const cosA = Math.cos(A);
  const sinA = Math.sin(A);
  const cosB = Math.cos(B);
  const sinB = Math.sin(B);

  const R1 = 0.85 + pulse * 0.08;
  const R2 = 1.9;
  const K2 = 5.8;
  const scaleX = Math.min(cols * 0.42, rows * 0.78);
  const scaleY = scaleX * 0.6;

  for (let theta = 0; theta < Math.PI * 2; theta += 0.075) {
    const costheta = Math.cos(theta);
    const sintheta = Math.sin(theta);

    for (let phi = 0; phi < Math.PI * 2; phi += 0.038) {
      const cosphi = Math.cos(phi);
      const sinphi = Math.sin(phi);

      const circleX = R2 + R1 * costheta;
      const circleY = R1 * sintheta;

      const x =
        circleX * (cosB * cosphi + sinA * sinB * sinphi) - circleY * cosA * sinB;
      const y =
        circleX * (sinB * cosphi - sinA * cosB * sinphi) + circleY * cosA * cosB;
      const z = K2 + cosA * circleX * sinphi + circleY * sinA;
      const ooz = 1 / z;

      const xp = Math.floor(cols * 0.48 + scaleX * ooz * x * 1.32);
      const yp = Math.floor(rows * 0.54 - scaleY * ooz * y * 1.32);

      const L =
        cosphi * costheta * sinB -
        cosA * costheta * sinphi -
        sinA * sintheta +
        cosB * (cosA * sintheta - costheta * sinA * sinphi);

      if (xp >= 0 && xp < cols && yp >= 0 && yp < rows) {
        const idx = yp * cols + xp;
        if (ooz > zBuf[idx]) {
          zBuf[idx] = ooz;
          lumBuf[idx] = L;
          hasPixel[idx] = 1;
        }
      }
    }
  }

  const ramp = '·.:-=+*#%@';
  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (!hasPixel[idx]) continue;

      const normL = Math.max(0, Math.min(1, (lumBuf[idx] + 0.38) / 1.68));
      const ch = ramp[Math.min(ramp.length - 1, Math.floor(normL * ramp.length))];

      if (normL > 0.78) ctx.fillStyle = p.accent;
      else if (normL > 0.42) ctx.fillStyle = p.fg;
      else ctx.fillStyle = p.muted;

      ctx.fillText(ch, x * cellW + 2, y * cellH + 2);
    }
  }
}
