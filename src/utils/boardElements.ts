import { makeEl } from '../data/templates';
import type { CanvasElement } from '../types/canvas';
import { applyAutoLayout, enforceFrameZOrder, getDescendantIds } from './autoLayout';
import { syncBoundConnectors } from './geometry';

export function cloneElement(element: CanvasElement): CanvasElement {
  return { ...element, points: element.points?.map((point) => ({ ...point })) };
}

export function cloneElements(elements: CanvasElement[]): CanvasElement[] {
  return elements.map(cloneElement);
}

export function cloneLayoutDraft(elements: CanvasElement[], editedIds?: ReadonlySet<string>): CanvasElement[] {
  return elements.map((element) => {
    // Layout may write flow children, descendants translated by a frame,
    // dangling parent links, and endpoints bound to any reflowed element.
    const layoutMayEdit = element.parentFrameId || element.startBind || element.endBind ||
      (element.type === 'frame' && element.autoLayout?.enabled);
    return layoutMayEdit || editedIds?.has(element.id) ? cloneElement(element) : element;
  });
}

export function detachFromFrame(el: CanvasElement) {
  delete el.parentFrameId;
  delete el.layoutPosition;
  delete el.alignSelf;
  delete el.flexGrow;
}

export function deleteElements(elements: CanvasElement[], ids: Set<string>): CanvasElement[] {
  const removed = new Set<string>();
  const byId = new Map(elements.map((el) => [el.id, el]));
  for (const el of elements) {
    if (!ids.has(el.id) || el.locked) continue;
    removed.add(el.id);
    if (el.type === 'frame') {
      for (const descId of getDescendantIds(elements, el.id)) {
        const desc = byId.get(descId);
        if (desc && !desc.locked) removed.add(descId);
      }
    }
  }
  if (removed.size === 0) return elements;
  const remaining = cloneLayoutDraft(elements.filter((el) => !removed.has(el.id)));
  for (const el of remaining) {
    if (el.parentFrameId && removed.has(el.parentFrameId)) detachFromFrame(el);
  }
  applyAutoLayout(remaining);
  return remaining;
}

export function duplicateElements(elements: CanvasElement[], offset = 24, allElements?: CanvasElement[]): CanvasElement[] {
  let source = elements;
  if (allElements && elements.some((el) => el.type === 'frame')) {
    const includeIds = new Set(elements.map((el) => el.id));
    for (const el of elements) {
      if (el.type === 'frame') {
        for (const descId of getDescendantIds(allElements, el.id)) {
          includeIds.add(descId);
        }
      }
    }
    // Preserve relative z-order from allElements
    source = allElements.filter((el) => includeIds.has(el.id));
  }
  const copies = source.map((el) => ({
    ...el,
    id: makeEl(el.type, {}).id,
    x: el.x + offset,
    y: el.y + offset,
    x2: el.x2 === undefined ? undefined : el.x2 + offset,
    y2: el.y2 === undefined ? undefined : el.y2 + offset,
    points: el.points?.map(({ x, y }) => ({ x: x + offset, y: y + offset })),
    autoLayout: el.autoLayout ? { ...el.autoLayout } : undefined,
  }));
  const idMap = new Map(source.map((el, index) => [el.id, copies[index].id]));
  const groupMap = new Map<string, string>();
  for (const copy of copies) {
    if (copy.groupId) {
      const id = groupMap.get(copy.groupId) ?? `group_${copy.id}`;
      groupMap.set(copy.groupId, id);
      copy.groupId = id;
    }
    if (copy.parentFrameId) {
      const parentId = idMap.get(copy.parentFrameId);
      if (parentId) {
        copy.parentFrameId = parentId;
      } else if (allElements && allElements.some((el) => el.id === copy.parentFrameId && el.type === 'frame')) {
        // Keep the duplicate inside its parent Frame instead of ejecting it onto the canvas
        copy.parentFrameId = copy.parentFrameId;
      } else {
        detachFromFrame(copy);
      }
    }
    for (const key of ['startBind', 'endBind'] as const) {
      const binding = copy[key];
      const targetId = binding && idMap.get(binding.id);
      copy[key] = binding && targetId ? { ...binding, id: targetId } : undefined;
    }
  }
  syncBoundConnectors(copies);
  return copies;
}

export function stepElementOrder(
  elements: CanvasElement[],
  selectedIds: ReadonlySet<string>,
  direction: 'forward' | 'backward',
): CanvasElement[] {
  if (selectedIds.size === 0 || elements.length < 2) return elements;
  const next = [...elements];
  let changed = false;
  if (direction === 'forward') {
    for (let i = next.length - 2; i >= 0; i--) {
      if (selectedIds.has(next[i].id) && !selectedIds.has(next[i + 1].id)) {
        [next[i], next[i + 1]] = [next[i + 1], next[i]];
        changed = true;
      }
    }
  } else {
    for (let i = 1; i < next.length; i++) {
      if (selectedIds.has(next[i].id) && !selectedIds.has(next[i - 1].id)) {
        [next[i - 1], next[i]] = [next[i], next[i - 1]];
        changed = true;
      }
    }
  }
  if (changed) enforceFrameZOrder(next);
  return changed ? next : elements;
}

export function duplicateIntoBoard(
  allElements: CanvasElement[],
  selectedElements: CanvasElement[],
  offset = 24
): { elements: CanvasElement[]; copies: CanvasElement[]; topIds: string[] } {
  const copies = duplicateElements(selectedElements, offset, allElements);
  const next = cloneLayoutDraft([...allElements, ...copies]);
  enforceFrameZOrder(next);
  applyAutoLayout(next);
  const copyIds = new Set(copies.map((c) => c.id));
  const topIds = copies.filter((c) => !c.parentFrameId || !copyIds.has(c.parentFrameId)).map((c) => c.id);
  return { elements: next, copies, topIds: topIds.length > 0 ? topIds : copies.map((c) => c.id) };
}

export function nudgeElements(elements: CanvasElement[], ids: string[], dx: number, dy: number): CanvasElement[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const movable = new Set<string>();
  for (const id of ids) {
    const el = byId.get(id);
    if (!el || el.locked || el.hidden) continue;
    const parent = el.parentFrameId && byId.get(el.parentFrameId);
    if (parent && parent.autoLayout?.enabled && el.layoutPosition !== 'absolute') continue;
    movable.add(id);
    if (el.type === 'frame') {
      for (const childId of getDescendantIds(elements, id)) {
        const child = byId.get(childId);
        if (child && !child.locked && !child.hidden) movable.add(childId);
      }
    }
  }
  if (!movable.size) return elements;
  const next = cloneElements(elements);
  for (const el of next) {
    if (!movable.has(el.id)) continue;
    el.x += dx;
    el.y += dy;
    if (el.x2 !== undefined) el.x2 += dx;
    if (el.y2 !== undefined) el.y2 += dy;
    for (const point of el.points ?? []) {
      point.x += dx;
      point.y += dy;
    }
  }
  syncBoundConnectors(next);
  return next;
}
