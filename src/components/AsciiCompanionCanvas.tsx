import React, { useEffect, useRef, useState } from 'react';
import {
  AnimeColorTone,
  AnimeSceneId,
  AsciiShaderStyle,
  CompanionMode,
  PetSpecies,
  ThemeId,
  TreeSpecies,
} from '../types';
import {
  ANIME_SCENE_LIST,
  renderAnimeFrameToCanvas,
  SHADER_STYLE_LIST,
} from '../utils/animeAsciiEngine';
import { buildPetMatrix, drawPetHalfBlocks, getPetColors, PET_LIST, PetPose } from './petSprites';

interface AsciiCompanionCanvasProps {
  mode: CompanionMode;
  theme: ThemeId;
  growthPoints: number;
  animeScene: AnimeSceneId;
  asciiShader: AsciiShaderStyle;
  animeTone?: AnimeColorTone;
  customAnimeArt: string;
  onSelectAnimeScene: (s: AnimeSceneId) => void;
  onSelectAsciiShader: (st: AsciiShaderStyle) => void;
  onOpenGallery: () => void;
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

function getMonoPalette(theme: ThemeId): Palette {
  if (theme === 'paper') {
    return {
      bg: '#f5f5f5',
      glow: 'rgba(0, 0, 0, 0.045)',
      fg: '#0a0a0a',
      fgSoft: '#4a4a4a',
      muted: '#9e9e9e',
      accent: '#0a0a0a',
    };
  }
  return {
    bg: '#070707',
    glow: 'rgba(255, 255, 255, 0.055)',
    fg: '#f5f5f5',
    fgSoft: '#a3a3a3',
    muted: '#525252',
    accent: '#ffffff',
  };
}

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

function getMonoTreeShades(theme: ThemeId) {
  const isLight = theme === 'paper';
  return {
    trunk: isLight ? '#262626' : '#8c8c8c',
    leafPrimary: isLight ? '#454545' : '#cccccc',
    leafSecondary: isLight ? '#0a0a0a' : '#ffffff',
    petal: isLight ? '#171717' : '#ffffff',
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
  animeScene,
  asciiShader,
  animeTone = 'prism',
  customAnimeArt,
  onSelectAnimeScene,
  onSelectAsciiShader,
  onOpenGallery,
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
  const offscreenAnimeRef = useRef<HTMLCanvasElement | null>(null);
  const customAnimeImgRef = useRef<HTMLImageElement | null>(null);
  const pulseRef = useRef<number>(0);
  const waterAnimRef = useRef<number>(0);
  const smoothGrowthRef = useRef<number>(growthPoints);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const particlesRef = useRef<Particle[]>([]);

  // 3D Torus rotational inertia state
  const torusRef = useRef({
    active: false,
    lastX: 0,
    lastY: 0,
    rotX: 0,
    rotY: 0,
    velX: 0,
    velY: 0,
  });

  // Draggable pet physics + squash-and-stretch spring state
  const petRef = useRef({
    x: 200,
    y: 165,
    vx: 0,
    vy: 0,
    scaleX: 1,
    scaleY: 1,
    scaleVx: 0,
    scaleVy: 0,
    tilt: 0,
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

  useEffect(() => {
    if (!customAnimeArt) {
      customAnimeImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = customAnimeArt;
    customAnimeImgRef.current = img;
  }, [customAnimeArt]);

  const spawnBurst = (x: number, y: number, ch: string, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 52,
        vy: -32 - Math.random() * 48,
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
    const palette = getMonoPalette(theme);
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

      // Subtle monochrome vignette radial glow
      const rad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        10,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.52
      );
      rad.addColorStop(0, palette.glow);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      // Smooth continuous growth interpolation
      smoothGrowthRef.current +=
        (growthPoints - smoothGrowthRef.current) * Math.min(1, dt * 4.2);

      if (pulseRef.current > 0) pulseRef.current = Math.max(0, pulseRef.current - dt * 1.4);
      if (waterAnimRef.current > 0)
        waterAnimRef.current = Math.max(0, waterAnimRef.current - dt * 0.95);

      // Torus inertia decay
      const tr = torusRef.current;
      if (!tr.active) {
        tr.rotX += tr.velX * dt;
        tr.rotY += tr.velY * dt;
        const damp = Math.exp(-3.4 * dt);
        tr.velX *= damp;
        tr.velY *= damp;
      }

      if (mode === 'anime') {
        if (!offscreenAnimeRef.current) {
          offscreenAnimeRef.current = document.createElement('canvas');
        }
        renderAnimeFrameToCanvas(
          ctx,
          w,
          h,
          offscreenAnimeRef.current,
          animeScene,
          asciiShader,
          theme,
          t,
          pointerRef.current.x,
          pointerRef.current.y,
          customAnimeImgRef.current,
          false,
          animeTone
        );
      } else if (mode === 'waves') {
        render3DTorus(
          ctx,
          w,
          h,
          t,
          palette,
          pulseRef.current,
          pointerRef.current,
          tr.rotX,
          tr.rotY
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
          smoothGrowthRef.current,
          pulseRef.current,
          waterAnimRef.current
        );
      } else if (floatingPet) {
        renderPetOutRoamingScene(ctx, w, h, t, palette, petSpecies);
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

      // Transient crisp monochrome particles
      ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'top';
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 65 * dt;
        pt.life -= dt * 1.15;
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
  }, [mode, theme, growthPoints, animeScene, asciiShader, animeTone, customAnimeArt, petSpecies, treeSpecies, floatingPet]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const palette = getMonoPalette(theme);

    if (mode === 'cat') {
      if (floatingPet) {
        onToggleFloatingPet();
        return;
      }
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
        // Immediate tactile stretch on grab!
        p.scaleX = 0.88;
        p.scaleY = 1.14;
      } else {
        p.facingLeft = lx < p.x + petW / 2;
        p.vx = p.facingLeft ? -92 : 92;
        p.pose = 'walk1';
        p.aiTimer = 1.6;
        spawnBurst(lx, ly, '·', palette.fg, 3);
      }
    } else if (mode === 'waves') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const tr = torusRef.current;
      tr.active = true;
      tr.lastX = lx;
      tr.lastY = ly;
      tr.velX = 0;
      tr.velY = 0;
    } else if (mode === 'bonsai') {
      triggerWater(lx, ly);
    } else if (mode === 'anime') {
      spawnBurst(lx, ly, '✦', palette.fg, 6);
      setStatusMsg('✦ SYNC');
      window.setTimeout(() => setStatusMsg(''), 900);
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
      const dx = nx - p.x;
      p.vx = dx * 16;
      p.vy = (ny - p.y) * 12;
      p.tilt = Math.max(-0.24, Math.min(0.24, dx * 0.018));
      if (Math.abs(dx) > 1) p.facingLeft = dx < 0;
      p.x = nx;
      p.y = ny;
    } else if (mode === 'waves' && torusRef.current.active) {
      const tr = torusRef.current;
      const dx = lx - tr.lastX;
      const dy = ly - tr.lastY;
      tr.rotY += dx * 0.014;
      tr.rotX += dy * 0.014;
      tr.velY = dx * 0.42;
      tr.velX = dy * 0.42;
      tr.lastX = lx;
      tr.lastY = ly;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const palette = getMonoPalette(theme);
    if (mode === 'cat' && petRef.current.dragging) {
      const p = petRef.current;
      p.dragging = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (!p.dragMoved) {
        // Joyful spring hop on click!
        p.happyUntil = performance.now() + 1600;
        p.vy = -210;
        p.scaleX = 0.86;
        p.scaleY = 1.18;
        const meta = PET_LIST.find((item) => item.id === petSpecies);
        setStatusMsg(`♥ ${meta?.sound || '开心'}`);
        spawnBurst(p.x + 60, p.y + 18, '♥', palette.fg, 5);
        onInteract();
        window.setTimeout(() => setStatusMsg(''), 1500);
      }
    } else if (mode === 'waves' && torusRef.current.active) {
      torusRef.current.active = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      pulseRef.current = 0.65;
    }
  };

  const triggerWater = (cx?: number, cy?: number) => {
    const palette = getMonoPalette(theme);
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
      spawnBurst(cx, cy, '·', palette.fg, 5);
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

      <div
        className="mo-canvas-hud"
        style={{ pointerEvents: 'auto' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {mode === 'anime' && (
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
            {ANIME_SCENE_LIST.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`mo-canvas-chip ${animeScene === sc.id ? 'active' : ''}`}
                onClick={() => onSelectAnimeScene(sc.id)}
              >
                {sc.label}
              </button>
            ))}
            {customAnimeArt && (
              <button
                type="button"
                className={`mo-canvas-chip ${animeScene === 'custom' ? 'active' : ''}`}
                onClick={() => onSelectAnimeScene('custom')}
              >
                我的图
              </button>
            )}
            <button
              type="button"
              className="mo-canvas-chip"
              onClick={() => {
                const idx = SHADER_STYLE_LIST.findIndex((x) => x.id === asciiShader);
                const next = SHADER_STYLE_LIST[(idx + 1) % SHADER_STYLE_LIST.length];
                onSelectAsciiShader(next.id);
              }}
              title="切换盲文点阵 / ASCII字符 / 漫画网点"
            >
              {SHADER_STYLE_LIST.find((x) => x.id === asciiShader)?.label || '盲文'}
            </button>
            <button
              type="button"
              className="mo-canvas-chip active"
              onClick={onOpenGallery}
              title="打开全屏艺廊：上传自定义二次元图 / 导出纯文本字符画"
            >
              艺廊 ↗
            </button>
          </div>
        )}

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
            3D 光环 · 拖动带惯性旋转
          </span>
        )}

        <span className="mo-accent" style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}>
          {statusMsg ||
            (mode === 'bonsai'
              ? `阶段 ${stageInfo.stage}/6 · ${stageInfo.name}`
              : mode === 'cat'
                ? floatingPet
                  ? '点击召回小窝'
                  : '可拎起拖动'
                : '')}
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
   Mode 1b: Empty Cozy House Scene When Pet is Roaming Globally (No Duplicate!)
   ============================================================================ */
function renderPetOutRoamingScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  species: PetSpecies
) {
  const name = PET_LIST.find((item) => item.id === species)?.name || '宠物';
  const lines = [
    '        ╭─────────────╮        ',
    '       ╱               ╲       ',
    '      ╱_________________╲      ',
    '      │    ╭───────╮    │      ',
    '      │    │ ·   · │    │      ',
    '      │    │       │    │      ',
    '┄┄┄┄┄┄┴────┴───────┴────┴┄┄┄┄┄┄',
  ];

  ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';
  const startY = Math.max(36, Math.floor((h - lines.length * 16) / 2) - 18);
  const startX = Math.max(16, Math.floor((w - 220) / 2));

  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? p.muted : p.fgSoft;
    ctx.fillText(line, startX, startY + i * 16);
  });

  // Gentle breathing dot & caption
  ctx.fillStyle = p.muted;
  ctx.font = '500 11.5px "Inter", "Noto Sans SC", sans-serif';
  const dots = '.'.repeat((Math.floor(t * 2) % 3) + 1);
  const msg = `${name}正在页面底部漫步${dots}  点击此处召回`;
  const textW = ctx.measureText(msg).width;
  ctx.fillText(msg, Math.floor((w - textW) / 2), startY + lines.length * 16 + 14);
}

/* ============================================================================
   Mode 1: Pet Playground with Damped Spring Squash-and-Stretch Physics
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
    scaleX: number;
    scaleY: number;
    scaleVx: number;
    scaleVy: number;
    tilt: number;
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

  pet.x = Math.max(10, Math.min(w - petW - 10, pet.x));

  // Damped harmonic spring for squash-and-stretch (target 1.0 unless dragged)
  const targetSX = pet.dragging ? 0.9 : 1.0;
  const targetSY = pet.dragging ? 1.12 : 1.0;
  const stiffness = 220;
  const damping = 16;

  pet.scaleVx += ((targetSX - pet.scaleX) * stiffness - pet.scaleVx * damping) * dt;
  pet.scaleVy += ((targetSY - pet.scaleY) * stiffness - pet.scaleVy * damping) * dt;
  pet.scaleX += pet.scaleVx * dt;
  pet.scaleY += pet.scaleVy * dt;

  if (!pet.dragging) {
    pet.tilt *= Math.exp(-10 * dt);

    if (pet.y < floorY - 1 || Math.abs(pet.vy) > 1) {
      pet.vy += 1080 * dt;
      pet.x = Math.max(10, Math.min(w - petW - 10, pet.x + pet.vx * dt));
      pet.y += pet.vy * dt;
      if (pet.y >= floorY) {
        pet.y = floorY;
        if (pet.vy > 110) {
          // Juicy squash on landing + dust particles
          const impact = Math.min(0.28, pet.vy / 1200);
          pet.scaleX = 1 + impact;
          pet.scaleY = 1 - impact * 0.85;
          for (let i = 0; i < 4; i++) {
            particles.push({
              x: pet.x + petW * 0.5 + (Math.random() - 0.5) * 44,
              y: floorY + petH - 6,
              vx: (Math.random() - 0.5) * 58,
              vy: -14 - Math.random() * 24,
              life: 0.6,
              ch: i % 2 === 0 ? '·' : '.',
              color: p.muted,
            });
          }
          pet.vy = -pet.vy * 0.24;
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
        if (roll < 0.54) {
          pet.vx = (Math.random() > 0.5 ? 1 : -1) * (36 + Math.random() * 24);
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

  // Horizon floor line
  const groundLineY = floorY + petH - 2;
  ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.muted;
  const dashCount = Math.floor((w - 36) / 8);
  ctx.fillText('┄'.repeat(Math.max(10, dashCount)), 18, groundLineY);

  // Dynamic height-aware ground shadow
  const heightAboveFloor = Math.max(0, floorY - pet.y);
  const shadowScale = Math.max(0.3, 1 - heightAboveFloor / 170);
  const shadowChars = Math.max(3, Math.round(9 * shadowScale));
  const shadowX = pet.x + (petW - shadowChars * 7) * 0.5;
  ctx.globalAlpha = 0.32 * shadowScale;
  ctx.fillText('═'.repeat(shadowChars), shadowX, groundLineY);
  ctx.globalAlpha = 1;

  let pose: PetPose = pet.pose;
  if (pet.dragging) pose = 'drag';
  else if (now < pet.happyUntil) pose = 'happy';
  else if (Math.abs(pet.vx) > 2 && pet.y >= floorY - 2) {
    pose = Math.floor(t * 7) % 2 === 0 ? 'walk1' : 'walk2';
  } else if (pet.pose !== 'sleep') {
    pose = 'idle';
  }

  const colors = getPetColors(species, theme);
  const matrix = buildPetMatrix(species, pose, t, pet.facingLeft);

  // Apply squash-and-stretch + gentle swing tilt around pet's bottom-center pivot
  const pivotX = pet.x + petW * 0.5;
  const pivotY = pet.y + petH;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(pet.tilt);
  ctx.scale(pet.scaleX, pet.scaleY);
  drawPetHalfBlocks(ctx, matrix, -petW * 0.5, -petH, charW, charH, colors);
  ctx.restore();

  if (pose === 'sleep') {
    ctx.fillStyle = p.fgSoft;
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    const zy = pet.y + 8 + Math.sin(t * 2.2) * 4;
    ctx.fillText('zZz', pet.x + petW - 14, zy);
  }
}

/* ============================================================================
   Mode 2: Smooth Continuous 6-Stage Monochrome Sumi-Ink Growing Tree
   ============================================================================ */
function renderGrowingTree(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: Palette,
  species: TreeSpecies,
  theme: ThemeId,
  smoothGrowth: number,
  pulse: number,
  waterAnim: number
) {
  const cellW = 7.2;
  const cellH = 11.2;
  const cols = Math.floor(w / cellW);
  const rows = Math.floor((h - 32) / cellH);
  const tc = getMonoTreeShades(theme);
  const { stage } = getTreeStageInfo(Math.round(smoothGrowth));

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

  if (stage >= 3) {
    for (let x = 4; x < cols - 4; x++) {
      const ch = Math.sin(x * 0.34 + t * 0.45) > 0.15 ? '┄' : '·';
      put(x, potY + 1, ch, p.muted);
    }
  }

  const potInnerW = stage <= 2 ? 9 : stage <= 4 ? 13 : 17;
  const potTop = `╭${'─'.repeat(potInnerW)}╮`;
  const potBot = `╰${'─'.repeat(Math.floor((potInnerW - 3) / 2))}◈${'─'.repeat(Math.ceil((potInnerW - 3) / 2) + 2)}╯`;
  const ps = cx - Math.floor(potTop.length / 2);
  for (let i = 0; i < potTop.length; i++) {
    put(ps + i, potY, potTop[i], p.fgSoft);
    put(ps + i, potY + 1, potBot[i] || '╯', p.muted);
  }
  for (let i = 1; i < potTop.length - 1; i++) {
    put(ps + i, potY, i % 2 === 0 ? '░' : '~', p.muted);
  }

  // Smooth multi-harmonic natural wind breeze
  const sway =
    (Math.sin(t * 1.1) * 0.036 + Math.sin(t * 2.35 + 1.2) * 0.015) +
    pulse * Math.sin(t * 14) * 0.035;

  if (stage === 1) {
    put(cx, potY - 1, '●', tc.leafSecondary);
    put(cx - 1, potY, '╭', tc.trunk);
    put(cx + 1, potY, '╮', tc.trunk);
    if (smoothGrowth >= 1.5) {
      put(cx, potY - 2, '╵', tc.leafPrimary);
    }
  } else if (stage === 2) {
    const lean = Math.round(Math.sin(t * 1.8) * 0.65);
    put(cx, potY - 1, '│', tc.trunk);
    put(cx, potY - 2, '│', tc.trunk);
    put(cx + lean, potY - 3, '│', tc.leafPrimary);
    put(cx + lean - 2, potY - 4, '╭', tc.leafPrimary);
    put(cx + lean - 1, potY - 4, '✿', tc.leafSecondary);
    put(cx + lean + 1, potY - 4, '✿', tc.leafSecondary);
    put(cx + lean + 2, potY - 4, '╮', tc.leafPrimary);
    if (smoothGrowth >= 4.5) {
      put(cx + lean, potY - 5, '♣', tc.leafPrimary);
    }
  } else {
    // Continuous fluid growth interpolation across stages 3..6
    const normG = Math.max(0, Math.min(1, (smoothGrowth - 6) / 20));
    const depthByStage = stage === 3 ? 3 : stage === 4 ? 4 : 5;
    const baseLen = 4.2 + normG * 4.0;
    const canopyScale = 0.8 + normG * 0.78;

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
        const a = angle + sway * (depthByStage - depth + 1) * 0.58;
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

    drawBranch(cx - (stage >= 5 ? 1 : 0), potY - 0.6, -Math.PI / 2 + 0.12, baseLen, depthByStage, 9);

    const petalCount = stage === 4 ? 5 : stage === 5 ? 10 : 16;
    for (let i = 0; i < petalCount; i++) {
      const px = ((i * 37 + t * (2.6 + (i % 3) * 0.65)) % (cols - 4)) + 2;
      const py = ((i * 19 + t * 1.15 + Math.sin(t * 1.5 + i) * 1.3) % (rows - 4)) + 1;
      const ch = i % 3 === 0 ? (species === 'pine' ? '·' : '✿') : '·';
      put(px, py, ch, i % 3 === 0 ? tc.petal : p.muted);
    }
  }

  if (waterAnim > 0.05) {
    const dropProgress = 1 - waterAnim;
    for (let i = 0; i < 6; i++) {
      const dx = cx - 6 + i * 2.5 + Math.sin(i * 4) * 1.2;
      const dy = 2 + dropProgress * (potY - 3) + (i % 2) * 2;
      put(dx, dy, i % 2 === 0 ? '│' : '·', p.fg);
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
   Mode 3: Draggable Inertia 3D Shaded Monochrome ASCII Torus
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

  const A = t * 0.58 + ptr.y * 0.4 + dragRotX + pulse * 0.6;
  const B = t * 0.38 + ptr.x * 0.5 + dragRotY;
  const cosA = Math.cos(A);
  const sinA = Math.sin(A);
  const cosB = Math.cos(B);
  const sinB = Math.sin(B);

  const R1 = 0.85 + pulse * 0.08;
  const R2 = 1.9;
  const K2 = 5.8;
  const scaleX = Math.min(cols * 0.42, rows * 0.78);
  const scaleY = scaleX * 0.6;

  for (let theta = 0; theta < Math.PI * 2; theta += 0.07) {
    const costheta = Math.cos(theta);
    const sintheta = Math.sin(theta);

    for (let phi = 0; phi < Math.PI * 2; phi += 0.036) {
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

  const ramp = ' ·.:-=+*#%@';
  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (!hasPixel[idx]) continue;

      const normL = Math.max(0, Math.min(1, (lumBuf[idx] + 0.38) / 1.68));
      const ch = ramp[Math.min(ramp.length - 1, Math.floor(normL * ramp.length))];
      if (ch === ' ') continue;

      if (normL > 0.78) ctx.fillStyle = p.accent;
      else if (normL > 0.45) ctx.fillStyle = p.fgSoft;
      else ctx.fillStyle = p.muted;

      ctx.fillText(ch, x * cellW + 2, y * cellH + 2);
    }
  }
}
