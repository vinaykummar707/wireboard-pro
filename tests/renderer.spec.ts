import { expect, test } from '@playwright/test';
import type { CanvasElement } from '../src/types/canvas';
import { drawElement, type DrawingContext } from '../src/utils/renderer';

function drawingContext(sketchMode: boolean, fastRender: boolean) {
  const operations: string[] = [];
  const ctx = Object.fromEntries(
    ['save', 'restore', 'beginPath', 'moveTo', 'arcTo', 'quadraticCurveTo', 'closePath', 'stroke', 'fill', 'translate', 'setLineDash']
      .map((operation) => [operation, () => operations.push(operation)]),
  ) as unknown as DrawingContext;
  ctx.renderOptions = { sketchMode, fastRender };
  return { ctx, operations };
}

test('keeps sketch and fast-render settings independent across drawing contexts', () => {
  const rect: CanvasElement = {
    id: 'rect', type: 'rect', x: 0, y: 0, w: 80, h: 60, fill: '#fff', stroke: '#333', strokeWidth: 2,
  };
  const sketch = drawingContext(true, false);
  const clean = drawingContext(false, false);
  const fastSketch = drawingContext(true, true);
  drawElement(sketch.ctx, rect, null);
  drawElement(clean.ctx, rect, null);
  drawElement(fastSketch.ctx, rect, null);
  expect(sketch.operations).toContain('quadraticCurveTo');
  expect(sketch.operations.filter((op) => op === 'stroke')).toHaveLength(2);
  expect(clean.operations).toContain('arcTo');
  expect(clean.operations).not.toContain('quadraticCurveTo');
  expect(fastSketch.operations).toContain('quadraticCurveTo');
  expect(fastSketch.operations.filter((op) => op === 'stroke')).toHaveLength(1);
});
