import React, { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { checkpointBoardSave, flushBoardSave, hasSavedBoard, useBoardStore } from '../store/useBoardStore';
import { makeEl } from '../data/templates';
import { findNearestAnchor, getBounds, hitTestElement, isEditableText, normalizeBox, screenToWorld, snapVal, syncBoundConnectors, worldToScreen } from '../utils/geometry';
import { drawElement } from '../utils/renderer';
import { CanvasImageCache } from '../utils/canvasImageCache';
import { prepareAlignmentGuides } from '../utils/alignmentGuides';
import { cloneElements, deleteElements, detachFromFrame, nudgeElements } from '../utils/boardElements';
import { applyAutoLayout, computeDropTarget, getDescendantIds, placeElementsInFrameSlot, type DropTargetInfo } from '../utils/autoLayout';
import { HAND_FONTS, type Bounds, type CanvasElement, type Point } from '../types/canvas';

export interface CanvasStageHandle {
  center: () => Point;
  fitContent: () => void;
  zoomBy: (factor: number) => void;
  editText: (element: CanvasElement, returnFocus: HTMLElement | null) => void;
  nudge: (key: string, shift: boolean) => void;
  cancelPointer: () => void;
  cancelTransient: () => void;
}

interface CanvasStageProps {
  ref: React.Ref<CanvasStageHandle>;
  openLayers: (origin: HTMLElement) => void;
  updateZoomPreview: (zoom: number) => void;
  removeElements: (ids: Set<string>) => number;
  elementLabel: (element: CanvasElement) => string;
}

const directionKeys: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function isDarkColor(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}


export const CanvasStage = memo(function CanvasStage({ ref, openLayers, updateZoomPreview, removeElements, elementLabel }: CanvasStageProps) {
  const { activePageId, elements, selectedIds, theme, gridMode, pageBackground, sketchMode, canvasFont } = useBoardStore(useShallow((state) => ({
    activePageId: state.activePageId,
    elements: state.elements,
    selectedIds: state.selectedIds,
    theme: state.theme,
    gridMode: state.gridMode,
    pageBackground: state.pageBackground,
    sketchMode: state.sketchMode,
    canvasFont: state.canvasFont,
  })));
  const activeFontFamily = useMemo(
    () => HAND_FONTS.find((font) => font.id === canvasFont)?.family || HAND_FONTS[0].family,
    [canvasFont],
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sketchRef = useRef(sketchMode);
  const fastRenderRef = useRef(false);

  // Hot-path mutable refs — mutated directly during pointermove/wheel/pinch with ZERO React re-renders
  const camRef = useRef(useBoardStore.getState().camera);
  const elsRef = useRef(useBoardStore.getState().elements);
  const selRef = useRef(useBoardStore.getState().selectedIds);
  const themeRef = useRef(theme);
  const gridRef = useRef(gridMode);
  const bgRef = useRef(pageBackground);
  const fontRef = useRef(activeFontFamily);
  const editingRef = useRef<string | null>(null);
  const requestPaintRef = useRef<(() => void) | null>(null);
  const pendingMoveRef = useRef<(() => void) | null>(null);
  const wheelSyncTimerRef = useRef<number | null>(null);
  const wheelPageRef = useRef<string | null>(null);
  const markDirty = useCallback(() => requestPaintRef.current?.(), []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const textSessionRef = useRef<{ pageId: string; element: CanvasElement; isNew: boolean; returnFocus: HTMLElement | null } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<any>(null);
  const interactRef = useRef<any>(null);
  const gestureBaseRef = useRef<{ pageId: string; elements: CanvasElement[] } | null>(null);
  const marqueeRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const laserTrailRef = useRef<{ x: number; y: number; t: number }[]>([]);
  const guidesRef = useRef<{ type: 'v' | 'h'; pos: number }[]>([]);
  const snapAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const dropTargetRef = useRef<DropTargetInfo | null>(null);

  const cancelGesture = useCallback((clearLaser = true) => {
    const pointerIds = [...pointersRef.current.keys()];
    pointersRef.current.clear();
    pinchRef.current = null;
    interactRef.current = null;
    pendingMoveRef.current = null;
    gestureBaseRef.current = null;
    marqueeRef.current = null;
    guidesRef.current = [];
    snapAnchorRef.current = null;
    dropTargetRef.current = null;
    if (clearLaser) laserTrailRef.current = [];
    const current = useBoardStore.getState();
    camRef.current = current.camera;
    elsRef.current = current.elements;
    fastRenderRef.current = false;
    updateZoomPreview(current.camera.zoom);
    const canvas = canvasRef.current;
    for (const id of pointerIds) {
      if (canvas?.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }
    markDirty();
  }, [markDirty, updateZoomPreview]);

  const fitContent = useCallback((persist = true) => {
    const els = useBoardStore.getState().elements.filter((el) => !el.hidden);
    const vw = window.innerWidth, vh = window.innerHeight;
    if (els.length === 0) {
      useBoardStore.getState().setCamera({ x: vw / 2, y: vh / 2, zoom: 1 }, persist);
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    els.forEach((el) => {
      const b = getBounds(el);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h);
    });
    const cw = Math.max(100, maxX - minX), ch = Math.max(100, maxY - minY);
    const z = Math.max(0.15, Math.min(1.25, Math.min((vw - 96) / cw, (vh - 180) / ch)));
    useBoardStore.getState().setCamera({ x: (vw - cw * z) / 2 - minX * z, y: 74 + (vh - 160 - ch * z) / 2 - minY * z, zoom: z }, persist);
  }, []);

  useEffect(() => {
    const id = 'wireboard-hand-font';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Caveat:wght@500;600;700&family=Indie+Flower&family=Kalam:wght@400;700&family=Patrick+Hand&display=swap';
      document.head.appendChild(link);
    }
    const redraw = () => markDirty();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(redraw).catch(() => { });
    }
  }, []);

  useEffect(() => {
    const syncPendingCamera = () => {
      const current = useBoardStore.getState();
      if (wheelSyncTimerRef.current !== null && wheelPageRef.current === current.activePageId) {
        window.clearTimeout(wheelSyncTimerRef.current);
        wheelSyncTimerRef.current = null;
        wheelPageRef.current = null;
        fastRenderRef.current = false;
        current.setCamera({ ...camRef.current });
        markDirty();
      }
    };
    const onPageHide = () => {
      syncPendingCamera();
      void checkpointBoardSave();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        syncPendingCamera();
        void flushBoardSave();
      }
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [markDirty]);

  const nudge = (key: string, shift: boolean) => {
    const current = useBoardStore.getState();
    const [dx, dy] = directionKeys[key];
    const step = shift ? 10 : 1;
    const next = nudgeElements(current.elements, current.selectedIds, dx * step, dy * step);
    if (next !== current.elements) current.setElements(next, true);
  };

  const zoomBy = (factor: number) => {
    const current = useBoardStore.getState();
    const camera = camRef.current;
    const x = window.innerWidth / 2, y = window.innerHeight / 2;
    const world = screenToWorld(x, y, camera);
    const zoom = Math.max(0.15, Math.min(4, camera.zoom * factor));
    if (wheelSyncTimerRef.current !== null) {
      window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
      wheelPageRef.current = null;
      fastRenderRef.current = false;
    }
    current.setCamera({ x: x - world.x * zoom, y: y - world.y * zoom, zoom });
  };

  // Excalidraw-style keyboard shortcuts (1-9 tools, Undo/Redo, Delete, Escape)
  const getHandles = (el: CanvasElement) => {
    if (el.type === 'line' || el.type === 'arrow') {
      return [
        { id: 'p1', x: el.x, y: el.y },
        { id: 'p2', x: el.x2 ?? el.x + el.w, y: el.y2 ?? el.y + el.h },
      ];
    }
    const b = getBounds(el);
    return [
      { id: 'nw', x: b.x, y: b.y },
      { id: 'n', x: b.x + b.w / 2, y: b.y },
      { id: 'ne', x: b.x + b.w, y: b.y },
      { id: 'e', x: b.x + b.w, y: b.y + b.h / 2 },
      { id: 'se', x: b.x + b.w, y: b.y + b.h },
      { id: 's', x: b.x + b.w / 2, y: b.y + b.h },
      { id: 'sw', x: b.x, y: b.y + b.h },
      { id: 'w', x: b.x, y: b.y + b.h / 2 },
    ];
  };

  const getBoxHandles = (b: { x: number; y: number; w: number; h: number }) => [
    { id: 'nw', x: b.x, y: b.y },
    { id: 'n', x: b.x + b.w / 2, y: b.y },
    { id: 'ne', x: b.x + b.w, y: b.y },
    { id: 'e', x: b.x + b.w, y: b.y + b.h / 2 },
    { id: 'se', x: b.x + b.w, y: b.y + b.h },
    { id: 's', x: b.x + b.w / 2, y: b.y + b.h },
    { id: 'sw', x: b.x, y: b.y + b.h },
    { id: 'w', x: b.x, y: b.y + b.h / 2 },
  ];

  const getSelectionBounds = (els: CanvasElement[]) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    els.forEach((el) => {
      const b = getBounds(el);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    });
    return { x: minX, y: minY, w: Math.max(12, maxX - minX), h: Math.max(12, maxY - minY) };
  };

  const hitHandle = (el: CanvasElement, sx: number, sy: number) => {
    const cam = camRef.current;
    for (const h of getHandles(el)) {
      const sp = worldToScreen(h.x, h.y, cam);
      if (Math.hypot(sx - sp.x, sy - sp.y) <= 18) return h.id;
    }
    return null;
  };

  const hitBoxHandle = (b: { x: number; y: number; w: number; h: number }, sx: number, sy: number) => {
    const cam = camRef.current;
    for (const h of getBoxHandles(b)) {
      const sp = worldToScreen(h.x, h.y, cam);
      const ox = h.id.includes('w') ? -5 : h.id.includes('e') ? 5 : 0;
      const oy = h.id.includes('n') ? -5 : h.id.includes('s') ? 5 : 0;
      if (Math.hypot(sx - (sp.x + ox), sy - (sp.y + oy)) <= 18) return h.id;
    }
    return null;
  };

  // Sync store changes into hot-path refs and request a single repaint
  useEffect(() => {
    const base = gestureBaseRef.current;
    if (base && (base.pageId !== activePageId || base.elements !== elements)) cancelGesture();
    if (textSessionRef.current && textSessionRef.current.pageId !== activePageId) {
      textSessionRef.current = null;
      setEditingId(null);
    }
    if (wheelPageRef.current && wheelPageRef.current !== activePageId) {
      if (wheelSyncTimerRef.current !== null) window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
      wheelPageRef.current = null;
      fastRenderRef.current = false;
    }
    if (!gestureBaseRef.current) {
      if (wheelSyncTimerRef.current === null) camRef.current = useBoardStore.getState().camera;
      elsRef.current = elements;
    }
    selRef.current = selectedIds;
    themeRef.current = theme;
    sketchRef.current = sketchMode;
    gridRef.current = gridMode;
    bgRef.current = pageBackground;
    fontRef.current = activeFontFamily;
    editingRef.current = editingId;
    markDirty();
    updateZoomPreview(camRef.current.zoom);
  }, [activePageId, elements, selectedIds, theme, sketchMode, gridMode, pageBackground, activeFontFamily, editingId, cancelGesture, markDirty, updateZoomPreview]);

  // Camera movement updates the canvas without subscribing the editor chrome
  // to the camera object. The zoom readout selects only the rounded percent.
  useEffect(() => useBoardStore.subscribe((state, previous) => {
    if (state.camera !== previous.camera && state.activePageId === previous.activePageId &&
      !gestureBaseRef.current && wheelSyncTimerRef.current === null) {
      camRef.current = state.camera;
      markDirty();
    }
  }), [markDirty]);

  // Draw one frame for pending input, state changes, or an active animation.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const native = canvas.getContext('2d');
    if (!native) return;
    const renderOptions = { sketchMode: false, fastRender: false };
    const ctx = Object.assign(native, { renderOptions });

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const sizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      canvas.style.width = vw + 'px';
      canvas.style.height = vh + 'px';
      markDirty();
    };

    let rafId: number | null = null;
    let cachedElements: CanvasElement[] | null = null;
    let cachedMode: string | null = null;
    let boundsCache = new WeakMap<CanvasElement, Bounds>();
    let strokeCache = new WeakMap<Point[], Path2D>();
    const images = new CanvasImageCache(markDirty);
    let imageElements: CanvasElement[] | null = null;
    const render = () => {
      renderOptions.sketchMode = sketchRef.current;
      renderOptions.fastRender = fastRenderRef.current;
      const cam = camRef.current;
      const els = elsRef.current;
      const sel = selRef.current;
      const curTheme = themeRef.current;
      const curGrid = gridRef.current;
      const curBg = bgRef.current || (curTheme === 'dark' ? '#121215' : '#f8f9fa');
      const gridOnDark = isDarkColor(curBg);
      const curFont = fontRef.current;
      const curEdit = editingRef.current;
      const interaction = interactRef.current;
      const committed = useBoardStore.getState().elements;
      if (imageElements !== committed) {
        imageElements = committed;
        const sources = new Set<string>();
        for (const el of committed) {
          if (el.type === 'image' && el.imageSrc && !el.hidden) sources.add(el.imageSrc);
        }
        images.retainSources(sources);
      }
      const cacheMode = els === committed ? 'committed' : interaction?.type === 'move' ? 'move' : null;
      // A drop can reflow the draft in place. Never reuse a preview cache after commit.
      if (cachedElements !== els || cachedMode !== cacheMode) {
        cachedElements = els;
        cachedMode = cacheMode;
        boundsCache = new WeakMap();
        strokeCache = new WeakMap();
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = curBg;
      ctx.fillRect(0, 0, vw, vh);

      const z = cam.zoom;
      const margin = 96 / z;
      const viewMinX = -cam.x / z - margin;
      const viewMinY = -cam.y / z - margin;
      const viewMaxX = (vw - cam.x) / z + margin;
      const viewMaxY = (vh - cam.y) / z + margin;

      ctx.save();
      ctx.translate(cam.x, cam.y);
      ctx.scale(z, z);

      // Adaptive grid
      if (curGrid !== 'none') {
        let step = 32;
        while (step * z < 18) step *= 2;
        while (step * z > 72) step /= 2;
        const sx = Math.floor((-cam.x / z) / step) * step;
        const sy = Math.floor((-cam.y / z) / step) * step;
        const ex = sx + vw / z + step * 2, ey = sy + vh / z + step * 2;
        if (curGrid === 'dots') {
          ctx.fillStyle = gridOnDark ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.28)';
          for (let x = sx; x < ex; x += step) for (let y = sy; y < ey; y += step) ctx.fillRect(x - 1, y - 1, 2, 2);
        } else if (curGrid === 'lines') {
          ctx.strokeStyle = gridOnDark ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.14)';
          ctx.lineWidth = 1 / z;
          ctx.beginPath();
          for (let x = sx; x < ex; x += step) { ctx.moveTo(x, sy); ctx.lineTo(x, ey); }
          for (let y = sy; y < ey; y += step) { ctx.moveTo(sx, y); ctx.lineTo(ex, y); }
          ctx.stroke();
        } else {
          ctx.strokeStyle = gridOnDark ? 'rgba(148,163,184,0.24)' : 'rgba(100,116,139,0.24)';
          ctx.lineWidth = 1 / z;
          const arm = 3 / z;
          ctx.beginPath();
          for (let x = sx; x < ex; x += step) for (let y = sy; y < ey; y += step) {
            ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y);
            ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm);
          }
          ctx.stroke();
        }
      }

      // Draw only elements inside the visible viewport (viewport culling)
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (el.hidden || el.containerOnly) continue;
        const useCache = cacheMode === 'committed' || (cacheMode === 'move' &&
          !interaction.selSet.has(el.id) && !el.startBind && !el.endBind);
        let b = useCache ? boundsCache.get(el) : undefined;
        if (!b) {
          b = getBounds(el);
          if (useCache) boundsCache.set(el, b);
        }
        if (b.x + b.w < viewMinX || b.x > viewMaxX || b.y + b.h < viewMinY || b.y > viewMaxY) continue;
        drawElement(ctx, el, curEdit, curTheme, curFont, undefined, { bounds: b, strokes: useCache ? strokeCache : undefined, images });
      }
      ctx.restore();

      // Selection overlay & interactive resize handles
      if (sel.length > 0) {
        const selSet = new Set(sel);
        const selEls: CanvasElement[] = [];
        for (let i = 0; i < els.length; i++) {
          const el = els[i];
          if (!selSet.has(el.id)) continue;
          selEls.push(el);
          if (el.type === 'line' || el.type === 'arrow') {
            const p1 = worldToScreen(el.x, el.y, cam);
            const p2 = worldToScreen(el.x2 ?? el.x + el.w, el.y2 ?? el.y + el.h, cam);
            ctx.strokeStyle = el.locked ? '#f59e0b' : '#4f46e5';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            ctx.setLineDash([]);
            if (sel.length === 1 && !el.locked) {
              [p1, p2].forEach((p) => {
                ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff'; ctx.fill();
                ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2.2; ctx.stroke();
              });
            }
            continue;
          }
          const b = getBounds(el);
          const tl = worldToScreen(b.x, b.y, cam);
          const br = worldToScreen(b.x + b.w, b.y + b.h, cam);
          ctx.strokeStyle = el.locked ? '#f59e0b' : '#4f46e5';
          ctx.lineWidth = 1.8;
          if (el.locked) ctx.setLineDash([4, 4]);
          ctx.strokeRect(tl.x - 3, tl.y - 3, br.x - tl.x + 6, br.y - tl.y + 6);
          ctx.setLineDash([]);
          if (sel.length === 1 && !el.locked && !['pen', 'pen-arrow', 'highlighter'].includes(el.type)) {
            getHandles(el).forEach((h) => {
              const sp = worldToScreen(h.x, h.y, cam);
              const ox = h.id.includes('w') ? -3 : h.id.includes('e') ? 3 : 0;
              const oy = h.id.includes('n') ? -3 : h.id.includes('s') ? 3 : 0;
              const hs = h.id.length === 2 ? 10 : 8;
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = '#4f46e5';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(sp.x + ox - hs / 2, sp.y + oy - hs / 2, hs, hs, 3);
              ctx.fill();
              ctx.stroke();
            });
          }
        }

        // Combined group / multi-selection frame with 8 interactive resize handles
        if (selEls.length >= 2) {
          const anyLocked = selEls.some((e) => e.locked);
          const gb = getSelectionBounds(selEls);
          const tl = worldToScreen(gb.x, gb.y, cam);
          const br = worldToScreen(gb.x + gb.w, gb.y + gb.h, cam);
          ctx.strokeStyle = anyLocked ? '#f59e0b' : '#4f46e5';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(tl.x - 5, tl.y - 5, br.x - tl.x + 10, br.y - tl.y + 10);
          ctx.setLineDash([]);
          if (!anyLocked) {
            getBoxHandles(gb).forEach((h) => {
              const sp = worldToScreen(h.x, h.y, cam);
              const ox = h.id.includes('w') ? -5 : h.id.includes('e') ? 5 : 0;
              const oy = h.id.includes('n') ? -5 : h.id.includes('s') ? 5 : 0;
              const hs = h.id.length === 2 ? 10 : 8;
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = '#4f46e5';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(sp.x + ox - hs / 2, sp.y + oy - hs / 2, hs, hs, 3);
              ctx.fill();
              ctx.stroke();
            });
          }
        }
      }

      // Smart alignment guides during drag
      if (guidesRef.current.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        for (const g of guidesRef.current) {
          ctx.beginPath();
          if (g.type === 'v') {
            const sx = g.pos * cam.zoom + cam.x;
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, vh);
          } else {
            const sy = g.pos * cam.zoom + cam.y;
            ctx.moveTo(0, sy);
            ctx.lineTo(vw, sy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Magnetic connector snap ring
      if (snapAnchorRef.current) {
        const sp = worldToScreen(snapAnchorRef.current.x, snapAnchorRef.current.y, cam);
        ctx.save();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(105,101,219,0.22)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#6965db';
        ctx.stroke();
        ctx.restore();
      }

      // Live Auto Layout frame drop highlight & insertion bar
      if (dropTargetRef.current) {
        const dt = dropTargetRef.current;
        const targetFrame = elsRef.current.find((f) => f.id === dt.frameId);
        if (targetFrame) {
          const ftl = worldToScreen(targetFrame.x, targetFrame.y, cam);
          const fbr = worldToScreen(targetFrame.x + targetFrame.w, targetFrame.y + targetFrame.h, cam);
          ctx.save();
          ctx.fillStyle = 'rgba(105,101,219,0.08)';
          ctx.strokeStyle = '#6965db';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.roundRect(ftl.x, ftl.y, fbr.x - ftl.x, fbr.y - ftl.y, 8 * cam.zoom);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          // Insertion bar
          const p1 = worldToScreen(dt.indicator.x1, dt.indicator.y1, cam);
          const p2 = worldToScreen(dt.indicator.x2, dt.indicator.y2, cam);
          ctx.strokeStyle = '#6965db';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.fillStyle = '#6965db';
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, 4, 0, Math.PI * 2);
          ctx.arc(p2.x, p2.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Ephemeral fading Laser Pointer trail
      if (laserTrailRef.current.length > 0) {
        const now = performance.now();
        const trail = laserTrailRef.current.filter((p) => now - p.t < 750);
        laserTrailRef.current = trail;
        if (trail.length > 1) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < trail.length; i++) {
            const p0 = worldToScreen(trail[i - 1].x, trail[i - 1].y, cam);
            const p1 = worldToScreen(trail[i].x, trail[i].y, cam);
            const age = 1 - (now - trail[i].t) / 750;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.strokeStyle = `rgba(244,63,94,${Math.max(0, age * 0.92)})`;
            ctx.lineWidth = Math.max(1.5, age * 7);
            ctx.stroke();
          }
          const head = worldToScreen(trail[trail.length - 1].x, trail[trail.length - 1].y, cam);
          ctx.beginPath();
          ctx.arc(head.x, head.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#fb7185';
          ctx.fill();
          ctx.restore();
        }
        if (trail.length > 0) markDirty();
      }

      if (marqueeRef.current) {
        const m = marqueeRef.current;
        ctx.fillStyle = 'rgba(79,70,229,0.10)';
        ctx.strokeStyle = '#4f46e5';
        ctx.fillRect(m.x, m.y, m.w, m.h);
        ctx.strokeRect(m.x, m.y, m.w, m.h);
      }
    };

    const tick = () => {
      const move = pendingMoveRef.current;
      pendingMoveRef.current = null;
      // The move can invalidate the canvas. This frame already covers it.
      move?.();
      rafId = null;
      render();
    };
    requestPaintRef.current = () => {
      if (rafId === null) rafId = requestAnimationFrame(tick);
    };
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);

    return () => {
      requestPaintRef.current = null;
      pendingMoveRef.current = null;
      images.clear();
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sizeCanvas);
      if (wheelSyncTimerRef.current !== null) window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
    };
  }, [markDirty]);

  const startEdit = (el: CanvasElement, isNew = false, returnFocus: HTMLElement | null = canvasRef.current) => {
    if (el.locked) return;
    textSessionRef.current = { pageId: useBoardStore.getState().activePageId, element: el, isNew, returnFocus };
    setEditingId(el.id);
    setEditText(el.text || '');
  };

  const finishEdit = (commit: boolean, restoreFocus = false) => {
    const session = textSessionRef.current;
    if (!session) return;
    textSessionRef.current = null;
    setEditingId(null);
    if (restoreFocus) requestAnimationFrame(() => {
      (session.returnFocus?.isConnected ? session.returnFocus : canvasRef.current)?.focus();
    });
    const current = useBoardStore.getState();
    if (!commit || session.pageId !== current.activePageId) return;
    const updated = { ...session.element, text: editText };
    if (session.isNew) {
      current.setElements([...current.elements, updated], true);
      current.setSelectedIds([updated.id]);
      current.setTool('select');
    } else {
      current.setElements(current.elements.map((el) =>
        el.id === updated.id && !el.locked ? { ...el, text: editText } : el
      ), true);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (pointersRef.current.size >= 2 || (pointersRef.current.size === 1 && e.pointerType !== 'touch')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      return;
    }
    if (editingId) finishEdit(true);
    const store = useBoardStore.getState();
    if (wheelSyncTimerRef.current !== null) {
      window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
      if (wheelPageRef.current === store.activePageId) store.setCamera({ ...camRef.current });
      else camRef.current = store.camera;
      wheelPageRef.current = null;
      fastRenderRef.current = false;
    }
    const pt = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, pt);

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        cam: { ...camRef.current },
      };
      elsRef.current = store.elements;
      interactRef.current = null;
      pendingMoveRef.current = null;
      marqueeRef.current = null;
      guidesRef.current = [];
      snapAnchorRef.current = null;
      dropTargetRef.current = null;
      laserTrailRef.current = [];
      markDirty();
      return;
    }

    gestureBaseRef.current = { pageId: store.activePageId, elements: store.elements };
    elsRef.current = store.elements;
    const w = screenToWorld(pt.x, pt.y, camRef.current);
    const wx = snapVal(w.x, store.snapToGrid);
    const wy = snapVal(w.y, store.snapToGrid);

    if (store.tool === 'hand' || e.button === 1) {
      interactRef.current = { type: 'pan', sx: pt.x, sy: pt.y, cam: { ...camRef.current } };
      return;
    }
    if (store.tool === 'eraser') {
      const hit = [...store.elements].reverse().find((el) => !el.locked && hitTestElement(el, w.x, w.y, camRef.current.zoom));
      if (hit) {
        interactRef.current = { type: 'erase', id: hit.id };
        elsRef.current = deleteElements(store.elements, new Set([hit.id]));
        markDirty();
      }
      return;
    }
    if (store.tool === 'select') {
      if (store.selectedIds.length === 1) {
        const single = store.elements.find((e) => e.id === store.selectedIds[0]);
        if (single && !single.locked && !['pen', 'pen-arrow', 'highlighter'].includes(single.type)) {
          const handle = hitHandle(single, pt.x, pt.y);
          if (handle) {
            elsRef.current = cloneElements(store.elements);
            interactRef.current = { type: 'resize', id: single.id, handle, orig: { ...single } };
            return;
          }
        }
      } else if (store.selectedIds.length >= 2) {
        const selEls = store.elements.filter((e) => store.selectedIds.includes(e.id));
        if (selEls.length >= 2 && !selEls.some((e) => e.locked)) {
          const gb = getSelectionBounds(selEls);
          const handle = hitBoxHandle(gb, pt.x, pt.y);
          if (handle) {
            const origMap = new Map<string, CanvasElement>();
            selEls.forEach((el) => origMap.set(el.id, { ...el, points: el.points ? el.points.map((p) => ({ ...p })) : undefined }));
            elsRef.current = cloneElements(store.elements);
            interactRef.current = {
              type: 'resize-group',
              handle,
              origBounds: gb,
              origMap,
            };
            return;
          }
        }
      }
      const hit = [...store.elements].reverse().find((el) => hitTestElement(el, w.x, w.y, store.camera.zoom));
      if (hit) {
        if (!store.selectedIds.includes(hit.id)) {
          if (hit.groupId) {
            store.setSelectedIds(store.elements.filter((el) => el.groupId === hit.groupId).map((el) => el.id));
          } else {
            store.setSelectedIds([hit.id]);
          }
        }
        if (hit.locked) return;
        const nextSel = useBoardStore.getState().selectedIds;
        const selSet = new Set(nextSel);
        // Frame containment: dragging a frame moves explicit descendants + spatially enclosed elements
        const initialSel = Array.from(selSet);
        initialSel.forEach((fid) => {
          const f = elsRef.current.find((x) => x.id === fid);
          if (!f || f.type !== 'frame') return;
          getDescendantIds(elsRef.current, f.id).forEach((did) => {
            const d = elsRef.current.find((x) => x.id === did);
            if (d && !d.locked && !d.hidden) selSet.add(did);
          });
          if (!f.autoLayout?.enabled) {
            const fb = getBounds(f);
            elsRef.current.forEach((child) => {
              if (child.id === f.id || child.locked || child.hidden) return;
              const cb = getBounds(child);
              const cx = cb.x + cb.w / 2, cy = cb.y + cb.h / 2;
              if (cx >= fb.x && cx <= fb.x + fb.w && cy >= fb.y && cy <= fb.y + fb.h) {
                selSet.add(child.id);
              }
            });
          }
        });
        const origMap = new Map<string, CanvasElement>();
        elsRef.current.forEach((el) => {
          if (selSet.has(el.id)) origMap.set(el.id, { ...el, points: el.points ? el.points.map((p) => ({ ...p })) : undefined });
        });
        elsRef.current = cloneElements(store.elements);
        const byId = new Map(elsRef.current.map((el) => [el.id, el]));
        interactRef.current = { type: 'move', sw: w, selSet, origMap, byId };
      } else {
        store.setSelectedIds([]);
        interactRef.current = { type: 'marquee', sx: pt.x, sy: pt.y };
        marqueeRef.current = { x: pt.x, y: pt.y, w: 0, h: 0 };
      }
      return;
    }
    if (store.tool === 'laser') {
      laserTrailRef.current.push({ x: w.x, y: w.y, t: performance.now() });
      interactRef.current = { type: 'laser' };
      markDirty();
      return;
    }
    if (store.tool === 'text' || store.tool === 'sticky') {
      const el = makeEl(store.tool, {
        x: wx - (store.tool === 'sticky' ? 85 : 0),
        y: wy - (store.tool === 'sticky' ? 75 : 0),
        w: 170, h: store.tool === 'sticky' ? 150 : 40,
        stroke: store.style.stroke, fill: store.tool === 'sticky' ? '#fef08a' : 'transparent',
        fontSize: store.style.fontSize, text: '',
      });
      interactRef.current = { type: 'create-text', element: el };
      return;
    }
    if (store.tool === 'pen' || store.tool === 'pen-arrow' || store.tool === 'highlighter') {
      const el = makeEl(store.tool, {
        x: w.x, y: w.y, w: 1, h: 1, points: [{ x: w.x, y: w.y }],
        ...store.style,
        stroke: store.tool === 'highlighter' && store.style.stroke === '#0f172a' ? '#facc15' : store.style.stroke,
      });
      elsRef.current = [...store.elements, el];
      markDirty();
      interactRef.current = { type: 'draw', id: el.id };
      return;
    }
    const isConn = store.tool === 'arrow' || store.tool === 'line';
    const startSnap = isConn ? findNearestAnchor(elsRef.current, w.x, w.y, undefined, 22 / camRef.current.zoom) : null;
    const sx = startSnap ? startSnap.x : wx;
    const sy = startSnap ? startSnap.y : wy;
    const frameCount = store.tool === 'frame' ? store.elements.filter((x) => x.type === 'frame').length + 1 : 0;
    const el = makeEl(store.tool, {
      x: sx, y: sy, w: 0, h: 0, x2: sx, y2: sy, ...store.style,
      ...(startSnap ? { startBind: startSnap.bind } : {}),
      ...(store.tool === 'frame' ? { text: `Frame ${frameCount}`, fill: 'transparent' } : {}),
    });
    elsRef.current = [...store.elements, el];
    markDirty();
    interactRef.current = { type: 'draw', id: el.id, sw: { x: wx, y: wy } };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = { x: e.clientX, y: e.clientY };
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, pt);
    if (pinchRef.current && pointersRef.current.size === 2) {
      fastRenderRef.current = true;
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const nz = Math.max(0.15, Math.min(4, pinchRef.current.cam.zoom * (dist / pinchRef.current.dist)));
      const wm = screenToWorld(pinchRef.current.mid.x, pinchRef.current.mid.y, pinchRef.current.cam);
      camRef.current = { zoom: nz, x: mid.x - wm.x * nz, y: mid.y - wm.y * nz };
      updateZoomPreview(nz);
      markDirty();
      return;
    }
    const it = interactRef.current;
    if (it?.type === 'move' || it?.type === 'resize' || it?.type === 'resize-group') {
      pendingMoveRef.current = () => applyPointerMove(pt);
      markDirty();
      return;
    }
    applyPointerMove(pt);
  };

  const applyPointerMove = (pt: Point) => {
    const it = interactRef.current;
    if (!it) return;
    fastRenderRef.current = true;
    const snap = useBoardStore.getState().snapToGrid;
    const w = screenToWorld(pt.x, pt.y, camRef.current);
    const wx = snapVal(w.x, snap);
    const wy = snapVal(w.y, snap);
    const els = elsRef.current;
    if (it.type === 'pan') {
      camRef.current = { ...it.cam, x: it.cam.x + (pt.x - it.sx), y: it.cam.y + (pt.y - it.sy) };
      markDirty();
    } else if (it.type === 'laser') {
      laserTrailRef.current.push({ x: w.x, y: w.y, t: performance.now() });
      markDirty();
    } else if (it.type === 'move') {
      let dx = snapVal(w.x - it.sw.x, snap);
      let dy = snapVal(w.y - it.sw.y, snap);
      const selSet: Set<string> = it.selSet;
      const origMap: Map<string, CanvasElement> = it.origMap;
      const byId: Map<string, CanvasElement> = it.byId;
      const guides: { type: 'v' | 'h'; pos: number }[] = [];
      if (origMap.size && !snap) {
        const findGuides: ReturnType<typeof prepareAlignmentGuides> = it.findGuides ??=
          prepareAlignmentGuides(els, selSet, getSelectionBounds([...origMap.values()]));
        const { x, y } = findGuides(dx, dy, 6 / camRef.current.zoom);
        if (x) { dx += x.delta; guides.push({ type: 'v', pos: x.pos }); }
        if (y) { dy += y.delta; guides.push({ type: 'h', pos: y.pos }); }
      }
      guidesRef.current = guides;
      for (const [id, o] of origMap) {
        const el = byId.get(id);
        if (!el || el.locked) continue;
        el.x = o.x + dx;
        el.y = o.y + dy;
        if (o.x2 !== undefined) el.x2 = o.x2 + dx;
        if (o.y2 !== undefined) el.y2 = o.y2 + dy;
        if (o.points && el.points) {
          for (let j = 0; j < o.points.length; j++) {
            el.points[j].x = o.points[j].x + dx;
            el.points[j].y = o.points[j].y + dy;
          }
        }
      }
      dropTargetRef.current = computeDropTarget(els, selSet, w.x, w.y);
      syncBoundConnectors(els, byId);
      markDirty();
    } else if (it.type === 'draw') {
      const el = els.find((x) => x.id === it.id);
      if (el) {
        if (el.type === 'pen' || el.type === 'pen-arrow' || el.type === 'highlighter') {
          if (!el.points) el.points = [];
          const last = el.points[el.points.length - 1];
          if (!last || Math.hypot(w.x - last.x, w.y - last.y) >= 1.5) {
            el.points.push({ x: w.x, y: w.y });
          }
        } else if (el.type === 'line' || el.type === 'arrow') {
          const endSnap = findNearestAnchor(els, w.x, w.y, el.id, 22 / camRef.current.zoom);
          if (endSnap) {
            el.x2 = endSnap.x;
            el.y2 = endSnap.y;
            el.endBind = endSnap.bind;
            snapAnchorRef.current = { x: endSnap.x, y: endSnap.y };
          } else {
            el.x2 = wx;
            el.y2 = wy;
            el.endBind = undefined;
            snapAnchorRef.current = null;
          }
        } else {
          el.w = snapVal(w.x - it.sw.x, snap);
          el.h = snapVal(w.y - it.sw.y, snap);
        }
        markDirty();
      }
    } else if (it.type === 'resize') {
      const o: CanvasElement = it.orig;
      const el = els.find((x) => x.id === it.id);
      if (el) {
        if (el.type === 'line' || el.type === 'arrow') {
          const endSnap = findNearestAnchor(els, w.x, w.y, el.id, 22 / camRef.current.zoom);
          if (it.handle === 'p1') {
            if (endSnap) { el.x = endSnap.x; el.y = endSnap.y; el.startBind = endSnap.bind; snapAnchorRef.current = { x: endSnap.x, y: endSnap.y }; }
            else { el.x = wx; el.y = wy; el.startBind = undefined; snapAnchorRef.current = null; }
          } else {
            if (endSnap) { el.x2 = endSnap.x; el.y2 = endSnap.y; el.endBind = endSnap.bind; snapAnchorRef.current = { x: endSnap.x, y: endSnap.y }; }
            else { el.x2 = wx; el.y2 = wy; el.endBind = undefined; snapAnchorRef.current = null; }
          }
        } else {
          const h: string = it.handle;
          let nx = o.x, ny = o.y, nw = o.w, nh = o.h;
          if (h.includes('e')) nw = Math.max(24, wx - o.x);
          if (h.includes('s')) nh = Math.max(24, wy - o.y);
          if (h.includes('w')) { const right = o.x + o.w; nx = Math.min(right - 24, wx); nw = right - nx; }
          if (h.includes('n')) { const bot = o.y + o.h; ny = Math.min(bot - 24, wy); nh = bot - ny; }
          el.x = nx; el.y = ny; el.w = nw; el.h = nh;
          applyAutoLayout(els);
        }
        markDirty();
      }
    } else if (it.type === 'resize-group') {
      const ob = it.origBounds;
      const h: string = it.handle;
      let nx = ob.x, ny = ob.y, nw = ob.w, nh = ob.h;
      if (h.includes('e')) nw = Math.max(24, wx - ob.x);
      if (h.includes('s')) nh = Math.max(24, wy - ob.y);
      if (h.includes('w')) { const right = ob.x + ob.w; nx = Math.min(right - 24, wx); nw = right - nx; }
      if (h.includes('n')) { const bot = ob.y + ob.h; ny = Math.min(bot - 24, wy); nh = bot - ny; }
      const sx = nw / Math.max(1, ob.w);
      const sy = nh / Math.max(1, ob.h);
      const sFont = Math.min(sx, sy);
      const origMap: Map<string, CanvasElement> = it.origMap;
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const o = origMap.get(el.id);
        if (!o || el.locked) continue;
        el.x = nx + (o.x - ob.x) * sx;
        el.y = ny + (o.y - ob.y) * sy;
        el.w = Math.max(1, o.w * sx);
        el.h = Math.max(1, o.h * sy);
        if (o.x2 !== undefined) el.x2 = nx + (o.x2 - ob.x) * sx;
        if (o.y2 !== undefined) el.y2 = ny + (o.y2 - ob.y) * sy;
        if (o.points && el.points) {
          for (let j = 0; j < o.points.length; j++) {
            el.points[j].x = nx + (o.points[j].x - ob.x) * sx;
            el.points[j].y = ny + (o.points[j].y - ob.y) * sy;
          }
        }
        if (o.fontSize !== undefined && (o.type === 'text' || o.type.startsWith('wf-'))) {
          el.fontSize = Math.max(8, Math.min(96, Math.round(o.fontSize * sFont)));
        }
      }
      applyAutoLayout(els);
      markDirty();
    } else if (it.type === 'marquee') {
      marqueeRef.current = { x: Math.min(it.sx, pt.x), y: Math.min(it.sy, pt.y), w: Math.abs(pt.x - it.sx), h: Math.abs(pt.y - it.sy) };
      markDirty();
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const current = useBoardStore.getState();
    const base = gestureBaseRef.current;
    if (base?.pageId === current.activePageId && base.elements === current.elements) {
      pendingMoveRef.current?.();
    }
    const it = interactRef.current;
    const activeDrop = dropTargetRef.current;
    const draft = elsRef.current;
    const draftCamera = camRef.current;
    const marquee = marqueeRef.current;
    const finishCamera = Boolean(pinchRef.current || it?.type === 'pan');

    // Clear capture and transient state before committing so every exit leaves the canvas ready.
    cancelGesture(false);
    if (!base || base.pageId !== current.activePageId || base.elements !== current.elements) return;
    if (finishCamera) current.setCamera(draftCamera);
    if (it?.type === 'create-text') startEdit(it.element, true);
    if (it?.type === 'erase') removeElements(new Set([it.id]));
    if (it?.type === 'draw' || it?.type === 'move' || it?.type === 'resize' || it?.type === 'resize-group') {
      let committed = draft;
      if (it.type === 'draw') {
        const drawn = committed.find((el) => el.id === it.id);
        if (drawn) normalizeBox(drawn);
      }
      if (it?.type === 'move') {
        const movedIds: string[] = Array.from(it.selSet || []);
        const topMovedIds = movedIds.filter((id) => {
          const el = committed.find((x) => x.id === id);
          return el && !el.locked && !(el.parentFrameId && it.selSet.has(el.parentFrameId));
        });
        if (activeDrop && topMovedIds.length > 0) {
          committed = placeElementsInFrameSlot(committed, new Set(topMovedIds), activeDrop.frameId, activeDrop.insertIndex);
        } else {
          // Detach children dragged outside their Auto Layout parent frame
          let needsReflow = false;
          for (const id of topMovedIds) {
            const el = committed.find((x) => x.id === id);
            if (!el || !el.parentFrameId || el.layoutPosition === 'absolute') continue;
            const parent = committed.find((x) => x.id === el.parentFrameId);
            if (!parent || !parent.autoLayout?.enabled) continue;
            const pb = getBounds(parent);
            const eb = getBounds(el);
            const cx = eb.x + eb.w / 2;
            const cy = eb.y + eb.h / 2;
            const pad = 16;
            if (cx < pb.x - pad || cx > pb.x + pb.w + pad || cy < pb.y - pad || cy > pb.y + pb.h + pad) {
              detachFromFrame(el);
              needsReflow = true;
            } else {
              needsReflow = true;
            }
          }
          if (needsReflow) applyAutoLayout(committed);
          else syncBoundConnectors(committed);
        }
      } else if (it?.type === 'resize' || it?.type === 'resize-group') {
        applyAutoLayout(committed);
      }
      useBoardStore.getState().setElements(committed, true);
      elsRef.current = useBoardStore.getState().elements;
    } else if (it?.type === 'marquee' && marquee) {
      const m = marquee;
      const tl = screenToWorld(m.x, m.y, camRef.current);
      const br = screenToWorld(m.x + m.w, m.y + m.h, camRef.current);
      useBoardStore.getState().setSelectedIds(elsRef.current.filter((el) => {
        const b = getBounds(el);
        return !el.hidden && b.x >= tl.x && b.x + b.w <= br.x && b.y >= tl.y && b.y + b.h <= br.y;
      }).map((el) => el.id));
    }
  };

  const editingElement = textSessionRef.current?.element;
  const editorAnchor = editingElement && worldToScreen(editingElement.x, editingElement.y, camRef.current);
  const editorWidth = Math.min(288, window.innerWidth - 16);

  useEffect(() => { if (!hasSavedBoard) fitContent(false); }, [fitContent]);

  useImperativeHandle(ref, () => ({
    center: () => screenToWorld(window.innerWidth / 2, window.innerHeight / 2, camRef.current),
    fitContent,
    zoomBy,
    editText: (element, returnFocus) => startEdit(element, false, returnFocus),
    nudge,
    cancelPointer: () => { if (gestureBaseRef.current) cancelGesture(); },
    cancelTransient: () => {
      cancelGesture();
      finishEdit(false);
      if (wheelSyncTimerRef.current !== null) window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
      wheelPageRef.current = null;
    },
  }));

  const isDark = theme === 'dark';
  const selectedCount = selectedIds.length;
  const selectedEl = selectedCount === 1 ? elements.find((el) => el.id === selectedIds[0]) : undefined;
  return (
    <>
      <canvas
        ref={canvasRef}
        role="region"
        aria-label="Board canvas"
        aria-describedby="canvas-keyboard"
        tabIndex={0}
        className="block h-full w-full touch-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#6965db]"
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            openLayers(e.currentTarget);
          } else if (e.key in directionKeys) {
            e.preventDefault();
            if (selectedCount) nudge(e.key, e.shiftKey);
            else {
              const [dx, dy] = directionKeys[e.key];
              const camera = camRef.current;
              useBoardStore.getState().setCamera({ ...camera, x: camera.x - dx * 40, y: camera.y - dy * 40 });
            }
          } else if (['+', '=', '-', '0'].includes(e.key)) {
            e.preventDefault();
            if (e.key === '0') fitContent();
            else zoomBy(e.key === '-' ? 1 / 1.15 : 1.15);
          } else if (e.key === 'F2' && selectedEl && isEditableText(selectedEl)) {
            e.preventDefault();
            startEdit(selectedEl);
          }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => { if (pointersRef.current.has(e.pointerId)) cancelGesture(); }}
        onLostPointerCapture={(e) => { if (pointersRef.current.has(e.pointerId)) cancelGesture(); }}
        onDoubleClick={(e) => {
          const w = screenToWorld(e.clientX, e.clientY, camRef.current);
          const hit = [...elsRef.current].reverse().find((el) => hitTestElement(el, w.x, w.y, camRef.current.zoom));
          if (hit && isEditableText(hit)) startEdit(hit);
        }}
        onWheel={(e) => {
          if (gestureBaseRef.current || e.ctrlKey || e.metaKey) return;
          fastRenderRef.current = true;
          const cam = camRef.current;
          camRef.current = { ...cam, x: cam.x - e.deltaX, y: cam.y - e.deltaY };
          markDirty();
          wheelPageRef.current = useBoardStore.getState().activePageId;
          if (wheelSyncTimerRef.current) window.clearTimeout(wheelSyncTimerRef.current);
          wheelSyncTimerRef.current = window.setTimeout(() => {
            const current = useBoardStore.getState();
            const pageId = wheelPageRef.current;
            wheelSyncTimerRef.current = null;
            wheelPageRef.current = null;
            fastRenderRef.current = false;
            if (pageId === current.activePageId) current.setCamera({ ...camRef.current });
            markDirty();
          }, 120);
        }}
      />

      <p id="canvas-keyboard" className="sr-only">
        Enter opens Layers. Arrow keys pan the canvas or move selected elements. Shift and an arrow moves farther.
        Plus and minus change canvas zoom. Zero fits the page. F2 edits selected text.
      </p>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {selectedCount === 1 && selectedEl ? `Selected ${elementLabel(selectedEl)}` : `${selectedCount} elements selected`}
      </p>
      {editingId && editorAnchor && (
        <textarea
          aria-label="Element text"
          autoFocus
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          onBlur={() => finishEdit(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
              e.preventDefault();
              e.stopPropagation();
              finishEdit(e.key !== 'Escape', true);
            }
          }}
          style={{
            fontFamily: editingElement?.fontFamily || activeFontFamily,
            width: editorWidth,
            left: Math.max(8, Math.min(editorAnchor.x, window.innerWidth - editorWidth - 8)),
            top: Math.max(8, Math.min(editorAnchor.y, window.innerHeight - 132)),
          }}
          className={`fixed z-50 rounded-xl border-2 border-[#6965db] p-3 text-lg shadow-2xl outline-none ${isDark ? 'bg-[#232329] text-slate-100' : 'bg-white text-slate-900'}`}
          rows={4}
        />
      )}

    </>
  );
});
