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
 * Unified Full-Width Panoramic Monochrome Anime Editorial × Living ASCII Masthead.
 * Fuses display serif typography, vertical Japanese chapter spine, quick capture,
 * and full-bleed real-time Braille/ASCII/Screentone artwork into ONE seamless composition.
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
    const loop = (ts: number) => {
      if (ts - last >= 34) {
        last = ts;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth || 960;
        const h = canvas.clientHeight || 290;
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
          pointerRef.current.x,
          pointerRef.current.y,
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
  const yearBar = renderAsciiBar(yearPct / 100, 16, 'thin');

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

  const cycleShader = () => {
    const idx = SHADER_STYLE_LIST.findIndex((s) => s.id === asciiShader);
    setAsciiShader(SHADER_STYLE_LIST[(idx + 1) % SHADER_STYLE_LIST.length].id);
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

      {companionMode === 'anime' ? (
        <>
          <canvas ref={canvasRef} className="mo-masthead-canvas" aria-hidden="true" />

          <div className="mo-masthead-grid">
            {/* Left editorial clock & inline capture fused into panoramic negative space */}
            <div className="mo-masthead-content">
              <div className="mo-masthead-eyebrow mo-mono">
                <span className="mo-live-dot" />
                <span>
                  {todayIso.replace(/-/g, '.')} {WEEKDAYS[now.getDay()]} · 第 {String(isoWeek).padStart(2, '0')} 周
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

      {/* Quiet, ultra-restrained bottom-right editorial control rail */}
      <div className="mo-masthead-rail mo-mono">
        {companionMode === 'anime' && (
          <>
            <button type="button" className="mo-rail-btn" onClick={cycleScene} title="切换全景二次元画面">
              {activeSceneMeta ? activeSceneMeta.label : '自定画幅'} ↻
            </button>
            <span className="mo-rail-sep">/</span>
            <button type="button" className="mo-rail-btn" onClick={cycleShader} title="切换盲文 / 字符 / 网点">
              {SHADER_STYLE_LIST.find((s) => s.id === asciiShader)?.label || '盲文'}
            </button>
            <span className="mo-rail-sep">/</span>
            <button type="button" className="mo-rail-btn" onClick={cycleTone} title="切换字符色调：星彩 / 月蓝 / 樱粉 / 黑白">
              {ANIME_TONE_LIST.find((t) => t.id === animeTone)?.label || '星彩'}
            </button>
            <span className="mo-rail-sep">/</span>
          </>
        )}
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
        <span className="mo-rail-sep">/</span>
        <button type="button" className="mo-rail-btn" onClick={onOpenGallery} title="打开全屏艺廊与导出">
          艺廊 ↗
        </button>
      </div>
    </section>
  );
};
