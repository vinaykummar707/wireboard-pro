import type { Camera } from '../types/canvas';
import { readPersistedBoard, type PersistedBoard } from './boardStorage';

export const BOARD_STORAGE_KEY = 'wireboard-pro-v1';
export const VIEW_STORAGE_KEY = 'wireboard-pro-view-v1';

export interface BoardView {
  activePageId: string;
  cameras: Record<string, Camera>;
}

export function readLocalBoard(storage: Pick<Storage, 'getItem'>) {
  const raw = storage.getItem(BOARD_STORAGE_KEY);
  if (raw === null) return { board: null, recovered: false, revision: null };
  const source = JSON.parse(raw);
  const { board, recovered } = readPersistedBoard(source);
  const revision = typeof source?.revision === 'string' ? source.revision : null;
  if (!board) return { board, recovered, revision };

  try {
    const savedView = JSON.parse(storage.getItem(VIEW_STORAGE_KEY) ?? 'null');
    if (savedView?.revision === revision) applyBoardView(board, savedView);
  } catch {
    // Keep the cameras from the legacy document if its view is malformed.
  }
  return { board, recovered, revision };
}

export function applyBoardView(board: PersistedBoard, view: BoardView) {
  for (const page of board.pages) {
    const camera = view.cameras?.[page.id];
    if (Number.isFinite(camera?.x) && Number.isFinite(camera?.y) &&
        Number.isFinite(camera?.zoom) && camera.zoom >= 0.15 && camera.zoom <= 4) {
      page.camera = { x: camera.x, y: camera.y, zoom: camera.zoom };
    }
  }
  if (board.pages.some((page) => page.id === view.activePageId)) {
    board.activePageId = view.activePageId;
  }
}
