import type { Bounds, CanvasElement, FrameAutoLayout } from '../types/canvas';
import { makeEl } from '../data/templates';
import { getBounds, syncBoundConnectors } from './geometry';

export const DEFAULT_AUTO_LAYOUT: FrameAutoLayout = {
  enabled: true,
  direction: 'vertical',
  gap: 12,
  padding: 16,
  justify: 'start',
  align: 'start',
  sizing: 'fixed',
};

function moveElementBy(el: CanvasElement, dx: number, dy: number) {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return;
  el.x += dx;
  el.y += dy;
  if (el.x2 !== undefined) el.x2 += dx;
  if (el.y2 !== undefined) el.y2 += dy;
  if (el.points) {
    for (let i = 0; i < el.points.length; i++) {
      el.points[i].x += dx;
      el.points[i].y += dy;
    }
  }
}

export function isDescendantOf(els: CanvasElement[], childId: string, ancestorId: string): boolean {
  const byId = new Map(els.map((e) => [e.id, e]));
  let cur = byId.get(childId);
  const visited = new Set<string>();
  while (cur?.parentFrameId && !visited.has(cur.id)) {
    visited.add(cur.id);
    if (cur.parentFrameId === ancestorId) return true;
    cur = byId.get(cur.parentFrameId);
  }
  return false;
}

function indexChildren(elements: CanvasElement[]) {
  const byParent = new Map<string, CanvasElement[]>();
  for (const el of elements) {
    if (!el.parentFrameId) continue;
    const siblings = byParent.get(el.parentFrameId);
    if (siblings) siblings.push(el);
    else byParent.set(el.parentFrameId, [el]);
  }
  return byParent;
}

function visitDescendants(byParent: Map<string, CanvasElement[]>, frameId: string, visit: (el: CanvasElement) => void) {
  const visited = new Set([frameId]);
  const queue = [frameId];
  for (let i = 0; i < queue.length; i++) {
    for (const child of byParent.get(queue[i]) ?? []) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      visit(child);
      if (child.type === 'frame') queue.push(child.id);
    }
  }
}

export function getDescendantIds(els: CanvasElement[], frameId: string): Set<string> {
  const ids = new Set<string>();
  visitDescendants(indexChildren(els), frameId, (el) => ids.add(el.id));
  return ids;
}

/**
 * Guarantees every Frame appears before (behind) all of its descendants in z-order
 * while preserving the relative order of siblings and top-level elements.
 */
export function enforceFrameZOrder(els: CanvasElement[]): void {
  const frameIds = new Set<string>();
  let hasSwimlane = false;
  for (const el of els) {
    if (el.type === 'frame') frameIds.add(el.id);
    if (el.type === 'swimlane') hasSwimlane = true;
  }
  if (frameIds.size === 0 && !hasSwimlane) return;

  const childrenByParent = new Map<string, CanvasElement[]>();
  const swimlanes: CanvasElement[] = [];
  const roots: CanvasElement[] = [];
  for (const el of els) {
    if (el.type === 'swimlane' && !el.parentFrameId) {
      swimlanes.push(el);
    } else if (el.parentFrameId && frameIds.has(el.parentFrameId) && el.parentFrameId !== el.id) {
      const list = childrenByParent.get(el.parentFrameId);
      if (list) list.push(el);
      else childrenByParent.set(el.parentFrameId, [el]);
    } else {
      roots.push(el);
    }
  }

  const ordered: CanvasElement[] = [];
  const visited = new Set<string>();
  const emit = (el: CanvasElement) => {
    if (visited.has(el.id)) return;
    visited.add(el.id);
    ordered.push(el);
    const kids = childrenByParent.get(el.id);
    if (kids) {
      for (const k of kids) emit(k);
    }
  };
  for (const s of swimlanes) emit(s);
  for (const r of roots) emit(r);
  for (const el of els) emit(el);

  for (let i = 0; i < ordered.length; i++) {
    els[i] = ordered[i];
  }
}

export function getAncestorClipChain(
  el: CanvasElement,
  byId: ReadonlyMap<string, CanvasElement>
): { bounds: Bounds; radius: number }[] {
  if (!el.parentFrameId) return [];
  const chain: { bounds: Bounds; radius: number }[] = [];
  const visited = new Set<string>([el.id]);
  let curId: string | undefined = el.parentFrameId;
  while (curId && !visited.has(curId)) {
    visited.add(curId);
    const parent = byId.get(curId);
    if (!parent) break;
    if (parent.type === 'frame' && !parent.hidden && (parent.clipContent ?? Boolean(parent.autoLayout?.enabled))) {
      chain.push({ bounds: getBounds(parent), radius: parent.radius !== undefined ? parent.radius : 12 });
    }
    curId = parent.parentFrameId;
  }
  return chain.reverse();
}

export function isEffectivelyHidden(el: CanvasElement, byId: ReadonlyMap<string, CanvasElement>): boolean {
  if (el.hidden) return true;
  const visited = new Set<string>([el.id]);
  let curId = el.parentFrameId;
  while (curId && !visited.has(curId)) {
    visited.add(curId);
    const p = byId.get(curId);
    if (!p) break;
    if (p.hidden) return true;
    curId = p.parentFrameId;
  }
  return false;
}

export function isEffectivelyLocked(el: CanvasElement, byId: ReadonlyMap<string, CanvasElement>): boolean {
  if (el.locked) return true;
  const visited = new Set<string>([el.id]);
  let curId = el.parentFrameId;
  while (curId && !visited.has(curId)) {
    visited.add(curId);
    const p = byId.get(curId);
    if (!p) break;
    if (p.locked) return true;
    curId = p.parentFrameId;
  }
  return false;
}

export function fitFrameToChildren(els: CanvasElement[], frameId: string, pad = 24): boolean {
  const frame = els.find((e) => e.id === frameId && e.type === 'frame');
  if (!frame || frame.locked) return false;
  const descIds = getDescendantIds(els, frameId);
  const children = els.filter((e) => descIds.has(e.id) && !e.hidden);
  if (children.length === 0) return false;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const child of children) {
    const b = getBounds(child);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  frame.x = Math.round(minX - pad);
  frame.y = Math.round(minY - pad);
  frame.w = Math.max(80, Math.round(maxX - minX + pad * 2));
  frame.h = Math.max(60, Math.round(maxY - minY + pad * 2));
  syncBoundConnectors(els);
  return true;
}

export function wrapSelectionInFrame(els: CanvasElement[], selectedIds: ReadonlySet<string>, pad = 24): { elements: CanvasElement[]; frame: CanvasElement } | null {
  const selected = els.filter((e) => selectedIds.has(e.id) && !e.locked && !e.hidden);
  if (selected.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of selected) {
    const b = getBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  const commonParent = selected.every((e) => e.parentFrameId && e.parentFrameId === selected[0].parentFrameId)
    ? selected[0].parentFrameId
    : undefined;
  const frame = makeEl('frame', {
    x: Math.round(minX - pad),
    y: Math.round(minY - pad),
    w: Math.max(120, Math.round(maxX - minX + pad * 2)),
    h: Math.max(80, Math.round(maxY - minY + pad * 2)),
    text: 'Frame',
    ...(commonParent ? { parentFrameId: commonParent } : {}),
  });
  const next = els.map((el) => {
    if (!selectedIds.has(el.id)) return el;
    // Only reparent top-most selected elements (keep nested children attached to their selected inner frame)
    if (el.parentFrameId && selectedIds.has(el.parentFrameId)) return el;
    return { ...el, parentFrameId: frame.id };
  });
  const firstIdx = next.findIndex((el) => selectedIds.has(el.id));
  const insertAt = firstIdx >= 0 ? firstIdx : next.length;
  next.splice(insertAt, 0, frame);
  enforceFrameZOrder(next);
  applyAutoLayout(next);
  return { elements: next, frame };
}

export function unwrapFrame(els: CanvasElement[], frameId: string): { elements: CanvasElement[]; childIds: string[] } | null {
  const frame = els.find((e) => e.id === frameId && e.type === 'frame');
  if (!frame || frame.locked) return null;
  const childIds: string[] = [];
  const next = els
    .filter((el) => el.id !== frameId)
    .map((el) => {
      if (el.parentFrameId !== frameId) return el;
      childIds.push(el.id);
      const copy = { ...el };
      if (frame.parentFrameId) {
        copy.parentFrameId = frame.parentFrameId;
      } else {
        delete copy.parentFrameId;
        delete copy.layoutPosition;
        delete copy.alignSelf;
        delete copy.flexGrow;
      }
      return copy;
    });
  enforceFrameZOrder(next);
  applyAutoLayout(next);
  return { elements: next, childIds };
}

export function adoptFrameChildren(els: CanvasElement[], frameId: string) {
  const frame = els.find((e) => e.id === frameId);
  if (!frame) return;
  const fb = getBounds(frame);
  const dir = frame.autoLayout?.direction || 'vertical';
  const candidates: CanvasElement[] = [];
  for (const el of els) {
    if (el.id === frameId || el.hidden || el.locked) continue;
    if (el.type === 'line' || el.type === 'arrow' || el.type === 'swimlane') continue;
    if (el.parentFrameId && el.parentFrameId !== frameId) continue;
    if (el.type === 'frame' && isDescendantOf(els, frameId, el.id)) continue;
    const cb = getBounds(el);
    const cx = cb.x + cb.w / 2;
    const cy = cb.y + cb.h / 2;
    if (cx >= fb.x && cx <= fb.x + fb.w && cy >= fb.y && cy <= fb.y + fb.h) {
      el.parentFrameId = frameId;
      if (!el.layoutPosition) el.layoutPosition = 'flow';
      candidates.push(el);
    }
  }
  // Sort adopted children spatially along the primary axis so initial order feels natural
  if (candidates.length > 1) {
    const candSet = new Set(candidates.map((c) => c.id));
    candidates.sort((a, b) => {
      const ba = getBounds(a), bb = getBounds(b);
      return dir === 'horizontal' ? ba.x - bb.x : ba.y - bb.y;
    });
    let ci = 0;
    for (let i = 0; i < els.length; i++) {
      if (candSet.has(els[i].id)) {
        els[i] = candidates[ci++];
      }
    }
  }
  enforceFrameZOrder(els);
}

function getFrameDepth(byId: Map<string, CanvasElement>, el: CanvasElement): number {
  let d = 0;
  let cur: CanvasElement | undefined = el;
  while (cur?.parentFrameId && d < 16) {
    cur = byId.get(cur.parentFrameId);
    d++;
  }
  return d;
}

export function applyAutoLayout(els: CanvasElement[]) {
  const byId = new Map<string, CanvasElement>();
  for (const el of els) byId.set(el.id, el);

  // Clean up dangling parentFrameId links
  for (const el of els) {
    if (el.parentFrameId && !byId.has(el.parentFrameId)) {
      delete el.parentFrameId;
    }
  }

  const byParent = indexChildren(els);
  const moveChild = (child: CanvasElement, dx: number, dy: number) => {
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return;
    moveElementBy(child, dx, dy);
    if (child.type === 'frame') {
      visitDescendants(byParent, child.id, (el) => moveElementBy(el, dx, dy));
    }
  };

  // Resolve nested frames bottom-up. Precompute depths once for the sort.
  const frames = els
    .filter((el) => el.type === 'frame' && el.autoLayout?.enabled && !el.hidden)
    .map((el) => ({ el, depth: getFrameDepth(byId, el) }))
    .sort((a, b) => b.depth - a.depth);

  for (const { el: frame } of frames) {
    const cfg = frame.autoLayout!;
    const pad = Math.max(0, cfg.padding ?? 16);
    const gap = Math.max(0, cfg.gap ?? 12);
    const children = byParent.get(frame.id)?.filter((el) => !el.hidden && el.layoutPosition !== 'absolute');
    if (!children?.length) continue;

    const fb = getBounds(frame);

    if (cfg.direction === 'vertical') {
      const boxes = children.map((c) => getBounds(c));
      const maxChildW = Math.max(...boxes.map((b) => b.w));
      const totalBaseH = boxes.reduce((sum, b) => sum + b.h, 0) + gap * Math.max(0, children.length - 1);

      if (cfg.sizing === 'hug') {
        frame.w = Math.max(80, Math.round(maxChildW + pad * 2));
        frame.h = Math.max(60, Math.round(totalBaseH + pad * 2));
      }

      const innerW = Math.max(24, frame.w - pad * 2);
      const innerH = Math.max(24, frame.h - pad * 2);

      // Distribute remaining vertical space among flexGrow children when frame is fixed
      const growChildren = cfg.sizing === 'fixed' ? children.filter((c) => c.flexGrow === 1) : [];
      if (growChildren.length > 0) {
        const fixedH = children.reduce((sum, c, idx) => sum + (c.flexGrow === 1 ? 0 : boxes[idx].h), 0);
        const availH = Math.max(growChildren.length * 24, innerH - fixedH - gap * Math.max(0, children.length - 1));
        const eachH = Math.max(24, availH / growChildren.length);
        growChildren.forEach((gc) => { gc.h = eachH; });
      }

      const updatedBoxes = children.map((c) => getBounds(c));
      const contentH = updatedBoxes.reduce((sum, b) => sum + b.h, 0) + gap * Math.max(0, children.length - 1);

      let effGap = gap;
      let cursorY = fb.y + pad;
      if (cfg.sizing === 'fixed') {
        if (cfg.justify === 'center') cursorY = fb.y + pad + Math.max(0, (innerH - contentH) / 2);
        else if (cfg.justify === 'end') cursorY = fb.y + pad + Math.max(0, innerH - contentH);
        else if (cfg.justify === 'space-between' && children.length > 1) {
          const rawH = updatedBoxes.reduce((sum, b) => sum + b.h, 0);
          effGap = Math.max(0, (innerH - rawH) / (children.length - 1));
        }
      }

      children.forEach((child, i) => {
        const cb = updatedBoxes[i];
        const alignMode = child.alignSelf && child.alignSelf !== 'auto' ? child.alignSelf : cfg.align;
        let targetX = fb.x + pad;
        if (alignMode === 'stretch' && !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter'].includes(child.type)) {
          child.w = innerW;
          targetX = fb.x + pad;
        } else if (alignMode === 'center') {
          targetX = fb.x + pad + (innerW - cb.w) / 2;
        } else if (alignMode === 'end') {
          targetX = fb.x + pad + (innerW - cb.w);
        }
        const dx = targetX - cb.x;
        const dy = cursorY - cb.y;
        moveChild(child, dx, dy);
        cursorY += getBounds(child).h + effGap;
      });
    } else if (cfg.direction === 'horizontal') {
      const boxes = children.map((c) => getBounds(c));
      const maxChildH = Math.max(...boxes.map((b) => b.h));
      const totalBaseW = boxes.reduce((sum, b) => sum + b.w, 0) + gap * Math.max(0, children.length - 1);

      if (cfg.sizing === 'hug') {
        frame.w = Math.max(80, Math.round(totalBaseW + pad * 2));
        frame.h = Math.max(60, Math.round(maxChildH + pad * 2));
      }

      const innerW = Math.max(24, frame.w - pad * 2);
      const innerH = Math.max(24, frame.h - pad * 2);

      const growChildren = cfg.sizing === 'fixed' ? children.filter((c) => c.flexGrow === 1) : [];
      if (growChildren.length > 0) {
        const fixedW = children.reduce((sum, c, idx) => sum + (c.flexGrow === 1 ? 0 : boxes[idx].w), 0);
        const availW = Math.max(growChildren.length * 24, innerW - fixedW - gap * Math.max(0, children.length - 1));
        const eachW = Math.max(24, availW / growChildren.length);
        growChildren.forEach((gc) => { gc.w = eachW; });
      }

      const updatedBoxes = children.map((c) => getBounds(c));
      const contentW = updatedBoxes.reduce((sum, b) => sum + b.w, 0) + gap * Math.max(0, children.length - 1);

      let effGap = gap;
      let cursorX = fb.x + pad;
      if (cfg.sizing === 'fixed') {
        if (cfg.justify === 'center') cursorX = fb.x + pad + Math.max(0, (innerW - contentW) / 2);
        else if (cfg.justify === 'end') cursorX = fb.x + pad + Math.max(0, innerW - contentW);
        else if (cfg.justify === 'space-between' && children.length > 1) {
          const rawW = updatedBoxes.reduce((sum, b) => sum + b.w, 0);
          effGap = Math.max(0, (innerW - rawW) / (children.length - 1));
        }
      }

      children.forEach((child, i) => {
        const cb = updatedBoxes[i];
        const alignMode = child.alignSelf && child.alignSelf !== 'auto' ? child.alignSelf : cfg.align;
        let targetY = fb.y + pad;
        if (alignMode === 'stretch' && !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter'].includes(child.type)) {
          child.h = innerH;
          targetY = fb.y + pad;
        } else if (alignMode === 'center') {
          targetY = fb.y + pad + (innerH - cb.h) / 2;
        } else if (alignMode === 'end') {
          targetY = fb.y + pad + (innerH - cb.h);
        }
        const dx = cursorX - cb.x;
        const dy = targetY - cb.y;
        moveChild(child, dx, dy);
        cursorX += getBounds(child).w + effGap;
      });
    } else {
      // Wrap (flex-wrap grid)
      const innerW = Math.max(40, frame.w - pad * 2);
      const rows: { items: CanvasElement[]; rowW: number; rowH: number }[] = [];
      let curRow: CanvasElement[] = [];
      let curW = 0;
      let curH = 0;

      for (const child of children) {
        const cb = getBounds(child);
        if (curRow.length > 0 && curW + gap + cb.w > innerW) {
          rows.push({ items: curRow, rowW: curW, rowH: curH });
          curRow = [child];
          curW = cb.w;
          curH = cb.h;
        } else {
          curW = curRow.length === 0 ? cb.w : curW + gap + cb.w;
          curH = Math.max(curH, cb.h);
          curRow.push(child);
        }
      }
      if (curRow.length > 0) rows.push({ items: curRow, rowW: curW, rowH: curH });

      const totalH = rows.reduce((s, r) => s + r.rowH, 0) + gap * Math.max(0, rows.length - 1);
      if (cfg.sizing === 'hug') {
        frame.h = Math.max(60, Math.round(totalH + pad * 2));
      }

      let cursorY = fb.y + pad;
      for (const row of rows) {
        let effGap = gap;
        let cursorX = fb.x + pad;
        if (cfg.justify === 'center') cursorX = fb.x + pad + Math.max(0, (innerW - row.rowW) / 2);
        else if (cfg.justify === 'end') cursorX = fb.x + pad + Math.max(0, innerW - row.rowW);
        else if (cfg.justify === 'space-between' && row.items.length > 1) {
          const rawW = row.items.reduce((s, it) => s + getBounds(it).w, 0);
          effGap = Math.max(0, (innerW - rawW) / (row.items.length - 1));
        }

        for (const child of row.items) {
          const cb = getBounds(child);
          const alignMode = child.alignSelf && child.alignSelf !== 'auto' ? child.alignSelf : cfg.align;
          let targetY = cursorY;
          if (alignMode === 'center') targetY = cursorY + (row.rowH - cb.h) / 2;
          else if (alignMode === 'end') targetY = cursorY + (row.rowH - cb.h);
          else if (alignMode === 'stretch' && !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter'].includes(child.type)) {
            child.h = row.rowH;
          }
          const dx = cursorX - cb.x;
          const dy = targetY - cb.y;
          moveChild(child, dx, dy);
          cursorX += getBounds(child).w + effGap;
        }
        cursorY += row.rowH + gap;
      }
    }
  }

  enforceFrameZOrder(els);
  syncBoundConnectors(els, byId);
}

export interface DropTargetInfo {
  kind: 'auto-layout' | 'freeform';
  frameId: string;
  frameBounds: Bounds;
  frameRadius: number;
  insertIndex: number;
  indicator?: { x1: number; y1: number; x2: number; y2: number };
}

export function computeDropTarget(
  els: CanvasElement[],
  draggedIds: Set<string>,
  wx: number,
  wy: number
): DropTargetInfo | null {
  // Skip connectors/swimlanes-only drags (they stay independent rather than nesting in frames)
  const hasNestable = els.some((el) => draggedIds.has(el.id) && el.type !== 'line' && el.type !== 'arrow' && el.type !== 'swimlane');
  if (!hasNestable) return null;

  const byId = new Map(els.map((e) => [e.id, e]));
  // Prefer topmost visible, unlocked frame containing (wx, wy) that isn't dragged or a descendant of a dragged frame
  let targetFrame: CanvasElement | null = null;
  for (let i = els.length - 1; i >= 0; i--) {
    const el = els[i];
    if (el.type !== 'frame' || isEffectivelyHidden(el, byId) || isEffectivelyLocked(el, byId) || draggedIds.has(el.id)) continue;
    let isInsideDragged = false;
    for (const did of draggedIds) {
      if (isDescendantOf(els, el.id, did)) { isInsideDragged = true; break; }
    }
    if (isInsideDragged) continue;
    const fb = getBounds(el);
    if (wx >= fb.x && wx <= fb.x + fb.w && wy >= fb.y && wy <= fb.y + fb.h) {
      targetFrame = el;
      break;
    }
  }
  if (!targetFrame) return null;

  const fb = getBounds(targetFrame);
  const frameRadius = targetFrame.radius !== undefined ? targetFrame.radius : 12;

  if (!targetFrame.autoLayout?.enabled) {
    return {
      kind: 'freeform',
      frameId: targetFrame.id,
      frameBounds: fb,
      frameRadius,
      insertIndex: -1,
    };
  }

  const cfg = targetFrame.autoLayout;
  const pad = Math.max(0, cfg.padding ?? 16);
  const siblings = els.filter(
    (el) => el.parentFrameId === targetFrame!.id && !draggedIds.has(el.id) && !el.hidden && el.layoutPosition !== 'absolute'
  );

  if (cfg.direction === 'horizontal') {
    let insertIndex = siblings.length;
    let barX = fb.x + pad;
    for (let i = 0; i < siblings.length; i++) {
      const sb = getBounds(siblings[i]);
      if (wx < sb.x + sb.w / 2) {
        insertIndex = i;
        barX = sb.x - Math.min(8, cfg.gap / 2);
        break;
      }
      barX = sb.x + sb.w + Math.min(8, cfg.gap / 2);
    }
    return {
      kind: 'auto-layout',
      frameId: targetFrame.id,
      frameBounds: fb,
      frameRadius,
      insertIndex,
      indicator: { x1: barX, y1: fb.y + pad, x2: barX, y2: fb.y + fb.h - pad },
    };
  }

  // Vertical or Wrap
  let insertIndex = siblings.length;
  let barY = fb.y + pad;
  for (let i = 0; i < siblings.length; i++) {
    const sb = getBounds(siblings[i]);
    if (wy < sb.y + sb.h / 2) {
      insertIndex = i;
      barY = sb.y - Math.min(8, cfg.gap / 2);
      break;
    }
    barY = sb.y + sb.h + Math.min(8, cfg.gap / 2);
  }
  return {
    kind: 'auto-layout',
    frameId: targetFrame.id,
    frameBounds: fb,
    frameRadius,
    insertIndex,
    indicator: { x1: fb.x + pad, y1: barY, x2: fb.x + fb.w - pad, y2: barY },
  };
}

export function placeElementsInFrameSlot(
  els: CanvasElement[],
  draggedIds: Set<string>,
  frameId: string,
  insertIndex: number
): CanvasElement[] {
  const dragged = els.filter((el) => draggedIds.has(el.id) && !el.locked && el.id !== frameId && !isDescendantOf(els, frameId, el.id) && el.layoutPosition !== 'absolute');
  if (!dragged.length) return els;
  const placedIds = new Set(dragged.map((el) => el.id));
  dragged.forEach((d) => {
    d.parentFrameId = frameId;
    d.layoutPosition = 'flow';
  });
  const rest = els.filter((e) => !placedIds.has(e.id));
  const sibIndices: number[] = [];
  rest.forEach((el, idx) => {
    if (el.parentFrameId === frameId && el.layoutPosition !== 'absolute' && !el.hidden) {
      sibIndices.push(idx);
    }
  });
  let insertPos = rest.length;
  if (sibIndices.length === 0) {
    const frameIdx = rest.findIndex((e) => e.id === frameId);
    insertPos = frameIdx >= 0 ? frameIdx + 1 : rest.length;
  } else if (insertIndex >= sibIndices.length) {
    insertPos = sibIndices[sibIndices.length - 1] + 1;
  } else {
    insertPos = sibIndices[Math.max(0, insertIndex)];
  }
  const next = [...rest.slice(0, insertPos), ...dragged, ...rest.slice(insertPos)];
  applyAutoLayout(next);
  return next;
}

export function reorderChildInFrame(els: CanvasElement[], childId: string, delta: -1 | 1): CanvasElement[] {
  const child = els.find((e) => e.id === childId);
  if (!child?.parentFrameId) return els;
  const fid = child.parentFrameId;
  const sibIndices: number[] = [];
  els.forEach((el, idx) => {
    if (el.parentFrameId === fid && el.layoutPosition !== 'absolute' && !el.hidden) sibIndices.push(idx);
  });
  const pos = sibIndices.findIndex((idx) => els[idx].id === childId);
  const targetPos = pos + delta;
  if (pos < 0 || targetPos < 0 || targetPos >= sibIndices.length) return els;
  const next = els.map((el) => ({ ...el, points: el.points?.map((point) => ({ ...point })) }));
  const a = sibIndices[pos];
  const b = sibIndices[targetPos];
  [next[a], next[b]] = [next[b], next[a]];
  applyAutoLayout(next);
  return next;
}
