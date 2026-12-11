import React, { useEffect, useRef, useState } from 'react';
import { AnimeColorTone, AnimeSceneId, AsciiShaderStyle, ThemeId } from '../types';
import {
  ANIME_SCENE_LIST,
  ANIME_TONE_LIST,
  exportAnimeSceneAsText,
  renderAnimeFrameToCanvas,
  SHADER_STYLE_LIST,
} from '../utils/animeAsciiEngine';

interface AnimeGalleryModalProps {
  theme: ThemeId;
  scene: AnimeSceneId;
  shader: AsciiShaderStyle;
  tone: AnimeColorTone;
  customArtUrl: string;
  onSelectScene: (s: AnimeSceneId) => void;
  onSelectShader: (st: AsciiShaderStyle) => void;
  onSelectTone: (t: AnimeColorTone) => void;
  onUploadCustomArt: (dataUrl: string) => void;
  onSaveArtToVault?: (title: string, asciiText: string) => Promise<void>;
  onClose: () => void;
}

/**
 * Resize uploaded anime images into a compact DataURL (max 420px) so persisted state stays tiny.
 */
export function compressAnimeUpload(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Decode failed'));
      img.onload = () => {
        const maxDim = 420;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const cw = Math.max(32, Math.round(img.width * scale));
        const ch = Math.max(32, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export const AnimeGalleryModal: React.FC<AnimeGalleryModalProps> = ({
  theme,
  scene,
  shader,
  tone,
  customArtUrl,
  onSelectScene,
  onSelectShader,
  onSelectTone,
  onUploadCustomArt,
  onSaveArtToVault,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const customImgRef = useRef<HTMLImageElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [copied, setCopied] = useState(false);
  const [showTextPreview, setShowTextPreview] = useState(false);
  const [exportedText, setExportedText] = useState('');

  useEffect(() => {
    if (!customArtUrl) {
      customImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = customArtUrl;
    customImgRef.current = img;
  }, [customArtUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');

    let raf = 0;
    let lastTime = 0;
    const loop = (now: number) => {
      if (now - lastTime >= 120) {
        lastTime = now;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth || 640;
        const h = canvas.clientHeight || 340;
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
          scene,
          shader,
          theme,
          now * 0.001,
          pointerRef.current.x,
          pointerRef.current.y,
          customImgRef.current,
          false,
          tone
        );
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [scene, shader, tone, theme, customArtUrl]);

  const generateTextSnapshot = () => {
    const txt = exportAnimeSceneAsText(scene, shader, customImgRef.current, 56, 22);
    setExportedText(txt);
    return txt;
  };

  const handleCopy = () => {
    const txt = generateTextSnapshot();
    navigator.clipboard?.writeText(txt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveVault = async () => {
    if (!onSaveArtToVault) return;
    const txt = generateTextSnapshot();
    const meta = ANIME_SCENE_LIST.find((s) => s.id === scene);
    const title = meta ? `${meta.label} ${meta.code}` : '自定义字符画';
    await onSaveArtToVault(title, txt);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAnimeUpload(file);
      onUploadCustomArt(dataUrl);
      onSelectScene('custom');
    } catch {
      // ignore invalid image
    }
  };

  const activeMeta = ANIME_SCENE_LIST.find((s) => s.id === scene);

  return (
    <div className="mo-overlay" onClick={onClose}>
      <div className="mo-modal mo-gallery-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mo-box-header">
          <div className="mo-box-title">
            <span className="mo-box-glyph">◈</span>
            <span className="mo-box-code mo-mono">GALLERY</span>
            <span>ASCII 艺廊</span>
          </div>
          <span className="mo-box-rule" aria-hidden="true" />
          <div style={{ display: 'flex', gap: 6 }}>
            <label className="mo-btn mo-btn-sm" style={{ cursor: 'pointer' }}>
              上传图片
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileChange(e)}
                style={{ display: 'none' }}
              />
            </label>
            <button type="button" className="mo-btn mo-btn-sm" onClick={onClose}>
              关闭
            </button>
          </div>
        </div>

        <div className="mo-box-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {ANIME_SCENE_LIST.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`mo-tag ${scene === s.id ? 'active' : ''}`}
                  onClick={() => onSelectScene(s.id)}
                >
                  {s.code} · {s.label}
                </button>
              ))}
              {customArtUrl && (
                <button
                  type="button"
                  className={`mo-tag ${scene === 'custom' ? 'active' : ''}`}
                  onClick={() => onSelectScene('custom')}
                >
                  CUSTOM · 我的图
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {SHADER_STYLE_LIST.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`mo-tag ${shader === st.id ? 'active' : ''}`}
                  onClick={() => onSelectShader(st.id)}
                >
                  {st.label}
                </button>
              ))}
              {ANIME_TONE_LIST.map((tn) => (
                <button
                  key={tn.id}
                  type="button"
                  className={`mo-tag ${tone === tn.id ? 'active' : ''}`}
                  onClick={() => onSelectTone(tn.id)}
                >
                  {tn.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="mo-gallery-canvas-frame"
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
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <span className="mo-mono mo-muted" style={{ fontSize: 11.5 }}>
              {activeMeta ? `${activeMeta.code} · ${activeMeta.label}` : '自定义图片实时转换'}
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mo-btn mo-btn-sm"
                onClick={() => {
                  generateTextSnapshot();
                  setShowTextPreview((v) => !v);
                }}
              >
                {showTextPreview ? '隐藏纯文本' : '纯文本预览'}
              </button>
              <button type="button" className="mo-btn mo-btn-sm" onClick={handleCopy}>
                {copied ? '✓ 已复制字符画' : '复制字符画'}
              </button>
              {onSaveArtToVault && (
                <button
                  type="button"
                  className="mo-btn mo-btn-sm mo-btn-primary"
                  onClick={() => void handleSaveVault()}
                >
                  存为库内笔记 ↗
                </button>
              )}
            </div>
          </div>

          {showTextPreview && exportedText && (
            <div className="mo-gallery-text-box">
              <pre className="mo-selectable mo-mono" style={{ margin: 0 }}>
                {exportedText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
