import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  ANIME_TONE_LIST,
  renderAnimeFrameToCanvas,
  SHADER_STYLE_LIST,
} from '../utils/animeAsciiEngine';
import { renderAsciiBar } from '../utils/asciiArt';
import { getIsoWeekAndYearProgress, toLocalIsoDate } from '../utils/dateMetrics';
import { AsciiCompanionCanvas } from './AsciiCompanionCanvas';

interface PanoramicHeroMastheadProps {
  theme: ThemeId;
  now: Date;
  companionMode: CompanionMode;
  setCompanionMode: (m: CompanionMode) => void;
  animeScene: AnimeSceneId;
  setAnimeScene: (s: AnimeSceneId) => void;
  asciiShader: AsciiShaderStyle;
  setAsciiShader: (st: AsciiShaderStyle) => void;
  animeTone: AnimeColorTone;
  setAnimeTone: (t: AnimeColorTone) => void;
  customAnimeArt: string;
  onOpenGallery: () => void;
  petSpecies: PetSpecies;
  setPetSpecies: (s: PetSpecies) => void;
  treeSpecies: TreeSpecies;
  setTreeSpecies: (s: TreeSpecies) => void;
  floatingPet: boolean;
  onToggleFloatingPet: () => void;
  growthPoints: number;
  onGrow: () => void;
  onResetGrowth: () => void;
  onQuickMemo: (text: string) => void;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/**
 * Unified Full-Width Editorial × Living True-Color Anime ASCII Masthead.
 * Left negative space carries crisp serif typography, quick-capture, and subtle art controls;
 * Right stage showcases unobstructed Acerola directional ASCII / Atkinson Braille / Chafa blocks.
 */
export const PanoramicHeroMasthead: React.FC<PanoramicHeroMastheadProps> = ({
  theme,
  now,
  companionMode,
  setCompanionMode,
  animeScene,
  setAnimeScene,
  asciiShader,
  setAsciiShader,
  animeTone,
  setAnimeTone,
  customAnimeArt,
  onOpenGallery,
  petSpecies,
  setPetSpecies,
  treeSpecies,
  setTreeSpecies,
  floatingPet,
  onToggleFloatingPet,
  growthPoints,
  onGrow,
  onResetGrowth,
  onQuickMemo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const customImgRef = useRef<HTMLImageElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [quickText, setQuickText] = useState('');

  useEffect(() => {
    if (!customAnimeArt) {
      customImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = customAnimeArt;
    customImgRef.current = img;
  }, [customAnimeArt]);

  useEffect(() => {
    if (companionMode !== 'anime') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');

    let raf = 0;
    let last = 0;
    const smoothPtr = { x: 0, y: 0 };
    const loop = (ts: number) => {
      // Calm, low-fatigue ~8fps gallery cadence (no restless 30fps dot flicker!)
      if (ts - last >= 120) {
        last = ts;
        smoothPtr.x += (pointerRef.current.x - smoothPtr.x) * 0.25;
        smoothPtr.y += (pointerRef.current.y - smoothPtr.y) * 0.25;
        if (Math.abs(smoothPtr.x) < 0.002) smoothPtr.x = 0;
        if (Math.abs(smoothPtr.y) < 0.002) smoothPtr.y = 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth || 960;
        const h = canvas.clientHeight || 320;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderAnimeFrameToCanvas(
          ctx,
          w,
          h,
          offscreenRef.current!,
          animeScene,
          asciiShader,
          theme,
          ts * 0.001,
          smoothPtr.x,
          smoothPtr.y,
          customImgRef.current,
          true,
          animeTone
        );
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [companionMode, animeScene, asciiShader, animeTone, theme, customAnimeArt]);

  const { isoWeek, yearPct } = useMemo(() => getIsoWeekAndYearProgress(now), [now]);
  const todayIso = toLocalIsoDate(now);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const yearBar = renderAsciiBar(yearPct / 100, 18, 'thin');

  const activeSceneMeta = ANIME_SCENE_LIST.find((s) => s.id === animeScene);

  const cycleScene = () => {
    const ids: AnimeSceneId[] = [
      ...ANIME_SCENE_LIST.map((s) => s.id),
      ...(customAnimeArt ? (['custom'] as const) : []),
    ];
    const idx = ids.indexOf(animeScene);
    setAnimeScene(ids[(idx + 1) % ids.length]);
    setCompanionMode('anime');
  };

  const cycleTone = () => {
    const idx = ANIME_TONE_LIST.findIndex((t) => t.id === animeTone);
    setAnimeTone(ANIME_TONE_LIST[(idx + 1) % ANIME_TONE_LIST.length].id);
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    onQuickMemo(quickText.trim());
    setQuickText('');
  };

  return (
    <section
      className="mo-masthead"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
        };
      }}
      onPointerLeave={() => {
        pointerRef.current = { x: 0, y: 0 };
      }}
    >
      <span className="mo-corner mo-corner-tl" aria-hidden="true">┌</span>
      <span className="mo-corner mo-corner-tr" aria-hidden="true">┐</span>
      <span className="mo-corner mo-corner-bl" aria-hidden="true">└</span>
      <span className="mo-corner mo-corner-br" aria-hidden="true">┘</span>

      {/* Top-right whisper-quiet mode strip (never obscures the anime portrait) */}
      <div className="mo-masthead-top-rail mo-mono">
        <button
          type="button"
          className={`mo-rail-btn ${companionMode === 'anime' ? 'active' : ''}`}
          onClick={() => setCompanionMode('anime')}
        >
          画面
        </button>
        <button
          type="button"
          className={`mo-rail-btn ${companionMode === 'bonsai' ? 'active' : ''}`}
          onClick={() => setCompanionMode('bonsai')}
        >
          盆景
        </button>
        <button
          type="button"
          className={`mo-rail-btn ${companionMode === 'cat' ? 'active' : ''}`}
          onClick={() => setCompanionMode('cat')}
        >
          宠物
        </button>
        <button
          type="button"
          className={`mo-rail-btn ${companionMode === 'waves' ? 'active' : ''}`}
          onClick={() => setCompanionMode('waves')}
        >
          光环
        </button>
        <span className="mo-rail-sep">│</span>
        <button type="button" className="mo-rail-btn" onClick={onOpenGallery} title="打开艺廊与图片转字符">
          艺廊 ↗
        </button>
      </div>

      {companionMode === 'anime' ? (
        <>
          <canvas ref={canvasRef} className="mo-masthead-canvas" aria-hidden="true" />

          <div className="mo-masthead-grid">
            {/* Left editorial column: clock, quick capture, and clean inline ASCII controls */}
            <div className="mo-masthead-content">
              <div className="mo-masthead-eyebrow mo-mono">
                <span className="mo-live-dot" />
                <span>
                  {todayIso.replace(/-/g, '.')} {WEEKDAYS[now.getDay()]} · W{String(isoWeek).padStart(2, '0')}
                </span>
              </div>

              <div className="mo-masthead-time-row">
                <span className="mo-masthead-time">
                  {hh}
                  <span className="mo-masthead-colon">:</span>
                  {mm}
                </span>
                <span className="mo-masthead-sec mo-mono">{ss}</span>
              </div>

              <div className="mo-masthead-meter mo-mono">
                <span>YEAR</span>
                <span className="mo-masthead-bar">{yearBar}</span>
                <span>{yearPct}%</span>
              </div>

              <form onSubmit={handleQuickSubmit} className="mo-masthead-form">
                <span className="mo-mono mo-muted" style={{ fontSize: 12 }}>
                  ›
                </span>
                <input
                  className="mo-masthead-input"
                  placeholder="写下此刻思绪，支持 #标签 自动归卷..."
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                />
                <button type="submit" className="mo-masthead-submit mo-mono">
                  归档 ↵
                </button>
              </form>

              {/* Clean inline ASCII art switcher tucked in left negative space */}
              <div className="mo-masthead-controls mo-mono">
                <button type="button" className="mo-art-pill" onClick={cycleScene} title="切换二次元字符画">
                  <span className="mo-muted">{activeSceneMeta ? activeSceneMeta.code : '00'}</span>
                  <span>{activeSceneMeta ? activeSceneMeta.label : '自定画幅'}</span>
                  <span className="mo-muted">↻</span>
                </button>

                <span className="mo-art-divider" aria-hidden="true" />

                <div className="mo-art-group" role="group" aria-label="字符渲染模式">
                  {SHADER_STYLE_LIST.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`mo-art-tab ${asciiShader === st.id ? 'active' : ''}`}
                      onClick={() => setAsciiShader(st.id)}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <span className="mo-art-divider" aria-hidden="true" />

                <button type="button" className="mo-art-pill" onClick={cycleTone} title="切换字色：原彩 / 月蓝 / 樱粉 / 黑白">
                  <span>{ANIME_TONE_LIST.find((t) => t.id === animeTone)?.label || '原彩'}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="mo-masthead-interactive">
          <AsciiCompanionCanvas
            mode={companionMode}
            theme={theme}
            growthPoints={growthPoints}
            animeScene={animeScene}
            asciiShader={asciiShader}
            animeTone={animeTone}
            customAnimeArt={customAnimeArt}
            onSelectAnimeScene={setAnimeScene}
            onSelectAsciiShader={setAsciiShader}
            onOpenGallery={onOpenGallery}
            petSpecies={petSpecies}
            treeSpecies={treeSpecies}
            floatingPet={floatingPet}
            onSelectPet={setPetSpecies}
            onSelectTree={setTreeSpecies}
            onToggleFloatingPet={onToggleFloatingPet}
            onInteract={onGrow}
            onResetGrowth={onResetGrowth}
          />
        </div>
      )}
    </section>
  );
};
