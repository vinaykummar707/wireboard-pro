import type { Bounds, CanvasElement } from '../types/canvas';
import { getBounds } from './geometry';

const edges = ({ x, y, w, h }: Bounds) => ({
  xs: [x, x + w / 2, x + w],
  ys: [y, y + h / 2, y + h],
});

export function prepareAlignmentGuides(elements: CanvasElement[], moving: ReadonlySet<string>, bounds: Bounds) {
  const targets = elements
    .filter((el) => !el.hidden && !moving.has(el.id))
    // Bound connector endpoints can follow the moving selection during the drag.
    .map((el) => el.startBind || el.endBind ? el : edges(getBounds(el)));
  return (dx: number, dy: number, tolerance: number) => {
    const moved = edges({ ...bounds, x: bounds.x + dx, y: bounds.y + dy });
    let bestDx = Infinity, bestDy = Infinity;
    let gx = 0, gy = 0;
    for (const target of targets) {
      const { xs, ys } = 'type' in target ? edges(getBounds(target)) : target;
      for (const x of xs) {
        for (const movedX of moved.xs) {
          const diff = x - movedX;
          if (Math.abs(diff) < Math.abs(bestDx)) {
            bestDx = diff;
            gx = x;
          }
        }
      }
      for (const y of ys) {
        for (const movedY of moved.ys) {
          const diff = y - movedY;
          if (Math.abs(diff) < Math.abs(bestDy)) {
            bestDy = diff;
            gy = y;
          }
        }
      }
    }
    return {
      x: Math.abs(bestDx) <= tolerance ? { delta: bestDx, pos: gx } : null,
      y: Math.abs(bestDy) <= tolerance ? { delta: bestDy, pos: gy } : null,
    };
  };
}
