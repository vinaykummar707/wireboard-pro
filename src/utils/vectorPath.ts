import type { Bounds, CanvasElement } from '../types/canvas';

type Vector = NonNullable<CanvasElement['vector']>;
const paths = new WeakMap<Vector, Path2D>();
let hitContext: CanvasRenderingContext2D | null | undefined;

export function vectorTransform(vector: Vector, target: Bounds): [number, number, number, number, number, number] {
  const source = vector.bounds;
  const sx = target.w / source.w, sy = target.h / source.h;
  return [sx, 0, 0, sy, target.x - source.x * sx, target.y - source.y * sy];
}

export function vectorPath(vector: Vector, target: Bounds) {
  let raw = paths.get(vector);
  if (!raw) {
    raw = new Path2D(vector.path);
    paths.set(vector, raw);
  }
  const path = new Path2D();
  path.addPath(raw, new DOMMatrix(vectorTransform(vector, target)));
  return path;
}

export function hitVector(el: CanvasElement, bounds: Bounds, x: number, y: number, padding: number) {
  if (!el.vector || typeof document === 'undefined') return false;
  const margin = padding + el.strokeWidth;
  if (x < bounds.x - margin || x > bounds.x + bounds.w + margin || y < bounds.y - margin || y > bounds.y + bounds.h + margin) {
    return false;
  }
  hitContext ??= document.createElement('canvas').getContext('2d');
  if (!hitContext) return false;
  const path = vectorPath(el.vector, bounds);
  if (el.fill !== 'transparent' && hitContext.isPointInPath(path, x, y)) return true;
  if (el.stroke === 'transparent') return false;
  hitContext.lineWidth = el.strokeWidth + padding * 2;
  hitContext.lineCap = el.vector.lineCap;
  hitContext.lineJoin = el.vector.lineJoin;
  return hitContext.isPointInStroke(path, x, y);
}
