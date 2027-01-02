import { memo, useEffect, useRef, useState } from 'react';
import type { CanvasElement, RenderMode, WireframeTheme } from '../types/canvas';
import { getBounds } from '../utils/geometry';
import { drawElement, type DrawingContext } from '../utils/renderer';
import { RENDER_MODE_BY_ID, resolveRenderSurface } from '../utils/renderModeContext';
import type { drawMidFiWireframe as DrawMidFiFn } from '../utils/renderMidFiWireframe';

let cachedDrawMidFi: typeof DrawMidFiFn | undefined;
let midFiPromise: Promise<typeof DrawMidFiFn | undefined> | null = null;

function loadMidFiRenderer(onLoaded: () => void): typeof DrawMidFiFn | undefined {
  if (cachedDrawMidFi) return cachedDrawMidFi;
  if (!midFiPromise) {
    midFiPromise = import('../utils/renderMidFiWireframe')
      .then((mod) => {
        cachedDrawMidFi = mod.drawMidFiWireframe;
        return cachedDrawMidFi;
      })
      .catch(() => {
        midFiPromise = null;
        return undefined;
      });
  }
  void midFiPromise.then((fn) => {
    if (fn) onLoaded();
  });
  return undefined;
}

const previewImageCache = new Map<string, HTMLImageElement>();
const previewImageListeners = new Map<string, Set<() => void>>();

function getPreviewImage(source: string, onLoad: () => void): HTMLImageElement | undefined {
  const existing = previewImageCache.get(source);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing;
    let listeners = previewImageListeners.get(source);
    if (!listeners) {
      listeners = new Set();
      previewImageListeners.set(source, listeners);
    }
    listeners.add(onLoad);
    return undefined;
  }
  if (typeof Image === 'undefined') return undefined;
  const img = new Image();
  previewImageCache.set(source, img);
  const listeners = new Set<() => void>([onLoad]);
  previewImageListeners.set(source, listeners);
  img.onload = () => {
    const cbs = previewImageListeners.get(source);
    previewImageListeners.delete(source);
    cbs?.forEach((cb) => cb());
  };
  img.onerror = () => {
    previewImageListeners.delete(source);
  };
  img.src = source;
  return img.complete && img.naturalWidth > 0 ? img : undefined;
}

interface LiveElementPreviewProps {
  elements: readonly CanvasElement[];
  isDark: boolean;
  wireframeTheme: WireframeTheme;
  sketchMode?: boolean;
  renderMode?: RenderMode;
  fontFamily?: string;
  padding?: number;
  maxScale?: number;
  className?: string;
}

const DEVICE_FRAME_TYPES = new Set([
  'wf-phone',
  'wf-android',
  'wf-tablet',
  'wf-tablet-port',
  'wf-laptop',
]);

function computeContentBounds(elements: readonly CanvasElement[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    if (el.hidden || el.containerOnly) continue;
    const b = getBounds(el);
    let x1 = b.x;
    let y1 = b.y;
    let x2 = b.x + b.w;
    let y2 = b.y + b.h;

    // Account for labels/chrome drawn outside the element's nominal box
    if (el.type === 'frame') {
      y1 -= 28;
    } else if (DEVICE_FRAME_TYPES.has(el.type) && el.text) {
      y1 -= 20;
    } else if (el.type === 'pin' && el.text && el.text.trim()) {
      const approxTextW = Math.min(240, el.text.trim().length * 7.2 + 28);
      x2 += approxTextW + 14;
      y1 -= 6;
      y2 += 6;
    } else if (el.type === 'sticky' && el.stickyVariant === 'taped') {
      y1 -= 10;
    }

    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { x: 0, y: 0, w: 100, h: 100 };
  }

  // Slight bleed for strokes and soft shadows
  const bleed = 6;
  return {
    x: minX - bleed,
    y: minY - bleed,
    w: Math.max(12, maxX - minX + bleed * 2),
    h: Math.max(12, maxY - minY + bleed * 2),
  };
}

export const LiveElementPreview = memo(function LiveElementPreview({
  elements,
  isDark,
  wireframeTheme,
  sketchMode = false,
  renderMode,
  fontFamily,
  padding = 12,
  maxScale = 1.05,
  className = '',
}: LiveElementPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [imgTick, setImgTick] = useState(0);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    updateSize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateSize);
      ro.observe(node);
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setIsVisible(true);
            io?.disconnect();
          }
        },
        { rootMargin: '220px' },
      );
      io.observe(node);
    } else {
      setIsVisible(true);
    }

    return () => {
      ro?.disconnect();
      io?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isVisible || size.w <= 0 || size.h <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(size.w * dpr));
    const targetH = Math.max(1, Math.round(size.h * dpr));
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    const rawCtx = canvas.getContext('2d');
    if (!rawCtx) return;

    let unmounted = false;
    const onAsyncReady = () => {
      if (!unmounted) setImgTick((t) => t + 1);
    };

    const effectiveMode: RenderMode = renderMode ?? (sketchMode ? 'sketch' : 'clean');
    const surface = resolveRenderSurface(effectiveMode, undefined, isDark ? 'dark' : 'light');

    const ctx = rawCtx as unknown as DrawingContext & CanvasRenderingContext2D;
    ctx.renderOptions = {
      sketchMode: effectiveMode === 'sketch',
      renderMode: effectiveMode,
      fastRender: false,
      wireframeTheme,
    };
    ctx.drawMidFi = elements.some((el) => el.type.startsWith('wf-mf-'))
      ? loadMidFiRenderer(onAsyncReady)
      : cachedDrawMidFi;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    if (RENDER_MODE_BY_ID[effectiveMode]?.forcedBg) {
      ctx.fillStyle = surface.background;
      ctx.fillRect(0, 0, size.w, size.h);
    }

    const bounds = computeContentBounds(elements);
    const availW = Math.max(16, size.w - padding * 2);
    const availH = Math.max(16, size.h - padding * 2);
    const scale = Math.min(availW / bounds.w, availH / bounds.h, maxScale);

    const drawW = bounds.w * scale;
    const drawH = bounds.h * scale;
    const offsetX = (size.w - drawW) / 2 - bounds.x * scale;
    const offsetY = (size.h - drawH) / 2 - bounds.y * scale;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const prepared = {
      images: {
        get: (_el: CanvasElement, src: string) => getPreviewImage(src, onAsyncReady),
      },
    };

    for (const el of elements) {
      drawElement(ctx, el, null, surface.effectiveTheme, fontFamily, undefined, prepared);
    }

    ctx.restore();
    return () => {
      unmounted = true;
    };
  }, [elements, isDark, wireframeTheme, sketchMode, renderMode, fontFamily, padding, maxScale, isVisible, size.w, size.h, imgTick]);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
      />
    </div>
  );
});
