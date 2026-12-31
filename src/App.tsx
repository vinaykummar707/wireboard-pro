import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustmentsHorizontal,
  IconArrowDown,
  IconArrowRight,
  IconArrowsHorizontal,
  IconArrowsLeftRight,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconArrowsVertical,
  IconArrowUp,
  IconArrowUpRight,
  IconBan,
  IconBorderAll,
  IconBorderCornerPill,
  IconBorderCornerRounded,
  IconBorderCornerSquare,
  IconBoxAlignTopLeft,
  IconCircle,
  IconCircleHalf2,
  IconCommand,
  IconCompass,
  IconCopy,
  IconCornerUpRight,
  IconCreditCard,
  IconDeviceMobile,
  IconDiamond,
  IconDimensions,
  IconDots,
  IconDownload,
  IconDropletHalf2,
  IconDropletOff,
  IconEdit,
  IconEraser,
  IconEye,
  IconEyeOff,
  IconFileText,
  IconForms,
  IconFrame,
  IconGridDots,
  IconHandStop,
  IconHighlight,
  IconLayersIntersect,
  IconLayersOff,
  IconLayersUnion,
  IconLayout,
  IconLayoutAlignBottom,
  IconLayoutAlignCenter,
  IconLayoutAlignLeft,
  IconLayoutAlignMiddle,
  IconLayoutAlignRight,
  IconLayoutAlignTop,
  IconLayoutBoard,
  IconLayoutColumns,
  IconLayoutDistributeHorizontal,
  IconLayoutDistributeVertical,
  IconLayoutGrid,
  IconLayoutRows,
  IconLineDashed,
  IconLineDotted,
  IconLinkOff,
  IconLock,
  IconLockOpen,
  IconMagnet,
  IconMessage,
  IconMinus,
  IconMoon,
  IconNote,
  IconPaletteOff,
  IconPencil,
  IconPhoto,
  IconPin,
  IconPlus,
  IconPointer,
  IconPointFilled,
  IconPower,
  IconRotateClockwise,
  IconScribble,
  IconSearch,
  IconShape,
  IconSlash,
  IconSpace,
  IconSparkles,
  IconSquare,
  IconSquareDashed,
  IconStack2,
  IconSun,
  IconTextDecrease,
  IconTextIncrease,
  IconTrash,
  IconTriangle,
  IconTypography,
  IconVectorSpline,
  IconWand,
  IconWriting,
  IconX,
  IconZoomIn,
  IconZoomOut,
} from '@tabler/icons-react';
import { useShallow } from 'zustand/react/shallow';
import { CanvasStage, type CanvasStageHandle } from './components/CanvasStage';
import { CanvasZoomReadout, HistoryControls } from './components/BoardControls';
import { flushBoardSave, getBoardDocument, useBoardStore } from './store/useBoardStore';
import { readBoardBackup, writeBoardBackup, type PersistedBoard } from './store/boardStorage';
import { WIREFRAMES } from './data/wireframes';
import { makeEl } from './data/templates';
import { getBounds, isEditableText, screenToWorld, syncBoundConnectors } from './utils/geometry';
import { cloneElements, deleteElements, detachFromFrame, duplicateElements } from './utils/boardElements';
import { exportElementsToSvg } from './utils/exportSvg';
import { ungroupWireframe } from './utils/ungroup';
import {
  DEFAULT_AUTO_LAYOUT,
  adoptFrameChildren,
  applyAutoLayout,
  reorderChildInFrame,
} from './utils/autoLayout';
import { AriaButton, AriaModal, AriaPopover, AriaSearch, AriaSelect, AriaToggle, AriaToolbar } from './components/EditorUI';
import {
  HAND_FONTS,
  type ArrowHead,
  type AutoLayoutAlign,
  type AutoLayoutDirection,
  type AutoLayoutJustify,
  type CanvasElement,
  type ChildAlignSelf,
  type ChildLayoutPosition,
  type ConnectorStyle,
  type FrameAutoLayout,
  type GridMode,
  type HandFontId,
  type StrokeStyle,
  type ToolType,
  type WireCategory,
} from './types/canvas';

const STROKE_COLORS = ['#0f172a', '#4f46e5', '#0284c7', '#059669', '#d97706', '#dc2626', '#64748b'];
function layerName(el: CanvasElement) {
  const name = WIREFRAMES.find((widget) => widget.id === el.type)?.name ?? el.type.replace(/-/g, ' ');
  const title = el.text?.split('\n').find((line) => line.trim())?.trim();
  return title ? `${title} (${name})` : name;
}

const FILL_COLORS = ['transparent', '#ffffff', '#fef08a', '#bbf7d0', '#bae6fd', '#e0e7ff', '#fecaca', '#f1f5f9'];
const PAGE_BG_PASTELS: { id: string; label: string; color: string }[] = [
  { id: 'cream', label: 'Warm Cream', color: '#fdf8ef' },
  { id: 'peach', label: 'Soft Peach', color: '#fff1e6' },
  { id: 'butter', label: 'Butter Yellow', color: '#fefce8' },
  { id: 'mint', label: 'Mint Mist', color: '#ecfdf5' },
  { id: 'sky', label: 'Sky Mist', color: '#eff6ff' },
  { id: 'lavender', label: 'Lavender Haze', color: '#f3f0ff' },
  { id: 'rose', label: 'Blush Rose', color: '#fdf2f4' },
  { id: 'fog', label: 'Cool Fog', color: '#f1f5f9' },
];

export default function App() {
  const store = useBoardStore(useShallow((state) => ({
    theme: state.theme,
    canvasFont: state.canvasFont,
    gridMode: state.gridMode,
    pageBackground: state.pageBackground,
    sketchMode: state.sketchMode,
    selectedIds: state.selectedIds,
    elements: state.elements,
    style: state.style,
    tool: state.tool,
    pages: state.pages,
    activePageId: state.activePageId,
    snapToGrid: state.snapToGrid,
    saveError: state.saveError,
    loadWarning: state.loadWarning,
    addPage: state.addPage,
    clearBoard: state.clearBoard,
    commitHistory: state.commitHistory,
    cycleGrid: state.cycleGrid,
    deletePage: state.deletePage,
    loadTemplate: state.loadTemplate,
    renamePage: state.renamePage,
    setCamera: state.setCamera,
    setCanvasFont: state.setCanvasFont,
    setElements: state.setElements,
    setGridMode: state.setGridMode,
    setPageBackground: state.setPageBackground,
    setSelectedIds: state.setSelectedIds,
    setTheme: state.setTheme,
    setTool: state.setTool,
    switchPage: state.switchPage,
    toggleSketchMode: state.toggleSketchMode,
    toggleSnap: state.toggleSnap,
    updateStyle: state.updateStyle,
  })));
  const { theme, canvasFont, gridMode, sketchMode, selectedIds, elements } = store;
  const activeFontFamily = useMemo(
    () => HAND_FONTS.find((f) => f.id === canvasFont)?.family || HAND_FONTS[0].family,
    [canvasFont]
  );
  const stageRef = useRef<CanvasStageHandle | null>(null);
  const zoomLabelRef = useRef<HTMLButtonElement | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wfCat, setWfCat] = useState<'all' | 'frames' | 'nav' | 'forms' | 'cards' | 'layouts' | 'templates'>('all');
  const [wfFidelity, setWfFidelity] = useState<'all' | 'mid' | 'core'>('all');
  const [wfQuery, setWfQuery] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<PersistedBoard | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const backupReadRef = useRef(0);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);
  const [layerFocusId, setLayerFocusId] = useState<string | null>(null);
  const layerButtonsRef = useRef(new Map<string, HTMLButtonElement>());
  const layersToggleRef = useRef<HTMLButtonElement | null>(null);
  const layersReturnRef = useRef<HTMLElement | null>(null);
  const layersHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const commandResultsRef = useRef<HTMLDivElement | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [pageNameDraft, setPageNameDraft] = useState('');

  const fitContent = useCallback(() => stageRef.current?.fitContent(), []);
  const updateZoomPreview = useCallback((zoom: number) => {
    if (zoomLabelRef.current) zoomLabelRef.current.textContent = Math.round(zoom * 100) + '%';
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2000);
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

  const insertImageFromFile = useCallback((file: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const pageId = useBoardStore.getState().activePageId;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        if (useBoardStore.getState().activePageId !== pageId) return;
        const maxW = 420;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const w = Math.max(80, Math.round(img.naturalWidth * scale));
        const h = Math.max(60, Math.round(img.naturalHeight * scale));
        const center = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, useBoardStore.getState().camera);
        const st = useBoardStore.getState();
        const el = makeEl('image', {
          x: Math.round(center.x - w / 2),
          y: Math.round(center.y - h / 2),
          w,
          h,
          stroke: 'transparent',
          fill: 'transparent',
          radius: 8,
          imageSrc: dataUrl,
          text: file.name.replace(/\.[^.]+$/, '') || 'Image',
        });
        st.setElements([...st.elements, el], true);
        st.setSelectedIds([el.id]);
        st.setTool('select');
        notify('Image added');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }, []);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) {
            e.preventDefault();
            insertImageFromFile(f);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('paste', onPaste);
    };
  }, [insertImageFromFile]);

  const openLayers = useCallback((origin: HTMLElement | null) => {
    layersReturnRef.current = origin;
    const current = useBoardStore.getState();
    const id = current.selectedIds[0] ?? current.elements.at(-1)?.id ?? null;
    setLayerFocusId(id);
    setLayersOpen(true);
    requestAnimationFrame(() => {
      const row = id && layerButtonsRef.current.get(id);
      (row || layersHeadingRef.current)?.focus();
    });
  }, []);

  const closeLayers = () => {
    setLayersOpen(false);
    const origin = layersReturnRef.current;
    if (origin?.isConnected) origin.focus();
    else layersToggleRef.current?.focus();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (e.defaultPrevented || target?.isContentEditable || target?.closest('input, textarea, select, [role="dialog"]')) return;
      const st = useBoardStore.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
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
      const keyMap: Record<string, ToolType> = {
        '1': 'select', 'v': 'select',
        '2': 'hand', 'h': 'hand',
        '3': 'pen', 'p': 'pen',
        '4': 'rect', 'r': 'rect',
        '5': 'ellipse', 'o': 'ellipse',
        '6': 'diamond', 'd': 'diamond',
        '7': 'arrow', 'a': 'arrow', 'l': 'arrow',
        '8': 'text', 't': 'text',
        '9': 'sticky', 'e': 'eraser',
        'f': 'frame', 'k': 'laser',
      };
      if (e.key.toLowerCase() === 'i' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        fileInputRef.current?.click();
        return;
      }
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped && !e.metaKey && !e.ctrlKey && !e.altKey) {
        st.setTool(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [removeElements]);

  const insertWireframe = (defId: string) => {
    const def = WIREFRAMES.find((w) => w.id === defId);
    if (!def) return;
    const c = stageRef.current?.center() ?? screenToWorld(window.innerWidth / 2, window.innerHeight / 2, useBoardStore.getState().camera);
    const el = makeEl(def.id, {
      x: Math.round(c.x - def.w / 2), y: Math.round(c.y - def.h / 2),
      w: def.w, h: def.h, fill: def.defaultFill || '#ffffff', text: def.text,
    });
    store.setElements([...store.elements, el], true);
    store.setSelectedIds([el.id]);
    store.setTool('select');
    setDrawerOpen(false);
    notify('Added ' + def.name);
  };

  const handleGroup = () => {
    if (store.selectedIds.length < 2) return;
    const gid = 'grp_' + Date.now();
    store.setElements(
      store.elements.map((el) => (store.selectedIds.includes(el.id) ? { ...el, groupId: gid } : el)),
      true
    );
    notify(`Grouped ${store.selectedIds.length} elements`);
  };

  const handleUngroup = () => {
    if (store.selectedIds.length === 0) return;
    const selectedEls = store.elements.filter((el) => store.selectedIds.includes(el.id));
    // Case A: Single wireframe / mid-fi element -> decompose into editable inner elements
    if (selectedEls.length === 1 && selectedEls[0].type.startsWith('wf-')) {
      const target = selectedEls[0];
      const children = ungroupWireframe(target, store.theme, activeFontFamily, sketchMode);
      if (children.length === 0) return;
      const idx = store.elements.findIndex((el) => el.id === target.id);
      const next = [...store.elements.slice(0, idx), ...children, ...store.elements.slice(idx + 1)];
      store.setElements(next, true);
      store.setSelectedIds(children.slice(1).map((c) => c.id));
      notify(`Ungrouped into ${children.length - 1} editable elements`);
      return;
    }
    // Case B: Grouped elements -> clear groupId so each part edits independently
    const gids = new Set(selectedEls.map((el) => el.groupId).filter(Boolean));
    if (gids.size > 0) {
      store.setElements(
        store.elements.map((el) => (el.groupId && gids.has(el.groupId) ? { ...el, groupId: undefined } : el)),
        true
      );
      notify('Ungrouped elements');
    }
  };

  const TablerGroupIcon = <IconLayersUnion size={20} stroke={2} />;
  const TablerUngroupIcon = <IconLayersOff size={20} stroke={2} />;

  const selectedElsForGrp = store.elements.filter((el) => store.selectedIds.includes(el.id));
  const canUngroup =
    (selectedElsForGrp.length === 1 && selectedElsForGrp[0].type.startsWith('wf-') && !selectedElsForGrp[0].locked) ||
    selectedElsForGrp.some((el) => Boolean(el.groupId));
  const canGroup = !canUngroup && selectedElsForGrp.length >= 2;
  const showGrpToggle = canUngroup || canGroup;

  const selectedEl = store.selectedIds.length === 1 ? store.elements.find((e) => e.id === store.selectedIds[0]) : undefined;
  const parentAutoFrame = selectedEl?.parentFrameId
    ? store.elements.find((e) => e.id === selectedEl.parentFrameId && e.type === 'frame' && e.autoLayout?.enabled)
    : undefined;

  const updateFrameAutoLayout = (frameId: string, patch: Partial<FrameAutoLayout>, commit = true) => {
    const next = cloneElements(store.elements);
    const frame = next.find((e) => e.id === frameId);
    if (!frame || frame.type !== 'frame') return;
    const wasEnabled = Boolean(frame.autoLayout?.enabled);
    const merged: FrameAutoLayout = { ...DEFAULT_AUTO_LAYOUT, ...(frame.autoLayout || {}), ...patch };
    frame.autoLayout = merged;
    if (!wasEnabled && merged.enabled) {
      adoptFrameChildren(next, frameId);
    }
    if (merged.enabled) {
      applyAutoLayout(next);
    }
    store.setElements(next, commit);
  };

  const updateChildLayout = (
    childId: string,
    patch: { layoutPosition?: ChildLayoutPosition; alignSelf?: ChildAlignSelf; flexGrow?: CanvasElement['flexGrow']; detach?: boolean },
    commit = true
  ) => {
    const next = cloneElements(store.elements);
    const child = next.find((e) => e.id === childId);
    if (!child) return;
    if (patch.detach) {
      detachFromFrame(child);
    } else {
      if (patch.layoutPosition !== undefined) child.layoutPosition = patch.layoutPosition;
      if (patch.alignSelf !== undefined) child.alignSelf = patch.alignSelf;
      if (patch.flexGrow !== undefined) child.flexGrow = patch.flexGrow;
    }
    applyAutoLayout(next);
    store.setElements(next, commit);
  };

  const reorderSelectedChild = (childId: string, delta: -1 | 1) => {
    const next = reorderChildInFrame(store.elements, childId, delta);
    if (next !== store.elements) store.setElements(next, true);
  };
  const curStroke = selectedEl ? selectedEl.stroke : store.style.stroke;
  const curFill = selectedEl ? selectedEl.fill : store.style.fill;
  const curWidth = selectedEl ? (selectedEl.strokeWidth || 2) : store.style.strokeWidth;
  const curDash = selectedEl ? (selectedEl.strokeStyle || 'solid') : store.style.strokeStyle;
  const curArrow = selectedEl ? (selectedEl.arrowHead ?? (selectedEl.type === 'arrow' ? 'arrow' : 'none')) : store.style.arrowHead;
  const curConn: ConnectorStyle = selectedEl ? (selectedEl.connectorStyle || 'straight') : store.style.connectorStyle;

  const alignSelected = (mode: 'left' | 'center-h' | 'right' | 'top' | 'middle-v' | 'bottom' | 'dist-h' | 'dist-v') => {
    const selSet = new Set(store.selectedIds);
    const list = store.elements.filter((e) => selSet.has(e.id) && !e.locked);
    if (list.length < 2) return;
    const boxes = list.map((el) => ({ el, b: getBounds(el) }));
    const minX = Math.min(...boxes.map((x) => x.b.x));
    const maxX = Math.max(...boxes.map((x) => x.b.x + x.b.w));
    const minY = Math.min(...boxes.map((x) => x.b.y));
    const maxY = Math.max(...boxes.map((x) => x.b.y + x.b.h));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const deltas = new Map<string, { dx: number; dy: number }>();

    if (mode === 'dist-h' && boxes.length >= 3) {
      const sorted = [...boxes].sort((a, b) => a.b.x - b.b.x);
      const totalW = sorted.reduce((s, x) => s + x.b.w, 0);
      const gap = (maxX - minX - totalW) / (sorted.length - 1);
      let cursor = minX;
      sorted.forEach(({ el, b }) => {
        deltas.set(el.id, { dx: cursor - b.x, dy: 0 });
        cursor += b.w + gap;
      });
    } else if (mode === 'dist-v' && boxes.length >= 3) {
      const sorted = [...boxes].sort((a, b) => a.b.y - b.b.y);
      const totalH = sorted.reduce((s, x) => s + x.b.h, 0);
      const gap = (maxY - minY - totalH) / (sorted.length - 1);
      let cursor = minY;
      sorted.forEach(({ el, b }) => {
        deltas.set(el.id, { dx: 0, dy: cursor - b.y });
        cursor += b.h + gap;
      });
    } else {
      boxes.forEach(({ el, b }) => {
        let dx = 0, dy = 0;
        if (mode === 'left') dx = minX - b.x;
        else if (mode === 'center-h') dx = midX - (b.x + b.w / 2);
        else if (mode === 'right') dx = maxX - (b.x + b.w);
        else if (mode === 'top') dy = minY - b.y;
        else if (mode === 'middle-v') dy = midY - (b.y + b.h / 2);
        else if (mode === 'bottom') dy = maxY - (b.y + b.h);
        deltas.set(el.id, { dx, dy });
      });
    }
    const next = store.elements.map((el) => {
      const d = deltas.get(el.id);
      if (!d) return el;
      return {
        ...el,
        x: el.x + d.dx,
        y: el.y + d.dy,
        ...(el.x2 !== undefined ? { x2: el.x2 + d.dx } : {}),
        ...(el.y2 !== undefined ? { y2: el.y2 + d.dy } : {}),
        ...(el.points ? { points: el.points.map((p) => ({ x: p.x + d.dx, y: p.y + d.dy })) } : {}),
      };
    });
    syncBoundConnectors(next);
    store.setElements(next, true);
  };
  const curRadius = selectedEl ? (selectedEl.radius !== undefined ? selectedEl.radius : 10) : store.style.radius;
  const curFontSize = selectedEl ? (selectedEl.fontSize || 14) : store.style.fontSize;
  const curOpacity = selectedEl ? (selectedEl.opacity ?? 1) : store.style.opacity;
  const tools: { id: ToolType; icon: React.ReactNode; label: string; keyHint?: string; dividerAfter?: boolean }[] = [
    // Navigation & Selection
    { id: 'select', icon: <IconPointer size={20} stroke={2} />, label: 'Select (1)', keyHint: '1' },
    { id: 'hand', icon: <IconHandStop size={20} stroke={2} />, label: 'Pan (2)', keyHint: '2', dividerAfter: true },
    // Freehand & Erase
    { id: 'pen', icon: <IconPencil size={20} stroke={2} />, label: 'Pen (3)', keyHint: '3' },
    { id: 'highlighter', icon: <IconHighlight size={20} stroke={2} />, label: 'Highlighter' },
    { id: 'eraser', icon: <IconEraser size={20} stroke={2} />, label: 'Eraser (E)', dividerAfter: true },
    // Shapes
    { id: 'rect', icon: <IconSquare size={20} stroke={2} />, label: 'Rectangle (4)', keyHint: '4' },
    { id: 'ellipse', icon: <IconCircle size={20} stroke={2} />, label: 'Ellipse (5)', keyHint: '5' },
    { id: 'diamond', icon: <IconDiamond size={20} stroke={2} />, label: 'Diamond (6)', keyHint: '6' },
    { id: 'triangle', icon: <IconTriangle size={20} stroke={2} />, label: 'Triangle' },
    { id: 'callout', icon: <IconMessage size={20} stroke={2} />, label: 'Callout', dividerAfter: true },
    // Connectors & Annotations
    { id: 'arrow', icon: <IconArrowUpRight size={20} stroke={2} />, label: 'Line / Arrow (7)', keyHint: '7' },
    { id: 'text', icon: <IconTypography size={20} stroke={2} />, label: 'Text (8)', keyHint: '8' },
    { id: 'sticky', icon: <IconNote size={20} stroke={2} />, label: 'Sticky Note (9)', keyHint: '9', dividerAfter: true },
    // Containers, Media & Presentation
    { id: 'frame', icon: <IconFrame size={20} stroke={2} />, label: 'Frame / Section (F)', keyHint: 'F' },
    { id: 'image', icon: <IconPhoto size={20} stroke={2} />, label: 'Upload Image (I)', keyHint: 'I' },
    { id: 'laser', icon: <IconSparkles size={20} stroke={2} />, label: 'Laser Pointer (K)', keyHint: 'K', dividerAfter: true },
  ];

  const wfMenu: { id: 'all' | 'frames' | 'nav' | 'forms' | 'cards' | 'layouts' | 'templates'; label: string; cats?: string[]; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All', icon: <IconStack2 size={16} stroke={2} /> },
    { id: 'frames', label: 'Frames', cats: ['frames'], icon: <IconDeviceMobile size={16} stroke={2} /> },
    { id: 'nav', label: 'Navigation', cats: ['nav', 'mf-nav'], icon: <IconCompass size={16} stroke={2} /> },
    { id: 'forms', label: 'Forms', cats: ['inputs', 'mf-forms'], icon: <IconForms size={16} stroke={2} /> },
    { id: 'cards', label: 'Cards & Data', cats: ['content', 'mf-cards', 'mf-data'], icon: <IconCreditCard size={16} stroke={2} /> },
    { id: 'layouts', label: 'Sections', cats: ['overlays', 'mf-layouts'], icon: <IconLayout size={16} stroke={2} /> },
    { id: 'templates', label: 'Starter Flows', icon: <IconLayoutGrid size={16} stroke={2} /> },
  ];
  const qNorm = wfQuery.trim().toLowerCase();
  const activeMenu = wfMenu.find((m) => m.id === wfCat) || wfMenu[0];
  const filteredWf = useMemo(() => {
    if (wfCat === 'templates' && !qNorm) return [];
    return WIREFRAMES.filter((w) => {
      const isMid = w.fidelity === 'mid';
      if (wfFidelity === 'mid' && !isMid) return false;
      if (wfFidelity === 'core' && isMid) return false;
      const matchCat = qNorm || wfCat === 'all' || !activeMenu.cats ? true : activeMenu.cats.includes(w.cat);
      const matchQ = !qNorm || w.name.toLowerCase().includes(qNorm) || w.cat.toLowerCase().includes(qNorm) || (isMid && 'mid-fi mid fidelity'.includes(qNorm));
      return matchCat && matchQ;
    });
  }, [wfCat, wfFidelity, qNorm, activeMenu]);

  const closeExport = () => {
    backupReadRef.current++;
    setPendingRestore(null);
    setBackupError(null);
    setExportOpen(false);
  };

  const download = (content: string, type: string, filename: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportSvg = async () => {
    const opened = backupReadRef.current;
    const current = useBoardStore.getState();
    try {
      await document.fonts.ready;
      if (backupReadRef.current !== opened) return;
      const font = HAND_FONTS.find((item) => item.id === current.canvasFont)?.family;
      const svg = exportElementsToSvg(current.elements, {
        theme: current.theme,
        sketchMode: current.sketchMode,
        font,
        background: current.pageBackground || (current.theme === 'dark' ? '#121215' : '#f8f9fa'),
      });
      download(svg, 'image/svg+xml', 'wireboard-pro.svg');
      closeExport();
      notify('Exported Vector SVG');
    } catch {
      setBackupError('The SVG could not be exported.');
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

  const layerTabId = store.elements.some((el) => el.id === layerFocusId) ? layerFocusId : store.elements.at(-1)?.id;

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
      onDragOver={(e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); }}
      onDrop={(e) => {
        const f = e.dataTransfer?.files?.[0];
        if (f && f.type.startsWith('image/')) {
          e.preventDefault();
          insertImageFromFile(f);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) insertImageFromFile(f);
          e.target.value = '';
        }}
      />
      <CanvasStage
        ref={stageRef}
        openLayers={openLayers}
        updateZoomPreview={updateZoomPreview}
        removeElements={removeElements}
        elementLabel={layerName}
      />

      {/* TOP HEADER: Centered Drawing Tools Dock (grouped + Library Popover aligned bottom-end under toolbar) */}
      <header className="pointer-events-none fixed top-4 left-4 right-4 z-30 flex items-center justify-center">
        {/* Top-Center: Floating Tool Island */}
        <AriaToolbar
          aria-label="Drawing tools"
          style={{ WebkitOverflowScrolling: 'touch' }}
          className={`pointer-events-auto flex min-w-0 max-w-full items-center gap-1 overflow-x-auto touch-pan-x no-scrollbar rounded-2xl border p-2 ${island}`}
        >
          {tools.map((t) => {
            const isSel = store.tool === t.id;
            return (
              <React.Fragment key={t.id}>
                <AriaToggle
                  isSelected={isSel}
                  onChange={() => { if (t.id === 'image') { fileInputRef.current?.click(); } else { store.setTool(t.id); } }}
                  title={t.label}
                  className={`relative h-10 w-10 shrink-0 rounded-xl ${isSel ? activePill : hoverItem}`}
                >
                  {t.icon}
                  {t.keyHint && (
                    <span className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${isSel ? 'text-white/90' : 'opacity-45'}`}>
                      {t.keyHint}
                    </span>
                  )}
                </AriaToggle>
                {t.dividerAfter && <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />}
              </React.Fragment>
            );
          })}
          <AriaPopover
            isDark={isDark}
            isOpen={drawerOpen}
            onOpenChange={setDrawerOpen}
            placement="bottom end"
            offset={14}
            title={`Wireframe Library (${WIREFRAMES.length})`}
            aria-label="Wireframe Library"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${drawerOpen ? activePill : hoverItem}`}
            popoverClassName="flex h-[min(560px,calc(100vh-140px))] w-[min(540px,calc(100vw-32px))] flex-col overflow-hidden p-0"
            trigger={<IconLayoutGrid size={20} stroke={2} />}
          >
            {(close) => (
              <div className="flex h-full min-h-0 flex-col overflow-hidden">
                {/* Clean Top Bar: Title + Fidelity Switch + Search + Close */}
                <div className={`flex flex-wrap items-center gap-2 border-b px-3.5 py-2.5 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
                  <span className="text-sm font-bold tracking-tight">Library</span>

                  {/* Minimal Fidelity Segmented Icon Control */}
                  <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${isDark ? 'bg-[#18181d]' : 'bg-[#f2f2f8]'}`}>
                    {([
                      { id: 'all', title: 'All Elements', icon: <IconLayersIntersect size={15} stroke={2} /> },
                      { id: 'mid', title: 'Mid-Fi Elements', icon: <IconSparkles size={15} stroke={2} /> },
                      { id: 'core', title: 'Core Elements', icon: <IconShape size={15} stroke={2} /> },
                    ] as const).map((tab) => (
                      <AriaToggle
                        key={tab.id}
                        isSelected={wfFidelity === tab.id}
                        onChange={() => { setWfFidelity(tab.id); if (wfCat === 'templates') setWfCat('all'); }}
                        title={tab.title}
                        aria-label={tab.title}
                        className={`h-7 w-8 rounded-md ${wfFidelity === tab.id ? 'bg-[#6965db] text-white shadow-xs' : 'opacity-65 hover:opacity-100'}`}
                      >
                        {tab.icon}
                      </AriaToggle>
                    ))}
                  </div>

                  <div className="ml-auto flex items-center gap-1.5">
                    <AriaSearch
                      value={wfQuery}
                      onChange={setWfQuery}
                      placeholder="Search..."
                      isDark={isDark}
                      icon={<IconSearch size={15} stroke={2} className="shrink-0 opacity-50" />}
                      clearIcon={<IconX size={14} stroke={2} />}
                    />
                    <AriaButton onPress={close} title="Close Library" className={`h-8 w-8 shrink-0 rounded-lg ${hoverItem}`}>
                      <IconX size={17} stroke={2} />
                    </AriaButton>
                  </div>
                </div>

                {/* Clean Split Body: Left Category Side Menu + Right Elements Grid */}
                <div className="flex flex-1 min-h-0 overflow-hidden">
                  <nav aria-label="Library categories" className={`flex w-36 shrink-0 flex-col gap-0.5 overflow-y-auto border-r p-2 sm:w-40 ${isDark ? 'border-[#34343f] bg-[#1a1a20]' : 'border-[#e6e6ef] bg-[#fafafe]'}`}>
                    {wfMenu.map((item) => {
                      const active = !qNorm && wfCat === item.id;
                      return (
                        <React.Fragment key={item.id}>
                          {item.id === 'templates' && <div className={`my-1.5 h-px ${divider}`} />}
                          <AriaToggle
                            isSelected={active}
                            onChange={() => { setWfCat(item.id); setWfQuery(''); }}
                            className={`flex w-full justify-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium ${active ? `${activePill} font-semibold` : hoverItem}`}
                          >
                            <span className={`shrink-0 ${active ? '' : 'opacity-65'}`}>{item.icon}</span>
                            <span className="truncate">{item.label}</span>
                          </AriaToggle>
                        </React.Fragment>
                      );
                    })}
                  </nav>

                  <div className="flex-1 overflow-y-auto p-3">
                    {wfCat === 'templates' && !qNorm ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        {([
                          { id: 'mobile' as const, title: 'Mobile Flow', desc: 'iPhone screens & connectors' },
                          { id: 'tablet' as const, title: 'Tablet Dashboard', desc: 'Landscape workspace & KPIs' },
                          { id: 'web' as const, title: 'Web App', desc: 'Browser window & navigation' },
                          { id: 'ecosystem' as const, title: 'Cross-Device', desc: 'Phone, tablet & desktop flow' },
                        ]).map((tpl) => (
                          <AriaButton
                            key={tpl.id}
                            onPress={() => { store.loadTemplate(tpl.id); fitContent(); close(); notify(`Loaded ${tpl.title}`); }}
                            className={`flex-col items-start gap-1 rounded-xl border p-3.5 text-left hover:border-[#6965db] hover:shadow-xs ${isDark ? 'border-[#34343f] bg-[#1a1a20]' : 'border-[#e6e6ef] bg-white'}`}
                          >
                            <span className="text-xs font-semibold">{tpl.title}</span>
                            <span className="text-[11px] opacity-60">{tpl.desc}</span>
                          </AriaButton>
                        ))}
                      </div>
                    ) : filteredWf.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center opacity-55">
                        <IconSearch size={20} stroke={2} />
                        <span className="text-xs font-medium">No matching elements</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {filteredWf.map((wf) => (
                          <AriaButton
                            key={wf.id}
                            onPress={() => insertWireframe(wf.id)}
                            title={wf.name}
                            className={`flex-col gap-2 rounded-xl border p-2.5 hover:border-[#6965db] hover:shadow-xs ${isDark ? 'border-[#34343f] bg-[#1a1a20] text-[#e3e3ea]' : 'border-[#e6e6ef] bg-white text-[#1b1b1f]'}`}
                          >
                            <svg viewBox="0 0 60 44" className="h-11 w-full" fill="none" stroke="currentColor" strokeWidth="1.5" dangerouslySetInnerHTML={{ __html: wf.svg }} />
                            <span className="w-full truncate text-center text-[11px] font-medium leading-tight opacity-85">{wf.name}</span>
                          </AriaButton>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </AriaPopover>
        </AriaToolbar>
      </header>

      {/* LEFT VERTICAL UTILITY STRIP: Workspace, Canvas Appearance, Export & Clear */}
      <aside className="pointer-events-none fixed top-1/2 left-4 z-30 -translate-y-1/2">
        <AriaToolbar
          aria-label="Board utilities"
          className={`pointer-events-auto flex max-h-[calc(100vh-160px)] flex-col items-center gap-1 overflow-y-auto no-scrollbar rounded-2xl border p-2 ${island}`}
        >
          <AriaPopover
            isDark={isDark}
            placement="right"
            title={`Pages (${store.pages.length})`}
            aria-label="Board pages"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="w-56 p-2.5"
            trigger={<IconFileText size={20} stroke={2} />}
          >
            {(close) => (
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between px-1">
                  <span className="font-bold opacity-70">Pages ({store.pages.length})</span>
                  <AriaButton
                    onPress={() => { store.addPage(); notify('New page created'); close(); }}
                    title="Add page"
                    className="h-7 w-7 rounded-lg bg-[#6965db] text-white hover:bg-[#5b57d1]"
                  >
                    <IconPlus size={15} stroke={2.2} />
                  </AriaButton>
                </div>
                <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
                  {store.pages.map((p) => {
                    const isAct = p.id === store.activePageId;
                    return (
                      <div key={p.id} className={`flex items-center gap-1 rounded-lg px-2 py-1 ${isAct ? activePill : hoverItem}`}>
                        {renamingPageId === p.id ? (
                          <input
                            autoFocus
                            value={pageNameDraft}
                            onChange={(e) => setPageNameDraft(e.target.value)}
                            onBlur={() => { store.renamePage(p.id, pageNameDraft); setRenamingPageId(null); }}
                            onKeyDown={(e) => { if (e.key === 'Enter') { store.renamePage(p.id, pageNameDraft); setRenamingPageId(null); } }}
                            className="w-full bg-transparent text-xs font-semibold outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => { store.switchPage(p.id); close(); }}
                            onDoubleClick={() => { setRenamingPageId(p.id); setPageNameDraft(p.name); }}
                            className="flex-1 truncate text-left font-medium"
                          >
                            {p.name}
                          </button>
                        )}
                        <span className="text-[10px] opacity-70">{isAct ? elements.length : p.elements.length}</span>
                        {store.pages.length > 1 && (
                          <AriaButton
                            aria-label={`Delete ${p.name}`}
                            onPress={() => store.deletePage(p.id)}
                            className="h-6 w-6 rounded p-0.5 opacity-75 hover:text-rose-500 hover:opacity-100"
                          >
                            <IconX size={13} stroke={2} />
                          </AriaButton>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </AriaPopover>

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

          <AriaPopover
            isDark={isDark}
            placement="right"
            title="Page background & grid style"
            aria-label="Page background and grid style"
            triggerClassName={`relative h-10 w-10 shrink-0 rounded-xl ${store.pageBackground ? activePill : hoverItem}`}
            popoverClassName="w-64 p-3"
            trigger={
              <span className="relative inline-flex items-center justify-center">
                <IconGridDots size={20} stroke={2} />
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
                  {store.pageBackground && (
                    <AriaButton
                      onPress={() => store.setPageBackground(undefined)}
                      title="Reset background"
                      aria-label="Reset background"
                      className={`h-6 w-6 rounded-md ${hoverItem}`}
                    >
                      <IconRotateClockwise size={14} stroke={2} />
                    </AriaButton>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  <AriaButton
                    onPress={() => store.setPageBackground(undefined)}
                    title={isDark ? 'Theme Default (Dark)' : 'Theme Default (Light)'}
                    aria-label="Default theme background"
                    className={`h-9 w-full rounded-xl border-2 ${!store.pageBackground ? 'border-[#6965db] ring-2 ring-[#6965db]/30' : isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
                  >
                    <IconPaletteOff size={16} stroke={2} className="opacity-75" />
                  </AriaButton>
                  {PAGE_BG_PASTELS.map((p) => {
                    const isSel = store.pageBackground === p.color;
                    return (
                      <AriaButton
                        key={p.id}
                        onPress={() => store.setPageBackground(p.color)}
                        title={p.label}
                        aria-label={p.label}
                        className={`h-9 w-full rounded-xl border-2 ${isSel ? 'scale-105 border-[#6965db] ring-2 ring-[#6965db]/30' : 'border-transparent hover:border-[#6965db]/40'}`}
                      >
                        <span className="h-5 w-5 rounded-md border border-black/15 shadow-xs" style={{ backgroundColor: p.color }} />
                      </AriaButton>
                    );
                  })}
                </div>
              </div>

              <div className={`h-px w-full ${divider}`} />

              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Background Style</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { id: 'dots' as GridMode, label: 'Dotted', icon: <IconDots size={18} stroke={2} /> },
                    { id: 'lines' as GridMode, label: 'Grid', icon: <IconBorderAll size={18} stroke={2} /> },
                    { id: 'cross' as GridMode, label: 'Cross', icon: <IconPlus size={18} stroke={2} /> },
                    { id: 'none' as GridMode, label: 'Plain', icon: <IconSquareDashed size={18} stroke={2} /> },
                  ]).map((opt) => {
                    const isSel = gridMode === opt.id;
                    return (
                      <AriaToggle
                        key={opt.id}
                        isSelected={isSel}
                        onChange={() => store.setGridMode(opt.id)}
                        title={opt.label}
                        aria-label={opt.label}
                        className={`h-10 w-full rounded-xl ${isSel ? activePill : hoverItem}`}
                      >
                        {opt.icon}
                      </AriaToggle>
                    );
                  })}
                </div>
              </div>
            </div>
          </AriaPopover>

          <AriaToggle
            isSelected={sketchMode}
            onChange={() => { store.toggleSketchMode(); notify(!sketchMode ? 'Low-Fi Sketch Mode On' : 'Clean Mode On'); }}
            title={sketchMode ? 'Low-Fi Sketch Mode: On' : 'Low-Fi Sketch Mode: Off'}
            aria-label="Toggle Low-Fi Sketch Mode"
            className={`h-10 w-10 shrink-0 rounded-xl ${sketchMode ? activePill : hoverItem}`}
          >
            <IconScribble size={20} stroke={2} />
          </AriaToggle>

          <AriaButton
            onPress={() => store.setTheme(isDark ? 'light' : 'dark')}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
          >
            {isDark ? <IconSun size={20} stroke={2} /> : <IconMoon size={20} stroke={2} />}
          </AriaButton>

          <div className={`my-1 h-px w-6 shrink-0 ${divider}`} />

          <AriaButton
            onPress={() => setExportOpen(true)}
            title="Export or restore board"
            className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
          >
            <IconDownload size={20} stroke={2} />
          </AriaButton>

          <AriaButton
            onPress={() => { store.clearBoard(); notify('Board cleared'); }}
            title="Clear Board"
            className="h-10 w-10 shrink-0 rounded-xl text-rose-500 hover:bg-rose-500/10"
          >
            <IconTrash size={20} stroke={2} />
          </AriaButton>
        </AriaToolbar>
      </aside>

      {/* BOTTOM DOCK: Zoom + History (left / top-stack on mobile) & Element Options (center/right, never overlapping) */}
      <div className="pointer-events-none fixed bottom-4 left-4 right-4 z-30 flex flex-col items-start gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="flex shrink-0 items-center gap-2.5">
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

        <div className="flex w-full min-w-0 flex-1 justify-center xl:pr-[140px] 2xl:pr-[240px]">
          <AriaToolbar
            aria-label="Element options"
            style={{ WebkitOverflowScrolling: 'touch' }}
            className={`pointer-events-auto flex max-w-full min-w-0 items-center gap-1 overflow-x-auto touch-pan-x no-scrollbar rounded-2xl border p-2 ${island}`}
          >
          {/* Stroke Color (React Aria Popover) */}
          <AriaPopover
            isDark={isDark}
            title="Stroke color"
            aria-label="Stroke color"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="p-2.5"
            trigger={
              curStroke === 'transparent' ? (
                <IconBan size={20} stroke={2} className="opacity-65" />
              ) : (
                <span className="h-5 w-5 rounded-md border border-black/15 shadow-xs" style={{ backgroundColor: curStroke }} />
              )
            }
          >
            {(close) => (
              <div className="flex items-center gap-1.5">
                <AriaButton
                  onPress={() => { store.updateStyle({ stroke: 'transparent' }); close(); }}
                  title="No Stroke"
                  className={`h-8 w-8 rounded-lg border ${curStroke === 'transparent' ? 'border-[#6965db] bg-[#6965db] text-white' : isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
                >
                  <IconBan size={15} stroke={2} />
                </AriaButton>
                {STROKE_COLORS.map((c) => (
                  <AriaButton
                    key={c}
                    onPress={() => { store.updateStyle({ stroke: c }); close(); }}
                    title={c}
                    className={`h-8 w-8 rounded-lg border-2 ${curStroke === c ? 'scale-110 border-[#6965db] shadow-xs' : 'border-transparent'}`}
                  >
                    <span className="h-5 w-5 rounded-md border border-black/10" style={{ backgroundColor: c }} />
                  </AriaButton>
                ))}
              </div>
            )}
          </AriaPopover>

          {/* Background Fill (React Aria Popover) */}
          <AriaPopover
            isDark={isDark}
            title="Background fill"
            aria-label="Background fill"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="p-2.5"
            trigger={
              curFill === 'transparent' ? (
                <IconDropletOff size={20} stroke={2} className="opacity-65" />
              ) : (
                <span className="h-5 w-5 rounded-md border border-black/15 shadow-xs" style={{ backgroundColor: curFill }} />
              )
            }
          >
            {(close) => (
              <div className="flex items-center gap-1.5">
                {FILL_COLORS.map((c) => (
                  <AriaButton
                    key={c}
                    onPress={() => { store.updateStyle({ fill: c }); close(); }}
                    title={c === 'transparent' ? 'No Fill' : c}
                    className={`h-8 w-8 rounded-lg border-2 ${curFill === c ? (c === 'transparent' ? 'border-[#6965db] bg-[#6965db] text-white' : 'scale-110 border-[#6965db] shadow-xs') : 'border-transparent'}`}
                  >
                    {c === 'transparent' ? (
                      <IconDropletOff size={16} stroke={2} />
                    ) : (
                      <span className="h-5 w-5 rounded-md border border-black/15" style={{ backgroundColor: c }} />
                    )}
                  </AriaButton>
                ))}
              </div>
            )}
          </AriaPopover>

          <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />

          {/* Stroke Width & Style (React Aria Popover) */}
          <AriaPopover
            isDark={isDark}
            title={`Stroke: ${curWidth}px ${curDash}`}
            aria-label="Stroke width and style"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="w-56 p-3"
            trigger={
              curDash === 'dashed' ? <IconLineDashed size={20} stroke={2} />
                : curDash === 'dotted' ? <IconLineDotted size={20} stroke={2} />
                : <IconMinus size={20} stroke={Math.min(3, Math.max(1.8, curWidth * 0.45))} />
            }
          >
            {(close) => (
              <div className="flex flex-col gap-2.5 text-[11px]">
                <div className="flex items-center justify-between font-semibold opacity-70">
                  <span>Stroke width</span>
                  <span className="font-mono">{curWidth}px</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 4, 6, 9].map((w) => (
                    <AriaToggle
                      key={w}
                      isSelected={curWidth === w}
                      onChange={() => store.updateStyle({ strokeWidth: w })}
                      title={`${w}px`}
                      aria-label={`Stroke ${w}px`}
                      className={`h-9 rounded-xl ${curWidth === w ? activePill : hoverItem}`}
                    >
                      <span className="block w-5 rounded-full bg-current" style={{ height: `${Math.min(6, Math.max(1.5, w * 0.72))}px` }} />
                    </AriaToggle>
                  ))}
                </div>
                <span className="font-semibold opacity-70">Stroke style</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'solid' as StrokeStyle, label: 'Solid', icon: <IconMinus size={18} stroke={2.2} /> },
                    { id: 'dashed' as StrokeStyle, label: 'Dashed', icon: <IconLineDashed size={18} stroke={2.2} /> },
                    { id: 'dotted' as StrokeStyle, label: 'Dotted', icon: <IconLineDotted size={18} stroke={2.2} /> },
                  ]).map((st) => (
                    <AriaToggle
                      key={st.id}
                      isSelected={curDash === st.id}
                      onChange={() => { store.updateStyle({ strokeStyle: st.id }); close(); }}
                      title={st.label}
                      aria-label={st.label}
                      className={`h-9 rounded-xl ${curDash === st.id ? activePill : hoverItem}`}
                    >
                      {st.icon}
                    </AriaToggle>
                  ))}
                </div>
              </div>
            )}
          </AriaPopover>

          {/* Arrowhead (React Aria Popover with Tabler icon buttons) */}
          <AriaPopover
            isDark={isDark}
            title={`Arrowhead: ${curArrow}`}
            aria-label="Arrowhead style"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="p-2.5"
            trigger={
              curArrow === 'arrow' ? <IconArrowRight size={20} stroke={2} />
                : curArrow === 'double' ? <IconArrowsLeftRight size={20} stroke={2} />
                : curArrow === 'dot' ? <IconPointFilled size={20} />
                : curArrow === 'diamond' ? <IconDiamond size={20} stroke={2} />
                : <IconMinus size={20} stroke={2} />
            }
          >
            {(close) => (
              <div className="flex flex-col gap-2 text-[11px]">
                <span className="font-semibold opacity-70">Arrowhead</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {([
                    { id: 'none' as ArrowHead, label: 'None', icon: <IconMinus size={18} stroke={2} /> },
                    { id: 'arrow' as ArrowHead, label: 'Arrow', icon: <IconArrowRight size={18} stroke={2} /> },
                    { id: 'double' as ArrowHead, label: 'Double', icon: <IconArrowsLeftRight size={18} stroke={2} /> },
                    { id: 'dot' as ArrowHead, label: 'Dot', icon: <IconPointFilled size={18} /> },
                    { id: 'diamond' as ArrowHead, label: 'Diamond', icon: <IconDiamond size={18} stroke={2} /> },
                  ]).map((opt) => (
                    <AriaToggle
                      key={opt.id}
                      isSelected={curArrow === opt.id}
                      onChange={() => { store.updateStyle({ arrowHead: opt.id }); close(); }}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`h-9 w-9 rounded-xl ${curArrow === opt.id ? activePill : hoverItem}`}
                    >
                      {opt.icon}
                    </AriaToggle>
                  ))}
                </div>
              </div>
            )}
          </AriaPopover>

          {/* Connector Routing: Straight / Curved / Elbow (React Aria Popover with Tabler icon buttons) */}
          <AriaPopover
            isDark={isDark}
            title={`Connector: ${curConn}`}
            aria-label="Connector routing"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="p-2.5"
            trigger={
              curConn === 'curved' ? <IconVectorSpline size={20} stroke={2} />
                : curConn === 'elbow' ? <IconCornerUpRight size={20} stroke={2} />
                : <IconSlash size={20} stroke={2} />
            }
          >
            {(close) => (
              <div className="flex flex-col gap-2 text-[11px]">
                <span className="font-semibold opacity-70">Connector</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'straight' as ConnectorStyle, label: 'Straight', icon: <IconSlash size={18} stroke={2} /> },
                    { id: 'curved' as ConnectorStyle, label: 'Curved', icon: <IconVectorSpline size={18} stroke={2} /> },
                    { id: 'elbow' as ConnectorStyle, label: 'Elbow', icon: <IconCornerUpRight size={18} stroke={2} /> },
                  ]).map((opt) => (
                    <AriaToggle
                      key={opt.id}
                      isSelected={curConn === opt.id}
                      onChange={() => { store.updateStyle({ connectorStyle: opt.id }); close(); }}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`h-9 w-9 rounded-xl ${curConn === opt.id ? activePill : hoverItem}`}
                    >
                      {opt.icon}
                    </AriaToggle>
                  ))}
                </div>
              </div>
            )}
          </AriaPopover>

          <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />

          {/* Corner Radius (Tabler icon buttons + steppers) */}
          <AriaPopover
            isDark={isDark}
            title={`Corners: ${curRadius}px`}
            aria-label="Corner radius"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="w-56 p-3"
            trigger={<IconBorderCornerRounded size={20} stroke={2} />}
          >
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold opacity-70">
                <span>Corners</span>
                <div className="flex items-center gap-1">
                  <AriaButton
                    onPress={() => store.updateStyle({ radius: Math.max(0, curRadius - 2) })}
                    title="Decrease radius"
                    aria-label="Decrease radius"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconMinus size={14} stroke={2} />
                  </AriaButton>
                  <span className="min-w-[34px] text-center font-mono">{curRadius}px</span>
                  <AriaButton
                    onPress={() => store.updateStyle({ radius: Math.min(36, curRadius + 2) })}
                    title="Increase radius"
                    aria-label="Increase radius"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconPlus size={14} stroke={2} />
                  </AriaButton>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { v: 0, l: 'Sharp', icon: <IconBorderCornerSquare size={18} stroke={2} /> },
                  { v: 8, l: 'Soft', icon: <IconBorderCornerRounded size={18} stroke={2} /> },
                  { v: 18, l: 'Round', icon: <IconBorderCornerPill size={18} stroke={2} /> },
                  { v: 32, l: 'Pill', icon: <IconCircle size={18} stroke={2} /> },
                ]).map((c) => (
                  <AriaToggle
                    key={c.v}
                    isSelected={curRadius === c.v}
                    onChange={() => store.updateStyle({ radius: c.v })}
                    title={`${c.l} (${c.v}px)`}
                    aria-label={`${c.l} ${c.v}px`}
                    className={`h-9 rounded-xl ${curRadius === c.v ? activePill : hoverItem}`}
                  >
                    {c.icon}
                  </AriaToggle>
                ))}
              </div>
            </div>
          </AriaPopover>

          {/* Font Size (Preset buttons + Tabler icon steppers) */}
          <AriaPopover
            isDark={isDark}
            title={`Text size: ${curFontSize}px`}
            aria-label="Text size"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="w-56 p-3"
            trigger={<IconTypography size={20} stroke={2} />}
          >
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold opacity-70">
                <span>Font size</span>
                <div className="flex items-center gap-1">
                  <AriaButton
                    onPress={() => store.updateStyle({ fontSize: Math.max(10, curFontSize - 2) })}
                    title="Decrease font size"
                    aria-label="Decrease font size"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconTextDecrease size={15} stroke={2} />
                  </AriaButton>
                  <span className="min-w-[34px] text-center font-mono">{curFontSize}px</span>
                  <AriaButton
                    onPress={() => store.updateStyle({ fontSize: Math.min(48, curFontSize + 2) })}
                    title="Increase font size"
                    aria-label="Increase font size"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconTextIncrease size={15} stroke={2} />
                  </AriaButton>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[12, 14, 18, 24, 32].map((sz) => (
                  <AriaToggle
                    key={sz}
                    isSelected={curFontSize === sz}
                    onChange={() => store.updateStyle({ fontSize: sz })}
                    title={`${sz}px`}
                    aria-label={`${sz}px`}
                    className={`h-9 rounded-xl font-mono font-semibold ${curFontSize === sz ? activePill : hoverItem}`}
                  >
                    {sz}
                  </AriaToggle>
                ))}
              </div>
            </div>
          </AriaPopover>

          {/* Opacity (Tabler icon buttons + steppers) */}
          <AriaPopover
            isDark={isDark}
            title={`Opacity: ${Math.round(curOpacity * 100)}%`}
            aria-label="Opacity"
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            popoverClassName="w-56 p-3"
            trigger={<IconDropletHalf2 size={20} stroke={2} />}
          >
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold opacity-70">
                <span>Opacity</span>
                <div className="flex items-center gap-1">
                  <AriaButton
                    onPress={() => store.updateStyle({ opacity: Math.max(0.2, Math.round((curOpacity - 0.1) * 100) / 100) })}
                    title="Decrease opacity"
                    aria-label="Decrease opacity"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconMinus size={14} stroke={2} />
                  </AriaButton>
                  <span className="min-w-[36px] text-center font-mono">{Math.round(curOpacity * 100)}%</span>
                  <AriaButton
                    onPress={() => store.updateStyle({ opacity: Math.min(1, Math.round((curOpacity + 0.1) * 100) / 100) })}
                    title="Increase opacity"
                    aria-label="Increase opacity"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconPlus size={14} stroke={2} />
                  </AriaButton>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[25, 50, 75, 100].map((pct) => (
                  <AriaToggle
                    key={pct}
                    isSelected={Math.round(curOpacity * 100) === pct}
                    onChange={() => store.updateStyle({ opacity: pct / 100 })}
                    title={`${pct}% opacity`}
                    aria-label={`${pct}% opacity`}
                    className={`h-9 rounded-xl ${Math.round(curOpacity * 100) === pct ? activePill : hoverItem}`}
                  >
                    <IconCircleHalf2 size={18} stroke={2} style={{ opacity: Math.max(0.3, pct / 100) }} />
                  </AriaToggle>
                ))}
              </div>
            </div>
          </AriaPopover>

          {/* Handwritten Font (React Aria Select) */}
          <AriaSelect
            isDark={isDark}
            title={`Font: ${HAND_FONTS.find((f) => f.id === (selectedEl ? (HAND_FONTS.find((hf) => hf.family === selectedEl.fontFamily)?.id || store.canvasFont) : store.canvasFont))?.label || 'Font'}`}
            aria-label="Handwritten font"
            selectedKey={selectedEl ? (HAND_FONTS.find((f) => f.family === selectedEl.fontFamily)?.id || store.canvasFont) : store.canvasFont}
            onSelectionChange={(key) => {
              const id = key as HandFontId;
              if (selectedEl) {
                const fam = HAND_FONTS.find((f) => f.id === id)?.family || HAND_FONTS[0].family;
                store.setElements(store.elements.map((el) => (el.id === selectedEl.id ? { ...el, fontFamily: fam } : el)), true);
              } else {
                store.setCanvasFont(id);
              }
            }}
            triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
            trigger={<IconWriting size={20} stroke={2} />}
            items={HAND_FONTS.map((f) => ({
              id: f.id,
              label: f.label,
              style: { fontFamily: f.family, fontSize: '13px' },
            }))}
          />

          {/* Single Smart Group / Ungroup Icon Toggle (Tabler icons) */}
          {showGrpToggle && (
            <>
              <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />
              <AriaToggle
                isSelected={canUngroup}
                onPress={canUngroup ? handleUngroup : handleGroup}
                title={canUngroup ? 'Ungroup to edit inner elements' : 'Group selected elements'}
                aria-label={canUngroup ? 'Ungroup elements' : 'Group elements'}
                className={`h-10 w-10 shrink-0 rounded-xl ${canUngroup ? activePill : hoverItem}`}
              >
                {canUngroup ? TablerUngroupIcon : TablerGroupIcon}
              </AriaToggle>
              {selectedIds.length >= 2 && (
                <AriaPopover
                  isDark={isDark}
                  title="Align & Distribute"
                  aria-label="Align and distribute"
                  triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                  popoverClassName="w-48 p-2.5"
                  trigger={<IconLayoutAlignCenter size={20} stroke={2} />}
                >
                  <div className="flex flex-col gap-2 text-[11px]">
                    <span className="px-1 font-semibold opacity-65">Align</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <AriaButton onPress={() => alignSelected('left')} title="Align Left" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignLeft size={18} stroke={2} /></AriaButton>
                      <AriaButton onPress={() => alignSelected('center-h')} title="Align Center" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignCenter size={18} stroke={2} /></AriaButton>
                      <AriaButton onPress={() => alignSelected('right')} title="Align Right" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignRight size={18} stroke={2} /></AriaButton>
                      <AriaButton onPress={() => alignSelected('top')} title="Align Top" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignTop size={18} stroke={2} /></AriaButton>
                      <AriaButton onPress={() => alignSelected('middle-v')} title="Align Middle" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignMiddle size={18} stroke={2} /></AriaButton>
                      <AriaButton onPress={() => alignSelected('bottom')} title="Align Bottom" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignBottom size={18} stroke={2} /></AriaButton>
                    </div>
                    {selectedIds.length >= 3 && (
                      <>
                        <span className="px-1 font-semibold opacity-65">Distribute</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <AriaButton onPress={() => alignSelected('dist-h')} title="Distribute Horizontally" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutDistributeHorizontal size={18} stroke={2} /></AriaButton>
                          <AriaButton onPress={() => alignSelected('dist-v')} title="Distribute Vertically" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutDistributeVertical size={18} stroke={2} /></AriaButton>
                        </div>
                      </>
                    )}
                  </div>
                </AriaPopover>
              )}
            </>
          )}

          {/* Contextual Selection Options (Single & Multi-Select Icon Buttons + Popovers) */}
          {selectedIds.length > 0 && (
            <>
              {!showGrpToggle && <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />}
              {selectedEl && isEditableText(selectedEl) && (
                <AriaButton onPress={() => stageRef.current?.editText(selectedEl, document.activeElement instanceof HTMLElement ? document.activeElement : null)} title="Edit Text" aria-label="Edit text" className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}>
                  <IconEdit size={20} stroke={2} />
                </AriaButton>
              )}

              {/* Frame Auto Layout Popover (when a frame is selected) */}
              {selectedEl && selectedEl.type === 'frame' && (() => {
                const al: FrameAutoLayout = { ...DEFAULT_AUTO_LAYOUT, ...(selectedEl.autoLayout || {}) };
                const alOn = Boolean(selectedEl.autoLayout?.enabled);
                const justifyOpts: AutoLayoutJustify[] = ['start', 'center', 'end'];
                const alignOpts: AutoLayoutAlign[] = ['start', 'center', 'end'];
                return (
                  <AriaPopover
                    isDark={isDark}
                    title={alOn ? 'Auto Layout (Active)' : 'Frame Auto Layout'}
                    aria-label="Frame auto layout"
                    triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${alOn ? activePill : hoverItem}`}
                    popoverClassName="w-64 p-3"
                    trigger={<IconLayoutBoard size={20} stroke={2} />}
                  >
                    <div className="flex flex-col gap-3 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">Auto Layout</span>
                        <AriaToggle
                          isSelected={alOn}
                          onChange={() => updateFrameAutoLayout(selectedEl.id, { enabled: !alOn })}
                          title={alOn ? 'Disable Auto Layout' : 'Enable Auto Layout'}
                          aria-label={alOn ? 'Disable Auto Layout' : 'Enable Auto Layout'}
                          className={`h-8 w-8 rounded-lg ${alOn ? activePill : hoverItem}`}
                        >
                          <IconPower size={16} stroke={2} />
                        </AriaToggle>
                      </div>

                      {alOn && (
                        <>
                          {/* Direction */}
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Direction</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {([
                                ['vertical', 'Vertical Stack', <IconLayoutRows size={18} stroke={2} />],
                                ['horizontal', 'Horizontal Row', <IconLayoutColumns size={18} stroke={2} />],
                                ['wrap', 'Wrap Grid', <IconLayoutGrid size={18} stroke={2} />],
                              ] as [AutoLayoutDirection, string, React.ReactNode][]).map(([dir, lbl, ic]) => (
                                <AriaToggle
                                  key={dir}
                                  isSelected={al.direction === dir}
                                  onChange={() => updateFrameAutoLayout(selectedEl.id, { direction: dir })}
                                  title={lbl}
                                  aria-label={lbl}
                                  className={`h-9 rounded-xl ${al.direction === dir ? activePill : hoverItem}`}
                                >
                                  {ic}
                                </AriaToggle>
                              ))}
                            </div>
                          </div>

                          {/* 3x3 Alignment Matrix + Icon Behavior Toggles */}
                          <div className="flex items-start gap-3">
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Alignment</span>
                              <div className={`grid grid-cols-3 gap-1 rounded-xl border p-1.5 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                                {[0, 1, 2].map((row) =>
                                  [0, 1, 2].map((col) => {
                                    const j: AutoLayoutJustify = al.direction === 'vertical' ? justifyOpts[row] : justifyOpts[col];
                                    const a: AutoLayoutAlign = al.direction === 'vertical' ? alignOpts[col] : alignOpts[row];
                                    const active = al.justify === j && al.align === a;
                                    return (
                                      <AriaButton
                                        key={`${row}-${col}`}
                                        title={`Justify ${j}, Align ${a}`}
                                        aria-label={`Justify ${j}, Align ${a}`}
                                        onPress={() => updateFrameAutoLayout(selectedEl.id, { justify: j, align: a })}
                                        className={`h-7 w-7 rounded-md ${active ? 'bg-[#6965db] text-white' : (isDark ? 'hover:bg-[#2b2b34]' : 'hover:bg-[#e6e6ef]')}`}
                                      >
                                        <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : 'bg-current opacity-50'}`} />
                                      </AriaButton>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                            <div className="flex flex-1 flex-col gap-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Flow</span>
                              <div className="grid grid-cols-3 gap-1.5">
                                <AriaToggle
                                  isSelected={al.justify === 'space-between'}
                                  onChange={() => updateFrameAutoLayout(selectedEl.id, { justify: al.justify === 'space-between' ? 'start' : 'space-between' })}
                                  title="Space Between"
                                  aria-label="Space Between"
                                  className={`h-9 rounded-xl ${al.justify === 'space-between' ? activePill : hoverItem}`}
                                >
                                  <IconSpace size={18} stroke={2} />
                                </AriaToggle>
                                <AriaToggle
                                  isSelected={al.align === 'stretch'}
                                  onChange={() => updateFrameAutoLayout(selectedEl.id, { align: al.align === 'stretch' ? 'start' : 'stretch' })}
                                  title="Stretch Cross Axis"
                                  aria-label="Stretch Cross Axis"
                                  className={`h-9 rounded-xl ${al.align === 'stretch' ? activePill : hoverItem}`}
                                >
                                  <IconArrowsMaximize size={18} stroke={2} />
                                </AriaToggle>
                                <AriaToggle
                                  isSelected={al.sizing === 'hug'}
                                  onChange={() => updateFrameAutoLayout(selectedEl.id, { sizing: al.sizing === 'hug' ? 'fixed' : 'hug' })}
                                  title={al.sizing === 'hug' ? 'Sizing: Hug Contents' : 'Sizing: Fixed'}
                                  aria-label={al.sizing === 'hug' ? 'Hug Contents' : 'Fixed Size'}
                                  className={`h-9 rounded-xl ${al.sizing === 'hug' ? activePill : hoverItem}`}
                                >
                                  <IconArrowsMinimize size={18} stroke={2} />
                                </AriaToggle>
                              </div>
                            </div>
                          </div>

                          {/* Gap & Padding Steppers + Quick Presets */}
                          {([
                            { label: 'Gap', val: al.gap, key: 'gap' as const },
                            { label: 'Padding', val: al.padding, key: 'padding' as const },
                          ]).map((sp) => (
                            <div key={sp.key} className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between font-semibold opacity-70">
                                <span>{sp.label}</span>
                                <div className="flex items-center gap-1">
                                  <AriaButton
                                    onPress={() => updateFrameAutoLayout(selectedEl.id, { [sp.key]: Math.max(0, sp.val - 4) })}
                                    title={`Decrease ${sp.label.toLowerCase()}`}
                                    aria-label={`Decrease ${sp.label.toLowerCase()}`}
                                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                                  >
                                    <IconMinus size={14} stroke={2} />
                                  </AriaButton>
                                  <span className="min-w-[34px] text-center font-mono">{sp.val}px</span>
                                  <AriaButton
                                    onPress={() => updateFrameAutoLayout(selectedEl.id, { [sp.key]: Math.min(64, sp.val + 4) })}
                                    title={`Increase ${sp.label.toLowerCase()}`}
                                    aria-label={`Increase ${sp.label.toLowerCase()}`}
                                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                                  >
                                    <IconPlus size={14} stroke={2} />
                                  </AriaButton>
                                </div>
                              </div>
                              <div className="grid grid-cols-5 gap-1">
                                {[0, 8, 12, 16, 24].map((v) => (
                                  <AriaToggle
                                    key={v}
                                    isSelected={sp.val === v}
                                    onChange={() => updateFrameAutoLayout(selectedEl.id, { [sp.key]: v })}
                                    title={`${sp.label} ${v}px`}
                                    aria-label={`${sp.label} ${v}px`}
                                    className={`h-7 rounded-lg font-mono text-[10px] font-semibold ${sp.val === v ? activePill : hoverItem}`}
                                  >
                                    {v}
                                  </AriaToggle>
                                ))}
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </AriaPopover>
                );
              })()}

              {/* Child Layout Popover (when element is inside an Auto Layout frame) */}
              {selectedEl && parentAutoFrame && (() => {
                const pos: ChildLayoutPosition = selectedEl.layoutPosition ?? 'flow';
                const alignSelf: ChildAlignSelf = selectedEl.alignSelf || 'auto';
                const fillGrow = Boolean(selectedEl.flexGrow && selectedEl.flexGrow > 0);
                return (
                  <AriaPopover
                    isDark={isDark}
                    title="Child Layout & Position"
                    aria-label="Child layout and position"
                    triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${pos === 'absolute' ? activePill : hoverItem}`}
                    popoverClassName="w-60 p-3"
                    trigger={<IconBoxAlignTopLeft size={20} stroke={2} />}
                  >
                    <div className="flex flex-col gap-3 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">Child Layout</span>
                        <span className="truncate text-[10px] opacity-60">{parentAutoFrame.text || 'Frame'}</span>
                      </div>

                      {/* Position & Main Axis Sizing */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Position</span>
                          <div className="grid grid-cols-2 gap-1">
                            {([
                              ['flow', 'Auto Flow', <IconLayoutRows size={17} stroke={2} />],
                              ['absolute', 'Absolute', <IconPin size={17} stroke={2} />],
                            ] as [ChildLayoutPosition, string, React.ReactNode][]).map(([m, lbl, ic]) => (
                              <AriaToggle
                                key={m}
                                isSelected={pos === m}
                                onChange={() => updateChildLayout(selectedEl.id, { layoutPosition: m })}
                                title={lbl}
                                aria-label={lbl}
                                className={`h-9 rounded-xl ${pos === m ? activePill : hoverItem}`}
                              >
                                {ic}
                              </AriaToggle>
                            ))}
                          </div>
                        </div>
                        {pos === 'flow' && (
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Sizing</span>
                            <div className="grid grid-cols-2 gap-1">
                              <AriaToggle
                                isSelected={!fillGrow}
                                onChange={() => updateChildLayout(selectedEl.id, { flexGrow: 0 })}
                                title="Fixed Size"
                                aria-label="Fixed Size"
                                className={`h-9 rounded-xl ${!fillGrow ? activePill : hoverItem}`}
                              >
                                <IconDimensions size={17} stroke={2} />
                              </AriaToggle>
                              <AriaToggle
                                isSelected={fillGrow}
                                onChange={() => updateChildLayout(selectedEl.id, { flexGrow: 1 })}
                                title="Fill Container"
                                aria-label="Fill Container"
                                className={`h-9 rounded-xl ${fillGrow ? activePill : hoverItem}`}
                              >
                                <IconArrowsMaximize size={17} stroke={2} />
                              </AriaToggle>
                            </div>
                          </div>
                        )}
                      </div>

                      {pos === 'flow' && (
                        <>
                          {/* Align Self */}
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Align Self</span>
                            <div className="grid grid-cols-5 gap-1">
                              {([
                                ['auto', 'Auto', <IconWand size={16} stroke={2} />],
                                ['start', 'Start', <IconLayoutAlignTop size={16} stroke={2} />],
                                ['center', 'Middle', <IconLayoutAlignMiddle size={16} stroke={2} />],
                                ['end', 'End', <IconLayoutAlignBottom size={16} stroke={2} />],
                                ['stretch', 'Stretch', <IconArrowsVertical size={16} stroke={2} />],
                              ] as [ChildAlignSelf, string, React.ReactNode][]).map(([a, lbl, ic]) => (
                                <AriaToggle
                                  key={a}
                                  isSelected={alignSelf === a}
                                  onChange={() => updateChildLayout(selectedEl.id, { alignSelf: a })}
                                  title={lbl}
                                  aria-label={lbl}
                                  className={`h-9 rounded-xl ${alignSelf === a ? activePill : hoverItem}`}
                                >
                                  {ic}
                                </AriaToggle>
                              ))}
                            </div>
                          </div>

                          {/* Order & Detach */}
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Order & Detach</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              <AriaButton
                                onPress={() => reorderSelectedChild(selectedEl.id, -1)}
                                title="Move Earlier"
                                aria-label="Move Earlier"
                                className={`h-9 rounded-xl ${hoverItem}`}
                              >
                                <IconArrowUp size={17} stroke={2} />
                              </AriaButton>
                              <AriaButton
                                onPress={() => reorderSelectedChild(selectedEl.id, 1)}
                                title="Move Later"
                                aria-label="Move Later"
                                className={`h-9 rounded-xl ${hoverItem}`}
                              >
                                <IconArrowDown size={17} stroke={2} />
                              </AriaButton>
                              <AriaButton
                                onPress={() => updateChildLayout(selectedEl.id, { detach: true })}
                                title="Detach from Frame"
                                aria-label="Detach from Frame"
                                className="h-9 rounded-xl text-rose-500 hover:bg-rose-500/10"
                              >
                                <IconLinkOff size={17} stroke={2} />
                              </AriaButton>
                            </div>
                          </div>
                        </>
                      )}

                      {pos === 'absolute' && (
                        <AriaButton
                          onPress={() => updateChildLayout(selectedEl.id, { detach: true })}
                          title="Detach from Frame"
                          aria-label="Detach from Frame"
                          className="h-9 w-full gap-1.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                        >
                          <IconLinkOff size={16} stroke={2} />
                        </AriaButton>
                      )}
                    </div>
                  </AriaPopover>
                );
              })()}

              {/* Dimensions & Label Popover (single selection) */}
              {selectedEl && (
                <AriaPopover
                  isDark={isDark}
                  title="Dimensions & Label"
                  aria-label="Dimensions and label"
                  triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                  popoverClassName="w-64 p-3"
                  trigger={<IconAdjustmentsHorizontal size={20} stroke={2} />}
                >
                  <div className="flex flex-col gap-2.5 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold opacity-70">Dimensions</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${isDark ? 'bg-[#34343f] text-slate-200' : 'bg-[#f1f1f6] text-slate-700'}`}>{selectedEl.type.replace('wf-', '')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                        <IconArrowsHorizontal size={14} stroke={2} className="shrink-0 opacity-55" />
                        <input
                          aria-label="Width"
                          type="number"
                          value={Math.round(selectedEl.w)}
                          onChange={(e) => {
                            const next = cloneElements(store.elements);
                            const el = next.find((item) => item.id === selectedEl.id);
                            if (!el || el.locked) return;
                            el.w = Math.max(20, Number(e.target.value) || 20);
                            applyAutoLayout(next);
                            store.setElements(next, false);
                          }}
                          onBlur={() => store.commitHistory()}
                          className="w-full bg-transparent font-mono font-semibold outline-none"
                        />
                      </label>
                      <label className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                        <IconArrowsVertical size={14} stroke={2} className="shrink-0 opacity-55" />
                        <input
                          aria-label="Height"
                          type="number"
                          value={Math.round(selectedEl.h)}
                          onChange={(e) => {
                            const next = cloneElements(store.elements);
                            const el = next.find((item) => item.id === selectedEl.id);
                            if (!el || el.locked) return;
                            el.h = Math.max(20, Number(e.target.value) || 20);
                            applyAutoLayout(next);
                            store.setElements(next, false);
                          }}
                          onBlur={() => store.commitHistory()}
                          className="w-full bg-transparent font-mono font-semibold outline-none"
                        />
                      </label>
                    </div>
                    {isEditableText(selectedEl) && (
                      <textarea
                        rows={2}
                        placeholder="Label (use | for tabs/cols)"
                        value={selectedEl.text || ''}
                        onChange={(e) => store.setElements(store.elements.map((el) => (el.id === selectedEl.id ? { ...el, text: e.target.value } : el)), false)}
                        onBlur={() => store.commitHistory()}
                        style={{ fontFamily: selectedEl.fontFamily || activeFontFamily }}
                        className={`rounded-lg border px-2.5 py-1.5 text-sm outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-white text-slate-900'}`}
                      />
                    )}
                  </div>
                </AriaPopover>
              )}

              {/* Direct Element Actions: Lock, Duplicate, Bring to Front, Send to Back */}
              {(() => {
                const selSet = new Set(selectedIds);
                const selList = store.elements.filter((e) => selSet.has(e.id));
                const allLocked = selList.length > 0 && selList.every((e) => e.locked);
                return (
                  <>
                    <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />
                    <AriaToggle
                      isSelected={allLocked}
                      onChange={() => store.setElements(store.elements.map((e) => (selSet.has(e.id) ? { ...e, locked: !allLocked } : e)), true)}
                      title={allLocked ? 'Unlock' : 'Lock'}
                      aria-label={allLocked ? 'Unlock selected' : 'Lock selected'}
                      className={`h-10 w-10 shrink-0 rounded-xl ${allLocked ? activePill : hoverItem}`}
                    >
                      {allLocked ? <IconLock size={20} stroke={2} /> : <IconLockOpen size={20} stroke={2} />}
                    </AriaToggle>
                    <AriaButton
                      onPress={() => {
                        const copies = duplicateElements(selList);
                        store.setElements([...store.elements, ...copies], true);
                        store.setSelectedIds(copies.map((c) => c.id));
                      }}
                      title={selectedIds.length > 1 ? `Duplicate (${selectedIds.length})` : 'Duplicate'}
                      aria-label={selectedIds.length > 1 ? `Duplicate ${selectedIds.length} selected elements` : 'Duplicate element'}
                      className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                    >
                      <IconCopy size={20} stroke={2} />
                    </AriaButton>
                    <AriaButton
                      onPress={() => store.setElements([...store.elements.filter((e) => !selSet.has(e.id)), ...selList], true)}
                      title="Bring to front"
                      aria-label="Bring to front"
                      className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                    >
                      <IconArrowUp size={20} stroke={2} />
                    </AriaButton>
                    <AriaButton
                      onPress={() => store.setElements([...selList, ...store.elements.filter((e) => !selSet.has(e.id))], true)}
                      title="Send to back"
                      aria-label="Send to back"
                      className={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                    >
                      <IconArrowDown size={20} stroke={2} />
                    </AriaButton>
                  </>
                );
              })()}

              <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />

              {/* Delete Selected Elements (works for single & multi-select) */}
              <AriaButton
                onPress={() => {
                  const count = removeElements(new Set(selectedIds));
                  if (count > 1) notify(`Deleted ${count} elements`);
                }}
                isDisabled={store.elements.filter((el) => selectedIds.includes(el.id)).every((el) => el.locked)}
                title={selectedIds.length > 1 ? `Delete ${selectedIds.length} selected elements` : 'Delete element'}
                aria-label={selectedIds.length > 1 ? `Delete ${selectedIds.length} selected elements` : 'Delete element'}
                className="h-10 w-10 shrink-0 rounded-xl text-rose-500 hover:bg-rose-500/10"
              >
                <IconTrash size={20} stroke={2} />
              </AriaButton>
            </>
          )}
          </AriaToolbar>
        </div>
      </div>

      {layersOpen && (
        <aside
          aria-labelledby="layers-title"
          className={`fixed top-16 bottom-36 left-16 right-3 z-30 flex max-w-72 flex-col overflow-hidden rounded-2xl border sm:right-auto sm:w-64 lg:bottom-20 ${island}`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              closeLayers();
            }
          }}
        >
          <div className={`flex items-center justify-between border-b px-3 py-2 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
            <h2 id="layers-title" ref={layersHeadingRef} tabIndex={-1} className="text-xs font-bold">Layers ({store.elements.length})</h2>
            <AriaButton onPress={closeLayers} title="Close layers" className={`h-8 w-8 rounded-lg ${hoverItem}`}>
              <IconX size={16} stroke={2} />
            </AriaButton>
          </div>
          <p id="layers-keyboard" className="sr-only">
            Up and down browse layers. Enter or Space selects a layer. Shift and Enter toggles it in the selection.
            Left and right move selected elements. F2 edits selected text. Escape closes Layers.
          </p>
          {store.elements.length ? (
            <ul aria-describedby="layers-keyboard" className="flex-1 overflow-y-auto p-1.5">
              {[...store.elements].reverse().map((el, index) => {
                const label = layerName(el);
                const isSel = store.selectedIds.includes(el.id);
                const isCurrent = el.id === layerTabId;
                const isChild = Boolean(el.parentFrameId);
                const state = [el.hidden && 'hidden', el.locked && 'locked', el.autoLayout?.enabled && 'Auto Layout', isChild && 'in frame'].filter(Boolean).join(', ');
                const select = (toggle: boolean) => {
                  if (!toggle) store.setSelectedIds([el.id]);
                  else store.setSelectedIds(isSel
                    ? store.selectedIds.filter((id) => id !== el.id)
                    : [...store.selectedIds, el.id]);
                };
                const update = (patch: Pick<CanvasElement, 'hidden' | 'locked'>) =>
                  store.setElements(store.elements.map((item) => item.id === el.id ? { ...item, ...patch } : item), true);
                return (
                  <li key={el.id} className={`flex items-center rounded-lg pr-1 text-[11px] ${isSel ? activePill : hoverItem} ${isChild ? 'pl-3' : ''}`}>
                    <button
                      ref={(button) => {
                        if (button) layerButtonsRef.current.set(el.id, button);
                        else layerButtonsRef.current.delete(el.id);
                      }}
                      type="button"
                      tabIndex={isCurrent ? 0 : -1}
                      aria-pressed={isSel}
                      aria-label={state ? `${label}, ${state}` : label}
                      onFocus={() => setLayerFocusId(el.id)}
                      onClick={(e) => select(e.shiftKey)}
                      onKeyDown={(e) => {
                        if (e.ctrlKey || e.metaKey || e.altKey) return;
                        if (e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          select(true);
                          return;
                        }
                        if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
                          e.preventDefault();
                          const max = store.elements.length - 1;
                          const target = e.key === 'Home' ? 0 : e.key === 'End' ? max : Math.max(0, Math.min(max, index + (e.key === 'ArrowDown' ? 1 : -1)));
                          layerButtonsRef.current.get(store.elements[max - target].id)?.focus();
                        } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && isSel) {
                          e.preventDefault();
                          stageRef.current?.nudge(e.key, e.shiftKey);
                        } else if (e.key === 'F2' && !el.hidden && isEditableText(el)) {
                          e.preventDefault();
                          stageRef.current?.editText(el, e.currentTarget);
                        }
                      }}
                      className="min-h-8 min-w-0 flex-1 truncate rounded px-2 text-left font-medium focus-visible:outline-2 focus-visible:outline-[#6965db]"
                    >
                      {isChild && <span aria-hidden="true">↳ </span>}
                      {el.text?.split('\n').find((line) => line.trim()) || label}
                    </button>
                    <button
                      type="button"
                      tabIndex={isCurrent ? 0 : -1}
                      aria-label={`${el.hidden ? 'Show' : 'Hide'} ${label}`}
                      onClick={() => update({ hidden: !el.hidden })}
                      className="rounded p-2 focus-visible:outline-2 focus-visible:outline-[#6965db]"
                    >
                      {el.hidden ? <IconEyeOff size={14} stroke={2} /> : <IconEye size={14} stroke={2} />}
                    </button>
                    <button
                      type="button"
                      tabIndex={isCurrent ? 0 : -1}
                      aria-label={`${el.locked ? 'Unlock' : 'Lock'} ${label}`}
                      onClick={() => update({ locked: !el.locked })}
                      className="rounded p-2 focus-visible:outline-2 focus-visible:outline-[#6965db]"
                    >
                      {el.locked ? <IconLock size={14} stroke={2} /> : <IconLockOpen size={14} stroke={2} />}
                    </button>
                    <button
                      type="button"
                      tabIndex={isCurrent ? 0 : -1}
                      disabled={el.locked}
                      aria-label={`Delete ${label}`}
                      onClick={() => {
                        const next = store.elements.at(-index - 2) ?? (index > 0 ? store.elements.at(-index) : undefined);
                        removeElements(new Set([el.id]));
                        requestAnimationFrame(() => {
                          const row = next && layerButtonsRef.current.get(next.id);
                          (row || layersHeadingRef.current)?.focus();
                        });
                      }}
                      className="rounded p-2 focus-visible:outline-2 focus-visible:outline-[#6965db] disabled:opacity-40"
                    >
                      <IconTrash size={14} stroke={2} />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="p-3 text-xs">No elements on this page</p>}
        </aside>
      )}

      {/* Command Palette Modal (Cmd/Ctrl+K) */}
      <AriaModal label="Command palette" isOpen={cmdOpen} onClose={() => setCmdOpen(false)} className={`${island} max-w-md p-3`}>
        {(() => {
          const q = cmdQuery.trim().toLowerCase();
          const actions: { id: string; group: string; label: string; run: () => void }[] = [
            { id: 'act-theme', group: 'Action', label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode', run: () => store.setTheme(isDark ? 'light' : 'dark') },
            { id: 'act-sketch', group: 'Action', label: sketchMode ? 'Disable Low-Fi Sketch Mode' : 'Enable Low-Fi Sketch Mode', run: () => { store.toggleSketchMode(); notify(!sketchMode ? 'Low-Fi Sketch Mode On' : 'Clean Mode On'); } },
            { id: 'act-layers', group: 'Action', label: layersOpen ? 'Hide Layers Panel' : 'Open Layers Panel', run: () => layersOpen ? closeLayers() : openLayers(layersToggleRef.current) },
            { id: 'act-page', group: 'Action', label: 'Add New Page', run: () => { store.addPage(); notify('New page created'); } },
            { id: 'act-img', group: 'Action', label: 'Upload Image to Canvas', run: () => fileInputRef.current?.click() },
            { id: 'act-fit', group: 'Action', label: 'Fit Canvas to Content', run: () => fitContent() },
            { id: 'act-snap', group: 'Action', label: store.snapToGrid ? 'Disable Snap to Grid' : 'Enable Snap to Grid', run: () => store.toggleSnap() },
            { id: 'act-grid', group: 'Action', label: 'Cycle Grid Style', run: () => store.cycleGrid() },
            { id: 'act-export', group: 'Action', label: 'Export or restore board', run: () => setExportOpen(true) },
            { id: 'tpl-mobile', group: 'Flow', label: 'Load Mobile Onboarding Flow', run: () => { store.loadTemplate('mobile'); fitContent(); } },
            { id: 'tpl-tablet', group: 'Flow', label: 'Load Tablet Workspace Flow', run: () => { store.loadTemplate('tablet'); fitContent(); } },
            { id: 'tpl-web', group: 'Flow', label: 'Load Web SaaS Dashboard Flow', run: () => { store.loadTemplate('web'); fitContent(); } },
            { id: 'tpl-eco', group: 'Flow', label: 'Load Multi-Device Ecosystem Flow', run: () => { store.loadTemplate('ecosystem'); fitContent(); } },
          ];
          const wfItems = WIREFRAMES.map((w) => ({
            id: `wf-${w.id}`,
            group: w.fidelity === 'mid' ? 'Mid-Fi' : 'Wireframe',
            label: `Insert ${w.name}`,
            run: () => insertWireframe(w.id),
          }));
          const all = [...actions, ...wfItems];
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
                    className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#6965db] ${hoverItem}`}
                  >
                    <span className="font-medium">{m.label}</span>
                    <span className="rounded bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold opacity-60">{m.group}</span>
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

      <AriaModal isOpen={exportOpen} onClose={closeExport} className={island}>
        <h3 className="text-base font-bold">Export or restore board</h3>
        <p className="mt-1 text-xs opacity-65">Export the current page as SVG or back up all pages as JSON.</p>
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
        {backupError && <p role="alert" className="mt-3 text-sm">{backupError}</p>}
        <div className="mt-4 flex flex-col gap-2">
          <AriaButton onPress={exportSvg} className="w-full rounded-xl bg-[#6965db] py-2.5 text-sm font-semibold text-white hover:bg-[#5b57d1]">Download Vector SVG</AriaButton>
          <AriaButton
            onPress={() => {
              const document = getBoardDocument(useBoardStore.getState());
              download(writeBoardBackup(document), 'application/json', 'wireboard-pro.json');
              closeExport();
            }}
            className={`w-full rounded-xl border py-2.5 text-sm font-semibold ${isDark ? 'border-[#34343f] hover:bg-[#2e2d39]' : 'border-[#e6e6ef] hover:bg-[#f7f7fb]'}`}
          >
            Download JSON Backup
          </AriaButton>
          <AriaButton onPress={() => backupFileRef.current?.click()} className="py-2 text-sm font-semibold">Choose Backup File</AriaButton>
          {pendingRestore && (
            <div className="space-y-2 rounded-lg border p-3">
              <p role="status" className="text-sm">
                Replace this board with “{pendingRestore.title}” ({pendingRestore.pages.length} {pendingRestore.pages.length === 1 ? 'page' : 'pages'})?
              </p>
              <div className="flex gap-3">
                <AriaButton onPress={restoreBackup} className="rounded-lg bg-[#6965db] px-3 py-2 text-sm font-semibold text-white">Replace Board</AriaButton>
                <AriaButton onPress={() => setPendingRestore(null)} className="px-2 text-sm">Cancel Restore</AriaButton>
              </div>
            </div>
          )}
          <AriaButton onPress={closeExport} className="mt-1 py-1 text-xs font-semibold opacity-60 hover:opacity-100">Close</AriaButton>
        </div>
      </AriaModal>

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
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#1b1b1f] px-4 py-2 text-xs font-semibold text-white shadow-lg">{toast}</div>
      )}
    </div>
  );
}
