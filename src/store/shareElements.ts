import type { CanvasElement } from '../types/canvas';

function equalValue(before: unknown, after: unknown): boolean {
  if (before === after) return true;
  if (typeof before !== 'object' || before === null || typeof after !== 'object' || after === null) return false;
  if (Array.isArray(before) || Array.isArray(after)) {
    return Array.isArray(before) && Array.isArray(after) &&
      before.length === after.length && before.every((value, index) => equalValue(value, after[index]));
  }
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  return Object.keys(a).every((key) => equalValue(a[key], b[key])) &&
    Object.keys(b).every((key) => b[key] === undefined || Object.hasOwn(a, key));
}

// Canvas gestures use mutable drafts. Reuse the committed objects that the
// gesture did not change so undo keeps references instead of duplicate shapes.
export function shareElements(previous: CanvasElement[], next: CanvasElement[]): CanvasElement[] {
  if (previous === next) return previous;
  let byId: Map<string, CanvasElement> | undefined;
  let unchanged = previous.length === next.length;
  const shared = next.map((el, index) => {
    const atIndex = previous[index];
    const old = atIndex?.id === el.id ? atIndex
      : (byId ??= new Map(previous.map((item) => [item.id, item]))).get(el.id);
    const result = old && equalValue(old, el) ? old : el;
    if (result !== atIndex) unchanged = false;
    return result;
  });
  return unchanged ? previous : shared;
}
