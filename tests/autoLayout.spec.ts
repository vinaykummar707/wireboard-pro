import { expect, test } from '@playwright/test';
import type { CanvasElement } from '../src/types/canvas';
import { applyAutoLayout, DEFAULT_AUTO_LAYOUT, getDescendantIds } from '../src/utils/autoLayout';
import { prepareAlignmentGuides } from '../src/utils/alignmentGuides';

const rect = (id: string, options: Partial<CanvasElement> = {}): CanvasElement => ({
  id, type: 'rect', x: 0, y: 0, w: 30, h: 20, fill: 'transparent', stroke: '#334155', strokeWidth: 2, ...options,
});

test('lays out nested frames bottom-up, translates absolute descendants, and refreshes connector endpoints', () => {
  const outer = rect('outer', {
    type: 'frame', x: 100, y: 100, w: 300, h: 200,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, padding: 10, align: 'center' },
  });
  const inner = rect('inner', {
    type: 'frame', x: 10, y: 15, parentFrameId: outer.id,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, direction: 'horizontal', padding: 8, gap: 10, sizing: 'hug' },
  });
  const first = rect('first', { parentFrameId: inner.id });
  const second = rect('second', { parentFrameId: inner.id });
  const floating = rect('floating', { parentFrameId: inner.id, layoutPosition: 'absolute', x: 18, y: 22 });
  const hidden = rect('hidden', { parentFrameId: inner.id, hidden: true, x: 15, y: 20 });
  const link = rect('link', {
    type: 'arrow',
    startBind: { id: first.id, anchor: 'right' },
    endBind: { id: second.id, anchor: 'left' },
  });
  const unrelated = rect('unrelated', { x: 5000, y: -50 });
  const elements = [outer, inner, first, unrelated, second, floating, hidden, link];

  expect(getDescendantIds(elements, outer.id)).toEqual(new Set(['inner', 'first', 'second', 'floating', 'hidden']));
  applyAutoLayout(elements);
  expect(inner).toMatchObject({ x: 207, y: 110, w: 86, h: 60 });
  expect(first).toMatchObject({ x: 215, y: 118 });
  expect(second).toMatchObject({ x: 255, y: 118 });
  expect(floating).toMatchObject({ x: 215, y: 117 });
  expect(hidden).toMatchObject({ x: 212, y: 115 });
  expect(link).toMatchObject({ x: 245, y: 128, x2: 255, y2: 128 });
  expect(unrelated).toMatchObject({ x: 5000, y: -50 });
  const settled = structuredClone(elements);
  applyAutoLayout(elements);
  expect(elements).toEqual(settled);
});

test('keeps alignment tie order and reads live bound connector coordinates', () => {
  const left = rect('left', { x: 97, y: 350, w: 16 });
  const right = rect('right', { x: 103, y: 400, w: 16 });
  const link = rect('link', {
    type: 'line', x: 240, y: 400, x2: 270, y2: 430, startBind: { id: 'target', anchor: 'right' },
  });
  const selected = rect('selected', { x: 100, y: 400, w: 16 });
  const align = prepareAlignmentGuides([left, right, link, selected], new Set([selected.id]), selected);
  expect(align(0, 0, 6).x).toEqual({ delta: -3, pos: 97 });
  link.x = 131;
  link.x2 = 180;
  expect(align(29, 0, 6).x).toEqual({ delta: 2, pos: 131 });
});
