import { create } from 'zustand';
import {
  HAND_FONTS,
  type BoardPage,
  type Camera,
  type CanvasElement,
  type GridMode,
  type HandFontId,
  type Point,
  type RenderMode,
  type StyleState,
  type ThemeMode,
  type ToolType,
  type WireframeTheme,
} from '../types/canvas';
import { buildTemplate, type StarterFlow } from '../data/templates';
import { compactBoardMedia, readPersistedBoard, type PersistedBoard } from './boardStorage';
import { applyBoardView, readLocalBoard, type BoardView } from './localBoardPersistence';
import { createIndexedBoardStorage } from './indexedBoardPersistence';
import { shareElements } from './shareElements';
import { cloneLayoutDraft, deleteElements, duplicateElements } from '../utils/boardElements';
import { applyAutoLayout, enforceFrameZOrder } from '../utils/autoLayout';
import { getBounds } from '../utils/geometry';

const storage = createIndexedBoardStorage();
const RECOVERY_KEY = 'wireboard-pro-pending-save';
const newToken = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

type SaveIntent = { kind: 'document' | 'view'; token: string };
type SaveJob = { kind: 'document'; token: string; board: PersistedBoard } | { kind: 'view'; token: string; view: BoardView };
type Recovery = { base: string | null; writing: string | null; job: SaveJob };

let saveTimer: number | null = null;
let pendingSave: SaveIntent | null = null;
let activeSave: SaveJob | null = null;
let flushing: Promise<void> | null = null;
let hydrating: Promise<void> | null = null;

function readRecovery(): Recovery | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(RECOVERY_KEY) ?? 'null');
    return typeof value?.job?.token === 'string' ? value : null;
  } catch {
    return null;
  }
}

function clearRecovery(token: string) {
  try {
    if (readRecovery()?.job.token === token) window.sessionStorage.removeItem(RECOVERY_KEY);
  } catch {
    // The IndexedDB transaction has already committed.
  }
}

function makeJob(intent: SaveIntent, forceDocument = false): SaveJob {
  const state = useBoardStore.getState();
  if (intent.kind === 'document' || forceDocument || !storage.revision) {
    return { kind: 'document', token: intent.token, board: compactBoardMedia(getBoardDocument(state)) };
  }
  return {
    kind: 'view',
    token: intent.token,
    view: {
      activePageId: state.activePageId,
      cameras: Object.fromEntries(state.pages.map((page) => [
        page.id, page.id === state.activePageId ? state.camera : page.camera,
      ])),
    },
  };
}

async function drainSaves() {
  while (pendingSave) {
    const intent = pendingSave;
    pendingSave = null;
    const job = makeJob(intent);
    activeSave = job;
    try {
      if (job.kind === 'document') await storage.writeDocument(job.board, job.token);
      else await storage.writeView(job.view, job.token);
      clearRecovery(job.token);
      if (useBoardStore.getState().saveError) useBoardStore.setState({ saveError: false });
    } catch {
      // A newer intent still includes the edits from the failed transaction.
      const queued = pendingSave as SaveIntent | null;
      pendingSave = {
        token: queued?.token ?? intent.token,
        kind: job.kind === 'document' ? 'document' : queued?.kind ?? 'view',
      };
      if (!useBoardStore.getState().saveError) useBoardStore.setState({ saveError: true });
      break;
    } finally {
      activeSave = null;
    }
  }
}

export function flushBoardSave(): Promise<void> {
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = null;
  if (!flushing && pendingSave) {
    flushing = drainSaves().finally(() => { flushing = null; });
  }
  return flushing ?? Promise.resolve();
}

export function checkpointBoardSave() {
  const job = pendingSave ? makeJob(pendingSave, activeSave?.kind === 'document') : activeSave;
  if (job) {
    try {
      // Page teardown can interrupt an async transaction. Keep a short-lived
      // tab-local fallback for small pending saves, never for ordinary writes.
      const recovery: Recovery = {
        job, base: storage.revision, writing: activeSave?.kind === 'document' ? activeSave.token : null,
      };
      const encoded = JSON.stringify(recovery);
      if (encoded.length <= 750_000) window.sessionStorage.setItem(RECOVERY_KEY, encoded);
    } catch {
      // The IndexedDB flush is still attempted if tab storage is unavailable.
    }
  }
  return flushBoardSave();
}

function scheduleSave(kind: SaveIntent['kind'] = 'document') {
  if (typeof window === 'undefined') return;
  pendingSave = { kind: pendingSave?.kind === 'document' ? 'document' : kind, token: newToken() };
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushBoardSave, 350);
}

interface BoardStore {
  title: string;
  theme: ThemeMode;
  wireframeTheme: WireframeTheme;
  canvasFont: HandFontId;
  gridMode: GridMode;
  pageBackground: string | undefined;
  snapToGrid: boolean;
  sketchMode: boolean;
  renderMode: RenderMode;
  zenMode: boolean;
  showMinimap: boolean;
  penOnlyDrawing: boolean;
  tool: ToolType;
  camera: Camera;
  elements: CanvasElement[];
  selectedIds: string[];
  croppingElementId: string | null;
  style: StyleState;
  history: CanvasElement[][];
  historyIdx: number;
  pages: BoardPage[];
  activePageId: string;
  clipboard: CanvasElement[];
  clipboardSourcePageId: string | null;
  pasteCount: number;
  saveError: boolean;
  loadWarning: string | null;

  setTitle: (title: string) => void;
  setTheme: (theme: ThemeMode) => void;
  setWireframeTheme: (wireframeTheme: WireframeTheme) => void;
  setCanvasFont: (font: HandFontId) => void;
  setGridMode: (mode: GridMode) => void;
  setPageBackground: (background?: string) => void;
  cycleGrid: () => void;
  toggleSnap: () => void;
  toggleSketchMode: () => void;
  setRenderMode: (mode: RenderMode) => void;
  toggleZenMode: () => void;
  setZenMode: (zen: boolean) => void;
  toggleMinimap: () => void;
  togglePenOnlyDrawing: () => void;
  setTool: (tool: ToolType) => void;
  setCamera: (cam: Camera, persist?: boolean) => void;
  setSelectedIds: (ids: string[]) => void;
  setCroppingElementId: (id: string | null) => void;
  updateStyle: (patch: Partial<StyleState>) => void;
  setElements: (els: CanvasElement[], push?: boolean) => void;
  commitHistory: () => void;
  undo: () => void;
  redo: () => void;
  loadTemplate: (name: StarterFlow['id']) => void;
  clearBoard: () => void;
  addPage: (name?: string, elements?: CanvasElement[]) => void;
  switchPage: (id: string) => void;
  renamePage: (id: string, name: string) => void;
  duplicatePage: (id: string) => void;
  reorderPage: (id: string, delta: -1 | 1) => void;
  deletePage: (id: string) => void;
  copySelected: () => number;
  cutSelected: () => number;
  pasteClipboard: (viewportCenter?: Point) => number;
  restoreBoard: (board: PersistedBoard) => void;
}

export let hasSavedBoard = false;
const defaultPage: BoardPage = {
  id: 'page_1',
  name: 'Page 1',
  elements: buildTemplate('mobile'),
  camera: { x: 0, y: 0, zoom: 1 },
};

type PageHistory = Pick<BoardStore, 'history' | 'historyIdx'>;
const inactiveHistories = new Map<string, PageHistory>();

function historyWithCurrent({ elements, history, historyIdx }: BoardStore): PageHistory {
  const shared = shareElements(history[historyIdx], elements);
  if (history[historyIdx] === shared) return { history, historyIdx };
  const next = [...history.slice(0, historyIdx + 1), shared].slice(-60);
  return { history: next, historyIdx: next.length - 1 };
}

function takeHistory(page: BoardPage): PageHistory {
  const savedHistory = inactiveHistories.get(page.id);
  inactiveHistories.delete(page.id);
  return savedHistory ?? { history: [page.elements], historyIdx: 0 };
}

export function getBoardDocument(s: BoardStore): PersistedBoard {
  return {
    title: s.title,
    theme: s.theme,
    wireframeTheme: s.wireframeTheme,
    canvasFont: s.canvasFont,
    gridMode: s.gridMode,
    snapToGrid: s.snapToGrid,
    sketchMode: s.sketchMode,
    ...(s.renderMode !== 'clean' && s.renderMode !== 'sketch' ? { renderMode: s.renderMode } : {}),
    pages: s.pages.map((page) => page.id === s.activePageId
      ? { ...page, elements: s.elements, camera: s.camera, background: s.pageBackground }
      : page),
    activePageId: s.activePageId,
  };
}

function updateActiveElements(state: BoardStore, elements: CanvasElement[]) {
  return {
    elements,
    pages: state.pages.map((page) => page.id === state.activePageId ? { ...page, elements } : page),
  };
}

export const useBoardStore = create<BoardStore>((set, get) => ({
  title: 'Mobile App Pro',
  theme: 'light',
  wireframeTheme: 'slate',
  canvasFont: 'patrick',
  gridMode: 'dots',
  pageBackground: undefined,
  snapToGrid: false,
  sketchMode: false,
  renderMode: 'clean',
  zenMode: false,
  showMinimap: false,
  penOnlyDrawing: false,
  tool: 'select',
  camera: defaultPage.camera,
  elements: defaultPage.elements,
  selectedIds: [],
  croppingElementId: null,
  style: {
    stroke: '#0f172a',
    fill: 'transparent',
    strokeWidth: 2,
    strokeStyle: 'solid',
    arrowHead: 'arrow',
    connectorStyle: 'straight',
    opacity: 1,
    radius: 10,
    fontSize: 18,
    fontWeight: 'normal',
    textAlign: 'left',
  },
  history: [defaultPage.elements],
  historyIdx: 0,
  pages: [defaultPage],
  activePageId: defaultPage.id,
  clipboard: [],
  clipboardSourcePageId: null,
  pasteCount: 0,
  saveError: false,
  loadWarning: null,

  setTitle: (title) => { set({ title }); scheduleSave(); },
  setTheme: (theme) => { set({ theme }); scheduleSave(); },
  setWireframeTheme: (wireframeTheme) => { set({ wireframeTheme }); scheduleSave(); },
  setCanvasFont: (canvasFont) => {
    const family = HAND_FONTS.find((f) => f.id === canvasFont)?.family || HAND_FONTS[0].family;
    set((s) => ({
      canvasFont,
      ...updateActiveElements(s, shareElements(s.elements, s.elements.map((el) => ({ ...el, fontFamily: family })))),
    }));
    get().commitHistory();
    scheduleSave();
  },
  setGridMode: (gridMode) => { set({ gridMode }); scheduleSave(); },
  setPageBackground: (pageBackground) => {
    set((s) => ({
      pageBackground,
      pages: s.pages.map((page) => (page.id === s.activePageId ? { ...page, background: pageBackground } : page)),
    }));
    scheduleSave();
  },
  cycleGrid: () => {
    set((s) => {
      const order: GridMode[] = ['dots', 'lines', 'cross', 'none'];
      return { gridMode: order[(order.indexOf(s.gridMode) + 1) % order.length] };
    });
    scheduleSave();
  },
  toggleSnap: () => { set((s) => ({ snapToGrid: !s.snapToGrid })); scheduleSave(); },
  toggleSketchMode: () => {
    set((s) => {
      const nextMode: RenderMode = s.renderMode === 'sketch' ? 'clean' : 'sketch';
      return { renderMode: nextMode, sketchMode: nextMode === 'sketch' };
    });
    scheduleSave();
  },
  setRenderMode: (renderMode) => {
    set({ renderMode, sketchMode: renderMode === 'sketch' });
    scheduleSave();
  },
  toggleZenMode: () => set((s) => ({ zenMode: !s.zenMode })),
  setZenMode: (zenMode) => set({ zenMode }),
  toggleMinimap: () => set((s) => ({ showMinimap: !s.showMinimap })),
  togglePenOnlyDrawing: () => set((s) => ({ penOnlyDrawing: !s.penOnlyDrawing })),
  setTool: (tool) => set({ tool }),
  setCamera: (camera, persist = true) => {
    const previous = get().camera;
    if (camera.x === previous.x && camera.y === previous.y && camera.zoom === previous.zoom) return;
    set({ camera });
    if (persist) scheduleSave('view');
  },
  setSelectedIds: (selectedIds) => set((s) => ({
    selectedIds,
    croppingElementId: s.croppingElementId && selectedIds.length === 1 && selectedIds[0] === s.croppingElementId ? s.croppingElementId : null,
  })),
  setCroppingElementId: (croppingElementId) => set({ croppingElementId }),

  updateStyle: (patch) => {
    const { style, selectedIds, elements } = get();
    const nextStyle = { ...style, ...patch };
    if (selectedIds.length > 0) {
      const nextEls = elements.map((el) =>
        selectedIds.includes(el.id) && !el.locked ? { ...el, ...patch } : el
      );
      const shared = shareElements(elements, nextEls);
      set((s) => ({ style: nextStyle, ...(shared !== elements ? updateActiveElements(s, shared) : {}) }));
      get().commitHistory();
      if (get().elements !== elements) scheduleSave();
    } else {
      set({ style: nextStyle });
    }
  },

  setElements: (elements, push = false) => {
    const previous = get().elements;
    const shared = shareElements(previous, elements);
    if (shared !== previous) {
      set((s) => updateActiveElements(s, shared));
      scheduleSave();
    }
    if (push) get().commitHistory();
  },

  commitHistory: () => {
    const current = get();
    const next = historyWithCurrent(current);
    if (next.history !== current.history) {
      const snapshot = next.history[next.historyIdx];
      set({ ...next, ...(snapshot !== current.elements ? updateActiveElements(current, snapshot) : {}) });
    }
  },

  undo: () => {
    const { historyIdx, history } = get();
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    const restored = history[nextIdx];
    set((s) => ({ ...updateActiveElements(s, restored), historyIdx: nextIdx, selectedIds: [] }));
    scheduleSave();
  },

  redo: () => {
    const { historyIdx, history } = get();
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const restored = history[nextIdx];
    set((s) => ({ ...updateActiveElements(s, restored), historyIdx: nextIdx, selectedIds: [] }));
    scheduleSave();
  },

  loadTemplate: (name) => {
    const current = get();
    current.setElements(buildTemplate(name), true);
    current.setSelectedIds([]);
  },

  clearBoard: () => {
    const current = get();
    current.setElements([], true);
    current.setSelectedIds([]);
  },

  addPage: (name, elements = []) => {
    const current = get();
    const { pages: synced } = getBoardDocument(current);
    inactiveHistories.set(current.activePageId, historyWithCurrent(current));
    let id = 'page_' + Date.now();
    while (synced.some((page) => page.id === id)) id += '_';
    const newPage: BoardPage = {
      id,
      name: name || `Page ${synced.length + 1}`,
      elements,
      camera: { x: 0, y: 0, zoom: 1 },
    };
    set({
      pages: [...synced, newPage],
      activePageId: id,
      elements,
      camera: newPage.camera,
      pageBackground: undefined,
      selectedIds: [],
      history: [elements],
      historyIdx: 0,
    });
    scheduleSave();
  },

  switchPage: (id) => {
    const current = get();
    if (id === current.activePageId) return;
    const { pages } = getBoardDocument(current);
    const target = pages.find((page) => page.id === id);
    if (!target) return;
    inactiveHistories.set(current.activePageId, historyWithCurrent(current));
    set({
      pages,
      activePageId: id,
      elements: target.elements,
      camera: target.camera,
      pageBackground: target.background,
      selectedIds: [],
      ...takeHistory(target),
    });
    scheduleSave('view');
  },

  renamePage: (id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set((s) => ({
      pages: s.pages.map((p) => (p.id === id ? { ...p, name: trimmed } : p)),
    }));
    scheduleSave();
  },

  duplicatePage: (id) => {
    const current = get();
    const { pages: synced } = getBoardDocument(current);
    const idx = synced.findIndex((p) => p.id === id);
    if (idx === -1) return;
    const source = synced[idx];
    inactiveHistories.set(current.activePageId, historyWithCurrent(current));
    let nextId = 'page_' + Date.now();
    while (synced.some((page) => page.id === nextId)) nextId += '_';
    const clonedElements = duplicateElements(source.elements, 0);
    const copy: BoardPage = {
      id: nextId,
      name: `${source.name} Copy`,
      elements: clonedElements,
      camera: { ...source.camera },
      background: source.background,
    };
    const nextPages = [...synced.slice(0, idx + 1), copy, ...synced.slice(idx + 1)];
    set({
      pages: nextPages,
      activePageId: nextId,
      elements: clonedElements,
      camera: copy.camera,
      pageBackground: copy.background,
      selectedIds: [],
      history: [clonedElements],
      historyIdx: 0,
    });
    scheduleSave();
  },

  reorderPage: (id, delta) => {
    const current = get();
    const { pages: synced } = getBoardDocument(current);
    const idx = synced.findIndex((p) => p.id === id);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= synced.length) return;
    const nextPages = [...synced];
    [nextPages[idx], nextPages[target]] = [nextPages[target], nextPages[idx]];
    set({ pages: nextPages });
    scheduleSave();
  },

  deletePage: (id) => {
    const { pages, activePageId } = get();
    if (pages.length <= 1 || !pages.some((page) => page.id === id)) return;
    inactiveHistories.delete(id);
    const nextPages = pages.filter((p) => p.id !== id);
    if (id === activePageId) {
      const fallback = nextPages[0];
      set({
        pages: nextPages,
        activePageId: fallback.id,
        elements: fallback.elements,
        camera: fallback.camera || { x: 0, y: 0, zoom: 1 },
        pageBackground: fallback.background,
        selectedIds: [],
        ...takeHistory(fallback),
      });
    } else {
      set({ pages: nextPages });
    }
    scheduleSave();
  },

  copySelected: () => {
    const { elements, selectedIds, activePageId } = get();
    if (selectedIds.length === 0) return 0;
    const selSet = new Set(selectedIds);
    const selected = elements.filter((el) => selSet.has(el.id));
    if (selected.length === 0) return 0;
    const snapshot = duplicateElements(selected, 0, elements);
    set({ clipboard: snapshot, clipboardSourcePageId: activePageId, pasteCount: 0 });
    return snapshot.length;
  },

  cutSelected: () => {
    const copied = get().copySelected();
    if (copied === 0) return 0;
    const { elements, selectedIds } = get();
    const next = deleteElements(elements, new Set(selectedIds));
    get().setElements(next, true);
    get().setSelectedIds([]);
    return copied;
  },

  pasteClipboard: (viewportCenter) => {
    const { clipboard, clipboardSourcePageId, pasteCount, activePageId, elements } = get();
    if (clipboard.length === 0) return 0;
    const samePage = clipboardSourcePageId === activePageId;
    const step = 24 * (samePage ? pasteCount + 1 : pasteCount);
    let copies = duplicateElements(clipboard, samePage ? step : 0, samePage ? elements : clipboard);
    if (!samePage && viewportCenter && copies.length > 0) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const el of copies) {
        const b = getBounds(el);
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      }
      const dx = Math.round(viewportCenter.x - (minX + maxX) / 2 + step);
      const dy = Math.round(viewportCenter.y - (minY + maxY) / 2 + step);
      copies = copies.map((el) => ({
        ...el,
        x: el.x + dx,
        y: el.y + dy,
        x2: el.x2 === undefined ? undefined : el.x2 + dx,
        y2: el.y2 === undefined ? undefined : el.y2 + dy,
        points: el.points?.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
      }));
    }
    const nextElements = cloneLayoutDraft([...elements, ...copies]);
    enforceFrameZOrder(nextElements);
    applyAutoLayout(nextElements);
    get().setElements(nextElements, true);
    const copyIds = new Set(copies.map((el) => el.id));
    const topIds = copies.filter((el) => !el.parentFrameId || !copyIds.has(el.parentFrameId)).map((el) => el.id);
    set({ selectedIds: topIds.length > 0 ? topIds : copies.map((el) => el.id), pasteCount: pasteCount + 1 });
    return copies.length;
  },

  restoreBoard: (board) => {
    const activePage = board.pages.find((page) => page.id === board.activePageId);
    if (!activePage) return;
    inactiveHistories.clear();
    const renderMode: RenderMode = board.renderMode ?? (board.sketchMode ? 'sketch' : 'clean');
    set({
      ...board,
      wireframeTheme: board.wireframeTheme ?? 'slate',
      renderMode,
      sketchMode: renderMode === 'sketch',
      elements: activePage.elements,
      camera: activePage.camera,
      pageBackground: activePage.background,
      selectedIds: [],
      tool: 'select',
      loadWarning: null,
      ...takeHistory(activePage),
    });
    scheduleSave();
    flushBoardSave();
  },
}));

export function hydrateBoardStorage() {
  return hydrating ??= hydrate();
}

async function hydrate() {
  const recovery = readRecovery();
  let board: PersistedBoard | null = null;
  let warning: string | null = null;
  let saveError = false;
  try {
    const saved = await storage.read();
    board = saved.board;
    if (saved.recovered) warning = 'Some saved board data could not be recovered.';
    if (recovery) {
      const { job } = recovery;
      const sameDocument = saved.revision === recovery.base || saved.revision === recovery.writing;
      if (saved.token === job.token || !sameDocument) {
        clearRecovery(job.token);
      } else if (job.kind === 'document') {
        const recovered = readPersistedBoard(job.board).board;
        if (recovered) {
          board = recovered;
          try {
            await storage.writeDocument(compactBoardMedia(recovered), job.token);
            clearRecovery(job.token);
          } catch {
            pendingSave = { kind: 'document', token: job.token };
            saveError = true;
          }
        }
      } else if (board) {
        applyBoardView(board, job.view);
        try {
          await storage.writeView(job.view, job.token);
          clearRecovery(job.token);
        } catch {
          pendingSave = { kind: 'view', token: job.token };
          saveError = true;
        }
      }
    }
    if (!board && !saved.revision) {
      const legacy = readLocalBoard(window.localStorage);
      board = legacy.board;
      if (legacy.recovered) warning = 'Some saved board data could not be recovered.';
      if (board) {
        const token = newToken();
        try {
          const migrated = await storage.writeDocument(compactBoardMedia(board), token, true);
          if (!migrated) board = (await storage.read()).board;
        } catch {
          pendingSave = { kind: 'document', token };
          saveError = true;
        }
      }
    }
  } catch {
    warning = 'The saved board could not be loaded from browser storage.';
    // Keep the original legacy save available if IndexedDB is blocked.
    try { board ??= readLocalBoard(window.localStorage).board; } catch { /* storage is unavailable */ }
    if (recovery?.job.kind === 'document') {
      board = readPersistedBoard(recovery.job.board).board ?? board;
      pendingSave = { kind: 'document', token: recovery.job.token };
      saveError = true;
    }
  }
  if (board) {
    const page = board.pages.find((item) => item.id === board.activePageId) ?? board.pages[0];
    const renderMode: RenderMode = board.renderMode ?? (board.sketchMode ? 'sketch' : 'clean');
    hasSavedBoard = true;
    useBoardStore.setState({
      ...board,
      wireframeTheme: board.wireframeTheme ?? 'slate',
      renderMode,
      sketchMode: renderMode === 'sketch',
      camera: page.camera,
      elements: page.elements,
      pageBackground: page.background,
      history: [page.elements],
      historyIdx: 0,
    });
  }
  useBoardStore.setState({ loadWarning: warning, saveError });
}
