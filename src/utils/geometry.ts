import { hitVector } from './vectorPath';
import type { AnchorSide, Bounds, Camera, CanvasElement, ConnectorBind } from '../types/canvas';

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

export function getAnchorPoint(el: CanvasElement, anchor: AnchorSide): { x: number; y: number } {
  const b = getBounds(el);
  if (anchor === 'top') return { x: b.x + b.w / 2, y: b.y };
  if (anchor === 'right') return { x: b.x + b.w, y: b.y + b.h / 2 };
  if (anchor === 'bottom') return { x: b.x + b.w / 2, y: b.y + b.h };
  return { x: b.x, y: b.y + b.h / 2 };
}

export function findNearestAnchor(
  els: CanvasElement[],
  wx: number,
  wy: number,
  excludeId?: string,
  threshold = 22
): { bind: ConnectorBind; x: number; y: number } | null {
  let best: { bind: ConnectorBind; x: number; y: number; d: number } | null = null;
  const sides: AnchorSide[] = ['top', 'right', 'bottom', 'left'];
  for (let i = els.length - 1; i >= 0; i--) {
    const el = els[i];
    if (el.hidden || el.id === excludeId) continue;
    if (el.type === 'line' || el.type === 'arrow' || el.type === 'pen' || el.type === 'pen-arrow' || el.type === 'highlighter') continue;
    for (const side of sides) {
      const pt = getAnchorPoint(el, side);
      const d = Math.hypot(wx - pt.x, wy - pt.y);
      if (d <= threshold && (!best || d < best.d)) {
        best = { bind: { id: el.id, anchor: side }, x: pt.x, y: pt.y, d };
      }
    }
  }
  return best ? { bind: best.bind, x: best.x, y: best.y } : null;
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
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(wx, wy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= pad + (el.strokeWidth || 2)) {
        return true;
      }
    }
    return false;
  }
  if (el.type === 'line' || el.type === 'arrow') {
    const x2 = el.x2 ?? el.x + el.w;
    const y2 = el.y2 ?? el.y + el.h;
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
  if (el.type === 'path') return hitVector(el, b, wx, wy, pad);
  if (el.type === 'frame') {
    const edgePad = Math.max(12 / zoom, 10);
    const inHeader = wx >= b.x - pad && wx <= b.x + Math.min(b.w, 160) && wy >= b.y - 26 / zoom && wy <= b.y + edgePad;
    const onLeft = Math.abs(wx - b.x) <= edgePad && wy >= b.y - pad && wy <= b.y + b.h + pad;
    const onRight = Math.abs(wx - (b.x + b.w)) <= edgePad && wy >= b.y - pad && wy <= b.y + b.h + pad;
    const onTop = Math.abs(wy - b.y) <= edgePad && wx >= b.x - pad && wx <= b.x + b.w + pad;
    const onBottom = Math.abs(wy - (b.y + b.h)) <= edgePad && wx >= b.x - pad && wx <= b.x + b.w + pad;
    return inHeader || onLeft || onRight || onTop || onBottom;
  }
  return wx >= b.x - pad && wx <= b.x + b.w + pad && wy >= b.y - pad && wy <= b.y + b.h + pad;
}

export function isEditableText(el?: CanvasElement | null): boolean {
  if (!el) return false;
  return el.type === 'text' || el.type === 'sticky' || el.type === 'callout' || el.type === 'frame' || el.type.startsWith('wf-');
}
