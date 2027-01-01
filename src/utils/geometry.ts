import { hitVector } from './vectorPath';
import type { AnchorSide, Bounds, Camera, CanvasElement, ConnectorBind, Point } from '../types/canvas';

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export const screenToWorld = (sx: number, sy: number, cam: Camera) => ({
  x: (sx - cam.x) / cam.zoom,
  y: (sy - cam.y) / cam.zoom,
});

export const worldToScreen = (wx: number, wy: number, cam: Camera) => ({
  x: wx * cam.zoom + cam.x,
  y: wy * cam.zoom + cam.y,
});

export const snapVal = (v: number, snap: boolean, step = 16) =>
  snap ? Math.round(v / step) * step : v;

export function getBounds(el: CanvasElement): Bounds {
  if (el.type === 'pen' || el.type === 'pen-arrow' || el.type === 'highlighter') {
    const pts = el.points || [];
    if (pts.length === 0) return { x: el.x, y: el.y, w: 12, h: 12 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: Math.max(10, maxX - minX), h: Math.max(10, maxY - minY) };
  }
  if (el.type === 'line' || el.type === 'arrow') {
    const x2 = el.x2 ?? el.x + el.w;
    const y2 = el.y2 ?? el.y + el.h;
    return {
      x: Math.min(el.x, x2),
      y: Math.min(el.y, y2),
      w: Math.max(10, Math.abs(x2 - el.x)),
      h: Math.max(10, Math.abs(y2 - el.y)),
    };
  }
  return {
    x: el.w < 0 ? el.x + el.w : el.x,
    y: el.h < 0 ? el.y + el.h : el.y,
    w: Math.abs(el.w),
    h: Math.abs(el.h),
  };
}

export function normalizeBox(el: CanvasElement) {
  if (['line', 'arrow', 'pen', 'pen-arrow', 'highlighter'].includes(el.type)) return;
  if (el.w < 0) { el.x += el.w; el.w = Math.abs(el.w); }
  if (el.h < 0) { el.y += el.h; el.h = Math.abs(el.h); }
}

export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function anchorOnBounds(b: Bounds, anchor: AnchorSide): Point {
  if (anchor === 'top') return { x: b.x + b.w / 2, y: b.y };
  if (anchor === 'right') return { x: b.x + b.w, y: b.y + b.h / 2 };
  if (anchor === 'bottom') return { x: b.x + b.w / 2, y: b.y + b.h };
  return { x: b.x, y: b.y + b.h / 2 };
}

export function getAnchorPoint(el: CanvasElement, anchor: AnchorSide): Point {
  return anchorOnBounds(getBounds(el), anchor);
}

const anchorSides: AnchorSide[] = ['top', 'right', 'bottom', 'left'];
const nonAnchorTypes = new Set(['line', 'arrow', 'pen', 'pen-arrow', 'highlighter', 'pin']);
type ConnectorAnchor = Point & { bind: ConnectorBind };

export function nearestConnectorAnchor(elements: CanvasElement[], point: Point, threshold: number): ConnectorAnchor | null {
  let best: ConnectorAnchor | null = null;
  let nearest = threshold * threshold;
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    if (element.hidden || nonAnchorTypes.has(element.type)) continue;
    const b = getBounds(element);
    if (point.x < b.x - threshold || point.x > b.x + b.w + threshold ||
        point.y < b.y - threshold || point.y > b.y + b.h + threshold) continue;
    for (const side of anchorSides) {
      const candidate = anchorOnBounds(b, side);
      const distance = (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2;
      if (distance < nearest || (distance === nearest && !best)) {
        nearest = distance;
        best = { ...candidate, bind: { id: element.id, anchor: side } };
      }
    }
  }
  return best;
}

export function indexConnectorAnchors(elements: CanvasElement[]) {
  const cellSize = 128;
  type Anchor = ConnectorAnchor & { order: number };
  const cells = new Map<number, Map<number, Anchor[]>>();
  let order = 0;
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    if (element.hidden || nonAnchorTypes.has(element.type)) continue;
    const bounds = getBounds(element);
    for (const side of anchorSides) {
      const point = anchorOnBounds(bounds, side);
      const column = Math.floor(point.x / cellSize);
      const row = Math.floor(point.y / cellSize);
      let columnCells = cells.get(column);
      if (!columnCells) {
        columnCells = new Map();
        cells.set(column, columnCells);
      }
      const candidate = { x: point.x, y: point.y, bind: { id: element.id, anchor: side }, order: order++ };
      const bucket = columnCells.get(row);
      if (bucket) bucket.push(candidate);
      else columnCells.set(row, [candidate]);
    }
  }
  return (point: Point, threshold: number): ConnectorAnchor | null => {
    const left = Math.floor((point.x - threshold) / cellSize);
    const top = Math.floor((point.y - threshold) / cellSize);
    const columns = Math.floor((point.x + threshold) / cellSize) - left;
    const rows = Math.floor((point.y + threshold) / cellSize) - top;
    let best: Anchor | null = null;
    let nearest = threshold * threshold;
    for (let dx = 0; dx <= columns; dx++) {
      const columnCells = cells.get(left + dx);
      if (!columnCells) continue;
      for (let dy = 0; dy <= rows; dy++) {
        const bucket = columnCells.get(top + dy);
        if (!bucket) continue;
        for (const candidate of bucket) {
          const distance = (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2;
          if (distance < nearest || (distance === nearest && (!best || candidate.order < best.order))) {
            best = candidate;
            nearest = distance;
          }
        }
      }
    }
    return best && { x: best.x, y: best.y, bind: best.bind };
  };
}

export function syncBoundConnectors(
  els: CanvasElement[],
  byId: ReadonlyMap<string, CanvasElement> = new Map(els.map((el) => [el.id, el])),
) {
  for (const el of els) {
    if (el.type !== 'line' && el.type !== 'arrow') continue;
    if (el.startBind) {
      const target = byId.get(el.startBind.id);
      if (target) {
        const pt = getAnchorPoint(target, el.startBind.anchor);
        el.x = pt.x;
        el.y = pt.y;
      } else {
        delete el.startBind;
      }
    }
    if (el.endBind) {
      const target = byId.get(el.endBind.id);
      if (target) {
        const pt = getAnchorPoint(target, el.endBind.anchor);
        el.x2 = pt.x;
        el.y2 = pt.y;
      } else {
        delete el.endBind;
      }
    }
  }
}

export function hitTestElement(el: CanvasElement, wx: number, wy: number, zoom: number): boolean {
  if (el.hidden || el.containerOnly) return false;
  const pad = 9 / zoom;
  if (el.type === 'pen' || el.type === 'pen-arrow' || el.type === 'highlighter') {
    const pts = el.points || [];
    const width = el.strokeWidth || 2;
    const reach = pad + (el.type === 'highlighter' ? Math.max(width, 7, width * 2.25) : width);
    if (pts.length === 1) return Math.hypot(wx - pts[0].x, wy - pts[0].y) <= reach;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(wx, wy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= reach) {
        return true;
      }
    }
    return false;
  }
  if (el.type === 'line' || el.type === 'arrow') {
    const x2 = el.x2 ?? el.x + el.w;
    const y2 = el.y2 ?? el.y + el.h;
    if (el.text && el.text.trim()) {
      const mid = getConnectorMidpoint(el);
      const halfW = Math.max(28, el.text.trim().length * ((el.fontSize || 12) * 0.34) + 12);
      const halfH = Math.max(12, (el.fontSize || 12) * 0.85);
      if (Math.abs(wx - mid.x) <= halfW + pad && Math.abs(wy - mid.y) <= halfH + pad) return true;
    }
    if (el.connectorStyle === 'elbow') {
      const mx = (el.x + x2) / 2;
      return (
        distToSegment(wx, wy, el.x, el.y, mx, el.y) <= pad + 5 ||
        distToSegment(wx, wy, mx, el.y, mx, y2) <= pad + 5 ||
        distToSegment(wx, wy, mx, y2, x2, y2) <= pad + 5
      );
    }
    if (el.connectorStyle === 'curved') {
      const dx = (x2 - el.x) * 0.5;
      const c1x = el.x + dx, c1y = el.y;
      const c2x = x2 - dx, c2y = y2;
      let px = el.x, py = el.y;
      for (let step = 1; step <= 12; step++) {
        const t = step / 12;
        const mt = 1 - t;
        const nx = mt * mt * mt * el.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * x2;
        const ny = mt * mt * mt * el.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * y2;
        if (distToSegment(wx, wy, px, py, nx, ny) <= pad + 5) return true;
        px = nx; py = ny;
      }
      return false;
    }
    return distToSegment(wx, wy, el.x, el.y, x2, y2) <= pad + 4;
  }
  const b = getBounds(el);
  let tx = wx;
  let ty = wy;
  if (el.rotation && el.rotation % 360 !== 0) {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const rad = (-el.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = wx - cx;
    const dy = wy - cy;
    tx = cx + dx * cos - dy * sin;
    ty = cy + dx * sin + dy * cos;
  }
  if (el.type === 'path') return hitVector(el, b, tx, ty, pad);
  if (el.type === 'frame' || el.type === 'swimlane') {
    const edgePad = Math.max(12 / zoom, 10);
    const isLane = el.type === 'swimlane';
    const inHeader = isLane
      ? (el.swimlaneOrientation === 'vertical'
          ? (tx >= b.x - pad && tx <= b.x + b.w + pad && ty >= b.y - pad && ty <= b.y + 42)
          : (tx >= b.x - pad && tx <= b.x + 128 && ty >= b.y - pad && ty <= b.y + b.h + pad))
      : (tx >= b.x - pad && tx <= b.x + Math.min(b.w, 160) && ty >= b.y - 26 / zoom && ty <= b.y + edgePad);
    const onLeft = Math.abs(tx - b.x) <= edgePad && ty >= b.y - pad && ty <= b.y + b.h + pad;
    const onRight = Math.abs(tx - (b.x + b.w)) <= edgePad && ty >= b.y - pad && ty <= b.y + b.h + pad;
    const onTop = Math.abs(ty - b.y) <= edgePad && tx >= b.x - pad && tx <= b.x + b.w + pad;
    const onBottom = Math.abs(ty - (b.y + b.h)) <= edgePad && tx >= b.x - pad && tx <= b.x + b.w + pad;
    return inHeader || onLeft || onRight || onTop || onBottom;
  }
  return tx >= b.x - pad && tx <= b.x + b.w + pad && ty >= b.y - pad && ty <= b.y + b.h + pad;
}

export function topmostElementAt(elements: CanvasElement[], point: Point, zoom: number, skipLocked = false) {
  const byId = new Map<string, CanvasElement>();
  for (let i = 0; i < elements.length; i++) byId.set(elements[i].id, elements[i]);
  const ancestorBlocked = (el: CanvasElement, field: 'hidden' | 'locked'): boolean => {
    if (el[field]) return true;
    const seen = new Set<string>([el.id]);
    let pid = el.parentFrameId;
    while (pid && !seen.has(pid)) {
      seen.add(pid);
      const p = byId.get(pid);
      if (!p) break;
      if (p[field]) return true;
      pid = p.parentFrameId;
    }
    return false;
  };
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    if (ancestorBlocked(element, 'hidden')) continue;
    if (skipLocked && ancestorBlocked(element, 'locked')) continue;
    if (hitTestElement(element, point.x, point.y, zoom)) return element;
  }
  // Fallback: allow selecting transparent frames, then swimlane backdrops, by clicking inside their empty interior
  for (const fallbackType of ['frame', 'swimlane'] as const) {
    for (let i = elements.length - 1; i >= 0; i--) {
      const element = elements[i];
      if (element.type !== fallbackType || element.containerOnly || ancestorBlocked(element, 'hidden')) continue;
      if (skipLocked && ancestorBlocked(element, 'locked')) continue;
      const b = getBounds(element);
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) return element;
    }
  }
  return undefined;
}

export function getConnectorMidpoint(el: CanvasElement): Point {
  const x2 = el.x2 ?? el.x + el.w;
  const y2 = el.y2 ?? el.y + el.h;
  if (el.connectorStyle === 'curved') {
    const dx = (x2 - el.x) * 0.5;
    const c1x = el.x + dx;
    const c1y = el.y;
    const c2x = x2 - dx;
    const c2y = y2;
    return {
      x: 0.125 * el.x + 0.375 * c1x + 0.375 * c2x + 0.125 * x2,
      y: 0.125 * el.y + 0.375 * c1y + 0.375 * c2y + 0.125 * y2,
    };
  }
  return { x: (el.x + x2) / 2, y: (el.y + y2) / 2 };
}

export const LABELED_SHAPE_TYPES = [
  'rect',
  'ellipse',
  'diamond',
  'triangle',
  'star',
  'hexagon',
  'parallelogram',
  'placeholder',
] as const;

export const SWAPPABLE_SHAPE_TYPES = [
  'rect',
  'ellipse',
  'diamond',
  'triangle',
  'star',
  'hexagon',
  'parallelogram',
  'callout',
  'placeholder',
] as const;

export const NOTE_ELEMENT_TYPES = [
  'note-checklist',
  'note-card',
  'note-todo',
  'note-feedback',
  'note-decision',
  'note-quote',
  'link-card',
  'code-block',
] as const;

export function isEditableText(el?: CanvasElement | null): boolean {
  if (!el) return false;
  return (
    el.type === 'text' ||
    el.type === 'sticky' ||
    el.type === 'callout' ||
    el.type === 'frame' ||
    el.type === 'swimlane' ||
    el.type === 'table' ||
    el.type === 'stamp' ||
    el.type === 'arrow' ||
    el.type === 'line' ||
    el.type === 'pin' ||
    (NOTE_ELEMENT_TYPES as readonly string[]).includes(el.type) ||
    (LABELED_SHAPE_TYPES as readonly string[]).includes(el.type) ||
    el.type.startsWith('wf-')
  );
}
