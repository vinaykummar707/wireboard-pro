import type { Bounds, CanvasElement, Point } from '../types/canvas';
import { getBounds, hitTestElement, topmostElementAt } from './geometry';

export function eraseAtPoint(elements: CanvasElement[], point: Point, zoom: number, erased: Set<string>) {
  const hit = topmostElementAt(elements, point, zoom, true);
  if (hit) erased.add(hit.id);
}

export function eraseAlongPath(
  elements: CanvasElement[], path: Point[], zoom: number, erased: Set<string>, boundsCache: WeakMap<CanvasElement, Bounds>,
) {
  const samples: Point[] = [];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    if (from.x === to.x && from.y === to.y) continue;
    left = Math.min(left, from.x, to.x);
    right = Math.max(right, from.x, to.x);
    top = Math.min(top, from.y, to.y);
    bottom = Math.max(bottom, from.y, to.y);
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * zoom / 6);
    for (let step = 0; step <= steps; step++) {
      samples.push({
        x: from.x + (to.x - from.x) * step / steps,
        y: from.y + (to.y - from.y) * step / steps,
      });
    }
  }
  if (!samples.length) return;

  for (const element of elements) {
    if (element.locked || element.hidden || element.containerOnly || erased.has(element.id)) continue;
    let bounds = boundsCache.get(element);
    if (!bounds) {
      bounds = getBounds(element);
      boundsCache.set(element, bounds);
    }
    // Include frame headers and the widest hit region used by freehand strokes.
    const pad = 26 / zoom + Math.max(10, (element.strokeWidth || 2) * 2.25);
    const x1 = bounds.x - pad, x2 = bounds.x + bounds.w + pad;
    const y1 = bounds.y - pad, y2 = bounds.y + bounds.h + pad;
    if (right < x1 || left > x2 || bottom < y1 || top > y2) continue;
    if (samples.some(({ x, y }) => x >= x1 && x <= x2 && y >= y1 && y <= y2 && hitTestElement(element, x, y, zoom))) {
      erased.add(element.id);
    }
  }
}
