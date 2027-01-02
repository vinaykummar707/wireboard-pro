import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  IconBorderAll,
  IconCheck,
  IconClipboard,
  IconCommand,
  IconDots,
  IconDownload,
  IconChevronDown,
  IconChevronUp,
  IconFileCode,
  IconFileText,
  IconFocus2,
  IconKeyboard,
  IconGridDots,
  IconMap2,
  IconMagnet,
  IconMinimize,
  IconMoon,
  IconPalette,
  IconPaletteOff,
  IconPlus,
  IconRotateClockwise,
  IconSearch,
  IconSquareDashed,
  IconStack2,
  IconSun,
  IconTrash,
  IconUpload,
  IconWriting,
  IconX,
  IconZoomIn,
  IconZoomOut,
} from '@tabler/icons-react';
import { useShallow } from 'zustand/react/shallow';
import { BoardActionDialog, type BoardAction } from './components/BoardActionDialog';
import { DrawingDock } from './components/DrawingDock';
import { PwaManager } from './components/PwaManager';
import { usePwa, usePwaLaunchQueue } from './pwa/usePwa';
import { ElementInspector } from './components/ElementInspector';
import { LayersPanel } from './components/LayersPanel';
import { PageMenu } from './components/PageMenu';
import { CanvasStage, type CanvasStageHandle } from './components/CanvasStage';
import type { BoardMinimapHandle } from './components/BoardMinimap';
import { CanvasZoomReadout, HistoryControls } from './components/BoardControls';
import { flushBoardSave, getBoardDocument, useBoardStore } from './store/useBoardStore';
import { readBoardBackup, writeBoardBackup, type PersistedBoard } from './store/boardStorage';
import { WIREFRAME_NAMES } from './data/wireframeNames';
import { ICON_BY_ID, WIREFRAME_ICONS } from './data/icons';
import { createDefaultTableData, NOTE_PRESET_BY_ID, NOTE_PRESETS, STAMP_PRESET_BY_ID, STAMP_PRESETS, tableDataToText } from './data/notes';
import { applyThemeToDocument, SOFT_AUTUMN_COLORS } from './theme/tokens';
import { WIREFRAME_THEME_OPTIONS } from './theme/wireframeTheme';
import { RENDER_MODE_BY_ID, RENDER_MODE_OPTIONS, resolveRenderSurface } from './utils/renderModeContext';
import { buildCanvasBlockAt, CANVAS_BLOCK_BY_ID } from './data/canvasBlocks';
import { buildTemplate, makeEl, STARTER_FLOWS, type StarterFlow } from './data/templates';
import { applyAutoLayout, enforceFrameZOrder, getDescendantIds, isEffectivelyHidden, isEffectivelyLocked } from './utils/autoLayout';
import { getBounds, screenToWorld, snapVal, topmostElementAt } from './utils/geometry';
import { deleteElements, duplicateIntoBoard } from './utils/boardElements';
import { computeInitialImageSize, createGenericEmbedMeta, isImageUrl, loadImageFromUrl, parseEmbedUrl, processImageFile } from './utils/imageProcessing';
import { AriaButton, AriaModal, AriaPopover, AriaSearch, AriaToggle, AriaToolbar } from './components/EditorUI';
import {
  HAND_FONTS,
  type BoardPage,
  type CanvasElement,
  type Camera,
  type Point,
  type GridMode,
  type StampKind,
  type StickyVariant,
  type ToolType,
} from './types/canvas';

const BoardMinimap = lazy(() => import('./components/BoardMinimap'));

const PRIMITIVE_LABELS: Record<string, string> = {
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  diamond: 'Diamond',
  triangle: 'Triangle',
  callout: 'Callout',
  line: 'Line',
  arrow: 'Arrow',
  pen: 'Pen',
  'pen-arrow': 'Pen Arrow',
  highlighter: 'Highlighter',
  text: 'Text',
  sticky: 'Sticky Note',
  'note-checklist': 'Checklist Note',
  'note-card': 'Index Card',
  'note-todo': 'Task Card',
  'note-feedback': 'Review Comment',
  'note-decision': 'Decision Callout',
  'note-quote': 'User Quote',
  'link-card': 'Link / Spec Card',
  'code-block': 'Code / JSON Block',
  stamp: 'Stamp',
  swimlane: 'Swimlane Backdrop',
  table: 'Table / Matrix',
  pin: 'Annotation Pin',
  frame: 'Frame',
  image: 'Image',
  embed: 'Video / Embed Card',
};

function layerName(el: CanvasElement) {
  const baseName = WIREFRAME_NAMES[el.type] ?? PRIMITIVE_LABELS[el.type] ?? el.type.replace(/-/g, ' ');
  const name = el.type === 'pin' ? `Pin #${el.pinNumber ?? 1}` : baseName;
  const title = el.text?.split('\n').find((line) => line.trim())?.trim();
  return title ? `${title} (${name})` : name;
}

function findOpenPlacement(
  elements: CanvasElement[],
  baseX: number,
  baseY: number,
  w = 160,
  h = 100,
  gap = 36,
) {
  const startX = Math.round(baseX);
  let x = startX;
  let y = Math.round(baseY);
  const boxes = elements.filter((el) => !el.hidden).map((el) => getBounds(el));
  if (boxes.length === 0) return { x, y };

  const rowRightLimit = startX + Math.max(1280, Math.round(w * 2.5));
  let rowMaxBottom = y + h;

  for (let attempt = 0; attempt < 60; attempt++) {
    const overlapping = boxes.filter(
      (b) =>
        x < b.x + b.w + gap &&
        x + w + gap > b.x &&
        y < b.y + b.h + gap &&
        y + h + gap > b.y,
    );
    if (overlapping.length === 0) {
      return { x: Math.round(x), y: Math.round(y) };
    }
    for (const b of overlapping) {
      if (b.y + b.h > rowMaxBottom) rowMaxBottom = b.y + b.h;
    }
    const nextX = Math.max(...overlapping.map((b) => b.x + b.w)) + gap;
    if (nextX + w <= rowRightLimit) {
      x = nextX;
    } else {
      x = startX;
      y = Math.max(y + h + gap, rowMaxBottom + gap);
      rowMaxBottom = y + h;
    }
  }
  return { x: Math.round(x), y: Math.round(y) };
}

export default function App() {
  const store = useBoardStore(useShallow((state) => ({
    theme: state.theme,
    wireframeTheme: state.wireframeTheme,
    gridMode: state.gridMode,
    pageBackground: state.pageBackground,
    sketchMode: state.sketchMode,
    renderMode: state.renderMode,
    zenMode: state.zenMode,
    snapToGrid: state.snapToGrid,
    saveError: state.saveError,
    showMinimap: state.showMinimap,
    penOnlyDrawing: state.penOnlyDrawing,
    togglePenOnlyDrawing: state.togglePenOnlyDrawing,
    toggleMinimap: state.toggleMinimap,
    loadWarning: state.loadWarning,
    addPage: state.addPage,
    cycleGrid: state.cycleGrid,
    setGridMode: state.setGridMode,
    setPageBackground: state.setPageBackground,
    setTheme: state.setTheme,
    setWireframeTheme: state.setWireframeTheme,
    setRenderMode: state.setRenderMode,
    toggleZenMode: state.toggleZenMode,
    setZenMode: state.setZenMode,
    setTool: state.setTool,
    toggleSketchMode: state.toggleSketchMode,
    toggleSnap: state.toggleSnap,
  })));
  const { theme, gridMode, renderMode, zenMode } = store;
  const activePageName = useBoardStore((state) => state.pages.find((page) => page.id === state.activePageId)?.name ?? 'Current page');
  const stageRef = useRef<CanvasStageHandle | null>(null);
  const minimapRef = useRef<BoardMinimapHandle | null>(null);
  const updateMinimapViewport = useCallback((camera: Camera) => minimapRef.current?.updateViewport(camera), []);
  const centerOnMinimap = useCallback((point: Point) => stageRef.current?.centerOn(point), []);
  const zoomLabelRef = useRef<HTMLSpanElement | null>(null);
  const editorHeaderRef = useRef<HTMLElement | null>(null);
  const editorDockRef = useRef<HTMLDivElement | null>(null);
  const getFitInsets = useCallback(() => {
    if (useBoardStore.getState().zenMode) return { top: 24, bottom: 24 };
    const header = editorHeaderRef.current?.getBoundingClientRect();
    const dock = editorDockRef.current?.getBoundingClientRect();
    return {
      top: header ? header.bottom + 12 : 74,
      bottom: dock ? window.innerHeight - dock.top + 12 : 86,
    };
  }, []);

  const [boardAction, setBoardAction] = useState<BoardAction | null>(null);
  const boardActionOriginRef = useRef<HTMLElement | null>(null);
  const pageMenuRef = useRef<HTMLButtonElement | null>(null);
  const clearBtnRef = useRef<HTMLButtonElement | null>(null);
  const libraryRef = useRef<HTMLButtonElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<PersistedBoard | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const chooseBackupBtnRef = useRef<HTMLButtonElement | null>(null);
  const backupReadRef = useRef(0);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);
  const dragDepthRef = useRef(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const copiedSinceFocusRef = useRef(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [layersFocus, setLayersFocus] = useState<{ id: string | null }>({ id: null });
  const layersToggleRef = useRef<HTMLButtonElement | null>(null);
  const layersReturnRef = useRef<HTMLElement | null>(null);
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const commandResultsRef = useRef<HTMLDivElement | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findIdx, setFindIdx] = useState(0);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const selectedCount = useBoardStore((state) => state.selectedIds.length);
  const pageCount = useBoardStore((state) => state.pages.length);
  const [bgHexDraft, setBgHexDraft] = useState('');
  const [iosInstallOpen, setIosInstallOpen] = useState(false);
  const pwa = usePwa();

  const fitContent = useCallback(() => stageRef.current?.fitContent(), []);
  const updateZoomPreview = useCallback((zoom: number) => {
    if (zoomLabelRef.current) zoomLabelRef.current.textContent = Math.round(zoom * 100) + '%';
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2000);
  }, []);

  const requestDelete = useCallback((page: BoardPage) => {
    boardActionOriginRef.current = pageMenuRef.current;
    setBoardAction({ kind: 'delete', pageId: page.id, pageName: page.name });
  }, []);

  const requestPageAction = (
    action: { kind: 'template'; flow: StarterFlow } | { kind: 'clear' },
    origin: HTMLElement | null,
  ) => {
    const current = useBoardStore.getState();
    const page = current.pages.find((item) => item.id === current.activePageId);
    if (!page) return;
    boardActionOriginRef.current = origin;
    setBoardAction({ ...action, pageId: page.id, pageName: page.name });
  };

  const closeBoardAction = () => {
    setBoardAction(null);
    const origin = boardActionOriginRef.current;
    boardActionOriginRef.current = null;
    if (origin?.isConnected) requestAnimationFrame(() => origin.focus());
  };

  const acceptBoardAction = () => {
    if (!boardAction) return;
    const current = useBoardStore.getState();
    const { kind, pageId, pageName } = boardAction;
    if (!current.pages.some((page) => page.id === pageId && page.name === pageName) ||
      ((kind === 'replace' || kind === 'clear') && current.activePageId !== pageId)) {
      closeBoardAction();
      notify('The page changed. Open the action again.');
      return;
    }
    stageRef.current?.cancelTransient();
    if (kind === 'template') {
      current.addPage(boardAction.flow.title, buildTemplate(boardAction.flow.id));
      fitContent();
      notify(`Created ${boardAction.flow.title}`);
    } else if (kind === 'replace') {
      current.loadTemplate(boardAction.flow.id);
      fitContent();
      notify(`Replaced ${pageName}`);
    } else if (kind === 'clear') {
      current.clearBoard();
      notify(`Cleared ${pageName}`);
    } else if (current.pages.length > 1) {
      current.deletePage(pageId);
      notify(`Deleted ${pageName}`);
    }
    closeBoardAction();
  };

  const removeElements = useCallback((ids: Set<string>) => {
    const current = useBoardStore.getState();
    const remaining = deleteElements(current.elements, ids);
    if (remaining === current.elements) return 0;
    const remainingIds = new Set(remaining.map((el) => el.id));
    current.setElements(remaining, true);
    current.setSelectedIds(current.selectedIds.filter((id) => remainingIds.has(id)));
    return current.elements.length - remaining.length;
  }, []);

  const insertImageFiles = useCallback(async (files: File[], dropScreenPt?: Point) => {
    const candidates = files.filter((f) => f && (f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif|bmp|heic|heif)$/i.test(f.name || '')));
    if (candidates.length === 0) return;
    const pageId = useBoardStore.getState().activePageId;
    const processed = [];
    let firstError: string | null = null;
    for (const file of candidates) {
      try {
        processed.push(await processImageFile(file));
      } catch (err) {
        if (!firstError) firstError = err instanceof Error ? err.message : 'Could not import image.';
      }
    }
    if (useBoardStore.getState().activePageId !== pageId) return;
    if (processed.length === 0) {
      if (firstError) notify(firstError);
      return;
    }

    const st = useBoardStore.getState();
    const dropWorld = dropScreenPt
      ? (stageRef.current?.screenToWorld(dropScreenPt.x, dropScreenPt.y) ?? screenToWorld(dropScreenPt.x, dropScreenPt.y, st.camera))
      : null;

    // Drop single image directly onto a placeholder or avatar to fill it in-place
    if (processed.length === 1 && dropWorld) {
      const hit = topmostElementAt(st.elements, dropWorld, st.camera.zoom);
      if (hit && !hit.locked && (hit.type === 'wf-image' || hit.type === 'placeholder' || hit.type === 'wf-avatar')) {
        const img = processed[0];
        const nextEls = st.elements.map((el) =>
          el.id === hit.id
            ? {
                ...el,
                type: 'image',
                imageSrc: img.dataUrl,
                imageAssetId: img.assetId,
                imageNaturalWidth: img.naturalWidth,
                imageNaturalHeight: img.naturalHeight,
                imageFit: 'cover' as const,
                imageMask: hit.type === 'wf-avatar' ? ('circle' as const) : el.imageMask,
                imageCrop: undefined,
                text: img.name || el.text,
              }
            : el,
        );
        st.setElements(nextEls, true);
        st.setSelectedIds([hit.id]);
        st.setTool('select');
        notify('Filled placeholder with image');
        return;
      }
    }

    const baseCenter = dropWorld ?? (stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, st.camera));
    const next = [...st.elements];
    const byId = new Map(next.map((e) => [e.id, e]));
    const insertedIds: string[] = [];
    let anyCompressed = false;
    let anyParented = false;
    const cols = Math.min(3, Math.ceil(Math.sqrt(processed.length)));
    const cellW = 456;
    const cellH = 340;

    processed.forEach((img, idx) => {
      if (img.compressed) anyCompressed = true;
      const sized = computeInitialImageSize(img.naturalWidth, img.naturalHeight);
      let x: number;
      let y: number;
      if (processed.length === 1) {
        const rawX = baseCenter.x - sized.w / 2;
        const rawY = baseCenter.y - sized.h / 2;
        const pos = dropWorld ? { x: Math.round(rawX), y: Math.round(rawY) } : findOpenPlacement(next, rawX, rawY);
        x = snapVal(pos.x, st.snapToGrid);
        y = snapVal(pos.y, st.snapToGrid);
      } else {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const gridOriginX = baseCenter.x - ((Math.min(cols, processed.length) - 1) * cellW) / 2;
        x = snapVal(Math.round(gridOriginX + col * cellW - sized.w / 2), st.snapToGrid);
        y = snapVal(Math.round(baseCenter.y + row * cellH - sized.h / 2), st.snapToGrid);
      }
      const el = makeEl('image', {
        x,
        y,
        w: sized.w,
        h: sized.h,
        stroke: 'transparent',
        fill: 'transparent',
        radius: 8,
        imageSrc: img.dataUrl,
        imageAssetId: img.assetId,
        imageNaturalWidth: img.naturalWidth,
        imageNaturalHeight: img.naturalHeight,
        imageFit: 'cover',
        text: img.name || 'Image',
      });
      const cx = x + sized.w / 2;
      const cy = y + sized.h / 2;
      const targetFrame = [...st.elements].reverse().find((item) => {
        if (item.type !== 'frame' || isEffectivelyHidden(item, byId) || isEffectivelyLocked(item, byId)) return false;
        const fb = getBounds(item);
        return cx >= fb.x && cx <= fb.x + fb.w && cy >= fb.y && cy <= fb.y + fb.h;
      });
      if (targetFrame) {
        el.parentFrameId = targetFrame.id;
        anyParented = true;
      }
      next.push(el);
      insertedIds.push(el.id);
    });

    if (anyParented) {
      enforceFrameZOrder(next);
      applyAutoLayout(next);
    }
    st.setElements(next, true);
    st.setSelectedIds(insertedIds);
    st.setTool('select');
    if (firstError) {
      notify(`Added ${insertedIds.length} image(s) · ${firstError}`);
    } else if (insertedIds.length > 1) {
      notify(anyCompressed ? `Added ${insertedIds.length} images (optimized)` : `Added ${insertedIds.length} images`);
    } else {
      notify(anyCompressed ? 'Image added (auto-optimized)' : 'Image added');
    }
  }, [notify]);

  const triggerReplaceImage = useCallback((elementId: string) => {
    replaceTargetIdRef.current = elementId;
    replaceFileInputRef.current?.click();
  }, []);

  const replaceImageWithFile = useCallback(async (elementId: string, file: File) => {
    const pageId = useBoardStore.getState().activePageId;
    try {
      const img = await processImageFile(file);
      const st = useBoardStore.getState();
      if (st.activePageId !== pageId) return;
      const next = st.elements.map((el) => {
        if (el.id !== elementId || el.locked) return el;
        const nextH = el.imageMask === 'circle'
          ? el.h
          : Math.max(40, Math.round(el.w / Math.max(0.1, img.naturalWidth / Math.max(1, img.naturalHeight))));
        return {
          ...el,
          h: nextH,
          imageSrc: img.dataUrl,
          imageAssetId: img.assetId,
          imageNaturalWidth: img.naturalWidth,
          imageNaturalHeight: img.naturalHeight,
          imageCrop: undefined,
          text: img.name || el.text,
        };
      });
      st.setElements(next, true);
      notify('Image replaced');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not replace image.');
    }
  }, [notify]);

  const insertImageFromUrl = useCallback(async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    const pageId = useBoardStore.getState().activePageId;
    try {
      const img = await loadImageFromUrl(trimmed);
      const st = useBoardStore.getState();
      if (st.activePageId !== pageId) return;
      const sized = computeInitialImageSize(img.naturalWidth, img.naturalHeight);
      const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, st.camera);
      const pos = findOpenPlacement(st.elements, center.x - sized.w / 2, center.y - sized.h / 2);
      const el = makeEl('image', {
        x: snapVal(pos.x, st.snapToGrid),
        y: snapVal(pos.y, st.snapToGrid),
        w: sized.w,
        h: sized.h,
        stroke: 'transparent',
        fill: 'transparent',
        radius: 8,
        imageSrc: img.dataUrl,
        imageAssetId: img.assetId,
        imageNaturalWidth: img.naturalWidth,
        imageNaturalHeight: img.naturalHeight,
        imageFit: 'cover',
        text: img.name || 'Web Image',
      });
      const byId = new Map(st.elements.map((e) => [e.id, e]));
      const cx = el.x + el.w / 2;
      const cy = el.y + el.h / 2;
      const targetFrame = [...st.elements].reverse().find((item) => {
        if (item.type !== 'frame' || isEffectivelyHidden(item, byId) || isEffectivelyLocked(item, byId)) return false;
        const fb = getBounds(item);
        return cx >= fb.x && cx <= fb.x + fb.w && cy >= fb.y && cy <= fb.y + fb.h;
      });
      const next = [...st.elements, el];
      if (targetFrame) {
        el.parentFrameId = targetFrame.id;
        enforceFrameZOrder(next);
        applyAutoLayout(next);
      }
      st.setElements(next, true);
      st.setSelectedIds([el.id]);
      st.setTool('select');
      notify(img.isExternal ? 'Image linked from URL' : 'Image imported from URL');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load image from URL.');
    }
  }, [notify]);

  const insertEmbedFromUrl = useCallback((rawUrl: string) => {
    const meta = parseEmbedUrl(rawUrl) ?? createGenericEmbedMeta(rawUrl);
    if (!meta) {
      notify('Enter a valid URL starting with https://');
      return;
    }
    const st = useBoardStore.getState();
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, st.camera);
    const w = 360;
    const h = 248;
    const pos = findOpenPlacement(st.elements, center.x - w / 2, center.y - h / 2);
    const el = makeEl('embed', {
      x: snapVal(pos.x, st.snapToGrid),
      y: snapVal(pos.y, st.snapToGrid),
      w,
      h,
      stroke: '#cbd5e1',
      fill: '#ffffff',
      radius: 12,
      linkUrl: meta.url,
      embedProvider: meta.provider,
      text: meta.title,
      imageSrc: meta.thumbnailUrl,
    });
    st.setElements([...st.elements, el], true);
    st.setSelectedIds([el.id]);
    st.setTool('select');
    notify(`Added ${meta.provider === 'link' ? 'Embed' : meta.provider[0].toUpperCase() + meta.provider.slice(1)} card`);
  }, [notify]);

  const insertMediaAsset = useCallback((asset: { src: string; assetId?: string; name?: string; naturalWidth?: number; naturalHeight?: number }) => {
    const st = useBoardStore.getState();
    const sized = computeInitialImageSize(asset.naturalWidth || 320, asset.naturalHeight || 220);
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, st.camera);
    const pos = findOpenPlacement(st.elements, center.x - sized.w / 2, center.y - sized.h / 2);
    const el = makeEl('image', {
      x: snapVal(pos.x, st.snapToGrid),
      y: snapVal(pos.y, st.snapToGrid),
      w: sized.w,
      h: sized.h,
      stroke: 'transparent',
      fill: 'transparent',
      radius: 8,
      imageSrc: asset.src,
      imageAssetId: asset.assetId,
      imageNaturalWidth: asset.naturalWidth,
      imageNaturalHeight: asset.naturalHeight,
      imageFit: 'cover',
      text: asset.name || 'Image',
    });
    st.setElements([...st.elements, el], true);
    st.setSelectedIds([el.id]);
    st.setTool('select');
    notify('Reused image from board');
  }, [notify]);

  useEffect(() => {
    const onWindowFocus = () => {
      copiedSinceFocusRef.current = false;
    };
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.isContentEditable || target?.closest('input, textarea, select, [role="dialog"], [role="alertdialog"]')) return;
      const st = useBoardStore.getState();
      if (copiedSinceFocusRef.current && st.clipboard.length > 0) {
        e.preventDefault();
        const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, st.camera);
        const count = st.pasteClipboard(center);
        if (count > 0) notify(`Pasted ${count} ${count === 1 ? 'element' : 'elements'}`);
        return;
      }
      const items = e.clipboardData?.items;
      if (items) {
        const imageFiles: File[] = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const f = items[i].getAsFile();
            if (f) imageFiles.push(f);
          }
        }
        if (imageFiles.length > 0) {
          e.preventDefault();
          void insertImageFiles(imageFiles);
          return;
        }
      }
      const html = e.clipboardData?.getData('text/html') || '';
      const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch?.[1] && /^https?:\/\//i.test(imgMatch[1])) {
        e.preventDefault();
        void insertImageFromUrl(imgMatch[1]);
        return;
      }
      const plain = (e.clipboardData?.getData('text/plain') || '').trim();
      if (plain && !plain.includes('\n')) {
        if (parseEmbedUrl(plain)) {
          e.preventDefault();
          insertEmbedFromUrl(plain);
          return;
        }
        if (isImageUrl(plain)) {
          e.preventDefault();
          void insertImageFromUrl(plain);
          return;
        }
      }
      if (st.clipboard.length > 0) {
        e.preventDefault();
        const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, st.camera);
        const count = st.pasteClipboard(center);
        if (count > 0) notify(`Pasted ${count} ${count === 1 ? 'element' : 'elements'}`);
      }
    };
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('paste', onPaste);
    };
  }, [insertEmbedFromUrl, insertImageFiles, insertImageFromUrl, notify]);

  const openLayers = useCallback((origin: HTMLElement | null) => {
    layersReturnRef.current = origin;
    const current = useBoardStore.getState();
    const id = current.selectedIds[0] ?? current.elements.at(-1)?.id ?? null;
    setDrawerOpen(false);
    setLayersFocus({ id });
    setLayersOpen(true);
  }, []);

  const closeLayers = useCallback(() => {
    setLayersOpen(false);
    const origin = layersReturnRef.current;
    if (origin?.isConnected) origin.focus();
    else layersToggleRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (e.defaultPrevented || target?.isContentEditable || target?.closest('input, textarea, select, [role="dialog"], [role="alertdialog"]')) return;
      const st = useBoardStore.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        st.toggleZenMode();
        notify(!st.zenMode ? 'Focus Mode On (Ctrl+\\ to exit)' : 'Focus Mode Off');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
        setFindIdx(0);
        requestAnimationFrame(() => {
          findInputRef.current?.focus();
          findInputRef.current?.select();
        });
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        st.setSelectedIds(st.elements.filter((el) => !el.hidden && !el.locked).map((el) => el.id));
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && st.selectedIds.length > 0) {
        e.preventDefault();
        const count = st.copySelected();
        if (count > 0) {
          copiedSinceFocusRef.current = true;
          notify(`Copied ${count} ${count === 1 ? 'element' : 'elements'}`);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'x' && st.selectedIds.length > 0) {
        e.preventDefault();
        stageRef.current?.cancelPointer();
        const count = st.cutSelected();
        if (count > 0) {
          copiedSinceFocusRef.current = true;
          notify(`Cut ${count} ${count === 1 ? 'element' : 'elements'}`);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && st.selectedIds.length > 0) {
        e.preventDefault();
        stageRef.current?.cancelPointer();
        const selSet = new Set(st.selectedIds);
        const selEls = st.elements.filter((el) => selSet.has(el.id) && !el.locked);
        if (selEls.length > 0) {
          const res = duplicateIntoBoard(st.elements, selEls, 24);
          st.setElements(res.elements, true);
          st.setSelectedIds(res.topIds);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        stageRef.current?.cancelPointer();
        if (e.shiftKey) st.redo(); else st.undo();
        return;
      }
      if (target?.closest('[aria-labelledby="layers-title"]')) return;
      if (e.key === 'Escape') {
        stageRef.current?.cancelPointer();
        setCmdOpen(false);
        setFindOpen(false);
        setDrawerOpen(false);
        st.setSelectedIds([]);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedIds.length > 0) {
        e.preventDefault();
        stageRef.current?.cancelPointer();
        removeElements(new Set(st.selectedIds));
        return;
      }
      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key.toLowerCase() === 'w' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setLayersOpen(false);
        setDrawerOpen((v) => !v);
        return;
      }
      const keyMap: Record<string, ToolType> = {
        '1': 'select', 'v': 'select',
        '2': 'hand', 'h': 'hand',
        '3': 'pen', 'p': 'pen',
        'm': 'highlighter',
        '4': 'rect', 'r': 'rect',
        '5': 'ellipse', 'o': 'ellipse',
        '6': 'diamond', 'd': 'diamond',
        'y': 'triangle', 'c': 'callout',
        '7': 'arrow', 'a': 'arrow', 'l': 'line',
        '8': 'text', 't': 'text',
        '9': 'sticky', 'n': 'pin', 'e': 'eraser',
        'f': 'frame', 's': 'swimlane', 'g': 'table', 'k': 'laser',
      };
      if (e.key.toLowerCase() === 'i' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        fileInputRef.current?.click();
        return;
      }
      const key = e.key.toLowerCase();
      const mapped = e.shiftKey && key === 'p' ? 'pen-arrow' : keyMap[key];
      if (mapped && !e.metaKey && !e.ctrlKey && !e.altKey) {
        st.setTool(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notify, removeElements]);

  const insertWireframe = async (defId: string) => {
    const pageId = useBoardStore.getState().activePageId;
    try {
      const def = (await import('./data/wireframes')).WIREFRAMES.find((entry) => entry.id === defId);
      const current = useBoardStore.getState();
      if (!def || current.activePageId !== pageId) return;
      const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
      const pos = findOpenPlacement(current.elements, center.x - def.w / 2, center.y - def.h / 2, def.w, def.h);
      const element = makeEl(def.id, {
        x: pos.x,
        y: pos.y,
        w: def.w, h: def.h, fill: def.defaultFill || 'transparent', text: def.text,
      });
      current.setElements([...current.elements, element], true);
      current.setSelectedIds([element.id]);
      current.setTool('select');
      notify('Added ' + def.name);
    } catch {
      notify('The wireframe library could not be loaded.');
    }
  };

  const insertIcon = (iconId: string) => {
    const current = useBoardStore.getState();
    const def = ICON_BY_ID[iconId];
    if (!def) return;
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - 16, center.y - 16, 32, 32, 24);
    const element = makeEl('icon', {
      x: pos.x,
      y: pos.y,
      w: 32,
      h: 32,
      stroke: current.style.stroke,
      fill: 'transparent',
      strokeWidth: 2,
      iconName: iconId,
    });
    current.setElements([...current.elements, element], true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify(`Inserted ${def.name} icon`);
  };

  const insertShape = (shapeType: string) => {
    const current = useBoardStore.getState();
    const w = shapeType === 'divider' ? 240 : shapeType === 'placeholder' ? 200 : 120;
    const h = shapeType === 'divider' ? 12 : shapeType === 'placeholder' ? 130 : 100;
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - w / 2, center.y - h / 2, w, h);
    const element = makeEl(shapeType, {
      x: pos.x,
      y: pos.y,
      w,
      h,
      stroke: current.style.stroke,
      fill: shapeType === 'divider' ? 'transparent' : current.style.fill,
      strokeWidth: shapeType === 'divider' ? 1.5 : current.style.strokeWidth,
      ...(shapeType === 'placeholder' ? { text: 'Placeholder' } : {}),
    });
    current.setElements([...current.elements, element], true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify(`Inserted ${shapeType}`);
  };

  const insertNote = (presetId: string) => {
    const preset = NOTE_PRESET_BY_ID[presetId];
    if (!preset) return;
    const current = useBoardStore.getState();
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - preset.w / 2, center.y - preset.h / 2, preset.w, preset.h);
    const element = makeEl(preset.type, {
      x: pos.x,
      y: pos.y,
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
    current.setElements([...current.elements, element], true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify(`Added ${preset.name}`);
  };

  const insertStickyVariant = (variant: StickyVariant) => {
    const current = useBoardStore.getState();
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - 92, center.y - 82, 184, 164);
    const fill = current.style.fill && current.style.fill !== 'transparent' ? current.style.fill : '#fef08a';
    const element = makeEl('sticky', {
      x: pos.x,
      y: pos.y,
      w: 184,
      h: 164,
      fill,
      stroke: 'transparent',
      stickyVariant: variant,
      radius: variant === 'taped' || variant === 'pinned' ? 4 : 10,
      fontSize: 14,
      text: 'Double-click to edit note',
    });
    current.updateStyle({ stickyVariant: variant });
    current.setElements([...current.elements, element], true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify('Added Sticky Note');
  };

  const insertStamp = (kind: StampKind) => {
    const st = STAMP_PRESET_BY_ID[kind];
    if (!st) return;
    const current = useBoardStore.getState();
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - st.w / 2, center.y - st.h / 2, st.w, st.h, 24);
    const element = makeEl('stamp', {
      x: pos.x,
      y: pos.y,
      w: st.w,
      h: st.h,
      fill: st.fill,
      stroke: 'transparent',
      stampKind: st.id,
      text: st.text,
      fontSize: 12,
      fontWeight: 'bold',
    });
    current.setElements([...current.elements, element], true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify(`Stamped ${st.name}`);
  };

  const insertSwimlane = (orientation: 'horizontal' | 'vertical' = 'horizontal') => {
    const current = useBoardStore.getState();
    const w = orientation === 'vertical' ? 760 : 840;
    const h = orientation === 'vertical' ? 480 : 440;
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - w / 2, center.y - h / 2, w, h, 40);
    const element = makeEl('swimlane', {
      x: pos.x,
      y: pos.y,
      w,
      h,
      fill: 'transparent',
      stroke: '#94a3b8',
      strokeStyle: 'dashed',
      radius: 12,
      swimlaneOrientation: orientation,
      text: orientation === 'vertical' ? 'Discovery\nDesign\nBuild' : 'User\nSystem',
    });
    const next = [...current.elements, element];
    enforceFrameZOrder(next);
    current.setElements(next, true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify(orientation === 'vertical' ? 'Added Vertical Swimlane' : 'Added Swimlane Backdrop');
  };

  const insertTable = (preset: 'basic' | 'matrix' | 'journey' = 'basic') => {
    const current = useBoardStore.getState();
    const td = createDefaultTableData(preset);
    const w = preset === 'basic' ? 420 : 540;
    const h = preset === 'basic' ? 180 : 220;
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const pos = findOpenPlacement(current.elements, center.x - w / 2, center.y - h / 2, w, h, 40);
    const element = makeEl('table', {
      x: pos.x,
      y: pos.y,
      w,
      h,
      fill: 'transparent',
      stroke: '#94a3b8',
      radius: 8,
      tableData: td,
      text: tableDataToText(td),
    });
    current.setElements([...current.elements, element], true);
    current.setSelectedIds([element.id]);
    current.setTool('select');
    notify(preset === 'matrix' ? 'Added Feature Matrix' : preset === 'journey' ? 'Added User Journey Table' : 'Added Table');
  };

  const insertBlock = (blockId: string) => {
    const current = useBoardStore.getState();
    const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, current.camera);
    const frameCount = current.elements.filter((x) => x.type === 'frame').length;
    const maxPin = current.elements.reduce((max, item) => (item.type === 'pin' ? Math.max(max, item.pinNumber ?? 0) : max), 0);
    const raw = buildCanvasBlockAt(blockId, 0, 0, {
      frameCount,
      maxPin,
      stroke: current.style.stroke,
    });
    if (raw.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of raw) {
      const b = getBounds(el);
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
    }
    const bw = Math.max(24, maxX - minX);
    const bh = Math.max(24, maxY - minY);
    const pos = findOpenPlacement(current.elements, center.x - bw / 2, center.y - bh / 2, bw, bh, 40);
    const dx = Math.round(pos.x - minX);
    const dy = Math.round(pos.y - minY);
    const created = raw.map((el) => ({
      ...el,
      x: el.x + dx,
      y: el.y + dy,
      ...(el.x2 !== undefined ? { x2: el.x2 + dx } : {}),
      ...(el.y2 !== undefined ? { y2: el.y2 + dy } : {}),
      ...(el.points ? { points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : {}),
    }));
    const next = [...current.elements, ...created];
    enforceFrameZOrder(next);
    current.setElements(next, true);
    current.setSelectedIds(created.map((el) => el.id));
    current.setTool('select');
    notify(`Added ${CANVAS_BLOCK_BY_ID[blockId]?.name ?? 'Canvas Block'}`);
  };

  const closeExport = () => {
    backupReadRef.current++;
    setPendingRestore(null);
    setBackupError(null);
    setExportOpen(false);
  };

  const download = (content: Blob, filename: string) => {
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const getExportElements = (current: ReturnType<typeof useBoardStore.getState>, selectionOnly: boolean) => {
    if (!selectionOnly || current.selectedIds.length === 0) return current.elements;
    const include = new Set(current.selectedIds);
    for (const id of current.selectedIds) {
      const el = current.elements.find((item) => item.id === id);
      if (el?.type === 'frame') {
        for (const descId of getDescendantIds(current.elements, el.id)) include.add(descId);
      }
    }
    return current.elements.filter((el) => include.has(el.id));
  };

  const exportPage = async (format: 'svg' | 'png', selectionOnly = false) => {
    const opened = backupReadRef.current;
    const current = useBoardStore.getState();
    setBackupError(null);
    try {
      await document.fonts.ready;
      if (backupReadRef.current !== opened) return;
      const targetEls = getExportElements(current, selectionOnly);
      if (targetEls.length === 0) {
        setBackupError('Nothing selected to export.');
        return;
      }
      const surface = resolveRenderSurface(current.renderMode, current.pageBackground, current.theme);
      const options = {
        theme: surface.effectiveTheme,
        sketchMode: current.sketchMode,
        renderMode: current.renderMode,
        wireframeTheme: current.wireframeTheme,
        font: HAND_FONTS.find((item) => item.id === current.canvasFont)?.family,
        background: surface.background,
      };
      let blob: Blob;
      if (format === 'svg') {
        const { exportElementsToSvg } = await import('./utils/exportSvg');
        blob = new Blob([exportElementsToSvg(targetEls, options)], { type: 'image/svg+xml' });
      } else {
        const { exportElementsToPng } = await import('./utils/exportPng');
        blob = await exportElementsToPng(targetEls, options);
      }
      if (backupReadRef.current !== opened) return;
      download(blob, selectionOnly ? `wireboard-selection.${format}` : `wireboard-pro.${format}`);
      closeExport();
      notify(selectionOnly
        ? (format === 'svg' ? 'Exported Selection SVG' : 'Exported Selection PNG')
        : (format === 'svg' ? 'Exported Vector SVG' : 'Exported 2× PNG'));
    } catch (error) {
      if (backupReadRef.current === opened) {
        setBackupError(error instanceof Error ? error.message : `The ${format.toUpperCase()} could not be exported.`);
      }
    }
  };

  const exportAllPagesPdf = async () => {
    const opened = backupReadRef.current;
    const current = useBoardStore.getState();
    setBackupError(null);
    try {
      await document.fonts.ready;
      if (backupReadRef.current !== opened) return;
      const doc = getBoardDocument(current);
      const { exportPagesToPdf } = await import('./utils/exportPdf');
      const blob = await exportPagesToPdf(doc.pages, {
        theme: current.theme,
        sketchMode: current.sketchMode,
        renderMode: current.renderMode,
        wireframeTheme: current.wireframeTheme,
        font: HAND_FONTS.find((item) => item.id === current.canvasFont)?.family,
      });
      if (backupReadRef.current !== opened) return;
      download(blob, 'wireboard-pro.pdf');
      closeExport();
      notify(`Exported ${doc.pages.length}-page PDF`);
    } catch (error) {
      if (backupReadRef.current === opened) {
        setBackupError(error instanceof Error ? error.message : 'The PDF could not be exported.');
      }
    }
  };

  const copyPngToClipboard = async () => {
    const current = useBoardStore.getState();
    setBackupError(null);
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        throw new Error('Clipboard image copy is not supported in this browser context.');
      }
      await document.fonts.ready;
      const { exportElementsToPng } = await import('./utils/exportPng');
      const surface = resolveRenderSurface(current.renderMode, current.pageBackground, current.theme);
      const blob = await exportElementsToPng(current.elements, {
        theme: surface.effectiveTheme,
        sketchMode: current.sketchMode,
        renderMode: current.renderMode,
        wireframeTheme: current.wireframeTheme,
        font: HAND_FONTS.find((item) => item.id === current.canvasFont)?.family,
        background: surface.background,
      });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      closeExport();
      notify('Copied PNG to clipboard');
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : 'Could not copy PNG to clipboard.');
    }
  };

  const chooseBackup = async (file: File) => {
    const read = ++backupReadRef.current;
    setPendingRestore(null);
    setBackupError(null);
    try {
      const board = readBoardBackup(await file.text());
      if (read === backupReadRef.current) setPendingRestore(board);
    } catch (error) {
      if (read === backupReadRef.current) {
        setBackupError(error instanceof Error ? error.message : 'The backup could not be read.');
      }
    }
  };

  const restoreBackup = () => {
    if (!pendingRestore) return;
    stageRef.current?.cancelTransient();
    useBoardStore.getState().restoreBoard(pendingRestore);
    closeExport();
    notify('Board restored');
  };

  const triggerPwaInstall = useCallback(async () => {
    const outcome = await pwa.promptInstall();
    if (outcome === 'accepted') {
      notify('Installing WireBoard Pro…');
    } else if (outcome === 'ios') {
      setIosInstallOpen(true);
    }
  }, [pwa, notify]);

  usePwaLaunchQueue((file) => {
    setExportOpen(true);
    void chooseBackup(file);
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (!action) return;
    if (action === 'new-page') {
      useBoardStore.getState().addPage();
      notify('New page created');
    } else if (action === 'export') {
      setExportOpen(true);
    }
    params.delete('action');
    const nextQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  }, [notify]);

  useLayoutEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // Excalidraw-inspired unified surface & interactive state tokens
  const isDark = theme === 'dark';
  const island = isDark
    ? 'bg-[#232329] border-[#34343f] text-[#e3e3ea] shadow-[0_2px_8px_rgba(0,0,0,0.45)]'
    : 'bg-white border-[#e6e6ef] text-[#1b1b1f] shadow-[0_1px_3px_rgba(0,0,0,0.05),0_6px_18px_rgba(15,23,42,0.06)]';
  const activePill = 'bg-[#6965db] text-white shadow-xs';
  const hoverItem = isDark
    ? 'hover:bg-[#2e2d39] text-[#d4d4df]'
    : 'hover:bg-[#f1f0ff] text-[#2c2c35]';
  const divider = isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]';

  return (
    <div
      className="relative h-screen w-screen overflow-hidden select-none"
      onDragEnter={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          dragDepthRef.current += 1;
          setIsDraggingFile(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDragLeave={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) setIsDraggingFile(false);
        }
      }}
      onDrop={(e) => {
        dragDepthRef.current = 0;
        setIsDraggingFile(false);
        const files = Array.from(e.dataTransfer?.files || []);
        if (files.length > 0) {
          e.preventDefault();
          void insertImageFiles(files, { x: e.clientX, y: e.clientY });
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) void insertImageFiles(files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const targetId = replaceTargetIdRef.current;
          replaceTargetIdRef.current = null;
          if (f && targetId) void replaceImageWithFile(targetId, f);
          e.target.value = '';
        }}
      />
      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#6965db]/12 backdrop-blur-[1px]">
          <div className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-[#6965db] px-7 py-5 shadow-2xl ${isDark ? 'bg-[#232329]/95 text-slate-100' : 'bg-white/95 text-slate-800'}`}>
            <IconUpload size={26} stroke={2} className="text-[#6965db]" />
            <span className="text-sm font-bold">Drop images to add to canvas</span>
            <span className="text-xs opacity-65">Drop onto a placeholder or avatar to fill it in-place</span>
          </div>
        </div>
      )}
      <CanvasStage
        ref={stageRef}
        openLayers={openLayers}
        getFitInsets={getFitInsets}
        updateZoomPreview={updateZoomPreview}
        onViewportChange={updateMinimapViewport}
        removeElements={removeElements}
        elementLabel={layerName}
        onReplaceImage={triggerReplaceImage}
        onMediaToast={notify}
      />

      {zenMode && (
        <AriaButton
          onPress={() => { store.setZenMode(false); notify('Focus Mode Off'); }}
          title="Exit Focus Mode (Ctrl+\\)"
          aria-label="Exit Focus Mode"
          className={`fixed top-4 right-4 z-40 h-9 gap-2 rounded-2xl border px-3 text-xs font-semibold ${island} ${hoverItem}`}
        >
          <IconMinimize size={16} stroke={2} aria-hidden="true" />
          <span>Exit Focus</span>
          <kbd className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${isDark ? 'bg-white/10 text-slate-300' : 'bg-black/5 text-slate-600'}`}>Ctrl+\</kbd>
        </AriaButton>
      )}

      {!zenMode && (
      <>
      {/* TOP HEADER: Centered Excalidraw-style Floating Tools Dock + Library Popover */}
      <header ref={editorHeaderRef} className="pointer-events-none fixed top-4 left-4 right-4 z-30 flex items-center justify-center">
        <DrawingDock
          isDark={isDark}
          island={island}
          activePill={activePill}
          hoverItem={hoverItem}
          divider={divider}
          libraryOpen={drawerOpen}
          libraryRef={libraryRef}
          onLibraryOpenChange={(open) => {
            if (open) setLayersOpen(false);
            setDrawerOpen(open);
          }}
          insertWireframe={(id) => { void insertWireframe(id); }}
          insertIcon={insertIcon}
          insertShape={insertShape}
          insertNote={insertNote}
          insertBlock={insertBlock}
          insertStickyVariant={insertStickyVariant}
          insertStamp={insertStamp}
          requestTemplate={(flow, opener) => requestPageAction({ kind: 'template', flow }, opener ?? libraryRef.current)}
          uploadImage={() => fileInputRef.current?.click()}
          insertImageFromUrl={insertImageFromUrl}
          insertEmbedFromUrl={insertEmbedFromUrl}
          insertMediaAsset={insertMediaAsset}
        />
      </header>

      {store.showMinimap && (
        <Suspense fallback={null}>
          <BoardMinimap ref={minimapRef} centerOn={centerOnMinimap} />
        </Suspense>
      )}

      {/* LEFT VERTICAL UTILITY STRIP: Workspace, Input & File Actions (compact 7-item rail — clears top dock & bottom zoom) */}
      <aside className="pointer-events-none fixed top-1/2 left-4 z-30 -translate-y-1/2">
        <AriaToolbar
          aria-label="Board utilities"
          orientation="vertical"
          className={`pointer-events-auto flex max-h-[calc(100vh-176px)] flex-col items-center gap-1 overflow-y-auto no-scrollbar rounded-2xl border p-2 ${island}`}
        >
          <PageMenu isDark={isDark} hoverItem={hoverItem} activePill={activePill} notify={notify}
            requestDelete={requestDelete} buttonRef={pageMenuRef} onOpen={() => setLayersOpen(false)} />

          <AriaToggle
            isSelected={layersOpen}
            onChange={(open) => open ? openLayers(layersToggleRef.current) : closeLayers()}
            buttonRef={layersToggleRef}
            title="Layers & Outliner"
            className={`h-10 w-10 shrink-0 rounded-xl ${layersOpen ? activePill : hoverItem}`}
          >
            <IconStack2 size={20} stroke={2} />
          </AriaToggle>

          <AriaButton
            onPress={() => { setCmdOpen(true); setCmdQuery(''); }}
            title="Command Palette (Ctrl+K)"
            className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
          >
            <IconCommand size={20} stroke={2} />
          </AriaButton>

          <div className={`my-1 h-px w-6 shrink-0 ${divider}`} />

          <AriaToggle
            isSelected={store.snapToGrid}
            onChange={store.toggleSnap}
            title="Snap to Grid"
            className={`h-10 w-10 shrink-0 rounded-xl ${store.snapToGrid ? activePill : hoverItem}`}
          >
            <IconMagnet size={20} stroke={2} />
          </AriaToggle>

          <AriaToggle
            isSelected={store.penOnlyDrawing}
            onChange={store.togglePenOnlyDrawing}
            title="Pen-only drawing (touch pans and pinches)"
            aria-label="Pen-only drawing"
            className={`h-10 w-10 shrink-0 rounded-xl ${store.penOnlyDrawing ? activePill : hoverItem}`}
          >
            <IconWriting size={20} stroke={2} />
          </AriaToggle>

          <div className={`my-1 h-px w-6 shrink-0 ${divider}`} />

          <AriaPopover
            title="Export or restore board"
            aria-label="Export or restore board"
            isDark={isDark}
            isNonModal={false}
            isOpen={exportOpen}
            onOpenChange={(open) => { if (open) setExportOpen(true); else closeExport(); }}
            placement="right"
            popoverClassName="w-[min(22rem,calc(100vw-2rem))] !p-0"
            headingId="export-options-title"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${exportOpen ? activePill : hoverItem}`}
            trigger={<IconDownload size={20} stroke={2} aria-hidden="true" />}
          >
            <div className="border-b border-current/15 px-4 py-3">
              <h2 id="export-options-title" className="text-sm font-bold">Export or restore board</h2>
              <p className="mt-1 truncate text-xs opacity-70">Current page: {activePageName}</p>
            </div>
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              aria-label="Board backup file"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void chooseBackup(file);
              }}
            />
            <div className="max-h-[60vh] space-y-3 overflow-y-auto p-3">
              {backupError && <p role="alert" className="rounded-lg bg-rose-500/10 px-2 py-1.5 text-xs">{backupError}</p>}
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Export current page">
                <AriaButton onPress={() => void exportPage('svg')} aria-label="Download Vector SVG" className={`min-h-11 flex-col rounded-lg border border-current/20 px-2 py-1 text-xs ${hoverItem}`}>
                  <span className="font-semibold">Download Vector SVG</span>
                  <span className="opacity-65">Editable vector</span>
                </AriaButton>
                <AriaButton onPress={() => void exportPage('png')} aria-label="Download PNG (2×)" className={`min-h-11 flex-col rounded-lg border border-current/20 px-2 py-1 text-xs ${hoverItem}`}>
                  <span className="font-semibold">Download PNG (2×)</span>
                  <span className="opacity-65">High-resolution image</span>
                </AriaButton>
              </div>
              <AriaButton
                onPress={() => void copyPngToClipboard()}
                aria-label="Copy PNG to Clipboard"
                className={`min-h-9 w-full gap-2 rounded-lg border border-current/20 px-3 text-xs font-semibold ${hoverItem}`}
              >
                <IconClipboard size={15} stroke={2} aria-hidden="true" />
                <span>Copy PNG to Clipboard</span>
              </AriaButton>
              <AriaButton
                onPress={() => void exportAllPagesPdf()}
                aria-label="Download All Pages as PDF"
                className={`min-h-9 w-full gap-2 rounded-lg border border-current/20 px-3 text-xs font-semibold ${hoverItem}`}
              >
                <IconFileText size={15} stroke={2} aria-hidden="true" />
                <span>Download All Pages PDF ({pageCount})</span>
              </AriaButton>
              {selectedCount > 0 && (
                <div className="space-y-1.5 border-t border-current/15 pt-2.5" role="group" aria-label="Export selected elements">
                  <h3 className="px-1 text-xs font-semibold opacity-75">Export selection ({selectedCount})</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <AriaButton onPress={() => void exportPage('svg', true)} aria-label="Export Selection as SVG" className={`min-h-9 rounded-lg border border-current/20 px-2 text-xs font-semibold ${hoverItem}`}>
                      Selection SVG
                    </AriaButton>
                    <AriaButton onPress={() => void exportPage('png', true)} aria-label="Export Selection as PNG" className={`min-h-9 rounded-lg border border-current/20 px-2 text-xs font-semibold ${hoverItem}`}>
                      Selection PNG
                    </AriaButton>
                  </div>
                </div>
              )}
              <div className="space-y-1.5 border-t border-current/15 pt-2.5" role="group" aria-label="Board backup and restore">
                <h3 className="px-1 text-xs font-semibold opacity-75">Board backup and restore</h3>
                <AriaButton
                  onPress={() => {
                    const document = getBoardDocument(useBoardStore.getState());
                    download(new Blob([writeBoardBackup(document)], { type: 'application/json' }), 'wireboard-pro.json');
                    closeExport();
                  }}
                  className={`min-h-9 w-full !justify-start gap-2 rounded-lg border border-current/15 px-3 text-xs font-semibold ${hoverItem}`}
                >
                  <IconFileCode size={15} stroke={2} aria-hidden="true" />
                  <span>Download JSON Backup</span>
                </AriaButton>
                <AriaButton
                  buttonRef={chooseBackupBtnRef}
                  onPress={() => backupFileRef.current?.click()}
                  className={`min-h-9 w-full !justify-start gap-2 rounded-lg border border-current/15 px-3 text-xs font-semibold ${hoverItem}`}
                >
                  <IconUpload size={15} stroke={2} aria-hidden="true" />
                  <span>Choose Backup File</span>
                </AriaButton>
              </div>
              {pendingRestore && (
                <div className="space-y-2 rounded-lg border border-current/20 p-3">
                  <p role="status" className="text-sm">
                    Replace this board with “{pendingRestore.title}” ({pendingRestore.pages.length} {pendingRestore.pages.length === 1 ? 'page' : 'pages'})?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <AriaButton onPress={restoreBackup} className="rounded-lg bg-[#6965db] px-3 py-2 text-xs font-semibold text-white">Replace Board</AriaButton>
                    <AriaButton
                      onPress={() => {
                        chooseBackupBtnRef.current?.focus();
                        setPendingRestore(null);
                      }}
                      className={`rounded-lg px-2 text-xs ${hoverItem}`}
                    >
                      Cancel Restore
                    </AriaButton>
                  </div>
                </div>
              )}
              {pwa.canInstall && (
                <div className="border-t border-current/15 pt-2.5">
                  <AriaButton
                    onPress={() => {
                      closeExport();
                      void triggerPwaInstall();
                    }}
                    className="min-h-9 w-full gap-2 rounded-lg bg-[#6965db] px-3 text-xs font-semibold text-white"
                  >
                    <IconDownload size={15} stroke={2} aria-hidden="true" />
                    <span>Install WireBoard Pro App</span>
                  </AriaButton>
                </div>
              )}
              <AriaButton onPress={closeExport} className={`min-h-8 rounded-lg px-2 text-xs ${hoverItem}`}>Close</AriaButton>
            </div>
          </AriaPopover>

          <AriaButton
            buttonRef={clearBtnRef}
            onPress={() => requestPageAction({ kind: 'clear' }, clearBtnRef.current)}
            title="Clear page…"
            aria-label="Clear page…"
            className="h-10 w-10 shrink-0 rounded-xl text-rose-500 hover:bg-rose-500/10"
          >
            <IconTrash size={20} stroke={2} />
          </AriaButton>
        </AriaToolbar>
      </aside>

      {/* BOTTOM DOCK: Balanced 3-zone bar — Zoom + History (left), Element Options (center), Canvas & View (right) */}
      <div ref={editorDockRef} className="pointer-events-none fixed bottom-4 left-4 right-4 z-30 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
        <div className="order-1 flex w-full min-w-0 justify-center lg:order-2 lg:flex-1">
          <ElementInspector stageRef={stageRef} isDark={isDark} island={island} activePill={activePill} hoverItem={hoverItem}
            divider={divider} removeElements={removeElements} notify={notify} onReplaceImage={triggerReplaceImage} />
        </div>

        <div className="order-2 flex w-full flex-wrap items-center justify-between gap-2 lg:contents">
          <div className="flex shrink-0 items-center gap-2 lg:order-1">
            <AriaToolbar aria-label="Zoom controls" className={`pointer-events-auto flex items-center gap-1 rounded-2xl border p-1.5 ${island}`}>
              <AriaButton onPress={() => stageRef.current?.zoomBy(1 / 1.15)} title="Zoom out" className={`h-9 w-9 rounded-xl ${hoverItem}`}>
                <IconZoomOut size={19} stroke={2} />
              </AriaButton>
              <CanvasZoomReadout buttonRef={zoomLabelRef} fitContent={fitContent} hoverItem={hoverItem} />
              <AriaButton onPress={() => stageRef.current?.zoomBy(1.15)} title="Zoom in" className={`h-9 w-9 rounded-xl ${hoverItem}`}>
                <IconZoomIn size={19} stroke={2} />
              </AriaButton>
            </AriaToolbar>

            <HistoryControls island={island} hoverItem={hoverItem} />
          </div>

          <AriaToolbar
            aria-label="Canvas and view controls"
            className={`pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-2xl border p-1.5 lg:order-3 ${island}`}
          >
            <AriaPopover
              isDark={isDark}
              placement="top"
              title="Page background & grid style"
              aria-label="Page background and grid style"
              triggerClassName={`relative h-9 w-9 shrink-0 rounded-xl ${store.pageBackground ? activePill : hoverItem}`}
              popoverClassName="w-[292px] p-3"
              trigger={
                <span className="relative inline-flex items-center justify-center">
                  <IconGridDots size={19} stroke={2} />
                  {store.pageBackground && (
                    <span
                      className="absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: store.pageBackground }}
                    />
                  )}
                </span>
              }
            >
              <div className="flex flex-col gap-3 text-[11px]">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Page Background</span>
                    <div className="flex items-center gap-1">
                      <AriaButton
                        onPress={() => store.setPageBackground(undefined)}
                        title={isDark ? 'Theme Default (Dark)' : 'Theme Default (Light)'}
                        aria-label="Default theme background"
                        className={`h-7 w-7 rounded-lg border ${!store.pageBackground ? 'border-[#6965db] bg-[#6965db] text-white' : isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
                      >
                        <IconPaletteOff size={15} stroke={2} />
                      </AriaButton>
                      {store.pageBackground && (
                        <AriaButton
                          onPress={() => store.setPageBackground(undefined)}
                          title="Reset background"
                          aria-label="Reset background"
                          className={`h-7 w-7 rounded-lg ${hoverItem}`}
                        >
                          <IconRotateClockwise size={14} stroke={2} />
                        </AriaButton>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-9 gap-1">
                    {['#ffffff', '#f8fafc', '#f1f5f9', '#e2e8f0', '#121215', '#1e293b', '#eff6ff', '#f0fdf4', '#faf5ff'].map((color) => {
                      const isSel = store.pageBackground === color;
                      return (
                        <AriaButton
                          key={color}
                          onPress={() => store.setPageBackground(color)}
                          title={color}
                          aria-label={`Page background ${color}`}
                          className={`h-6.5 w-6.5 rounded-md border-2 ${isSel ? 'scale-110 border-[#6965db] ring-1 ring-[#6965db]/40' : 'border-transparent hover:border-[#6965db]/50'}`}
                        >
                          <span className={`h-5 w-5 rounded-[4px] border shadow-xs ${isDark ? 'border-white/25' : 'border-black/15'}`} style={{ backgroundColor: color }} />
                        </AriaButton>
                      );
                    })}
                  </div>
                  <div role="group" aria-label="Soft Autumn Palette" className="grid max-h-36 grid-cols-9 gap-1 overflow-y-auto pr-0.5">
                    {SOFT_AUTUMN_COLORS.map((color) => {
                      const isSel = store.pageBackground === color;
                      return (
                        <AriaButton
                          key={color}
                          onPress={() => store.setPageBackground(color)}
                          title={color}
                          aria-label={`Page background ${color}`}
                          className={`h-6.5 w-6.5 rounded-md border-2 ${isSel ? 'scale-110 border-[#6965db] ring-1 ring-[#6965db]/40' : 'border-transparent hover:border-[#6965db]/50'}`}
                        >
                          <span className="h-5 w-5 rounded-[4px] border border-black/15 shadow-xs" style={{ backgroundColor: color }} />
                        </AriaButton>
                      );
                    })}
                  </div>
                  <form
                    className="mt-1 flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = bgHexDraft.trim();
                      if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) store.setPageBackground(v);
                    }}
                  >
                    <label
                      title="Open background color wheel"
                      className={`relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
                      style={{ backgroundColor: store.pageBackground || (isDark ? '#121215' : '#f8f9fa') }}
                    >
                      <input
                        type="color"
                        aria-label="Custom background color wheel"
                        value={store.pageBackground && /^#[0-9a-f]{6}$/i.test(store.pageBackground) ? store.pageBackground : (isDark ? '#121215' : '#f8f9fa')}
                        onChange={(e) => {
                          const next = e.target.value.toLowerCase();
                          setBgHexDraft(next);
                          store.setPageBackground(next);
                        }}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </label>
                    <input
                      type="text"
                      aria-label="Custom background hex color"
                      placeholder={store.pageBackground || '#f8f9fa'}
                      value={bgHexDraft}
                      onChange={(e) => setBgHexDraft(e.target.value)}
                      className={`min-w-0 flex-1 rounded-lg border px-2 py-1 font-mono text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}
                    />
                    <AriaButton
                      type="submit"
                      isDisabled={!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(bgHexDraft.trim())}
                      className="h-7 rounded-lg bg-[#6965db] px-2.5 text-[11px] font-semibold text-white"
                    >
                      Apply
                    </AriaButton>
                  </form>
                </div>

                <div className={`h-px w-full ${divider}`} />

                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Background Style</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([
                      { id: 'dots' as GridMode, label: 'Dotted', icon: <IconDots size={16} stroke={2} /> },
                      { id: 'lines' as GridMode, label: 'Grid', icon: <IconBorderAll size={16} stroke={2} /> },
                      { id: 'cross' as GridMode, label: 'Cross', icon: <IconPlus size={16} stroke={2} /> },
                      { id: 'none' as GridMode, label: 'Plain', icon: <IconSquareDashed size={16} stroke={2} /> },
                    ]).map((opt) => {
                      const isSel = gridMode === opt.id;
                      return (
                        <AriaToggle
                          key={opt.id}
                          isSelected={isSel}
                          onChange={() => store.setGridMode(opt.id)}
                          title={opt.label}
                          aria-label={opt.label}
                          className={`h-11 w-full flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${isSel ? activePill : hoverItem}`}
                        >
                          {opt.icon}
                          <span>{opt.label}</span>
                        </AriaToggle>
                      );
                    })}
                  </div>
                </div>
              </div>
            </AriaPopover>

            {(() => {
              const activeWfTheme = WIREFRAME_THEME_OPTIONS.find((opt) => opt.id === store.wireframeTheme) ?? WIREFRAME_THEME_OPTIONS[0];
              const activeRenderMode = RENDER_MODE_BY_ID[renderMode] ?? RENDER_MODE_OPTIONS[0];
              const isCustomMode = renderMode !== 'clean';
              const accentOverridden = renderMode !== 'clean' && renderMode !== 'sketch';
              const fidelityModes = RENDER_MODE_OPTIONS.filter((opt) => opt.group === 'fidelity');
              const moodModes = RENDER_MODE_OPTIONS.filter((opt) => opt.group === 'mood');
              return (
                <AriaPopover
                  isDark={isDark}
                  placement="top"
                  title={`Board Style: ${activeRenderMode.label} · ${activeWfTheme.label}`}
                  aria-label="Board style and render mode"
                  triggerClassName={`relative h-9 w-9 shrink-0 rounded-xl ${isCustomMode ? activePill : hoverItem}`}
                  popoverClassName="w-[324px] p-3 max-h-[76vh] overflow-y-auto"
                  trigger={
                    <span className="relative inline-flex items-center justify-center">
                      <IconPalette size={19} stroke={2} />
                      <span
                        className={`absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-full border shadow-xs ${isDark ? 'border-[#232329]' : 'border-white'}`}
                        style={{ backgroundColor: isCustomMode ? activeRenderMode.swatchAccent : activeWfTheme.swatch }}
                      />
                    </span>
                  }
                >
                  <div className="flex flex-col gap-3 text-[11px]">
                    {/* Fidelity Render Modes */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Render Mode</span>
                        <span className="text-[10px] opacity-50">Live & Export</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1" role="group" aria-label="Fidelity render modes">
                        {fidelityModes.map((opt) => {
                          const isSel = renderMode === opt.id;
                          return (
                            <AriaButton
                              key={opt.id}
                              onPress={() => {
                                store.setRenderMode(opt.id);
                                notify(`Board Style: ${opt.label}`);
                              }}
                              title={opt.description}
                              aria-label={`${opt.label} render mode`}
                              className={`h-auto w-full !justify-between gap-1.5 rounded-xl px-2 py-1.5 text-left ${isSel ? activePill : hoverItem}`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className="relative flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border shadow-xs"
                                  style={{ backgroundColor: opt.swatchBg, borderColor: opt.swatchStroke }}
                                  aria-hidden="true"
                                >
                                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: opt.swatchAccent }} />
                                </span>
                                <span className="truncate text-[11px] font-semibold leading-tight">{opt.shortLabel}</span>
                              </span>
                              {isSel && <IconCheck size={13} stroke={2.5} className="shrink-0" />}
                            </AriaButton>
                          );
                        })}
                      </div>
                    </div>

                    {/* Aesthetic Moods */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Aesthetic Moods</span>
                        <span className="text-[10px] opacity-50">Full Canvas Theme</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1" role="group" aria-label="Aesthetic mood render modes">
                        {moodModes.map((opt) => {
                          const isSel = renderMode === opt.id;
                          return (
                            <AriaButton
                              key={opt.id}
                              onPress={() => {
                                store.setRenderMode(opt.id);
                                notify(`Mood: ${opt.label}`);
                              }}
                              title={opt.description}
                              aria-label={`${opt.label} mood`}
                              className={`h-auto w-full !justify-between gap-1.5 rounded-xl px-2 py-1.5 text-left ${isSel ? activePill : hoverItem}`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className="relative flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border shadow-xs"
                                  style={{ backgroundColor: opt.swatchBg, borderColor: opt.swatchStroke }}
                                  aria-hidden="true"
                                >
                                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: opt.swatchAccent }} />
                                </span>
                                <span className="truncate text-[11px] font-semibold leading-tight">{opt.label}</span>
                              </span>
                              {isSel && <IconCheck size={13} stroke={2.5} className="shrink-0" />}
                            </AriaButton>
                          );
                        })}
                      </div>
                    </div>

                    <div className={`h-px w-full ${divider}`} />

                    {/* Wireframe Accent Palettes */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Wireframe Accent</span>
                        <span className="text-[10px] opacity-55">
                          {accentOverridden ? 'Applies in Clean & Sketch' : 'Canvas & Library'}
                        </span>
                      </div>
                      <div
                        className={`grid grid-cols-2 gap-1 transition-opacity ${accentOverridden ? 'opacity-55' : ''}`}
                        role="group"
                        aria-label="Wireframe accent palettes"
                      >
                        {WIREFRAME_THEME_OPTIONS.map((opt) => {
                          const isSel = store.wireframeTheme === opt.id;
                          return (
                            <AriaButton
                              key={opt.id}
                              onPress={() => {
                                store.setWireframeTheme(opt.id);
                                notify(accentOverridden ? `Wireframe Accent: ${opt.label} (visible in Clean & Sketch)` : `Wireframe Accent: ${opt.label}`);
                              }}
                              title={opt.desc}
                              aria-label={`${opt.label} wireframe accent`}
                              className={`h-auto w-full !justify-between gap-1.5 rounded-xl px-2 py-1.5 text-left ${isSel ? activePill : hoverItem}`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`h-3 w-3 shrink-0 rounded-full border shadow-xs ${isSel ? 'border-white/70' : isDark ? 'border-white/20' : 'border-black/15'}`}
                                  style={{ backgroundColor: opt.swatch }}
                                />
                                <span className="truncate text-[11px] font-semibold leading-tight">{opt.label}</span>
                              </span>
                              {isSel && <IconCheck size={13} stroke={2.5} className="shrink-0" />}
                            </AriaButton>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </AriaPopover>
              );
            })()}

            <AriaToggle
              isSelected={zenMode}
              onChange={() => { store.toggleZenMode(); notify(!zenMode ? 'Focus Mode On (Ctrl+\\ to exit)' : 'Focus Mode Off'); }}
              title="Focus / Zen Mode (Ctrl+\\)"
              aria-label="Toggle Focus Mode"
              className={`h-9 w-9 shrink-0 rounded-xl ${zenMode ? activePill : hoverItem}`}
            >
              <IconFocus2 size={19} stroke={2} />
            </AriaToggle>

            <AriaToggle
              isSelected={store.showMinimap}
              onChange={store.toggleMinimap}
              title="Toggle minimap"
              className={`h-9 w-9 shrink-0 rounded-xl ${store.showMinimap ? activePill : hoverItem}`}
            >
              <IconMap2 size={19} stroke={2} />
            </AriaToggle>

            <AriaToggle
              isSelected={isDark}
              onChange={() => store.setTheme(isDark ? 'light' : 'dark')}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`h-9 w-9 shrink-0 rounded-xl ${hoverItem}`}
            >
              {isDark ? <IconSun size={19} stroke={2} /> : <IconMoon size={19} stroke={2} />}
            </AriaToggle>

            <AriaButton
              onPress={() => setShortcutsOpen(true)}
              title="Keyboard Shortcuts (?)"
              aria-label="Keyboard shortcuts"
              className={`h-9 w-9 shrink-0 rounded-xl ${hoverItem}`}
            >
              <IconKeyboard size={19} stroke={2} />
            </AriaButton>
          </AriaToolbar>
        </div>
      </div>
      </>
      )}

      {layersOpen && (
        <LayersPanel initialFocus={layersFocus} close={closeLayers} removeElements={removeElements}
          stageRef={stageRef} elementLabel={layerName} isDark={isDark} island={island}
          activePill={activePill} hoverItem={hoverItem} />
      )}

      {/* Command Palette Modal (Cmd/Ctrl+K) */}
      <AriaModal label="Command palette" isOpen={cmdOpen} onClose={() => setCmdOpen(false)} className={`${island} max-w-md p-3`}>
        {(() => {
          const q = cmdQuery.trim().toLowerCase();
          const actions: { id: string; group: string; shortcut?: string; label: string; run: () => void }[] = [
            { id: 'act-find', group: 'View', shortcut: 'Ctrl+F', label: 'Find on Canvas', run: () => { setFindOpen(true); requestAnimationFrame(() => findInputRef.current?.focus()); } },
            { id: 'act-shortcuts', group: 'Help', shortcut: '?', label: 'Keyboard Shortcuts', run: () => setShortcutsOpen(true) },
            { id: 'act-library', group: 'View', shortcut: 'W', label: drawerOpen ? 'Close Wireframe Library' : 'Open Wireframe Library', run: () => { setLayersOpen(false); setDrawerOpen((v) => !v); } },
            { id: 'act-theme', group: 'Theme', label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode', run: () => store.setTheme(isDark ? 'light' : 'dark') },
            ...WIREFRAME_THEME_OPTIONS.map((opt) => ({
              id: `act-wftheme-${opt.id}`,
              group: 'Wireframe Theme',
              label: `Wireframe Style: ${opt.label}`,
              run: () => { store.setWireframeTheme(opt.id); notify(`Wireframe Style: ${opt.label}`); },
            })),
            ...RENDER_MODE_OPTIONS.map((opt) => ({
              id: `act-render-${opt.id}`,
              group: 'Render Mode',
              label: `Render Mode: ${opt.label}`,
              run: () => { store.setRenderMode(opt.id); notify(`Render Mode: ${opt.label}`); },
            })),
            { id: 'act-zen', group: 'View', shortcut: 'Ctrl+\\', label: zenMode ? 'Exit Focus / Zen Mode' : 'Enter Focus / Zen Mode', run: () => { store.toggleZenMode(); notify(!zenMode ? 'Focus Mode On (Ctrl+\\ to exit)' : 'Focus Mode Off'); } },
            { id: 'act-layers', group: 'View', shortcut: 'Enter', label: layersOpen ? 'Hide Layers Panel' : 'Open Layers Panel', run: () => layersOpen ? closeLayers() : openLayers(layersToggleRef.current) },
            { id: 'act-page', group: 'Pages', label: 'Add New Page', run: () => { store.addPage(); notify('New page created'); } },
            { id: 'act-pin', group: 'Insert', shortcut: 'N', label: 'Add Annotation Pin', run: () => store.setTool('pin') },
            { id: 'act-frame-mobile', group: 'Insert', label: 'Insert Mobile Frame (390×844)', run: () => {
              const cur = useBoardStore.getState();
              const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, cur.camera);
              const frame = makeEl('frame', { x: Math.round(center.x - 195), y: Math.round(center.y - 422), w: 390, h: 844, fill: 'transparent', radius: 12, text: `Mobile ${cur.elements.filter((x) => x.type === 'frame').length + 1}` });
              cur.setElements([...cur.elements, frame], true); cur.setSelectedIds([frame.id]); cur.setTool('select'); notify('Added Mobile Frame (390×844)');
            } },
            { id: 'act-frame-desktop', group: 'Insert', label: 'Insert Desktop Frame (1440×900)', run: () => {
              const cur = useBoardStore.getState();
              const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, cur.camera);
              const frame = makeEl('frame', { x: Math.round(center.x - 720), y: Math.round(center.y - 450), w: 1440, h: 900, fill: 'transparent', radius: 12, text: `Desktop ${cur.elements.filter((x) => x.type === 'frame').length + 1}` });
              cur.setElements([...cur.elements, frame], true); cur.setSelectedIds([frame.id]); cur.setTool('select'); notify('Added Desktop Frame (1440×900)');
            } },
            { id: 'act-img', group: 'Insert', shortcut: 'I', label: 'Upload Image to Canvas', run: () => fileInputRef.current?.click() },
            { id: 'act-fit', group: 'View', shortcut: '0', label: 'Fit Canvas to Content', run: () => fitContent() },
            { id: 'act-snap', group: 'Canvas', label: store.snapToGrid ? 'Disable Snap to Grid' : 'Enable Snap to Grid', run: () => store.toggleSnap() },
            { id: 'act-grid', group: 'Canvas', label: 'Cycle Grid Style', run: () => store.cycleGrid() },
            { id: 'act-export', group: 'File', label: 'Export or restore board', run: () => setExportOpen(true) },
            ...(pwa.canInstall ? [{ id: 'act-install-pwa', group: 'App', label: 'Install WireBoard Pro (Offline App)', run: () => { void triggerPwaInstall(); } }] : []),
            ...(pwa.updateAvailable ? [{ id: 'act-update-pwa', group: 'App', label: 'Update WireBoard Pro Now', run: () => { void pwa.applyUpdate(); } }] : []),
            ...STARTER_FLOWS.map((flow) => ({
              id: `tpl-${flow.id}`, group: 'Flow', label: `Start from ${flow.command}`,
              run: () => requestPageAction({ kind: 'template', flow }, libraryRef.current),
            })),
          ];
          const wfItems = Object.entries(WIREFRAME_NAMES).map(([id, name]) => ({
            id,
            group: id.startsWith('wf-mf-') ? 'Mid-Fi' : 'Wireframe',
            label: `Insert ${name}`,
            run: () => { void insertWireframe(id); },
          }));
          const iconItems = WIREFRAME_ICONS.map((ic) => ({
            id: `icon-${ic.id}`,
            group: 'Icon',
            label: `Icon: ${ic.name}`,
            run: () => insertIcon(ic.id),
          }));
          const shapeItems = [
            { id: 'sh-star', group: 'Shape', label: 'Insert Star', run: () => insertShape('star') },
            { id: 'sh-hex', group: 'Shape', label: 'Insert Hexagon', run: () => insertShape('hexagon') },
            { id: 'sh-para', group: 'Shape', label: 'Insert Flow I/O (Parallelogram)', run: () => insertShape('parallelogram') },
            { id: 'sh-div', group: 'Shape', label: 'Insert Divider Line', run: () => insertShape('divider') },
            { id: 'sh-ph', group: 'Shape', label: 'Insert X-Placeholder Box', run: () => insertShape('placeholder') },
          ];
          const noteItems = NOTE_PRESETS.map((p) => ({
            id: `note-${p.id}`,
            group: 'Note',
            label: `Insert ${p.name}`,
            run: () => insertNote(p.id),
          }));
          const stampItems = STAMP_PRESETS.map((st) => ({
            id: `stamp-${st.id}`,
            group: 'Stamp',
            label: `Stamp: ${st.name}`,
            run: () => insertStamp(st.id),
          }));
          const structuredItems = [
            { id: 'ins-swimlane', group: 'Insert', shortcut: 'S', label: 'Insert Swimlane / Section Backdrop', run: () => insertSwimlane() },
            { id: 'ins-table', group: 'Insert', shortcut: 'G', label: 'Insert Interactive Table (3×3)', run: () => insertTable('basic') },
            { id: 'ins-matrix', group: 'Insert', label: 'Insert Feature Matrix Table', run: () => insertTable('matrix') },
            { id: 'ins-journey', group: 'Insert', label: 'Insert User Journey Table', run: () => insertTable('journey') },
          ];
          const all: { id: string; group: string; shortcut?: string; label: string; run: () => void }[] = [...actions, ...structuredItems, ...stampItems, ...noteItems, ...shapeItems, ...wfItems, ...iconItems];
          const matches = (q ? all.filter((x) => x.label.toLowerCase().includes(q) || x.group.toLowerCase().includes(q)) : all).slice(0, 14);
          return (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <AriaSearch
                  value={cmdQuery}
                  onChange={setCmdQuery}
                  inputRef={commandInputRef}
                  autoFocus
                  onInputKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Enter' && matches.length) {
                      e.preventDefault();
                      matches[0].run();
                      setCmdOpen(false);
                    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                      const buttons = commandResultsRef.current?.querySelectorAll('button');
                      const next = e.key === 'ArrowDown' ? buttons?.[0] : buttons?.[buttons.length - 1];
                      if (next) {
                        e.preventDefault();
                        next.focus();
                      }
                    }
                  }}
                  placeholder="Type a command or wireframe..."
                  isDark={isDark}
                  icon={<IconSearch size={15} stroke={2} className="shrink-0 opacity-50" />}
                  clearIcon={<IconX size={14} stroke={2} />}
                />
                <AriaButton onPress={() => setCmdOpen(false)} title="Close" className={`h-8 w-8 rounded-lg ${hoverItem}`}>
                  <IconX size={16} stroke={2} />
                </AriaButton>
              </div>
              <div
                ref={commandResultsRef}
                role="group"
                aria-label="Matching commands"
                className="flex max-h-72 flex-col gap-0.5 overflow-y-auto"
                onKeyDown={(e) => {
                  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
                  const buttons = [...e.currentTarget.querySelectorAll('button')];
                  const index = buttons.indexOf(e.target as HTMLButtonElement);
                  if (index === -1) return;
                  e.preventDefault();
                  if (e.key === 'ArrowUp' && index === 0) return commandInputRef.current?.focus();
                  const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1
                    : Math.min(buttons.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1));
                  buttons[next]?.focus();
                }}
              >
                {matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { m.run(); setCmdOpen(false); }}
                    className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#6965db] ${hoverItem}`}
                  >
                    <span className="font-medium">{m.label}</span>
                    <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${isDark ? 'bg-white/10 text-slate-300' : 'bg-black/5 text-slate-600'}`}>{m.shortcut || m.group}</span>
                  </button>
                ))}
                {matches.length === 0 && (
                  <div className="py-6 text-center text-xs opacity-50">No matching commands or wireframes</div>
                )}
              </div>
            </div>
          );
        })()}
      </AriaModal>

      <AriaModal label="Keyboard shortcuts" heading="Keyboard Shortcuts" isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} className={`${island} max-w-md p-4`}>
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          {([
            ['Select / Pan', '1 / 2'],
            ['Pen / Pen Arrow', '3 / ⇧P'],
            ['Highlighter / Eraser', 'M / E'],
            ['Rect / Ellipse / Diamond', '4 / 5 / 6'],
            ['Triangle / Callout', 'Y / C'],
            ['Line / Arrow', 'L / 7'],
            ['Text / Sticky / Pin', '8 / 9 / N'],
            ['Frame / Image / Laser', 'F / I / K'],
            ['Hold to Pan / Clone Drag', 'Space / Alt+Drag'],
            ['Copy / Cut / Paste', 'Ctrl+C / X / V'],
            ['Wireframe Library', 'W'],
            ['Command Palette / Find', 'Ctrl+K / F'],
            ['Focus / Zen Mode', 'Ctrl+\\'],
            ['Select All / Undo / Redo', 'Ctrl+A / Z / ⇧Z'],
            ['Fit / Zoom / Edit Text', '0 / ± / F2'],
          ] as [string, string][]).map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between gap-2 py-0.5">
              <span className="opacity-80">{label}</span>
              <kbd className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${isDark ? 'bg-white/10 text-slate-200' : 'bg-black/5 text-slate-700'}`}>{keys}</kbd>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <AriaButton onPress={() => setShortcutsOpen(false)} className="h-8 rounded-lg bg-[#6965db] px-3 text-xs font-semibold text-white">Done</AriaButton>
        </div>
      </AriaModal>

      {boardAction && (
        <BoardActionDialog action={boardAction} island={island} hoverItem={hoverItem} close={closeBoardAction}
          accept={acceptBoardAction}
          requestReplace={() => setBoardAction((action) => action?.kind === 'template' ? { ...action, kind: 'replace' } : action)} />
      )}



      {(store.saveError || store.loadWarning) && (
        <div role="alert" className={`fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-3 text-xs shadow-lg ${island}`}>
          <span>{store.saveError
            ? 'Changes could not be saved. Keep this tab open and retry after freeing browser storage.'
            : store.loadWarning}</span>
          {store.saveError
            ? <AriaButton onPress={flushBoardSave} className="shrink-0 rounded px-2 py-1 font-bold">Retry save</AriaButton>
            : <AriaButton onPress={() => useBoardStore.setState({ loadWarning: null })} className="shrink-0 rounded px-2 py-1 font-bold">Dismiss</AriaButton>}
        </div>
      )}
      {findOpen && (() => {
        const q = findQuery.trim().toLowerCase();
        const pageEls = useBoardStore.getState().elements.filter((el) => !el.hidden && !el.containerOnly);
        const matches = q
          ? pageEls.filter((el) => {
              const txt = (el.text || '').toLowerCase();
              const lbl = layerName(el).toLowerCase();
              const pinTag = el.type === 'pin' ? `#${el.pinNumber ?? 1}` : '';
              return txt.includes(q) || lbl.includes(q) || pinTag.includes(q);
            })
          : [];
        const focusMatch = (index: number) => {
          if (matches.length === 0) return;
          const safe = ((index % matches.length) + matches.length) % matches.length;
          setFindIdx(safe);
          const target = matches[safe];
          const b = getBounds(target);
          useBoardStore.getState().setSelectedIds([target.id]);
          stageRef.current?.centerOn({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
        };
        const safeIdx = matches.length > 0 ? ((findIdx % matches.length) + matches.length) % matches.length : 0;
        return (
          <div
            role="search"
            aria-label="Find on canvas"
            className={`fixed top-20 right-4 z-40 flex w-72 items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-xs shadow-2xl ${island}`}
          >
            <IconSearch size={14} stroke={2} className="shrink-0 opacity-60" aria-hidden="true" />
            <input
              ref={findInputRef}
              type="text"
              autoFocus
              value={findQuery}
              placeholder="Find screen, label, or #pin..."
              aria-label="Find on canvas"
              onChange={(e) => {
                const val = e.target.value;
                setFindQuery(val);
                setFindIdx(0);
                const nextQ = val.trim().toLowerCase();
                if (!nextQ) return;
                const first = pageEls.find((el) => {
                  const txt = (el.text || '').toLowerCase();
                  const lbl = layerName(el).toLowerCase();
                  const pinTag = el.type === 'pin' ? `#${el.pinNumber ?? 1}` : '';
                  return txt.includes(nextQ) || lbl.includes(nextQ) || pinTag.includes(nextQ);
                });
                if (first) {
                  const b = getBounds(first);
                  useBoardStore.getState().setSelectedIds([first.id]);
                  stageRef.current?.centerOn({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setFindOpen(false);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  focusMatch(e.shiftKey ? safeIdx - 1 : safeIdx + 1);
                }
              }}
              className="min-w-0 flex-1 bg-transparent py-1 text-xs outline-none placeholder:opacity-50"
            />
            {q && (
              <span className="shrink-0 font-mono text-[10px] opacity-65">
                {matches.length > 0 ? `${safeIdx + 1}/${matches.length}` : '0/0'}
              </span>
            )}
            <AriaButton
              isDisabled={matches.length === 0}
              onPress={() => focusMatch(safeIdx - 1)}
              title="Previous match (Shift+Enter)"
              aria-label="Previous match"
              className={`h-7 w-7 shrink-0 rounded-lg ${hoverItem}`}
            >
              <IconChevronUp size={14} stroke={2} />
            </AriaButton>
            <AriaButton
              isDisabled={matches.length === 0}
              onPress={() => focusMatch(safeIdx + 1)}
              title="Next match (Enter)"
              aria-label="Next match"
              className={`h-7 w-7 shrink-0 rounded-lg ${hoverItem}`}
            >
              <IconChevronDown size={14} stroke={2} />
            </AriaButton>
            <AriaButton
              onPress={() => setFindOpen(false)}
              title="Close search (Esc)"
              aria-label="Close search"
              className={`h-7 w-7 shrink-0 rounded-lg ${hoverItem}`}
            >
              <IconX size={14} stroke={2} />
            </AriaButton>
          </div>
        );
      })()}
      <PwaManager
        pwa={pwa}
        island={island}
        hoverItem={hoverItem}
        iosGuideOpen={iosInstallOpen}
        onCloseIosGuide={() => setIosInstallOpen(false)}
        notify={notify}
      />
      {toast && (
        <div role="status" aria-live="polite" className="pointer-events-none fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#1b1b1f] px-4 py-2 text-xs font-semibold text-white shadow-lg">{toast}</div>
      )}
    </div>
  );
}
