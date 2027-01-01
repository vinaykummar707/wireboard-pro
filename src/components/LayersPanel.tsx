import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import {
  IconChevronDown,
  IconChevronRight,
  IconCornerDownRight,
  IconEye,
  IconEyeOff,
  IconLock,
  IconLockOpen,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useShallow } from 'zustand/react/shallow';
import type { CanvasElement } from '../types/canvas';
import { useBoardStore } from '../store/useBoardStore';
import { applyAutoLayout, enforceFrameZOrder, getDescendantIds } from '../utils/autoLayout';
import { cloneLayoutDraft, detachFromFrame } from '../utils/boardElements';
import { isEditableText, syncBoundConnectors } from '../utils/geometry';
import type { CanvasStageHandle } from './CanvasStage';
import { AriaButton } from './EditorUI';

const ROW_HEIGHT = 36;
const OVERSCAN = 6;

interface DisplayRow {
  element: CanvasElement;
  depth: number;
  hasChildren: boolean;
  collapsed: boolean;
}

function buildLayerTree(elements: CanvasElement[], collapsedIds: ReadonlySet<string>): DisplayRow[] {
  const frameIds = new Set(elements.filter((el) => el.type === 'frame').map((el) => el.id));
  const childrenByParent = new Map<string, CanvasElement[]>();
  const roots: CanvasElement[] = [];

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.parentFrameId && frameIds.has(el.parentFrameId)) {
      const list = childrenByParent.get(el.parentFrameId);
      if (list) list.push(el);
      else childrenByParent.set(el.parentFrameId, [el]);
    } else {
      roots.push(el);
    }
  }

  const rows: DisplayRow[] = [];
  const visited = new Set<string>();
  const visit = (el: CanvasElement, depth: number) => {
    if (visited.has(el.id)) return;
    visited.add(el.id);
    const children = childrenByParent.get(el.id) ?? [];
    const collapsed = collapsedIds.has(el.id);
    rows.push({ element: el, depth, hasChildren: children.length > 0, collapsed });
    if (!collapsed && children.length > 0) {
      for (const child of children) visit(child, depth + 1);
    }
  };

  for (const root of roots) visit(root, 0);
  // Ensure any cyclic/orphaned items are still rendered
  for (let i = elements.length - 1; i >= 0; i--) {
    if (!visited.has(elements[i].id)) visit(elements[i], 0);
  }
  return rows;
}

interface LayerRowProps {
  row: DisplayRow;
  index: number;
  count: number;
  selected: boolean;
  current: boolean;
  activePill: string;
  hoverItem: string;
  label: string;
  register: (id: string, button: HTMLButtonElement | null) => void;
  onFocus: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  renaming: boolean;
  dragOver: boolean;
  onStartRename: (id: string) => void;
  onCommitRename: (id: string, value: string) => void;
  onCancelRename: () => void;
  onDragStartRow: (id: string) => void;
  onDragOverRow: (id: string) => void;
  onDropRow: (targetId: string) => void;
  onDragEndRow: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, element: CanvasElement, index: number) => void;
  onDelete: (id: string, index: number) => void;
}

function selectLayer(id: string, toggle: boolean) {
  const { selectedIds, setSelectedIds } = useBoardStore.getState();
  setSelectedIds(!toggle ? [id] : selectedIds.includes(id)
    ? selectedIds.filter((selected) => selected !== id)
    : [...selectedIds, id]);
}

const LayerRow = memo(function LayerRow({
  row, index, count, selected, current, activePill, hoverItem, label, register, onFocus, onToggleCollapse,
  renaming, dragOver, onStartRename, onCommitRename, onCancelRename,
  onDragStartRow, onDragOverRow, onDropRow, onDragEndRow, onKeyDown, onDelete,
}: LayerRowProps) {
  const { element, depth, hasChildren, collapsed } = row;
  const { id, hidden, locked, parentFrameId, autoLayout } = element;
  const displayTitle = element.text?.split('\n').find((line) => line.trim()) || label;
  const [draftName, setDraftName] = useState(displayTitle);
  const state = [hidden && 'hidden', locked && 'locked', autoLayout?.enabled && 'Auto Layout', parentFrameId && 'in frame'].filter(Boolean).join(', ');
  const update = (patch: Pick<CanvasElement, 'hidden' | 'locked'>) => {
    const { elements, setElements } = useBoardStore.getState();
    const targetIds = new Set<string>([id]);
    if (element.type === 'frame' && ('hidden' in patch || 'locked' in patch)) {
      for (const d of getDescendantIds(elements, id)) targetIds.add(d);
    }
    setElements(elements.map((item) => (targetIds.has(item.id) ? { ...item, ...patch } : item)), true);
  };
  const rowRef = useCallback((button: HTMLButtonElement | null) => register(id, button), [id, register]);
  const indentPx = Math.min(depth, 4) * 14;
  return (
    <li
      aria-posinset={index + 1}
      aria-setsize={count}
      draggable={!locked && !renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-wireboard-layer', id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStartRow(id);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('application/x-wireboard-layer')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOverRow(id);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropRow(id);
      }}
      onDragEnd={onDragEndRow}
      style={{ top: index * ROW_HEIGHT + 6, height: ROW_HEIGHT, paddingLeft: indentPx ? `${indentPx + 4}px` : undefined }}
      className={`absolute inset-x-1.5 flex items-center rounded-lg pr-1 text-[11px] ${selected ? activePill : hoverItem} ${
        dragOver ? 'ring-2 ring-[#6965db]' : ''
      }`}
    >
      {hasChildren && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggleCollapse(id);
          }}
          className="ml-1 flex h-6 w-5 shrink-0 items-center justify-center rounded opacity-70 hover:opacity-100"
        >
          {collapsed ? <IconChevronRight size={13} stroke={2} /> : <IconChevronDown size={13} stroke={2} />}
        </button>
      )}
      {renaming ? (
        <input
          type="text"
          aria-label={`Rename ${label}`}
          autoFocus
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          onBlur={() => onCommitRename(id, draftName)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.preventDefault();
              onCommitRename(id, draftName);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onCancelRename();
            }
          }}
          className="mx-1 h-7 min-w-0 flex-1 rounded-md border border-[#6965db] bg-white px-1.5 text-[11px] font-medium text-slate-900 outline-none"
        />
      ) : (
        <button
          ref={rowRef}
          type="button"
          tabIndex={current ? 0 : -1}
          aria-pressed={selected}
          aria-label={state ? `${label}, ${state}` : label}
          onFocus={() => onFocus(id)}
          onClick={(event) => selectLayer(id, event.shiftKey)}
          onDoubleClick={(event) => {
            event.stopPropagation();
            if (locked) return;
            setDraftName(element.text?.split('\n').find((line) => line.trim()) || '');
            onStartRename(id);
          }}
          onKeyDown={(event) => onKeyDown(event, element, index)}
          title="Double-click to rename · Drag to reorder"
          className="flex min-h-8 min-w-0 flex-1 items-center gap-1 truncate rounded px-2 text-left font-medium focus-visible:outline-2 focus-visible:outline-[#6965db]"
        >
          {depth > 0 && <IconCornerDownRight size={13} stroke={2} className="shrink-0 opacity-60" aria-hidden="true" />}
          <span className="truncate">{displayTitle}</span>
        </button>
      )}
      <button
        type="button"
        tabIndex={current ? 0 : -1}
        aria-label={`${hidden ? 'Show' : 'Hide'} ${label}`}
        onFocus={() => onFocus(id)}
        onClick={() => update({ hidden: !hidden })}
        className="rounded p-2 focus-visible:outline-2 focus-visible:outline-[#6965db]"
      >
        {hidden ? <IconEyeOff size={14} stroke={2} /> : <IconEye size={14} stroke={2} />}
      </button>
      <button
        type="button"
        tabIndex={current ? 0 : -1}
        aria-label={`${locked ? 'Unlock' : 'Lock'} ${label}`}
        onFocus={() => onFocus(id)}
        onClick={() => update({ locked: !locked })}
        className="rounded p-2 focus-visible:outline-2 focus-visible:outline-[#6965db]"
      >
        {locked ? <IconLock size={14} stroke={2} /> : <IconLockOpen size={14} stroke={2} />}
      </button>
      <button
        type="button"
        tabIndex={current ? 0 : -1}
        disabled={locked}
        aria-label={`Delete ${label}`}
        onFocus={() => onFocus(id)}
        onClick={() => onDelete(id, index)}
        className="rounded p-2 focus-visible:outline-2 focus-visible:outline-[#6965db] disabled:opacity-40"
      >
        <IconTrash size={14} stroke={2} />
      </button>
    </li>
  );
});

interface LayersPanelProps {
  initialFocus: { id: string | null };
  close: () => void;
  removeElements: (ids: Set<string>) => number;
  stageRef: RefObject<CanvasStageHandle | null>;
  elementLabel: (element: CanvasElement) => string;
  isDark: boolean;
  island: string;
  activePill: string;
  hoverItem: string;
}

export const LayersPanel = memo(function LayersPanel({
  initialFocus, close, removeElements, stageRef, elementLabel, isDark, island, activePill, hoverItem,
}: LayersPanelProps) {
  const { elements, selectedIds } = useBoardStore(useShallow((state) => ({
    elements: state.elements,
    selectedIds: state.selectedIds,
  })));
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const scrollRef = useRef<HTMLUListElement | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [focusedId, setFocusedId] = useState(initialFocus.id);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(360);
  const [focusRequest, setFocusRequest] = useState<{ id: string | null } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const rows = useMemo(() => buildLayerTree(elements, collapsedIds), [elements, collapsedIds]);
  const totalElements = elements.length;
  const count = rows.length;
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  const onToggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const register = useCallback((id: string, button: HTMLButtonElement | null) => {
    if (button) buttons.current.set(id, button);
    else buttons.current.delete(id);
  }, []);

  const requestFocus = useCallback((id: string | null) => {
    setFocusedId(id);
    setFocusRequest({ id });
  }, []);

  useLayoutEffect(() => requestFocus(initialFocus.id), [initialFocus, requestFocus]);
  useLayoutEffect(() => {
    if (!focusRequest) return;
    const row = focusRequest.id ? buttons.current.get(focusRequest.id) : null;
    (row ?? headingRef.current)?.focus();
    if (scrollRef.current) setScrollTop(scrollRef.current.scrollTop);
    setFocusRequest(null);
  }, [focusRequest]);

  const hasRows = count > 0;
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const measure = () => setHeight(scroll.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroll);
    return () => observer.disconnect();
  }, [hasRows, count]);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>, element: CanvasElement, index: number) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.shiftKey && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      selectLayer(element.id, true);
      return;
    }
    const current = useBoardStore.getState();
    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const last = rows.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
        : Math.min(last, Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)));
      requestFocus(rows[next]?.element.id ?? null);
    } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && current.selectedIds.includes(element.id)) {
      event.preventDefault();
      stageRef.current?.nudge(event.key, event.shiftKey);
    } else if (event.key === 'F2' && !element.hidden && isEditableText(element)) {
      event.preventDefault();
      stageRef.current?.editText(element, event.currentTarget);
    }
  }, [requestFocus, rows, stageRef]);

  const onDelete = useCallback((id: string, index: number) => {
    const next = rows[index + 1]?.element ?? rows[index - 1]?.element;
    if (removeElements(new Set([id]))) requestFocus(next?.id ?? null);
  }, [removeElements, requestFocus, rows]);

  const onStartRename = useCallback((id: string) => setRenamingId(id), []);
  const onCancelRename = useCallback(() => setRenamingId(null), []);
  const onCommitRename = useCallback((id: string, value: string) => {
    setRenamingId(null);
    const trimmed = value.trim();
    const { elements: cur, setElements } = useBoardStore.getState();
    const existing = cur.find((el) => el.id === id);
    if (!existing || existing.locked) return;
    if (trimmed === (existing.text ?? '')) return;
    setElements(cur.map((el) => (el.id === id ? { ...el, text: trimmed } : el)), true);
  }, []);

  const onDragStartRow = useCallback((id: string) => setDragId(id), []);
  const onDragOverRow = useCallback((id: string) => setDragOverId((prev) => (prev === id ? prev : id)), []);
  const onDragEndRow = useCallback(() => {
    setDragId(null);
    setDragOverId(null);
  }, []);

  const onDropRow = useCallback((targetId: string) => {
    const sourceId = dragId;
    setDragId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;
    const { elements: cur, setElements } = useBoardStore.getState();
    const source = cur.find((el) => el.id === sourceId);
    const target = cur.find((el) => el.id === targetId);
    if (!source || !target || source.locked) return;
    if (source.type === 'frame') {
      const desc = new Set(getDescendantIds(cur, source.id));
      if (desc.has(target.id)) return;
    }
    const draft = cloneLayoutDraft(cur, new Set([sourceId]));
    const moved = draft.find((el) => el.id === sourceId);
    const dest = draft.find((el) => el.id === targetId);
    if (!moved || !dest) return;
    if (dest.type === 'frame') {
      moved.parentFrameId = dest.id;
    } else if (dest.parentFrameId) {
      moved.parentFrameId = dest.parentFrameId;
    } else {
      detachFromFrame(moved);
    }
    const withoutMoved = draft.filter((el) => el.id !== sourceId);
    const destIdx = withoutMoved.findIndex((el) => el.id === targetId);
    const insertAt = destIdx === -1 ? withoutMoved.length : destIdx + 1;
    withoutMoved.splice(insertAt, 0, moved);
    enforceFrameZOrder(withoutMoved);
    applyAutoLayout(withoutMoved);
    syncBoundConnectors(withoutMoved);
    setElements(withoutMoved, true);
  }, [dragId]);

  const focusedIndex = focusedId === null ? -1 : rows.findIndex((row) => row.element.id === focusedId);
  const tabIndex = focusedIndex < 0 ? 0 : focusedIndex;
  const contentHeight = count * ROW_HEIGHT + 12;
  const safeTop = Math.min(scrollTop, Math.max(0, contentHeight - height));
  const start = Math.max(0, Math.floor(safeTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(count, Math.ceil((safeTop + height) / ROW_HEIGHT) + OVERSCAN);
  const visibleIndices = Array.from({ length: end - start }, (_, offset) => start + offset);
  // Keep the active row mounted when it is offscreen so Tab and focus restoration still work.
  if (hasRows && tabIndex < start) visibleIndices.unshift(tabIndex);
  if (hasRows && tabIndex >= end) visibleIndices.push(tabIndex);

  return (
    <aside
      aria-labelledby="layers-title"
      className={`fixed top-24 left-16 right-3 z-30 flex max-h-[calc(100vh-12rem)] max-w-72 select-none flex-col overflow-hidden rounded-2xl border sm:right-auto sm:w-64 ${island}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}
    >
      <div className={`flex shrink-0 items-center justify-between border-b px-3 py-2 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
        <h2 id="layers-title" ref={headingRef} tabIndex={-1} className="text-xs font-bold">Layers ({totalElements})</h2>
        <AriaButton onPress={close} title="Close layers" className={`h-8 w-8 rounded-lg ${hoverItem}`}>
          <IconX size={16} stroke={2} />
        </AriaButton>
      </div>
      <p id="layers-keyboard" className="sr-only">
        Up and down browse layers. Enter or Space selects a layer. Shift and Enter toggles it in the selection.
        Left and right move selected elements. F2 edits selected text. Escape closes Layers.
      </p>
      {hasRows ? (
        <ul
          ref={scrollRef}
          aria-describedby="layers-keyboard"
          style={{ height: Math.min(contentHeight, 480) }}
          className="relative min-h-0 flex-1 overflow-y-auto"
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          <li role="presentation" aria-hidden="true" style={{ height: contentHeight }} />
          {visibleIndices.map((index) => {
            const row = rows[index];
            return (
              <LayerRow key={row.element.id} row={row} index={index} count={count}
                selected={selected.has(row.element.id)} current={index === tabIndex} activePill={activePill} hoverItem={hoverItem}
                label={elementLabel(row.element)} register={register} onFocus={setFocusedId}
                renaming={renamingId === row.element.id}
                dragOver={dragOverId === row.element.id && dragId !== row.element.id}
                onStartRename={onStartRename}
                onCommitRename={onCommitRename}
                onCancelRename={onCancelRename}
                onDragStartRow={onDragStartRow}
                onDragOverRow={onDragOverRow}
                onDropRow={onDropRow}
                onDragEndRow={onDragEndRow}
                onToggleCollapse={onToggleCollapse} onKeyDown={onKeyDown} onDelete={onDelete} />
            );
          })}
        </ul>
      ) : <p className="p-3 text-xs">No elements on this page</p>}
    </aside>
  );
});
