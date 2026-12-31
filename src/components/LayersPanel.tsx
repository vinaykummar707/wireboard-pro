import { memo, useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { IconEye, IconEyeOff, IconLock, IconLockOpen, IconTrash, IconX } from '@tabler/icons-react';
import { useShallow } from 'zustand/react/shallow';
import type { CanvasElement } from '../types/canvas';
import { useBoardStore } from '../store/useBoardStore';
import { isEditableText } from '../utils/geometry';
import type { CanvasStageHandle } from './CanvasStage';
import { AriaButton } from './EditorUI';

const ROW_HEIGHT = 36;
const OVERSCAN = 6;

interface LayerRowProps {
  element: CanvasElement;
  index: number;
  count: number;
  selected: boolean;
  current: boolean;
  activePill: string;
  hoverItem: string;
  label: string;
  register: (id: string, button: HTMLButtonElement | null) => void;
  onFocus: (id: string) => void;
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
  element, index, count, selected, current, activePill, hoverItem, label, register, onFocus, onKeyDown, onDelete,
}: LayerRowProps) {
  const { id, hidden, locked, parentFrameId, autoLayout } = element;
  const state = [hidden && 'hidden', locked && 'locked', autoLayout?.enabled && 'Auto Layout', parentFrameId && 'in frame'].filter(Boolean).join(', ');
  const update = (patch: Pick<CanvasElement, 'hidden' | 'locked'>) => {
    const { elements, setElements } = useBoardStore.getState();
    setElements(elements.map((item) => item.id === id ? { ...item, ...patch } : item), true);
  };
  const rowRef = useCallback((button: HTMLButtonElement | null) => register(id, button), [id, register]);
  return (
    <li
      aria-posinset={index + 1}
      aria-setsize={count}
      style={{ top: index * ROW_HEIGHT + 6, height: ROW_HEIGHT }}
      className={`absolute inset-x-1.5 flex items-center rounded-lg pr-1 text-[11px] ${selected ? activePill : hoverItem} ${parentFrameId ? 'pl-3' : ''}`}
    >
      <button
        ref={rowRef}
        type="button"
        tabIndex={current ? 0 : -1}
        aria-pressed={selected}
        aria-label={state ? `${label}, ${state}` : label}
        onFocus={() => onFocus(id)}
        onClick={(event) => selectLayer(id, event.shiftKey)}
        onKeyDown={(event) => onKeyDown(event, element, index)}
        className="min-h-8 min-w-0 flex-1 truncate rounded px-2 text-left font-medium focus-visible:outline-2 focus-visible:outline-[#6965db]"
      >
        {parentFrameId && <span aria-hidden="true">↳ </span>}
        {element.text?.split('\n').find((line) => line.trim()) || label}
      </button>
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
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(360);
  const [focusRequest, setFocusRequest] = useState<{ id: string | null } | null>(null);
  const count = elements.length;
  const selected = new Set(selectedIds);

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
  }, [hasRows]);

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
      const last = current.elements.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
        : Math.min(last, Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)));
      requestFocus(current.elements[last - next]?.id ?? null);
    } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && current.selectedIds.includes(element.id)) {
      event.preventDefault();
      stageRef.current?.nudge(event.key, event.shiftKey);
    } else if (event.key === 'F2' && !element.hidden && isEditableText(element)) {
      event.preventDefault();
      stageRef.current?.editText(element, event.currentTarget);
    }
  }, [requestFocus, stageRef]);

  const onDelete = useCallback((id: string, index: number) => {
    const { elements } = useBoardStore.getState();
    const next = elements.at(-index - 2) ?? (index > 0 ? elements.at(-1) : undefined);
    if (removeElements(new Set([id]))) requestFocus(next?.id ?? null);
  }, [removeElements, requestFocus]);

  const focusedIndex = focusedId === null ? -1 : elements.findIndex((element) => element.id === focusedId);
  const tabIndex = focusedIndex < 0 ? 0 : count - focusedIndex - 1;
  const safeTop = Math.min(scrollTop, Math.max(0, count * ROW_HEIGHT + 12 - height));
  const start = Math.max(0, Math.floor(safeTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(count, Math.ceil((safeTop + height) / ROW_HEIGHT) + OVERSCAN);
  const visibleIndices = Array.from({ length: end - start }, (_, offset) => start + offset);
  // Keep the active row mounted when it is offscreen so Tab and focus restoration still work.
  if (hasRows && tabIndex < start) visibleIndices.unshift(tabIndex);
  if (hasRows && tabIndex >= end) visibleIndices.push(tabIndex);

  return (
    <aside
      aria-labelledby="layers-title"
      className={`fixed top-32 bottom-36 left-16 right-3 z-30 flex max-w-72 flex-col overflow-hidden rounded-2xl border sm:right-auto sm:w-64 lg:bottom-20 ${island}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}
    >
      <div className={`flex items-center justify-between border-b px-3 py-2 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
        <h2 id="layers-title" ref={headingRef} tabIndex={-1} className="text-xs font-bold">Layers ({count})</h2>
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
          className="relative flex-1 overflow-y-auto"
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          <li role="presentation" aria-hidden="true" style={{ height: count * ROW_HEIGHT + 12 }} />
          {visibleIndices.map((index) => {
            const element = elements[count - index - 1];
            return (
              <LayerRow key={element.id} element={element} index={index} count={count}
                selected={selected.has(element.id)} current={index === tabIndex} activePill={activePill} hoverItem={hoverItem}
                label={elementLabel(element)} register={register} onFocus={setFocusedId}
                onKeyDown={onKeyDown} onDelete={onDelete} />
            );
          })}
        </ul>
      ) : <p className="p-3 text-xs">No elements on this page</p>}
    </aside>
  );
});
