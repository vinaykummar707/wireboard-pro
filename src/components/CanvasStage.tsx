import React, { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { checkpointBoardSave, flushBoardSave, hasSavedBoard, useBoardStore } from '../store/useBoardStore';
import { buildCanvasBlockAt } from '../data/canvasBlocks';
import { makeEl } from '../data/templates';
import { createDefaultTableData, NOTE_PRESET_BY_ID, STAMP_PRESET_BY_ID, tableDataToText } from '../data/notes';
import { getStickerDataUri } from '../data/stickers';
import { getAnchorPoint, getBounds, getConnectorMidpoint, indexConnectorAnchors, isEditableText, LABELED_SHAPE_TYPES, nearestConnectorAnchor, normalizeBox, screenToWorld, snapVal, syncBoundConnectors, topmostElementAt, worldToScreen } from '../utils/geometry';
import { drawElement, roundRectPath, type DrawingContext } from '../utils/renderer';
import { handleRichTextKeyDown, hitTestRichText, isDirectRichEditableElement, measureRichTextHeight, resolveFontWeightNum, toggleCheckboxAtLine } from '../utils/richText';
import { InlineRichTextEditor } from './InlineRichTextEditor';
import { CanvasImageCache } from '../utils/canvasImageCache';
import { eraseAlongPath, eraseAtPoint } from '../utils/eraseSweep';
import { prepareAlignmentGuides } from '../utils/alignmentGuides';
import { cloneElement, cloneLayoutDraft, detachFromFrame, duplicateElements, duplicateIntoBoard, nudgeElements, stepElementOrder } from '../utils/boardElements';
import { adoptFrameChildren, applyAutoLayout, computeDropTarget, enforceFrameZOrder, fitFrameToChildren, getAncestorClipChain, getDescendantIds, isEffectivelyHidden, isEffectivelyLocked, placeElementsInFrameSlot, unwrapFrame, wrapSelectionInFrame, type DropTargetInfo } from '../utils/autoLayout';
import { computeInitialImageSize, copyImageToClipboard, downloadImageSrc } from '../utils/imageProcessing';
import { HAND_FONTS, type AnchorSide, type Bounds, type Camera, type CanvasElement, type ImageCrop, type Point, type RenderMode, type StickyVariant, type WireframeTheme } from '../types/canvas';
import { resolveRenderSurface } from '../utils/renderModeContext';
import { getContrastTextColor } from '../theme/tokens';
import { getElementTextSlots, hitTestTextSlot, type TextSlot } from '../utils/inlineTextSlots';
import { resolveWireframePalette } from '../theme/wireframeTheme';

export interface CanvasStageHandle {
  center: () => Point;
  centerOn: (point: Point) => void;
  screenToWorld: (sx: number, sy: number) => Point;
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
  getFitInsets: () => { top: number; bottom: number };
  updateZoomPreview: (zoom: number) => void;
  onViewportChange: (camera: Camera) => void;
  removeElements: (ids: Set<string>) => number;
  elementLabel: (element: CanvasElement) => string;
  onReplaceImage?: (elementId: string) => void;
  onMediaToast?: (message: string) => void;
}

const directionKeys: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

interface EraseGesture {
  ids: Set<string>;
  path: Point[];
  bounds: WeakMap<CanvasElement, Bounds>;
}

function prepareMove(elements: CanvasElement[], selectedIds: string[]) {
  const selSet = new Set(selectedIds);
  const byId = new Map(elements.map((element) => [element.id, element]));
  for (const id of selectedIds) {
    const frame = byId.get(id);
    if (frame?.type !== 'frame') continue;
    for (const descendant of getDescendantIds(elements, id)) {
      const child = byId.get(descendant);
      if (child && !child.locked && !child.hidden) selSet.add(descendant);
    }
    if (frame.autoLayout?.enabled) continue;
    const frameBounds = getBounds(frame);
    for (const child of elements) {
      if (child.id === id || child.locked || child.hidden) continue;
      const bounds = getBounds(child);
      const cx = bounds.x + bounds.w / 2, cy = bounds.y + bounds.h / 2;
      if (cx >= frameBounds.x && cx <= frameBounds.x + frameBounds.w &&
          cy >= frameBounds.y && cy <= frameBounds.y + frameBounds.h) selSet.add(child.id);
    }
  }
  const origMap = new Map<string, CanvasElement>();
  for (const id of selSet) {
    const element = byId.get(id);
    if (element && !element.locked) origMap.set(id, element);
  }
  const dependents = new Map<string, string[]>();
  for (const element of elements) {
    if (element.type !== 'line' && element.type !== 'arrow') continue;
    for (const binding of [element.startBind, element.endBind]) {
      if (!binding) continue;
      const ids = dependents.get(binding.id);
      if (ids) ids.push(element.id);
      else dependents.set(binding.id, [element.id]);
    }
  }
  // A legacy board may bind one connector to another connector.
  const mutable = new Set(origMap.keys());
  for (const id of mutable) {
    for (const dependent of dependents.get(id) ?? []) mutable.add(dependent);
  }
  const connectors: CanvasElement[] = [];
  const draft = elements.map((element) => {
    if (!mutable.has(element.id)) return element;
    const copy = cloneElement(element);
    byId.set(element.id, copy);
    if (copy.startBind || copy.endBind) connectors.push(copy);
    return copy;
  });
  return { draft, selSet, byId, origMap, connectors, mutable };
}

function isDarkColor(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}


function ImageCropOverlay({ element, isDark, onDone }: { element: CanvasElement; isDark: boolean; onDone: () => void }) {
  const camera = useBoardStore((s) => s.camera);
  const initialCrop: ImageCrop = element.imageCrop ?? { x: 0, y: 0, w: 1, h: 1 };
  const [draftCrop, setDraftCrop] = useState<ImageCrop>(initialCrop);
  const dragRef = useRef<{ handle: string; startX: number; startY: number; orig: ImageCrop } | null>(null);

  useEffect(() => {
    setDraftCrop(element.imageCrop ?? { x: 0, y: 0, w: 1, h: 1 });
  }, [element.id, element.imageCrop]);

  const commitCrop = useCallback((crop: ImageCrop | undefined, close = false) => {
    const st = useBoardStore.getState();
    const isFull = !crop || (crop.x <= 0.005 && crop.y <= 0.005 && crop.w >= 0.995 && crop.h >= 0.995);
    const nextCrop = isFull ? undefined : crop;
    st.setElements(
      st.elements.map((el) => (el.id === element.id ? { ...el, imageCrop: nextCrop } : el)),
      true,
    );
    if (close) onDone();
  }, [element.id, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        commitCrop(draftCrop, true);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [commitCrop, draftCrop]);

  const b = getBounds(element);
  const tl = worldToScreen(b.x, b.y, camera);
  const br = worldToScreen(b.x + b.w, b.y + b.h, camera);
  const boxW = Math.max(16, br.x - tl.x);
  const boxH = Math.max(16, br.y - tl.y);

  const cropLeft = tl.x + draftCrop.x * boxW;
  const cropTop = tl.y + draftCrop.y * boxH;
  const cropW = Math.max(12, draftCrop.w * boxW);
  const cropH = Math.max(12, draftCrop.h * boxH);

  const startDrag = (handle: string, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { handle, startX: e.clientX, startY: e.clientY, orig: { ...draftCrop } };
  };

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const dx = (e.clientX - d.startX) / boxW;
    const dy = (e.clientY - d.startY) / boxH;
    const minSize = 0.08;
    let { x, y, w, h } = d.orig;
    const right = x + w;
    const bottom = y + h;
    if (d.handle === 'move') {
      x = Math.max(0, Math.min(1 - w, x + dx));
      y = Math.max(0, Math.min(1 - h, y + dy));
    } else {
      if (d.handle.includes('w')) {
        x = Math.max(0, Math.min(right - minSize, x + dx));
        w = right - x;
      }
      if (d.handle.includes('e')) {
        w = Math.max(minSize, Math.min(1 - x, w + dx));
      }
      if (d.handle.includes('n')) {
        y = Math.max(0, Math.min(bottom - minSize, y + dy));
        h = bottom - y;
      }
      if (d.handle.includes('s')) {
        h = Math.max(minSize, Math.min(1 - y, h + dy));
      }
    }
    const next: ImageCrop = {
      x: Math.round(x * 1000) / 1000,
      y: Math.round(y * 1000) / 1000,
      w: Math.round(w * 1000) / 1000,
      h: Math.round(h * 1000) / 1000,
    };
    setDraftCrop(next);
  };

  const onUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
    commitCrop(draftCrop, false);
  };

  const applyAspectPreset = (targetRatio: number | null) => {
    if (!targetRatio) {
      const full = { x: 0, y: 0, w: 1, h: 1 };
      setDraftCrop(full);
      commitCrop(undefined, false);
      return;
    }
    const natW = element.imageNaturalWidth || element.w || 1;
    const natH = element.imageNaturalHeight || element.h || 1;
    const natRatio = natW / Math.max(1, natH);
    let cw = 1;
    let ch = 1;
    if (natRatio > targetRatio) {
      cw = targetRatio / natRatio;
    } else {
      ch = natRatio / targetRatio;
    }
    const next: ImageCrop = {
      x: Math.round(((1 - cw) / 2) * 1000) / 1000,
      y: Math.round(((1 - ch) / 2) * 1000) / 1000,
      w: Math.round(cw * 1000) / 1000,
      h: Math.round(ch * 1000) / 1000,
    };
    setDraftCrop(next);
    commitCrop(next, false);
  };

  const handles: { id: string; left: number; top: number; cursor: string }[] = [
    { id: 'nw', left: cropLeft, top: cropTop, cursor: 'nwse-resize' },
    { id: 'n', left: cropLeft + cropW / 2, top: cropTop, cursor: 'ns-resize' },
    { id: 'ne', left: cropLeft + cropW, top: cropTop, cursor: 'nesw-resize' },
    { id: 'e', left: cropLeft + cropW, top: cropTop + cropH / 2, cursor: 'ew-resize' },
    { id: 'se', left: cropLeft + cropW, top: cropTop + cropH, cursor: 'nwse-resize' },
    { id: 's', left: cropLeft + cropW / 2, top: cropTop + cropH, cursor: 'ns-resize' },
    { id: 'sw', left: cropLeft, top: cropTop + cropH, cursor: 'nesw-resize' },
    { id: 'w', left: cropLeft, top: cropTop + cropH / 2, cursor: 'ew-resize' },
  ];

  const barTop = Math.max(12, tl.y - 46);
  const barLeft = Math.max(12, Math.min(window.innerWidth - 340, tl.x + boxW / 2 - 165));
  const btnCls = `cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${isDark ? 'text-slate-200 hover:bg-[#2e2d39]' : 'text-slate-700 hover:bg-slate-100'}`;

  return (
    <div
      className="fixed inset-0 z-40 select-none"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) commitCrop(draftCrop, true);
      }}
    >
      {/* Dimmed area inside element outside crop box */}
      <div className="pointer-events-none fixed bg-black/45" style={{ left: tl.x, top: tl.y, width: boxW, height: Math.max(0, cropTop - tl.y) }} />
      <div className="pointer-events-none fixed bg-black/45" style={{ left: tl.x, top: cropTop + cropH, width: boxW, height: Math.max(0, br.y - (cropTop + cropH)) }} />
      <div className="pointer-events-none fixed bg-black/45" style={{ left: tl.x, top: cropTop, width: Math.max(0, cropLeft - tl.x), height: cropH }} />
      <div className="pointer-events-none fixed bg-black/45" style={{ left: cropLeft + cropW, top: cropTop, width: Math.max(0, br.x - (cropLeft + cropW)), height: cropH }} />

      {/* Draggable crop frame with rule-of-thirds grid */}
      <div
        style={{ left: cropLeft, top: cropTop, width: cropW, height: cropH }}
        onPointerDown={(e) => startDrag('move', e)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        className="fixed cursor-move border-2 border-[#6965db] shadow-[0_0_0_1px_rgba(255,255,255,0.65)]"
      >
        <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/50" />
        <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/50" />
        <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/50" />
        <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/50" />
      </div>

      {/* 8 crop handles */}
      {handles.map((h) => (
        <div
          key={h.id}
          style={{ left: h.left - 6, top: h.top - 6, cursor: h.cursor }}
          onPointerDown={(e) => startDrag(h.id, e)}
          onPointerMove={onMove}
          onPointerUp={onUp}
          className="fixed h-3 w-3 rounded-[3px] border-2 border-[#6965db] bg-white shadow"
        />
      ))}

      {/* Floating crop toolbar */}
      <div
        style={{ left: barLeft, top: barTop }}
        onPointerDown={(e) => e.stopPropagation()}
        className={`fixed flex items-center gap-1 rounded-xl border px-2 py-1 shadow-xl ${isDark ? 'border-[#34343f] bg-[#232329] text-slate-100' : 'border-[#e6e6ef] bg-white text-slate-800'}`}
      >
        <span className="px-1 text-[11px] font-semibold text-[#6965db]">Crop</span>
        <button type="button" className={btnCls} onClick={() => applyAspectPreset(null)}>Free</button>
        <button type="button" className={btnCls} onClick={() => applyAspectPreset(1)}>1:1</button>
        <button type="button" className={btnCls} onClick={() => applyAspectPreset(16 / 9)}>16:9</button>
        <button type="button" className={btnCls} onClick={() => applyAspectPreset(4 / 3)}>4:3</button>
        <div className={`mx-0.5 h-4 w-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
        <button type="button" className={btnCls} onClick={() => applyAspectPreset(null)}>Reset</button>
        <button
          type="button"
          className="cursor-pointer rounded-md bg-[#6965db] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#5b57cf]"
          onClick={() => commitCrop(draftCrop, true)}
        >
          Done
        </button>
      </div>
    </div>
  );
}

export const CanvasStage = memo(function CanvasStage({ ref, openLayers, getFitInsets, updateZoomPreview, onViewportChange, removeElements, elementLabel, onReplaceImage, onMediaToast }: CanvasStageProps) {
  const { activePageId, elements, selectedIds, theme, wireframeTheme, gridMode, pageBackground, sketchMode, renderMode, canvasFont, croppingElementId, setCroppingElementId } = useBoardStore(useShallow((state) => ({
    activePageId: state.activePageId,
    elements: state.elements,
    selectedIds: state.selectedIds,
    theme: state.theme,
    wireframeTheme: state.wireframeTheme,
    gridMode: state.gridMode,
    pageBackground: state.pageBackground,
    sketchMode: state.sketchMode,
    renderMode: state.renderMode,
    canvasFont: state.canvasFont,
    croppingElementId: state.croppingElementId,
    setCroppingElementId: state.setCroppingElementId,
  })));
  const activeFontFamily = useMemo(
    () => HAND_FONTS.find((font) => font.id === canvasFont)?.family || HAND_FONTS[0].family,
    [canvasFont],
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkRef = useRef<CanvasElement | null>(null);
  const eraserRef = useRef<EraseGesture | null>(null);
  const anchorIndexRef = useRef<{ elements: CanvasElement[]; find: ReturnType<typeof indexConnectorAnchors> } | null>(null);

  const anchorsFor = useCallback((elements: CanvasElement[]) => {
    if (anchorIndexRef.current?.elements !== elements) {
      anchorIndexRef.current = { elements, find: indexConnectorAnchors(elements) };
    }
    return anchorIndexRef.current.find;
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    const queue = (state: ReturnType<typeof useBoardStore.getState>) => {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
      if ((state.tool !== 'arrow' && state.tool !== 'line') || anchorIndexRef.current?.elements === state.elements) return;
      timer = window.setTimeout(() => {
        timer = null;
        anchorsFor(state.elements);
      }, 0);
    };
    const unsubscribe = useBoardStore.subscribe((state, previous) => {
      if (state.tool !== previous.tool) requestPaintRef.current?.('scene');
      if (state.tool !== previous.tool || state.elements !== previous.elements) queue(state);
    });
    queue(useBoardStore.getState());
    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [anchorsFor]);
  const sketchRef = useRef(sketchMode);
  const renderModeRef = useRef<RenderMode>(renderMode);
  const wfThemeRef = useRef<WireframeTheme>(wireframeTheme);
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
  const requestPaintRef = useRef<((layer: 'scene' | 'ink') => void) | null>(null);
  const pendingMoveRef = useRef<(() => void) | null>(null);
  const wheelSyncTimerRef = useRef<number | null>(null);
  const wheelPageRef = useRef<string | null>(null);
  const markDirty = useCallback(() => requestPaintRef.current?.('scene'), []);
  const markInkDirty = useCallback(() => requestPaintRef.current?.('ink'), []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const spacePanRef = useRef(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const textSessionRef = useRef<{ pageId: string; element: CanvasElement; isNew: boolean; returnFocus: HTMLElement | null; tableCell?: { row: number; col: number }; textSlot?: TextSlot } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pointerTypeRef = useRef<string | null>(null);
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
    pointerTypeRef.current = null;
    eraserRef.current = null;
    if (inkRef.current) {
      inkRef.current = null;
      markInkDirty();
    }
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
  }, [markDirty, markInkDirty, updateZoomPreview]);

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
    const { top, bottom } = getFitInsets();
    const availableHeight = Math.max(1, vh - top - bottom);
    const z = Math.max(0.15, Math.min(1.25, (vw - 96) / cw, availableHeight / ch));
    useBoardStore.getState().setCamera({
      x: (vw - cw * z) / 2 - minX * z,
      y: top + (availableHeight - ch * z) / 2 - minY * z,
      zoom: z,
    }, persist);
  }, [getFitInsets]);

  useEffect(() => {
    const fonts = document.fonts;
    let mounted = true;
    void fonts.ready.then(() => { if (mounted) markDirty(); });
    fonts.addEventListener('loadingdone', markDirty);
    return () => {
      mounted = false;
      fonts.removeEventListener('loadingdone', markDirty);
    };
  }, [markDirty]);

  useEffect(() => {
    const onSpaceDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (editingRef.current || target?.isContentEditable || target?.closest('input, textarea, select, button, [role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      if (!spacePanRef.current) {
        spacePanRef.current = true;
        setSpacePanning(true);
      }
    };
    const releaseSpace = () => {
      if (spacePanRef.current) {
        spacePanRef.current = false;
        setSpacePanning(false);
      }
    };
    const onSpaceUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') releaseSpace();
    };
    window.addEventListener('keydown', onSpaceDown);
    window.addEventListener('keyup', onSpaceUp);
    window.addEventListener('blur', releaseSpace);
    return () => {
      window.removeEventListener('keydown', onSpaceDown);
      window.removeEventListener('keyup', onSpaceUp);
      window.removeEventListener('blur', releaseSpace);
    };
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

  const centerOn = (world: Point, zoom = camRef.current.zoom) => {
    if (wheelSyncTimerRef.current !== null) {
      window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
      wheelPageRef.current = null;
      fastRenderRef.current = false;
    }
    useBoardStore.getState().setCamera({
      x: window.innerWidth / 2 - world.x * zoom,
      y: window.innerHeight / 2 - world.y * zoom,
      zoom,
    });
  };

  const zoomBy = (factor: number) => {
    const camera = camRef.current;
    const world = screenToWorld(window.innerWidth / 2, window.innerHeight / 2, camera);
    centerOn(world, Math.max(0.15, Math.min(4, camera.zoom * factor)));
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

  const canQuickConnect = (el: CanvasElement) =>
    !el.locked && !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter', 'pin'].includes(el.type);

  const getQuickConnectScreenHandles = (el: CanvasElement, cam = camRef.current): { side: AnchorSide; sx: number; sy: number }[] => {
    const b = getBounds(el);
    const tl = worldToScreen(b.x, b.y, cam);
    const br = worldToScreen(b.x + b.w, b.y + b.h, cam);
    const cx = (tl.x + br.x) / 2;
    const cy = (tl.y + br.y) / 2;
    const gap = 26;
    return [
      { side: 'top', sx: cx, sy: tl.y - gap },
      { side: 'right', sx: br.x + gap, sy: cy },
      { side: 'bottom', sx: cx, sy: br.y + gap },
      { side: 'left', sx: tl.x - gap, sy: cy },
    ];
  };

  const hitQuickConnect = (el: CanvasElement, sx: number, sy: number): AnchorSide | null => {
    if (!canQuickConnect(el)) return null;
    for (const h of getQuickConnectScreenHandles(el)) {
      if (Math.hypot(sx - h.sx, sy - h.sy) <= 11) return h.side;
    }
    return null;
  };

  // Keep pointer state synchronized before the canvas becomes interactive.
  useLayoutEffect(() => {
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
    renderModeRef.current = renderMode;
    wfThemeRef.current = wireframeTheme;
    gridRef.current = gridMode;
    bgRef.current = pageBackground;
    fontRef.current = activeFontFamily;
    editingRef.current = editingId;
    markDirty();
    updateZoomPreview(camRef.current.zoom);
  }, [activePageId, elements, selectedIds, theme, sketchMode, renderMode, wireframeTheme, gridMode, pageBackground, activeFontFamily, editingId, cancelGesture, markDirty, updateZoomPreview]);

  // Camera movement updates the canvas without subscribing the editor chrome
  // to the camera object. The zoom readout selects only the rounded percent.
  useEffect(() => useBoardStore.subscribe((state, previous) => {
    if (state.camera !== previous.camera && state.activePageId === previous.activePageId &&
      !gestureBaseRef.current && wheelSyncTimerRef.current === null) {
      camRef.current = state.camera;
      markDirty();
    }
  }), [markDirty]);

  // Install the frame scheduler before the first pointer event.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const native = canvas.getContext('2d');
    const inkCanvas = inkCanvasRef.current;
    const inkContext = inkCanvas?.getContext('2d');
    if (!native || !inkCanvas || !inkContext) return;
    const renderOptions: { sketchMode: boolean; renderMode: RenderMode; fastRender: boolean; wireframeTheme: WireframeTheme } = {
      sketchMode: false,
      renderMode: renderModeRef.current,
      fastRender: false,
      wireframeTheme: wfThemeRef.current,
    };
    const ctx: CanvasRenderingContext2D & DrawingContext = Object.assign(native, { renderOptions });
    const inkCtx: CanvasRenderingContext2D & DrawingContext = Object.assign(inkContext, { renderOptions });
    let mounted = true;
    let loadingMidFi = false;
    const loadMidFi = () => {
      if (loadingMidFi || ctx.drawMidFi) return;
      loadingMidFi = true;
      void import('../utils/renderMidFiWireframe').then(({ drawMidFiWireframe }) => {
        if (!mounted) return;
        ctx.drawMidFi = drawMidFiWireframe;
        markDirty();
      }).catch(() => {
        loadingMidFi = false;
      });
    };

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const sizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      inkCanvas.width = canvas.width;
      inkCanvas.height = canvas.height;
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
    let lastViewport: Camera | null = null;
    const render = () => {
      renderOptions.sketchMode = sketchRef.current;
      renderOptions.renderMode = renderModeRef.current;
      renderOptions.fastRender = fastRenderRef.current;
      renderOptions.wireframeTheme = wfThemeRef.current;
      const cam = camRef.current;
      if (cam !== lastViewport) {
        lastViewport = cam;
        onViewportChange(cam);
      }
      const els = elsRef.current;
      const sel = selRef.current;
      const curTheme = themeRef.current;
      const curGrid = gridRef.current;
      const surface = resolveRenderSurface(renderModeRef.current, bgRef.current, curTheme);
      const curBg = surface.background;
      const effectiveTheme = surface.effectiveTheme;
      const curFont = fontRef.current;
      const curEdit = editingRef.current;
      const interaction = interactRef.current;
      const erased = eraserRef.current?.ids;
      const committed = useBoardStore.getState().elements;
      if (imageElements !== committed) {
        imageElements = committed;
        const sources = new Set<string>();
        for (const el of committed) {
          if (el.hidden) continue;
          if ((el.type === 'image' || el.type === 'embed') && el.imageSrc) sources.add(el.imageSrc);
          else if (el.type === 'stamp') sources.add(getStickerDataUri(el.stampKind));
        }
        images.retainSources(sources);
      }
      const cacheMode = els === committed ? 'committed' : interaction?.type === 'move' ? 'move'
        : interaction?.type === 'draw' || interaction?.connector ? 'shape' : null;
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
          ctx.fillStyle = surface.gridDotColor;
          for (let x = sx; x < ex; x += step) for (let y = sy; y < ey; y += step) ctx.fillRect(x - 1, y - 1, 2, 2);
        } else if (curGrid === 'lines') {
          ctx.strokeStyle = surface.gridLineColor;
          ctx.lineWidth = 1 / z;
          ctx.beginPath();
          for (let x = sx; x < ex; x += step) { ctx.moveTo(x, sy); ctx.lineTo(x, ey); }
          for (let y = sy; y < ey; y += step) { ctx.moveTo(sx, y); ctx.lineTo(ex, y); }
          ctx.stroke();
        } else {
          ctx.strokeStyle = surface.gridCrossColor;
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

      const renderById = new Map<string, CanvasElement>();
      for (let i = 0; i < els.length; i++) renderById.set(els[i].id, els[i]);

      // Draw only elements inside the visible viewport (viewport culling) with multi-level Frame clipping
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (el.containerOnly || erased?.has(el.id) || isEffectivelyHidden(el, renderById)) continue;
        const useCache = cacheMode === 'committed' || (cacheMode === 'move' && !interaction.move.mutable.has(el.id)) ||
          (cacheMode === 'shape' && el.id !== interaction.id);
        let b = useCache ? boundsCache.get(el) : undefined;
        if (!b) {
          b = getBounds(el);
          if (useCache) boundsCache.set(el, b);
        }
        if (b.x + b.w < viewMinX || b.x > viewMaxX || b.y + b.h < viewMinY || b.y > viewMaxY) continue;
        if (el.type.startsWith('wf-mf-')) loadMidFi();
        const clipChain = el.parentFrameId ? getAncestorClipChain(el, renderById) : [];
        if (clipChain.length > 0) {
          ctx.save();
          for (const clipFrame of clipChain) {
            roundRectPath(ctx, clipFrame.bounds.x, clipFrame.bounds.y, clipFrame.bounds.w, clipFrame.bounds.h, clipFrame.radius);
            ctx.clip();
          }
        }
        drawElement(ctx, el, curEdit, effectiveTheme, curFont, undefined, { bounds: b, strokes: useCache ? strokeCache : undefined, images });
        if (clipChain.length > 0) ctx.restore();
      }
      ctx.restore();

      // Selection overlay & interactive resize handles
      if (sel.length > 0) {
        const selSet = new Set(sel);
        const selEls: CanvasElement[] = [];
        for (let i = 0; i < els.length; i++) {
          const el = els[i];
          if (!selSet.has(el.id) || erased?.has(el.id)) continue;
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
            if (el.type !== 'pin') {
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
            if (canQuickConnect(el) && useBoardStore.getState().tool === 'select') {
              getQuickConnectScreenHandles(el, cam).forEach(({ sx, sy }) => {
                ctx.beginPath();
                ctx.arc(sx, sy, 6, 0, Math.PI * 2);
                ctx.fillStyle = themeRef.current === 'dark' ? '#232329' : '#ffffff';
                ctx.fill();
                ctx.strokeStyle = '#6366f1';
                ctx.lineWidth = 1.6;
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(sx - 2.6, sy);
                ctx.lineTo(sx + 2.6, sy);
                ctx.moveTo(sx, sy - 2.6);
                ctx.lineTo(sx, sy + 2.6);
                ctx.strokeStyle = '#6366f1';
                ctx.lineWidth = 1.4;
                ctx.stroke();
              });
            }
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
          if (dt.indicator) {
            // Auto Layout insertion bar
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
          } else {
            // Freeform Frame drop badge
            const badgeText = 'Drop inside frame';
            ctx.font = '600 11px Inter, system-ui, sans-serif';
            const bw = ctx.measureText(badgeText).width + 16;
            const bx = (ftl.x + fbr.x) / 2 - bw / 2;
            const by = ftl.y + 8;
            ctx.fillStyle = '#6965db';
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, 20, 6);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, bx + bw / 2, by + 10.5);
          }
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

    let sceneDirty = false;
    let inkDirty = false;
    let inkVisible = false;
    const paintInk = () => {
      const ink = inkRef.current;
      if (!ink && !inkVisible) return;
      inkContext.setTransform(dpr, 0, 0, dpr, 0, 0);
      inkContext.clearRect(0, 0, vw, vh);
      if (ink) {
        const camera = camRef.current;
        renderOptions.sketchMode = sketchRef.current;
        renderOptions.renderMode = renderModeRef.current;
        inkContext.save();
        inkContext.translate(camera.x, camera.y);
        inkContext.scale(camera.zoom, camera.zoom);
        const inkTheme = resolveRenderSurface(renderModeRef.current, bgRef.current, themeRef.current).effectiveTheme;
        drawElement(inkCtx, ink, null, inkTheme, fontRef.current, undefined, {
          bounds: { x: ink.x, y: ink.y, w: ink.w, h: ink.h },
        });
        inkContext.restore();
      }
      inkVisible = Boolean(ink);
    };
    const tick = () => {
      const move = pendingMoveRef.current;
      pendingMoveRef.current = null;
      // The move can invalidate the canvas. This frame already covers it.
      move?.();
      rafId = null;
      const repaintScene = sceneDirty;
      const repaintInk = inkDirty;
      sceneDirty = false;
      inkDirty = false;
      if (repaintScene) render();
      if (repaintInk || (repaintScene && inkRef.current)) paintInk();
    };
    requestPaintRef.current = (layer) => {
      if (layer === 'scene') sceneDirty = true;
      else inkDirty = true;
      if (rafId === null) rafId = requestAnimationFrame(tick);
    };
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);

    return () => {
      mounted = false;
      requestPaintRef.current = null;
      pendingMoveRef.current = null;
      images.clear();
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sizeCanvas);
      if (wheelSyncTimerRef.current !== null) window.clearTimeout(wheelSyncTimerRef.current);
      wheelSyncTimerRef.current = null;
    };
  }, [markDirty, onViewportChange]);

  const startEdit = (
    el: CanvasElement,
    isNew = false,
    returnFocus: HTMLElement | null = canvasRef.current,
    tableCell?: { row: number; col: number },
    textSlot?: TextSlot,
    initialChar?: string,
  ) => {
    if (el.locked) return;
    const cell = el.type === 'table' ? (tableCell ?? { row: 0, col: 0 }) : undefined;
    const slot = !cell && !isNew && initialChar === undefined ? (textSlot ?? getElementTextSlots(el)[0]) : undefined;
    textSessionRef.current = { pageId: useBoardStore.getState().activePageId, element: el, isNew, returnFocus, tableCell: cell, textSlot: slot };
    setEditingId(cell ? `${el.id}:${cell.row}:${cell.col}` : slot ? `${el.id}::${slot.key}` : el.id);
    if (cell) {
      const td = el.tableData?.rows?.length ? el.tableData : createDefaultTableData('basic');
      setEditText(initialChar !== undefined ? initialChar : (td.rows[cell.row]?.[cell.col] ?? ''));
    } else if (slot) {
      setEditText(slot.value);
    } else if (initialChar !== undefined) {
      setEditText(initialChar);
    } else {
      setEditText(el.text || '');
    }
  };

  const computeAutoGrowHeight = (el: CanvasElement, textVal: string): number => {
    if (el.type !== 'text' && el.type !== 'sticky') return el.h;
    if (el.textOverflow && el.textOverflow !== 'visible') return el.h;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return el.h;
    const fsz = el.fontSize || (el.type === 'sticky' ? 14 : 18);
    const lh = fsz * (el.lineHeight || (el.type === 'sticky' ? 1.38 : 1.28));
    const fam = el.fontFamily || activeFontFamily;
    const fw = resolveFontWeightNum(el.fontWeight, el.type === 'sticky' ? 500 : 600);
    const fs = el.fontStyle === 'italic' ? 'italic ' : '';
    ctx.save();
    ctx.font = `${fs}${fw} ${fsz}px ${fam}`;
    const padX = el.type === 'sticky' ? 32 : 4;
    const padY = el.type === 'sticky' ? 32 : 8;
    const textH = measureRichTextHeight(ctx, textVal, Math.max(40, Math.abs(el.w) - padX), lh, {
      fontSize: fsz,
      fontWeight: fw,
      fontStyle: el.fontStyle,
      fontFamily: fam,
      textTransform: el.textTransform,
      letterSpacing: el.letterSpacing,
      paragraphSpacing: el.paragraphSpacing,
    });
    ctx.restore();
    const neededH = Math.ceil(textH + padY);
    return neededH > el.h ? neededH : el.h;
  };

  const handleInlineRichChange = (nextMd: string) => {
    setEditText(nextMd);
    const session = textSessionRef.current;
    if (!session || session.isNew) return;
    const el = session.element;
    if (el.type !== 'text' && el.type !== 'sticky') return;
    const nextH = computeAutoGrowHeight(el, nextMd);
    if (nextH !== el.h) {
      session.element = { ...el, h: nextH };
      elsRef.current = elsRef.current.map((item) => (item.id === el.id ? { ...item, h: nextH } : item));
      markDirty();
    }
  };

  const finishEdit = (commit: boolean, restoreFocus = false, advanceStep?: 1 | -1, overrideText?: string) => {
    const session = textSessionRef.current;
    if (!session) return;
    const finalText = overrideText !== undefined ? overrideText : editText;
    textSessionRef.current = null;
    setEditingId(null);
    if (restoreFocus && !advanceStep) requestAnimationFrame(() => {
      (session.returnFocus?.isConnected ? session.returnFocus : canvasRef.current)?.focus();
    });
    const current = useBoardStore.getState();
    const keepNewSticky = !commit && session.isNew && (session.element.type === 'sticky' || session.element.type === 'pin');
    if ((!commit && !keepNewSticky) || session.pageId !== current.activePageId) return;

    if (session.tableCell && session.element.type === 'table') {
      const baseTd = session.element.tableData?.rows?.length ? session.element.tableData : createDefaultTableData('basic');
      const rows = baseTd.rows.map((r) => [...r]);
      const { row, col } = session.tableCell;
      if (rows[row] && col < rows[row].length) rows[row][col] = finalText;
      const nextTd = { ...baseTd, rows };
      const nextText = tableDataToText(nextTd);
      const nextEls = current.elements.map((el) =>
        el.id === session.element.id && !el.locked ? { ...el, tableData: nextTd, text: nextText } : el
      );
      current.setElements(nextEls, true);
      if (advanceStep) {
        const updatedEl = nextEls.find((el) => el.id === session.element.id);
        const rowCount = rows.length;
        const colCount = rows[0]?.length || 1;
        const linear = row * colCount + col + advanceStep;
        if (updatedEl && linear >= 0 && linear < rowCount * colCount) {
          const nr = Math.floor(linear / colCount);
          const nc = linear % colCount;
          requestAnimationFrame(() => startEdit(updatedEl, false, session.returnFocus, { row: nr, col: nc }));
        }
      }
      return;
    }

    if (session.textSlot) {
      const nextText = session.textSlot.apply(finalText);
      const nextEls = current.elements.map((el) =>
        el.id === session.element.id && !el.locked ? { ...el, text: nextText } : el
      );
      current.setElements(nextEls, true);
      if (advanceStep) {
        const updatedEl = nextEls.find((el) => el.id === session.element.id);
        if (updatedEl) {
          const nextSlots = getElementTextSlots(updatedEl);
          if (nextSlots.length > 0) {
            const curIdx = nextSlots.findIndex((s) => s.key === session.textSlot?.key);
            const baseIdx = curIdx >= 0 ? curIdx : 0;
            const nextSlot = nextSlots[(baseIdx + advanceStep + nextSlots.length) % nextSlots.length];
            requestAnimationFrame(() => startEdit(updatedEl, false, session.returnFocus, undefined, nextSlot));
          }
        }
      }
      return;
    }

    const nextH = computeAutoGrowHeight(session.element, finalText);
    const updated = { ...session.element, text: finalText, h: nextH };
    if (session.isNew) {
      if (session.element.type === 'text' && !finalText.trim()) return;
      const byId = new Map(current.elements.map((e) => [e.id, e]));
      const ub = getBounds(updated);
      const ucx = ub.x + ub.w / 2;
      const ucy = ub.y + ub.h / 2;
      const targetFrame = [...current.elements].reverse().find((el) => {
        if (el.type !== 'frame' || isEffectivelyHidden(el, byId) || isEffectivelyLocked(el, byId)) return false;
        const fb = getBounds(el);
        return ucx >= fb.x && ucx <= fb.x + fb.w && ucy >= fb.y && ucy <= fb.y + fb.h;
      });
      if (targetFrame) updated.parentFrameId = targetFrame.id;
      const next = cloneLayoutDraft([...current.elements, updated]);
      enforceFrameZOrder(next);
      if (targetFrame) applyAutoLayout(next);
      current.setElements(next, true);
      current.setSelectedIds([updated.id]);
      current.setTool('select');
    } else {
      current.setElements(current.elements.map((el) =>
        el.id === updated.id && !el.locked ? { ...el, text: finalText, h: nextH } : el
      ), true);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (contextMenu) setContextMenu(null);
    if (e.button !== 0 && e.button !== 1) return;
    const activeType = pointerTypeRef.current;
    const penTakesOver = activeType === 'touch' && e.pointerType === 'pen';
    const joinsPinch = activeType === 'touch' && e.pointerType === 'touch' && pointersRef.current.size === 1;
    if (activeType && !penTakesOver && !joinsPinch) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      return;
    }
    if (penTakesOver) {
      const camera = camRef.current;
      const navigating = pinchRef.current || interactRef.current?.type === 'pan';
      cancelGesture();
      if (navigating) {
        camRef.current = camera;
        useBoardStore.getState().setCamera(camera);
      }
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
    pointerTypeRef.current = e.pointerType || 'mouse';

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        cam: { ...camRef.current },
      };
      elsRef.current = store.elements;
      eraserRef.current = null;
      if (inkRef.current) {
        inkRef.current = null;
        markInkDirty();
      }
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

    if (store.tool === 'hand' || spacePanRef.current || e.button === 1 || (e.pointerType === 'touch' && store.penOnlyDrawing)) {
      interactRef.current = { type: 'pan', sx: pt.x, sy: pt.y, cam: { ...camRef.current } };
      return;
    }
    if (store.tool === 'eraser') {
      const ids = new Set<string>();
      eraseAtPoint(store.elements, w, camRef.current.zoom, ids);
      eraserRef.current = { ids, path: [w], bounds: new WeakMap() };
      if (ids.size) markDirty();
      return;
    }
    if (store.tool === 'select') {
      if (store.selectedIds.length === 1) {
        const single = store.elements.find((e) => e.id === store.selectedIds[0]);
        if (single && !single.locked && !['pen', 'pen-arrow', 'highlighter'].includes(single.type)) {
          const qcSide = hitQuickConnect(single, pt.x, pt.y);
          if (qcSide) {
            const anchorPt = getAnchorPoint(single, qcSide);
            const findAnchor = (point: Point, radius: number) => anchorsFor(store.elements)(point, radius);
            const arrowEl = makeEl('arrow', {
              x: anchorPt.x,
              y: anchorPt.y,
              w: 0,
              h: 0,
              x2: anchorPt.x,
              y2: anchorPt.y,
              ...store.style,
              arrowHead: store.style.arrowHead === 'none' ? 'arrow' : store.style.arrowHead,
              startBind: { id: single.id, anchor: qcSide },
            });
            elsRef.current = [...store.elements, arrowEl];
            markDirty();
            interactRef.current = {
              type: 'draw',
              id: arrowEl.id,
              element: arrowEl,
              sw: anchorPt,
              connector: true,
              findAnchor,
              quickConnect: true,
            };
            return;
          }
          if (single.type !== 'pin') {
            const handle = hitHandle(single, pt.x, pt.y);
            if (handle) {
              const connector = single.type === 'line' || single.type === 'arrow';
              interactRef.current = { type: 'resize', id: single.id, handle, orig: single, start: pt, connector };
              return;
            }
          }
        }
      } else if (store.selectedIds.length >= 2) {
        const selected = new Set(store.selectedIds);
        const selEls = store.elements.filter((e) => selected.has(e.id));
        if (selEls.length >= 2 && !selEls.some((e) => e.locked)) {
          const gb = getSelectionBounds(selEls);
          const handle = hitBoxHandle(gb, pt.x, pt.y);
          if (handle) {
            interactRef.current = { type: 'resize-group', handle, origBounds: gb, selected: selEls, start: pt };
            return;
          }
        }
      }
      const hit = topmostElementAt(store.elements, w, store.camera.zoom);
      if (hit) {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          const effectiveDark = store.pageBackground ? isDarkColor(store.pageBackground) : store.theme === 'dark';
          const pal = resolveWireframePalette(hit, effectiveDark, store.wireframeTheme);
          const richHit = hitTestRichText(ctx, hit, w, activeFontFamily, effectiveDark, pal.accent);
          if (richHit?.kind === 'checkbox' && !hit.locked) {
            const nextText = toggleCheckboxAtLine(hit.text || '', richHit.lineIndex);
            store.setElements(
              store.elements.map((el) => (el.id === hit.id ? { ...el, text: nextText } : el)),
              true,
            );
            store.setSelectedIds([hit.id]);
            return;
          }
          if (richHit?.kind === 'link' && (e.metaKey || e.ctrlKey)) {
            const rawUrl = richHit.url.trim();
            const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
            try {
              const parsed = new URL(normalized);
              if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
                return;
              }
            } catch {
              // ignore invalid URL
            }
          }
        }
        if (!store.selectedIds.includes(hit.id)) {
          if (hit.groupId) {
            store.setSelectedIds(store.elements.filter((el) => el.groupId === hit.groupId).map((el) => el.id));
          } else {
            store.setSelectedIds([hit.id]);
          }
        }
        if (hit.locked) return;
        interactRef.current = { type: 'move', sw: w, selectedIds: useBoardStore.getState().selectedIds, altClone: e.altKey };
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
    if (store.tool === 'pin') {
      const maxPin = store.elements.reduce((max, item) => (item.type === 'pin' ? Math.max(max, item.pinNumber ?? 0) : max), 0);
      const el = makeEl('pin', {
        x: wx - 14,
        y: wy - 14,
        w: 28,
        h: 28,
        stroke: '#ffffff',
        fill: 'transparent',
        fontSize: 12,
        pinNumber: maxPin + 1,
        text: '',
      });
      interactRef.current = { type: 'create-text', element: el };
      return;
    }
    if (store.tool === 'text' || store.tool === 'sticky') {
      const isStickyTool = store.tool === 'sticky';
      const stickyVariant = store.style.stickyVariant || 'classic';
      const stickyFill = store.style.fill && store.style.fill !== 'transparent' ? store.style.fill : '#fef08a';
      const el = makeEl(store.tool, {
        x: wx - (isStickyTool ? 92 : 0),
        y: wy - (isStickyTool ? 82 : 0),
        w: isStickyTool ? 184 : 170,
        h: isStickyTool ? 164 : 40,
        stroke: isStickyTool ? 'transparent' : store.style.stroke,
        fill: isStickyTool ? stickyFill : 'transparent',
        radius: isStickyTool ? (stickyVariant === 'taped' || stickyVariant === 'pinned' ? 4 : 10) : store.style.radius,
        ...(isStickyTool ? { stickyVariant } : {}),
        fontSize: isStickyTool ? Math.min(20, store.style.fontSize || 14) : store.style.fontSize,
        fontWeight: store.style.fontWeight,
        textAlign: store.style.textAlign,
        textTransform: store.style.textTransform,
        letterSpacing: store.style.letterSpacing,
        paragraphSpacing: store.style.paragraphSpacing,
        textOverflow: store.style.textOverflow,
        text: '',
      });
      interactRef.current = { type: 'create-text', element: el };
      return;
    }
    if (store.tool === 'pen' || store.tool === 'pen-arrow' || store.tool === 'highlighter') {
      const el = makeEl(store.tool, {
        x: w.x, y: w.y, w: 1, h: 1, points: [{ x: w.x, y: w.y }],
        ...store.style,
        arrowHead: store.tool === 'pen-arrow'
          ? (store.style.arrowHead === 'none' ? 'arrow' : store.style.arrowHead)
          : 'none',
        stroke: store.tool === 'highlighter' && store.style.stroke === '#0f172a' ? '#facc15' : store.style.stroke,
      });
      inkRef.current = el;
      markInkDirty();
      return;
    }
    const isConn = store.tool === 'arrow' || store.tool === 'line';
    const snapRadius = 22 / camRef.current.zoom;
    const index = anchorIndexRef.current;
    const startSnap = isConn
      ? index?.elements === store.elements ? index.find(w, snapRadius) : nearestConnectorAnchor(store.elements, w, snapRadius)
      : null;
    const findAnchor = isConn ? (point: Point, radius: number) => anchorsFor(store.elements)(point, radius) : undefined;
    if (startSnap) snapAnchorRef.current = startSnap;
    const sx = startSnap ? startSnap.x : wx;
    const sy = startSnap ? startSnap.y : wy;
    const frameCount = store.tool === 'frame' ? store.elements.filter((x) => x.type === 'frame').length + 1 : 0;
    const defaultTable = store.tool === 'table' ? createDefaultTableData('basic') : undefined;
    const el = makeEl(store.tool, {
      x: sx, y: sy, w: 0, h: 0, x2: sx, y2: sy, ...store.style,
      ...(startSnap ? { startBind: startSnap.bind } : {}),
      ...(store.tool === 'line' ? { arrowHead: 'none' } : {}),
      ...(store.tool === 'frame' ? { text: `Frame ${frameCount}`, fill: 'transparent' } : {}),
      ...(store.tool === 'swimlane' ? { text: 'Lane 1\nLane 2', swimlaneOrientation: 'horizontal', fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 12 } : {}),
      ...(store.tool === 'table' && defaultTable ? { tableData: defaultTable, text: tableDataToText(defaultTable), fill: 'transparent', stroke: '#94a3b8', radius: 8 } : {}),
    });
    elsRef.current = [...store.elements, el];
    markDirty();
    interactRef.current = { type: 'draw', id: el.id, element: el, sw: { x: wx, y: wy }, connector: isConn, findAnchor };
  };

  const addInkSamples = (event: PointerEvent, includeEnd = false) => {
    const points = inkRef.current?.points;
    if (!points) return;
    const camera = camRef.current;
    const minDistance = 0.75 / camera.zoom;
    const append = (sample: PointerEvent, threshold: number) => {
      const point = screenToWorld(sample.clientX, sample.clientY, camera);
      const last = points[points.length - 1];
      if (Math.hypot(point.x - last.x, point.y - last.y) > threshold) points.push(point);
    };
    const previousSize = points.length;
    for (const sample of event.getCoalescedEvents?.() ?? []) append(sample, minDistance);
    append(event, includeEnd ? 0 : minDistance);
    if (points.length !== previousSize) markInkDirty();
  };

  const queueEraseSamples = (eraser: EraseGesture, event: PointerEvent) => {
    const camera = camRef.current;
    for (const sample of [...(event.getCoalescedEvents?.() ?? []), event]) {
      const point = screenToWorld(sample.clientX, sample.clientY, camera);
      const last = eraser.path[eraser.path.length - 1];
      if (point.x !== last.x || point.y !== last.y) eraser.path.push(point);
    }
    if (eraser.path.length < 2) return;
    pendingMoveRef.current = () => {
      eraseAlongPath(elsRef.current, eraser.path, camera.zoom, eraser.ids, eraser.bounds);
      eraser.path = eraser.path.slice(-1);
    };
    markDirty();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = { x: e.clientX, y: e.clientY };
    if (!pointersRef.current.has(e.pointerId)) return;
    if (inkRef.current) {
      addInkSamples(e.nativeEvent);
      return;
    }
    if (eraserRef.current) {
      queueEraseSamples(eraserRef.current, e.nativeEvent);
      return;
    }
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
    const mods = { shift: e.shiftKey, alt: e.altKey };
    const it = interactRef.current;
    if (it?.type === 'move' || it?.type === 'resize' || it?.type === 'resize-group' || it?.connector) {
      pendingMoveRef.current = () => applyPointerMove(pt, mods);
      markDirty();
      return;
    }
    applyPointerMove(pt, mods);
  };

  const applyPointerMove = (pt: Point, mods: { shift: boolean; alt: boolean } = { shift: false, alt: false }) => {
    const it = interactRef.current;
    if (!it) return;
    fastRenderRef.current = true;
    const snap = useBoardStore.getState().snapToGrid;
    const w = screenToWorld(pt.x, pt.y, camRef.current);
    const wx = snapVal(w.x, snap);
    const wy = snapVal(w.y, snap);
    if (it.type === 'pan') {
      camRef.current = { ...it.cam, x: it.cam.x + (pt.x - it.sx), y: it.cam.y + (pt.y - it.sy) };
      markDirty();
    } else if (it.type === 'laser') {
      laserTrailRef.current.push({ x: w.x, y: w.y, t: performance.now() });
      markDirty();
    } else if (it.type === 'move') {
      let dx = snapVal(w.x - it.sw.x, snap);
      let dy = snapVal(w.y - it.sw.y, snap);
      if (!it.move && w.x === it.sw.x && w.y === it.sw.y) return;
      if (!it.move && it.altClone) {
        const selSetInit = new Set<string>(it.selectedIds);
        const selElsInit = elsRef.current.filter((el) => selSetInit.has(el.id) && !el.locked);
        if (selElsInit.length > 0) {
          const clones = duplicateElements(selElsInit, 0, elsRef.current);
          const cloneIdSet = new Set(clones.map((c) => c.id));
          const topCloneIds = clones.filter((c) => !c.parentFrameId || !cloneIdSet.has(c.parentFrameId)).map((c) => c.id);
          elsRef.current = [...elsRef.current, ...clones];
          it.selectedIds = topCloneIds.length > 0 ? topCloneIds : clones.map((c) => c.id);
          it.clonedSelectionIds = it.selectedIds;
          selRef.current = it.selectedIds;
        }
        it.altClone = false;
      }
      const move: ReturnType<typeof prepareMove> = it.move ??= prepareMove(elsRef.current, it.selectedIds);
      const { draft: els, selSet, origMap, byId, connectors } = move;
      elsRef.current = els;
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
      syncBoundConnectors(connectors, byId);
      markDirty();
    } else if (it.type === 'draw') {
      const el: CanvasElement = it.element;
      if (it.connector) {
        const endSnap = it.findAnchor(w, 22 / camRef.current.zoom);
        if (endSnap) {
          el.x2 = endSnap.x;
          el.y2 = endSnap.y;
          el.endBind = endSnap.bind;
          snapAnchorRef.current = endSnap;
        } else if (mods.shift) {
          const dx = wx - el.x;
          const dy = wy - el.y;
          const len = Math.hypot(dx, dy);
          const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          el.x2 = Math.round(el.x + Math.cos(angle) * len);
          el.y2 = Math.round(el.y + Math.sin(angle) * len);
          el.endBind = undefined;
          snapAnchorRef.current = null;
        } else {
          el.x2 = wx;
          el.y2 = wy;
          el.endBind = undefined;
          snapAnchorRef.current = null;
        }
      } else {
        let dw = snapVal(w.x - it.sw.x, snap);
        let dh = snapVal(w.y - it.sw.y, snap);
        if (mods.shift) {
          const side = Math.max(Math.abs(dw), Math.abs(dh));
          dw = (dw < 0 ? -1 : 1) * side;
          dh = (dh < 0 ? -1 : 1) * side;
        }
        if (mods.alt) {
          el.x = it.sw.x - dw;
          el.y = it.sw.y - dh;
          el.w = dw * 2;
          el.h = dh * 2;
        } else {
          el.x = it.sw.x;
          el.y = it.sw.y;
          el.w = dw;
          el.h = dh;
        }
      }
      markDirty();
    } else if (it.type === 'resize') {
      const o: CanvasElement = it.orig;
      if (!it.element) {
        if (pt.x === it.start.x && pt.y === it.start.y) return;
        const original = elsRef.current;
        if (it.connector) {
          const copy = cloneElement(o);
          elsRef.current = original.map((element) => element.id === o.id ? copy : element);
          it.element = copy;
          it.findAnchor = anchorsFor(original);
        } else {
          elsRef.current = cloneLayoutDraft(original, new Set([o.id]));
          it.element = elsRef.current.find((element) => element.id === o.id);
        }
      }
      const el: CanvasElement | undefined = it.element;
      if (el) {
        if (el.type === 'line' || el.type === 'arrow') {
          const endSnap = it.findAnchor(w, 22 / camRef.current.zoom);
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
          const lockAspect = el.type === 'image' ? !mods.shift : mods.shift;
          if (lockAspect && h.length === 2 && o.w > 0 && o.h > 0) {
            const ratio = o.w / o.h;
            if (Math.abs(nw - o.w) >= Math.abs(nh - o.h)) {
              nh = Math.max(24, Math.round(nw / ratio));
              if (h.includes('n')) ny = o.y + o.h - nh;
            } else {
              nw = Math.max(24, Math.round(nh * ratio));
              if (h.includes('w')) nx = o.x + o.w - nw;
            }
          }
          el.x = nx; el.y = ny; el.w = nw; el.h = nh;
          applyAutoLayout(elsRef.current);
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
      if (!it.origMap) {
        if (pt.x === it.start.x && pt.y === it.start.y) return;
        it.origMap = new Map((it.selected as CanvasElement[]).map((element) => [element.id, element]));
        elsRef.current = cloneLayoutDraft(elsRef.current, new Set<string>(it.origMap.keys()));
      }
      const origMap: Map<string, CanvasElement> = it.origMap;
      const els = elsRef.current;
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

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>, interrupted = false) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const current = useBoardStore.getState();
    const base = gestureBaseRef.current;
    const ink = inkRef.current;
    const erase = eraserRef.current;
    const it = interactRef.current;
    if (ink) addInkSamples(e.nativeEvent, true);
    if (base?.pageId === current.activePageId && base.elements === current.elements) {
      if (erase) queueEraseSamples(erase, e.nativeEvent);
      // The browser can deliver the release position without a matching move.
      // A capture-loss event has no usable position, so keep the last preview.
      const last = pointersRef.current.get(e.pointerId);
      if (!interrupted && (it?.type === 'draw' || it?.connector) && last && (last.x !== e.clientX || last.y !== e.clientY)) {
        applyPointerMove({ x: e.clientX, y: e.clientY });
      } else {
        pendingMoveRef.current?.();
      }
    }
    const activeDrop = dropTargetRef.current;
    const draft = elsRef.current;
    const draftCamera = camRef.current;
    const marquee = marqueeRef.current;
    const finishCamera = Boolean(pinchRef.current || it?.type === 'pan');

    // Clear capture and transient state before committing so every exit leaves the canvas ready.
    cancelGesture(false);
    if (!base || base.pageId !== current.activePageId || base.elements !== current.elements) return;
    if (ink) {
      const byId = new Map(current.elements.map((e) => [e.id, e]));
      const ib = getBounds(ink);
      const icx = ib.x + ib.w / 2;
      const icy = ib.y + ib.h / 2;
      const targetFrame = [...current.elements].reverse().find((el) => {
        if (el.type !== 'frame' || isEffectivelyHidden(el, byId) || isEffectivelyLocked(el, byId)) return false;
        const fb = getBounds(el);
        return icx >= fb.x && icx <= fb.x + fb.w && icy >= fb.y && icy <= fb.y + fb.h;
      });
      if (targetFrame) ink.parentFrameId = targetFrame.id;
      const next = [...current.elements, ink];
      enforceFrameZOrder(next);
      current.setElements(next, true);
      current.setSelectedIds([ink.id]);
      current.setTool('select');
      elsRef.current = useBoardStore.getState().elements;
      return;
    }
    if (finishCamera) current.setCamera(draftCamera);
    if (it?.type === 'create-text') startEdit(it.element, true);
    if (erase) {
      if (erase.ids.size) removeElements(erase.ids);
      return;
    }
    if (draft === base.elements && (it?.type === 'move' || it?.type === 'resize' || it?.type === 'resize-group')) return;
    if (it?.type === 'draw' || it?.type === 'move' || it?.type === 'resize' || it?.type === 'resize-group') {
      let committed = draft;
      if (it.type === 'draw') {
        const element: CanvasElement = it.element;
        if (it.connector) {
          if (element.x === element.x2 && element.y === element.y2) return;
        } else {
          normalizeBox(element);
          if (element.w <= 0 || element.h <= 0) return;
          committed = cloneLayoutDraft(committed, new Set([element.id]));
          const drawnEl = committed.find((e) => e.id === element.id) ?? element;
          if (drawnEl.type === 'swimlane') {
            drawnEl.w = Math.max(360, drawnEl.w);
            drawnEl.h = Math.max(220, drawnEl.h);
            enforceFrameZOrder(committed);
          } else if (drawnEl.type === 'frame') {
            // Adopt loose elements enclosed by the newly drawn Frame and keep them in front of it
            adoptFrameChildren(committed, drawnEl.id);
            enforceFrameZOrder(committed);
          } else {
            if (drawnEl.type === 'table') {
              drawnEl.w = Math.max(260, drawnEl.w);
              drawnEl.h = Math.max(120, drawnEl.h);
            }
            const byId = new Map(committed.map((e) => [e.id, e]));
            const eb = getBounds(drawnEl);
            const ecx = eb.x + eb.w / 2;
            const ecy = eb.y + eb.h / 2;
            const targetFrame = [...committed].reverse().find((el) => {
              if (el.id === drawnEl.id || el.type !== 'frame' || isEffectivelyHidden(el, byId) || isEffectivelyLocked(el, byId)) return false;
              const fb = getBounds(el);
              return ecx >= fb.x && ecx <= fb.x + fb.w && ecy >= fb.y && ecy <= fb.y + fb.h;
            });
            if (targetFrame) {
              drawnEl.parentFrameId = targetFrame.id;
              if (targetFrame.autoLayout?.enabled) drawnEl.layoutPosition = 'flow';
              enforceFrameZOrder(committed);
              applyAutoLayout(committed);
            }
          }
        }
      }
      if (it?.type === 'move') {
        const { origMap, selSet, byId, connectors } = it.move as ReturnType<typeof prepareMove>;
        const topMovedIds = [...origMap.keys()].filter((id) => {
          const el = byId.get(id);
          return el && !(el.parentFrameId && selSet.has(el.parentFrameId));
        });
        if (activeDrop && topMovedIds.length > 0) {
          const moved = new Set(topMovedIds);
          if (activeDrop.kind === 'auto-layout') {
            committed = placeElementsInFrameSlot(cloneLayoutDraft(committed, moved), moved, activeDrop.frameId, activeDrop.insertIndex);
          } else {
            // Drop into a regular freeform Frame: parent elements and keep them above the Frame in z-order
            committed = cloneLayoutDraft(committed, moved);
            for (const el of committed) {
              if (!moved.has(el.id) || el.locked || el.id === activeDrop.frameId) continue;
              if (el.type === 'line' || el.type === 'arrow') continue;
              el.parentFrameId = activeDrop.frameId;
              delete el.layoutPosition;
            }
            enforceFrameZOrder(committed);
            applyAutoLayout(committed);
          }
        } else {
          // Detach children dragged outside ANY parent frame (regular or Auto Layout)
          let needsReflow = false;
          let zOrderChanged = false;
          for (const id of topMovedIds) {
            const el = byId.get(id);
            if (!el || !el.parentFrameId) continue;
            const parent = byId.get(el.parentFrameId);
            if (!parent) {
              detachFromFrame(el);
              zOrderChanged = true;
              continue;
            }
            const pb = getBounds(parent);
            const eb = getBounds(el);
            const cx = eb.x + eb.w / 2;
            const cy = eb.y + eb.h / 2;
            const pad = 16;
            const outside = cx < pb.x - pad || cx > pb.x + pb.w + pad || cy < pb.y - pad || cy > pb.y + pb.h + pad;
            if (outside) {
              detachFromFrame(el);
              zOrderChanged = true;
              if (parent.autoLayout?.enabled) needsReflow = true;
            } else if (parent.autoLayout?.enabled && el.layoutPosition !== 'absolute') {
              needsReflow = true;
            }
          }
          if (needsReflow || zOrderChanged) {
            committed = cloneLayoutDraft(committed);
            enforceFrameZOrder(committed);
            if (needsReflow) applyAutoLayout(committed);
            else syncBoundConnectors(committed);
          } else {
            syncBoundConnectors(connectors, byId);
          }
        }
      } else if (it?.type === 'resize' || it?.type === 'resize-group') {
        if (it.connector) committed = cloneLayoutDraft(committed);
        applyAutoLayout(committed);
      }
      useBoardStore.getState().setElements(committed, true);
      if (it.type === 'move' && Array.isArray(it.clonedSelectionIds)) {
        useBoardStore.getState().setSelectedIds(it.clonedSelectionIds);
      } else if (it.type === 'draw') {
        useBoardStore.getState().setSelectedIds([it.element.id]);
        useBoardStore.getState().setTool('select');
      }
      elsRef.current = useBoardStore.getState().elements;
      if (it.type === 'draw' && it.connector && anchorIndexRef.current?.elements === base.elements) {
        // Adding a connector does not change any eligible anchor.
        anchorIndexRef.current.elements = elsRef.current;
      }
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
  const editingTableCell = textSessionRef.current?.tableCell;
  const editingSlot = textSessionRef.current?.textSlot;
  const editorAnchor = (() => {
    if (!editingElement) return null;
    if (editingSlot) {
      return worldToScreen(editingSlot.x, editingSlot.y, camRef.current);
    }
    if (editingElement.type === 'table' && editingTableCell) {
      const b = getBounds(editingElement);
      const rows = editingElement.tableData?.rows?.length ? editingElement.tableData.rows : createDefaultTableData('basic').rows;
      const rowCount = Math.max(1, rows.length);
      const colCount = Math.max(1, rows[0]?.length || 1);
      const cellW = b.w / colCount;
      const cellH = b.h / rowCount;
      return worldToScreen(b.x + editingTableCell.col * cellW, b.y + editingTableCell.row * cellH, camRef.current);
    }
    if (editingElement.type === 'arrow' || editingElement.type === 'line') {
      const mid = getConnectorMidpoint(editingElement);
      const sp = worldToScreen(mid.x, mid.y, camRef.current);
      return { x: sp.x - 110, y: sp.y - 26 };
    }
    if (editingElement.type === 'pin') {
      return worldToScreen(editingElement.x + editingElement.w + 8, editingElement.y - 4, camRef.current);
    }
    return worldToScreen(editingElement.x, editingElement.y, camRef.current);
  })();
  const editorWidth = Math.min(288, window.innerWidth - 16);

  const onInterruptedPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    const interaction = interactRef.current;
    // A desktop pointer can lose capture at a window edge after a valid drag.
    // Keep its last meaningful shape. Touch cancellation still discards drafts.
    if (pointerTypeRef.current !== 'touch' && interaction?.type === 'draw') {
      onPointerUp(event, true);
    } else {
      cancelGesture();
    }
  };

  useEffect(() => { if (!hasSavedBoard) fitContent(false); }, [fitContent]);

  useImperativeHandle(ref, () => ({
    center: () => screenToWorld(window.innerWidth / 2, window.innerHeight / 2, camRef.current),
    screenToWorld: (sx: number, sy: number) => screenToWorld(sx, sy, camRef.current),
    fitContent,
    centerOn,
    zoomBy,
    editText: (element, returnFocus) => startEdit(element, false, returnFocus),
    nudge,
    cancelPointer: () => { if (gestureBaseRef.current) cancelGesture(); },
    cancelTransient: () => {
      cancelGesture();
      finishEdit(false);
      useBoardStore.getState().setCroppingElementId(null);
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
        className={`block h-full w-full touch-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#6965db] ${spacePanning ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          const canDirectType = Boolean(selectedEl && !selectedEl.locked && isEditableText(selectedEl));
          if (e.key === 'Enter') {
            e.preventDefault();
            if (canDirectType && selectedEl) {
              startEdit(selectedEl);
            } else {
              openLayers(e.currentTarget);
            }
          } else if (e.key in directionKeys) {
            e.preventDefault();
            if (selectedCount) nudge(e.key, e.shiftKey);
            else {
              const [dx, dy] = directionKeys[e.key];
              const camera = camRef.current;
              useBoardStore.getState().setCamera({ ...camera, x: camera.x - dx * 40, y: camera.y - dy * 40 });
            }
          } else if (e.key === 'F2' && canDirectType && selectedEl) {
            e.preventDefault();
            startEdit(selectedEl);
          } else if (canDirectType && selectedEl && isDirectRichEditableElement(selectedEl) && e.key.length === 1 && e.key !== ' ') {
            // Start typing directly inside the selected element without double-clicking
            e.preventDefault();
            e.stopPropagation();
            startEdit(selectedEl, false, canvasRef.current, undefined, undefined, e.key);
          } else if (['+', '=', '-', '0'].includes(e.key)) {
            e.preventDefault();
            if (e.key === '0') fitContent();
            else zoomBy(e.key === '-' ? 1 / 1.15 : 1.15);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const store = useBoardStore.getState();
          const w = screenToWorld(e.clientX, e.clientY, camRef.current);
          const hit = topmostElementAt(store.elements, w, camRef.current.zoom);
          if (hit && !store.selectedIds.includes(hit.id)) {
            if (hit.groupId) {
              store.setSelectedIds(store.elements.filter((el) => el.groupId === hit.groupId).map((el) => el.id));
            } else {
              store.setSelectedIds([hit.id]);
            }
          }
          setContextMenu({
            x: Math.min(e.clientX, window.innerWidth - 200),
            y: Math.min(e.clientY, window.innerHeight - 280),
          });
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => onPointerUp(event)}
        onPointerCancel={onInterruptedPointer}
        onLostPointerCapture={onInterruptedPointer}
        onDragOver={(e) => {
          if (
            e.dataTransfer.types.includes('application/x-wireboard-wf') ||
            e.dataTransfer.types.includes('application/x-wireboard-block') ||
            e.dataTransfer.types.includes('application/x-wireboard-icon') ||
            e.dataTransfer.types.includes('application/x-wireboard-shape') ||
            e.dataTransfer.types.includes('application/x-wireboard-note') ||
            e.dataTransfer.types.includes('application/x-wireboard-stamp') ||
            e.dataTransfer.types.includes('application/x-wireboard-sticky-variant') ||
            e.dataTransfer.types.includes('application/x-wireboard-media-asset')
          ) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={async (e) => {
          const blockId = e.dataTransfer.getData('application/x-wireboard-block');
          if (blockId) {
            e.preventDefault();
            const current = useBoardStore.getState();
            const w = screenToWorld(e.clientX, e.clientY, camRef.current);
            const cx = snapVal(Math.round(w.x), current.snapToGrid);
            const cy = snapVal(Math.round(w.y), current.snapToGrid);
            const frameCount = current.elements.filter((x) => x.type === 'frame').length;
            const maxPin = current.elements.reduce((max, item) => (item.type === 'pin' ? Math.max(max, item.pinNumber ?? 0) : max), 0);
            const created = buildCanvasBlockAt(blockId, cx, cy, {
              frameCount,
              maxPin,
              stroke: current.style.stroke,
            });
            if (created.length > 0) {
              const next = [...current.elements, ...created];
              enforceFrameZOrder(next);
              current.setElements(next, true);
              current.setSelectedIds(created.map((el) => el.id));
              current.setTool('select');
            }
            return;
          }
          const mediaPayload = e.dataTransfer.getData('application/x-wireboard-media-asset');
          if (mediaPayload) {
            e.preventDefault();
            try {
              const asset = JSON.parse(mediaPayload) as { src: string; assetId?: string; name?: string; naturalWidth?: number; naturalHeight?: number };
              if (!asset?.src) return;
              const current = useBoardStore.getState();
              const w = screenToWorld(e.clientX, e.clientY, camRef.current);
              const hit = topmostElementAt(current.elements, w, camRef.current.zoom);
              if (hit && !hit.locked && (hit.type === 'wf-image' || hit.type === 'placeholder' || hit.type === 'wf-avatar')) {
                const nextEls = current.elements.map((el) =>
                  el.id === hit.id
                    ? {
                        ...el,
                        type: 'image',
                        imageSrc: asset.src,
                        imageAssetId: asset.assetId,
                        imageNaturalWidth: asset.naturalWidth,
                        imageNaturalHeight: asset.naturalHeight,
                        imageFit: 'cover' as const,
                        imageMask: hit.type === 'wf-avatar' ? ('circle' as const) : el.imageMask,
                        imageCrop: undefined,
                        text: asset.name || el.text,
                      }
                    : el,
                );
                current.setElements(nextEls, true);
                current.setSelectedIds([hit.id]);
                current.setTool('select');
                onMediaToast?.('Filled placeholder with image');
                return;
              }
              const sized = computeInitialImageSize(asset.naturalWidth || 320, asset.naturalHeight || 220);
              const ex = snapVal(Math.round(w.x - sized.w / 2), current.snapToGrid);
              const ey = snapVal(Math.round(w.y - sized.h / 2), current.snapToGrid);
              const element = makeEl('image', {
                x: ex,
                y: ey,
                w: sized.w,
                h: sized.h,
                imageSrc: asset.src,
                imageAssetId: asset.assetId,
                imageNaturalWidth: asset.naturalWidth,
                imageNaturalHeight: asset.naturalHeight,
                imageFit: 'cover',
                stroke: 'transparent',
                fill: 'transparent',
                radius: 8,
                text: asset.name || 'Image',
              });
              const targetFrame = [...current.elements].reverse().find((el) => {
                if (el.type !== 'frame' || el.hidden || el.locked) return false;
                const b = getBounds(el);
                return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
              });
              if (targetFrame) element.parentFrameId = targetFrame.id;
              const next = [...current.elements, element];
              enforceFrameZOrder(next);
              if (targetFrame) applyAutoLayout(next);
              current.setElements(next, true);
              current.setSelectedIds([element.id]);
              current.setTool('select');
            } catch {
              // Ignore malformed media payload
            }
            return;
          }
          const stampId = e.dataTransfer.getData('application/x-wireboard-stamp');
          if (stampId && STAMP_PRESET_BY_ID[stampId as keyof typeof STAMP_PRESET_BY_ID]) {
            e.preventDefault();
            const stPreset = STAMP_PRESET_BY_ID[stampId as keyof typeof STAMP_PRESET_BY_ID];
            const current = useBoardStore.getState();
            const w = screenToWorld(e.clientX, e.clientY, camRef.current);
            const ex = snapVal(Math.round(w.x - stPreset.w / 2), current.snapToGrid);
            const ey = snapVal(Math.round(w.y - stPreset.h / 2), current.snapToGrid);
            const element = makeEl('stamp', {
              x: ex,
              y: ey,
              w: stPreset.w,
              h: stPreset.h,
              fill: stPreset.fill,
              stroke: 'transparent',
              stampKind: stPreset.id,
              text: stPreset.text,
              fontSize: 12,
              fontWeight: 'bold',
            });
            const targetFrame = [...current.elements].reverse().find((el) => {
              if (el.type !== 'frame' || el.hidden || el.locked) return false;
              const b = getBounds(el);
              return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
            });
            if (targetFrame) element.parentFrameId = targetFrame.id;
            const next = [...current.elements, element];
            enforceFrameZOrder(next);
            if (targetFrame) applyAutoLayout(next);
            current.setElements(next, true);
            current.setSelectedIds([element.id]);
            current.setTool('select');
            return;
          }
          const stickyVar = e.dataTransfer.getData('application/x-wireboard-sticky-variant') as StickyVariant;
          if (stickyVar) {
            e.preventDefault();
            const current = useBoardStore.getState();
            const w = screenToWorld(e.clientX, e.clientY, camRef.current);
            const ex = snapVal(Math.round(w.x - 92), current.snapToGrid);
            const ey = snapVal(Math.round(w.y - 82), current.snapToGrid);
            const fill = current.style.fill && current.style.fill !== 'transparent' ? current.style.fill : '#fef08a';
            const element = makeEl('sticky', {
              x: ex,
              y: ey,
              w: 184,
              h: 164,
              fill,
              stroke: 'transparent',
              stickyVariant: stickyVar,
              radius: stickyVar === 'taped' || stickyVar === 'pinned' ? 4 : 10,
              fontSize: 14,
              text: 'Double-click to edit note',
            });
            const targetFrame = [...current.elements].reverse().find((el) => {
              if (el.type !== 'frame' || el.hidden || el.locked) return false;
              const b = getBounds(el);
              return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
            });
            if (targetFrame) element.parentFrameId = targetFrame.id;
            const next = [...current.elements, element];
            enforceFrameZOrder(next);
            if (targetFrame) applyAutoLayout(next);
            current.setElements(next, true);
            current.setSelectedIds([element.id]);
            current.setTool('select');
            return;
          }
          const notePresetId = e.dataTransfer.getData('application/x-wireboard-note');
          if (notePresetId && NOTE_PRESET_BY_ID[notePresetId]) {
            e.preventDefault();
            const preset = NOTE_PRESET_BY_ID[notePresetId];
            const current = useBoardStore.getState();
            const w = screenToWorld(e.clientX, e.clientY, camRef.current);
            const ex = snapVal(Math.round(w.x - preset.w / 2), current.snapToGrid);
            const ey = snapVal(Math.round(w.y - preset.h / 2), current.snapToGrid);
            const element = makeEl(preset.type, {
              x: ex,
              y: ey,
              w: preset.w,
              h: preset.h,
              fill: preset.fill,
              stroke: preset.stroke,
              radius: preset.radius,
              fontSize: preset.fontSize,
              text: preset.text,
              ...(preset.stickyVariant ? { stickyVariant: preset.stickyVariant } : {}),
              ...(preset.linkUrl ? { linkUrl: preset.linkUrl } : {}),
              ...(preset.codeLang ? { codeLang: preset.codeLang } : {}),
            });
            const targetFrame = [...current.elements].reverse().find((el) => {
              if (el.type !== 'frame' || el.hidden || el.locked) return false;
              const b = getBounds(el);
              return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
            });
            if (targetFrame) element.parentFrameId = targetFrame.id;
            const next = [...current.elements, element];
            enforceFrameZOrder(next);
            if (targetFrame) applyAutoLayout(next);
            current.setElements(next, true);
            current.setSelectedIds([element.id]);
            current.setTool('select');
            return;
          }
          const iconId = e.dataTransfer.getData('application/x-wireboard-icon');
          const shapeType = e.dataTransfer.getData('application/x-wireboard-shape');
          if (iconId || shapeType) {
            e.preventDefault();
            const current = useBoardStore.getState();
            const w = screenToWorld(e.clientX, e.clientY, camRef.current);
            const isIcon = Boolean(iconId);
            const dw = isIcon ? 32 : shapeType === 'divider' ? 240 : shapeType === 'placeholder' ? 200 : 120;
            const dh = isIcon ? 32 : shapeType === 'divider' ? 12 : shapeType === 'placeholder' ? 130 : 100;
            const ex = snapVal(Math.round(w.x - dw / 2), current.snapToGrid);
            const ey = snapVal(Math.round(w.y - dh / 2), current.snapToGrid);
            const element = makeEl(isIcon ? 'icon' : shapeType, {
              x: ex,
              y: ey,
              w: dw,
              h: dh,
              stroke: current.style.stroke,
              fill: isIcon || shapeType === 'divider' ? 'transparent' : current.style.fill,
              strokeWidth: isIcon ? 2 : shapeType === 'divider' ? 1.5 : current.style.strokeWidth,
              ...(isIcon ? { iconName: iconId } : {}),
              ...(shapeType === 'placeholder' ? { text: 'Placeholder' } : {}),
            });
            const targetFrame = [...current.elements].reverse().find((el) => {
              if (el.type !== 'frame' || el.hidden || el.locked) return false;
              const b = getBounds(el);
              return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
            });
            if (targetFrame) element.parentFrameId = targetFrame.id;
            const next = [...current.elements, element];
            enforceFrameZOrder(next);
            if (targetFrame) applyAutoLayout(next);
            current.setElements(next, true);
            current.setSelectedIds([element.id]);
            current.setTool('select');
            return;
          }
          const defId = e.dataTransfer.getData('application/x-wireboard-wf');
          if (!defId) return;
          e.preventDefault();
          const dropX = e.clientX;
          const dropY = e.clientY;
          const pageId = useBoardStore.getState().activePageId;
          try {
            const def = (await import('../data/wireframes')).WIREFRAMES.find((entry) => entry.id === defId);
            const current = useBoardStore.getState();
            if (!def || current.activePageId !== pageId) return;
            const w = screenToWorld(dropX, dropY, camRef.current);
            const ex = snapVal(Math.round(w.x - def.w / 2), current.snapToGrid);
            const ey = snapVal(Math.round(w.y - def.h / 2), current.snapToGrid);
            const element = makeEl(def.id, {
              x: ex,
              y: ey,
              w: def.w,
              h: def.h,
              fill: def.defaultFill || 'transparent',
              text: def.text,
            });
            // If dropped inside an unlocked Frame, adopt into that Frame
            const targetFrame = [...current.elements].reverse().find((el) => {
              if (el.type !== 'frame' || el.hidden || el.locked) return false;
              const b = getBounds(el);
              return w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
            });
            if (targetFrame) element.parentFrameId = targetFrame.id;
            const next = [...current.elements, element];
            if (targetFrame?.autoLayout?.enabled) {
              const draft = cloneLayoutDraft(next, new Set([element.id]));
              applyAutoLayout(draft);
              current.setElements(draft, true);
            } else {
              current.setElements(next, true);
            }
            current.setSelectedIds([element.id]);
            current.setTool('select');
          } catch {
            // Ignore failed dynamic import
          }
        }}
        onDoubleClick={(e) => {
          const w = screenToWorld(e.clientX, e.clientY, camRef.current);
          const hit = topmostElementAt(elsRef.current, w, camRef.current.zoom, true);
          if (hit && hit.type === 'image' && !hit.locked) {
            useBoardStore.getState().setSelectedIds([hit.id]);
            useBoardStore.getState().setCroppingElementId(hit.id);
            return;
          }
          if (hit && hit.type === 'embed' && hit.linkUrl && !e.altKey) {
            window.open(hit.linkUrl, '_blank', 'noopener,noreferrer');
            return;
          }
          if (!hit || !isEditableText(hit)) return;
          if (hit.type === 'table') {
            const b = getBounds(hit);
            const rows = hit.tableData?.rows?.length ? hit.tableData.rows : createDefaultTableData('basic').rows;
            const rowCount = Math.max(1, rows.length);
            const colCount = Math.max(1, rows[0]?.length || 1);
            const col = Math.max(0, Math.min(colCount - 1, Math.floor(((w.x - b.x) / Math.max(1, b.w)) * colCount)));
            const row = Math.max(0, Math.min(rowCount - 1, Math.floor(((w.y - b.y) / Math.max(1, b.h)) * rowCount)));
            startEdit(hit, false, canvasRef.current, { row, col });
            return;
          }
          const slot = hitTestTextSlot(hit, w.x, w.y);
          if (slot) {
            startEdit(hit, false, canvasRef.current, undefined, slot);
            return;
          }
          startEdit(hit);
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

      <canvas ref={inkCanvasRef} data-live-ink="" aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full" />

      <p id="canvas-keyboard" className="sr-only">
        Enter opens Layers. Arrow keys pan the canvas or move selected elements. Shift and an arrow moves farther.
        Plus and minus change canvas zoom. Zero fits the page. F2 edits selected text.
      </p>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {selectedCount === 1 && selectedEl ? `Selected ${elementLabel(selectedEl)}` : `${selectedCount} elements selected`}
      </p>
      {editingId && editorAnchor && (() => {
        const effectiveDark = pageBackground ? isDarkColor(pageBackground) : isDark;
        if (editingElement && !editingSlot && !editingTableCell && isDirectRichEditableElement(editingElement)) {
          const pal = resolveWireframePalette(editingElement, effectiveDark, wireframeTheme);
          return (
            <InlineRichTextEditor
              element={editingElement}
              initialValue={editText}
              camera={camRef.current}
              viewportW={window.innerWidth}
              viewportH={window.innerHeight}
              defaultFont={activeFontFamily}
              isDark={effectiveDark}
              accentColor={pal.accent}
              onChange={handleInlineRichChange}
              onCommit={(md) => finishEdit(true, true, undefined, md)}
            />
          );
        }
        if (editingSlot && editingElement) {
          const zoom = camRef.current.zoom;
          const slotW = Math.max(64, Math.min(window.innerWidth - 16, Math.round(editingSlot.w * zoom)));
          const slotH = Math.max(editingSlot.multiline ? 44 : 26, Math.min(window.innerHeight - 16, Math.round(editingSlot.h * zoom)));
          const fontSizePx = Math.max(10, Math.min(36, Math.round((editingSlot.fontSize || 12) * zoom)));
          let bg = effectiveDark ? '#232329' : '#ffffff';
          let fg = effectiveDark ? '#f8fafc' : '#0f172a';
          if (editingElement.type.startsWith('wf-')) {
            const pal = resolveWireframePalette(editingElement, effectiveDark, wireframeTheme);
            if (editingSlot.tone === 'accent') {
              bg = pal.accent;
              fg = pal.onAccent;
            } else if (editingSlot.tone === 'dark') {
              bg = effectiveDark ? '#18181d' : '#0f172a';
              fg = '#f8fafc';
            } else if (editingElement.fill && editingElement.fill !== 'transparent') {
              bg = editingElement.fill;
              fg = editingElement.textColor && editingElement.textColor !== 'transparent'
                ? editingElement.textColor
                : getContrastTextColor(bg, '#f8fafc', '#0f172a');
            } else {
              bg = pal.surface;
              fg = pal.fg;
            }
          } else if (editingSlot.tone === 'dark') {
            bg = '#0f172a';
            fg = '#f8fafc';
          }
          const sharedStyle: React.CSSProperties = {
            left: Math.max(8, Math.min(editorAnchor.x, window.innerWidth - slotW - 8)),
            top: Math.max(8, Math.min(editorAnchor.y, window.innerHeight - slotH - 8)),
            width: slotW,
            height: slotH,
            fontFamily: editingElement.fontFamily || activeFontFamily,
            fontSize: `${fontSizePx}px`,
            fontWeight: editingSlot.fontWeight || 500,
            textAlign: editingSlot.align || 'left',
            backgroundColor: bg,
            color: fg,
          };
          const handleSlotKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              e.stopPropagation();
              finishEdit(true, false, e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              finishEdit(false, true);
            } else if (e.key === 'Enter' && (!editingSlot.multiline || e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              e.stopPropagation();
              finishEdit(true, true);
            }
          };
          return editingSlot.multiline ? (
            <textarea
              autoFocus
              aria-label={editingSlot.label}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={() => finishEdit(true)}
              onKeyDown={handleSlotKeyDown}
              style={sharedStyle}
              className="fixed z-50 resize-none rounded-md border-2 border-[#6965db] px-1.5 py-0.5 leading-snug shadow-lg outline-none"
            />
          ) : (
            <input
              type="text"
              autoFocus
              aria-label={editingSlot.label}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={() => finishEdit(true)}
              onKeyDown={handleSlotKeyDown}
              style={sharedStyle}
              className="fixed z-50 rounded-md border-2 border-[#6965db] px-1.5 py-0.5 leading-snug shadow-lg outline-none"
            />
          );
        }
        const isSticky = editingElement?.type === 'sticky';
        const isTableCell = editingElement?.type === 'table' && Boolean(editingTableCell);
        const isCodeBlock = editingElement?.type === 'code-block';
        const isSwimlane = editingElement?.type === 'swimlane';
        const isLinkCard = editingElement?.type === 'link-card';
        const isConnector = editingElement?.type === 'arrow' || editingElement?.type === 'line';
        const isPin = editingElement?.type === 'pin';
        const zoom = camRef.current.zoom;
        const tableRows = isTableCell
          ? (editingElement?.tableData?.rows?.length ? editingElement.tableData.rows : createDefaultTableData('basic').rows)
          : null;
        const tableCellW = isTableCell && tableRows ? Math.max(96, Math.round(((editingElement?.w || 360) / Math.max(1, tableRows[0]?.length || 1)) * zoom)) : 0;
        const tableCellH = isTableCell && tableRows ? Math.max(36, Math.round(((editingElement?.h || 180) / Math.max(1, tableRows.length)) * zoom)) : 0;
        const wPx = isTableCell
          ? Math.min(window.innerWidth - 16, tableCellW)
          : isSticky
            ? Math.max(140, Math.min(window.innerWidth - 16, Math.round((editingElement?.w || 170) * zoom)))
            : isCodeBlock
              ? Math.max(280, Math.min(window.innerWidth - 16, Math.round((editingElement?.w || 320) * zoom)))
              : isConnector
                ? 220
                : editorWidth;
        const hPx = isTableCell
          ? Math.min(window.innerHeight - 16, tableCellH)
          : isSticky
            ? Math.max(120, Math.min(window.innerHeight - 16, Math.round((editingElement?.h || 150) * zoom)))
            : isCodeBlock
              ? Math.max(140, Math.min(window.innerHeight - 16, Math.round((editingElement?.h || 180) * zoom)))
              : undefined;
        const isMinimalSticky = isSticky && (editingElement?.stickyVariant === 'minimal' || editingElement?.stickyVariant === 'outline');
        const stickyBg = isSticky
          ? (isMinimalSticky
              ? (effectiveDark ? '#232329' : '#ffffff')
              : (editingElement?.fill && editingElement.fill !== 'transparent' ? editingElement.fill : '#fef08a'))
          : isCodeBlock
            ? (editingElement?.fill && editingElement.fill !== 'transparent' ? editingElement.fill : '#0f172a')
            : undefined;
        const stickyText = isSticky && stickyBg
          ? (editingElement?.textColor && editingElement.textColor !== 'transparent'
              ? editingElement.textColor
              : getContrastTextColor(stickyBg, '#f8fafc', '#1e293b'))
          : isCodeBlock && stickyBg
            ? (editingElement?.textColor && editingElement.textColor !== 'transparent'
                ? editingElement.textColor
                : getContrastTextColor(stickyBg, '#e2e8f0', '#0f172a'))
            : undefined;
        return (
          <textarea
            aria-label={isTableCell ? `Table cell row ${(editingTableCell?.row ?? 0) + 1} column ${(editingTableCell?.col ?? 0) + 1}` : 'Element text'}
            placeholder={
              isTableCell
                ? 'Cell text... (Tab for next)'
                : isSwimlane
                  ? 'One lane label per line (e.g. User\nSystem\nAdmin)...'
                  : isLinkCard
                    ? 'Card title\nShort summary...'
                    : isCodeBlock
                      ? 'Paste JSON, API payload, or validation snippet...'
                      : isConnector
                        ? 'Flow label (e.g. On tap, Valid)...'
                        : isPin
                          ? 'Spec note (optional)...'
                          : (LABELED_SHAPE_TYPES as readonly string[]).includes(editingElement?.type || '')
                            ? 'Shape label...'
                            : undefined
            }
            autoFocus
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onBlur={() => finishEdit(true)}
            onKeyDown={(e) => {
              if (isTableCell && e.key === 'Tab') {
                e.preventDefault();
                e.stopPropagation();
                finishEdit(true, false, e.shiftKey ? -1 : 1);
                return;
              }
              if (isTableCell && e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                finishEdit(true, true);
                return;
              }
              if (!isTableCell && !isCodeBlock && !isConnector && handleRichTextKeyDown(e, editText, setEditText)) {
                return;
              }
              if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
                e.preventDefault();
                e.stopPropagation();
                finishEdit(e.key !== 'Escape', true);
              }
            }}
            style={{
              fontFamily: isCodeBlock ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' : (editingElement?.fontFamily || activeFontFamily),
              fontSize: isTableCell
                ? `${Math.max(11, Math.round(13 * zoom))}px`
                : isCodeBlock
                  ? '12px'
                  : isSticky
                    ? `${Math.max(12, Math.round((editingElement?.fontSize || 14) * zoom))}px`
                    : isConnector || isPin
                      ? '14px'
                      : undefined,
              fontWeight: editingElement?.fontWeight ? resolveFontWeightNum(editingElement.fontWeight, 500) : undefined,
              textTransform: editingElement?.textTransform && editingElement.textTransform !== 'none' ? editingElement.textTransform : undefined,
              letterSpacing: editingElement?.letterSpacing ? `${editingElement.letterSpacing}em` : undefined,
              fontStyle: editingElement?.fontStyle === 'italic' ? 'italic' : undefined,
              textDecoration: editingElement?.textDecoration && editingElement.textDecoration !== 'none' ? editingElement.textDecoration : undefined,
              lineHeight: editingElement?.lineHeight ? String(editingElement.lineHeight) : undefined,
              textAlign: isConnector ? 'center' : (editingElement?.textAlign || ((LABELED_SHAPE_TYPES as readonly string[]).includes(editingElement?.type || '') ? 'center' : undefined)),
              width: wPx,
              height: hPx,
              backgroundColor: stickyBg,
              color: stickyText,
              left: Math.max(8, Math.min(editorAnchor.x, window.innerWidth - wPx - 8)),
              top: Math.max(8, Math.min(editorAnchor.y, window.innerHeight - (hPx ?? 132) - 8)),
            }}
            className={`fixed z-50 resize-none border-2 border-[#6965db] shadow-2xl outline-none ${
              isTableCell
                ? `rounded-md px-2 py-1.5 leading-snug ${isDark ? 'bg-[#232329] text-slate-100' : 'bg-white text-slate-900'}`
                : isSticky || isCodeBlock
                  ? 'rounded-xl p-3 leading-snug font-medium'
                  : `rounded-xl p-3 text-lg ${isDark ? 'bg-[#232329] text-slate-100' : 'bg-white text-slate-900'}`
            }`}
            rows={isSticky || isTableCell || isCodeBlock ? undefined : isConnector ? 1 : isPin ? 2 : 4}
          />
        );
      })()}

      {contextMenu && (
        <div
          role="menu"
          aria-label="Canvas actions"
          style={{ left: Math.max(8, contextMenu.x), top: Math.max(8, contextMenu.y) }}
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => { if (e.key === 'Escape') setContextMenu(null); }}
          className={`fixed z-50 flex w-48 select-none flex-col gap-0.5 rounded-xl border p-1.5 text-xs shadow-2xl ${
            isDark ? 'border-[#34343f] bg-[#232329] text-[#e3e3ea]' : 'border-[#e6e6ef] bg-white text-[#1b1b1f]'
          }`}
        >
          {selectedCount > 0 ? (() => {
            const st = useBoardStore.getState();
            const selSet = new Set(st.selectedIds);
            const selList = st.elements.filter((el) => selSet.has(el.id));
            const allLocked = selList.length > 0 && selList.every((el) => el.locked);
            const itemCls = `flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium ${
              isDark ? 'hover:bg-[#2e2d39]' : 'hover:bg-[#f1f0ff]'
            }`;
            return (
              <>
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  st.copySelected();
                  setContextMenu(null);
                }}>
                  <span>Copy</span>
                  <span className="opacity-50">Ctrl+C</span>
                </button>
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  st.cutSelected();
                  setContextMenu(null);
                }}>
                  <span>Cut</span>
                  <span className="opacity-50">Ctrl+X</span>
                </button>
                {st.clipboard.length > 0 && (
                  <button type="button" role="menuitem" className={itemCls} onClick={() => {
                    const center = screenToWorld(contextMenu.x, contextMenu.y, camRef.current);
                    st.pasteClipboard(center);
                    setContextMenu(null);
                  }}>
                    <span>Paste</span>
                    <span className="opacity-50">Ctrl+V</span>
                  </button>
                )}
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  const res = duplicateIntoBoard(st.elements, selList, 24);
                  st.setElements(res.elements, true);
                  st.setSelectedIds(res.topIds);
                  setContextMenu(null);
                }}>
                  <span>Duplicate</span>
                  <span className="opacity-50">Ctrl+D</span>
                </button>
                {selList.length === 1 && selList[0].type === 'image' && !selList[0].locked && (() => {
                  const img = selList[0];
                  return (
                    <>
                      <div className={`my-0.5 h-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
                      <button type="button" role="menuitem" className={itemCls} onClick={() => {
                        setContextMenu(null);
                        onReplaceImage?.(img.id);
                      }}>
                        <span>Replace Image...</span>
                      </button>
                      <button type="button" role="menuitem" className={itemCls} onClick={() => {
                        st.setCroppingElementId(img.id);
                        setContextMenu(null);
                      }}>
                        <span>Crop Image</span>
                      </button>
                      {img.imageNaturalWidth && img.imageNaturalHeight && (
                        <button type="button" role="menuitem" className={itemCls} onClick={() => {
                          const ratio = img.imageNaturalWidth! / Math.max(1, img.imageNaturalHeight!);
                          const nh = Math.max(24, Math.round(img.w / ratio));
                          st.setElements(st.elements.map((el) => (el.id === img.id ? { ...el, h: nh, imageCrop: undefined } : el)), true);
                          setContextMenu(null);
                        }}>
                          <span>Reset Aspect Ratio</span>
                        </button>
                      )}
                      <button type="button" role="menuitem" className={itemCls} onClick={() => {
                        const nextFilter = img.imageFilter === 'grayscale' ? 'none' : 'grayscale';
                        st.setElements(st.elements.map((el) => (el.id === img.id ? { ...el, imageFilter: nextFilter } : el)), true);
                        setContextMenu(null);
                      }}>
                        <span>{img.imageFilter === 'grayscale' ? 'Restore Color' : 'Lo-Fi Grayscale'}</span>
                      </button>
                      {img.imageSrc && (
                        <>
                          <button type="button" role="menuitem" className={itemCls} onClick={async () => {
                            setContextMenu(null);
                            const ok = await copyImageToClipboard(img.imageSrc!);
                            onMediaToast?.(ok ? 'Image copied to clipboard' : 'Could not copy image');
                          }}>
                            <span>Copy Image</span>
                          </button>
                          <button type="button" role="menuitem" className={itemCls} onClick={() => {
                            downloadImageSrc(img.imageSrc!, img.text || 'image');
                            setContextMenu(null);
                          }}>
                            <span>Download Image</span>
                          </button>
                        </>
                      )}
                    </>
                  );
                })()}
                {selList.length === 1 && selList[0].type === 'embed' && selList[0].linkUrl && (
                  <>
                    <div className={`my-0.5 h-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
                    <button type="button" role="menuitem" className={itemCls} onClick={() => {
                      window.open(selList[0].linkUrl, '_blank', 'noopener,noreferrer');
                      setContextMenu(null);
                    }}>
                      <span>Open Embed Link</span>
                    </button>
                  </>
                )}
                <div className={`my-0.5 h-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  const res = wrapSelectionInFrame(st.elements, selSet);
                  if (res) {
                    st.setElements(res.elements, true);
                    st.setSelectedIds([res.frame.id]);
                  }
                  setContextMenu(null);
                }}>
                  <span>Wrap in Frame</span>
                </button>
                {selList.length === 1 && selList[0].type === 'frame' && (
                  <>
                    <button type="button" role="menuitem" className={itemCls} onClick={() => {
                      const draft = cloneLayoutDraft(st.elements, selSet);
                      if (fitFrameToChildren(draft, selList[0].id)) {
                        st.setElements(draft, true);
                      }
                      setContextMenu(null);
                    }}>
                      <span>Resize Frame to Fit</span>
                    </button>
                    <button type="button" role="menuitem" className={itemCls} onClick={() => {
                      const res = unwrapFrame(st.elements, selList[0].id);
                      if (res) {
                        st.setElements(res.elements, true);
                        st.setSelectedIds(res.childIds);
                      }
                      setContextMenu(null);
                    }}>
                      <span>Unwrap Frame (Keep Items)</span>
                    </button>
                    <button type="button" role="menuitem" className={itemCls} onClick={async () => {
                      const frame = selList[0];
                      const desc = getDescendantIds(st.elements, frame.id);
                      const subset = st.elements.filter((el) => el.id === frame.id || desc.has(el.id));
                      setContextMenu(null);
                      const { exportElementsToPng } = await import('../utils/exportPng');
                      const surface = resolveRenderSurface(st.renderMode, st.pageBackground, st.theme);
                      const blob = await exportElementsToPng(subset, { theme: surface.effectiveTheme, background: surface.background, font: activeFontFamily, sketchMode: st.sketchMode, renderMode: st.renderMode, wireframeTheme: st.wireframeTheme });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${(frame.text || 'frame').replace(/[^a-z0-9-_]+/gi, '_')}.png`;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}>
                      <span>Export Frame as PNG</span>
                    </button>
                    <button type="button" role="menuitem" className={itemCls} onClick={async () => {
                      const frame = selList[0];
                      const desc = getDescendantIds(st.elements, frame.id);
                      const subset = st.elements.filter((el) => el.id === frame.id || desc.has(el.id));
                      setContextMenu(null);
                      const { exportElementsToSvg } = await import('../utils/exportSvg');
                      const surface = resolveRenderSurface(st.renderMode, st.pageBackground, st.theme);
                      const svg = exportElementsToSvg(subset, { theme: surface.effectiveTheme, background: surface.background, font: activeFontFamily, sketchMode: st.sketchMode, renderMode: st.renderMode, wireframeTheme: st.wireframeTheme });
                      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${(frame.text || 'frame').replace(/[^a-z0-9-_]+/gi, '_')}.svg`;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}>
                      <span>Export Frame as SVG</span>
                    </button>
                  </>
                )}
                <div className={`my-0.5 h-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  st.setElements(stepElementOrder(st.elements, selSet, 'forward'), true);
                  setContextMenu(null);
                }}>
                  <span>Bring Forward</span>
                </button>
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  st.setElements(stepElementOrder(st.elements, selSet, 'backward'), true);
                  setContextMenu(null);
                }}>
                  <span>Send Backward</span>
                </button>
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  const next = [...st.elements.filter((el) => !selSet.has(el.id)), ...selList];
                  enforceFrameZOrder(next);
                  st.setElements(next, true);
                  setContextMenu(null);
                }}>
                  <span>Bring to Front</span>
                </button>
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  const next = [...selList, ...st.elements.filter((el) => !selSet.has(el.id))];
                  enforceFrameZOrder(next);
                  st.setElements(next, true);
                  setContextMenu(null);
                }}>
                  <span>Send to Back</span>
                </button>
                <div className={`my-0.5 h-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
                <button type="button" role="menuitem" className={itemCls} onClick={() => {
                  const cascade = new Set<string>(selSet);
                  for (const el of selList) {
                    if (el.type === 'frame') {
                      for (const d of getDescendantIds(st.elements, el.id)) cascade.add(d);
                    }
                  }
                  st.setElements(st.elements.map((el) => (cascade.has(el.id) ? { ...el, locked: !allLocked } : el)), true);
                  setContextMenu(null);
                }}>
                  <span>{allLocked ? 'Unlock' : 'Lock'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={allLocked}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium text-rose-500 hover:bg-rose-500/10 disabled:opacity-40"
                  onClick={() => {
                    removeElements(selSet);
                    setContextMenu(null);
                  }}
                >
                  <span>Delete</span>
                </button>
              </>
            );
          })() : (
            <>
              {useBoardStore.getState().clipboard.length > 0 && (
                <button type="button" role="menuitem" className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium ${isDark ? 'hover:bg-[#2e2d39]' : 'hover:bg-[#f1f0ff]'}`} onClick={() => {
                  const center = screenToWorld(contextMenu.x, contextMenu.y, camRef.current);
                  useBoardStore.getState().pasteClipboard(center);
                  setContextMenu(null);
                }}>
                  <span>Paste Here</span>
                  <span className="opacity-50">Ctrl+V</span>
                </button>
              )}
              <button type="button" role="menuitem" className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium ${isDark ? 'hover:bg-[#2e2d39]' : 'hover:bg-[#f1f0ff]'}`} onClick={() => {
                const st = useBoardStore.getState();
                st.setSelectedIds(st.elements.filter((el) => !el.hidden && !el.locked).map((el) => el.id));
                setContextMenu(null);
              }}>
                <span>Select All</span>
                <span className="opacity-50">Ctrl+A</span>
              </button>
              <button type="button" role="menuitem" className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium ${isDark ? 'hover:bg-[#2e2d39]' : 'hover:bg-[#f1f0ff]'}`} onClick={() => {
                fitContent();
                setContextMenu(null);
              }}>
                <span>Fit to Content</span>
                <span className="opacity-50">0</span>
              </button>
            </>
          )}
        </div>
      )}

      {croppingElementId && selectedEl && selectedEl.id === croppingElementId && selectedEl.type === 'image' && !selectedEl.locked && (
        <ImageCropOverlay
          element={selectedEl}
          isDark={isDark}
          onDone={() => setCroppingElementId(null)}
        />
      )}
    </>
  );
});
