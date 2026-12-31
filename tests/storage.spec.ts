import { expect, test } from '@playwright/test';
import type { CanvasElement } from '../src/types/canvas';
import type { PersistedBoard } from '../src/store/boardStorage';
import { BOARD_STORAGE_KEY, VIEW_STORAGE_KEY, readLocalBoard } from '../src/store/localBoardPersistence';
import { shareElements } from '../src/store/shareElements';

const rect: CanvasElement = {
  id: 'rect', type: 'rect', x: 10, y: 20, w: 40, h: 30, stroke: '#334155', fill: 'transparent', strokeWidth: 2,
};
const board: PersistedBoard = {
  title: 'Board', theme: 'light', canvasFont: 'patrick', gridMode: 'dots', snapToGrid: false, sketchMode: false,
  activePageId: 'one',
  pages: [
    { id: 'one', name: 'First', elements: [rect], camera: { x: 0, y: 0, zoom: 1 } },
    { id: 'two', name: 'Second', elements: [{ ...rect, id: 'rect2' }], camera: { x: 0, y: 0, zoom: 1 } },
  ],
};
const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
};

test('reads legacy documents and applies only the view that matches their revision', () => {
  const storage = memoryStorage();
  storage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
  storage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ revision: null, activePageId: 'two', cameras: { two: { x: 25, y: 40, zoom: 1 } } }));
  expect(readLocalBoard(storage)).toMatchObject({ revision: null, board: { activePageId: 'two', pages: [
    board.pages[0], { ...board.pages[1], camera: { x: 25, y: 40, zoom: 1 } },
  ] } });

  storage.setItem(BOARD_STORAGE_KEY, JSON.stringify({ ...board, revision: 'new' }));
  expect(readLocalBoard(storage).board).toMatchObject(board);
  storage.setItem(VIEW_STORAGE_KEY, '{malformed');
  expect(readLocalBoard(storage).board).toMatchObject(board);
});

test('reuses unchanged snapshot data after a cloned gesture and handles reordered elements', () => {
  const line = { ...rect, id: 'pen', type: 'pen', points: [{ x: 10, y: 20 }, { x: 25, y: 42 }] };
  const previous = [rect, line];
  expect(shareElements(previous, structuredClone(previous))).toBe(previous);
  const moved = shareElements(previous, [{ ...rect, x: 15 }, structuredClone(line)]);
  expect(moved[0]).not.toBe(rect);
  expect(moved[1]).toBe(line);
  expect(moved[1].points).toBe(line.points);
  const reordered = shareElements(previous, [structuredClone(line), { ...rect, text: undefined }]);
  expect(reordered[0]).toBe(line);
  expect(reordered[1]).toBe(rect);
  expect(shareElements(previous, [{ ...rect, points: [] }, line])).not.toBe(previous);
});
