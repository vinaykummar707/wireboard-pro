import type { CanvasElement } from '../types/canvas';
import { readPersistedBoard, type PersistedBoard } from './boardStorage';
import { applyBoardView, type BoardView } from './localBoardPersistence';

export const BOARD_DATABASE = 'wireboard-pro';
const DOCUMENT = 'document';
const VIEW = 'view';

type DocumentRecord = Omit<PersistedBoard, 'pages' | 'activePageId'> & {
  revision: string;
  pages: { id: string; name: string; background?: string }[];
};
type ViewRecord = BoardView & { revision: string; token: string };
type StoredBoard = {
  board: PersistedBoard | null;
  revision: string | null;
  token: string | null;
  recovered: boolean;
};

export function getBoardView(board: PersistedBoard): BoardView {
  return {
    activePageId: board.activePageId,
    cameras: Object.fromEntries(board.pages.map((page) => [page.id, page.camera])),
  };
}

export function createIndexedBoardStorage(factory: () => IDBFactory = () => indexedDB) {
  let opening: Promise<IDBDatabase> | null = null;
  let revision: string | null = null;
  let lastElements = new Map<string, CanvasElement[]>();

  function open(): Promise<IDBDatabase> {
    if (opening) return opening;
    opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory().open(BOARD_DATABASE, 1);
      let blocked = false;
      request.onupgradeneeded = () => {
        request.result.createObjectStore('board');
        request.result.createObjectStore('pages');
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Close other WireBoard tabs and retry.'));
      };
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) {
          db.close();
          return;
        }
        const reset = () => { opening = null; };
        db.onversionchange = () => { db.close(); reset(); };
        db.onclose = reset;
        resolve(db);
      };
    }).catch((error) => {
      opening = null;
      throw error;
    });
    return opening;
  }

  async function read(): Promise<StoredBoard> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['board', 'pages'], 'readonly');
      const metadata = transaction.objectStore('board');
      const pages = transaction.objectStore('pages');
      const document = metadata.get(DOCUMENT);
      const viewport = metadata.get(VIEW);
      const payloads = new Map<string, unknown>();
      document.onsuccess = () => {
        const stored: DocumentRecord | undefined = document.result;
        for (const page of Array.isArray(stored?.pages) ? stored.pages : []) {
          const request = pages.get(page.id);
          request.onsuccess = () => payloads.set(page.id, request.result);
        }
      };
      transaction.onabort = () => reject(transaction.error);
      transaction.oncomplete = () => {
        const stored: DocumentRecord | undefined = document.result;
        const view: ViewRecord | undefined = viewport.result;
        const { board, recovered } = stored ? readPersistedBoard({
          ...stored,
          pages: Array.isArray(stored.pages) ? stored.pages.map((page) => ({ ...page, elements: payloads.get(page.id) })) : [],
        }) : { board: null, recovered: false };
        revision = stored?.revision ?? null;
        const currentView = view && view.revision === revision ? view : null;
        if (board && currentView) applyBoardView(board, currentView);
        lastElements = new Map(board?.pages.map((page) => [page.id, page.elements]));
        resolve({ board, revision, token: currentView?.token ?? revision, recovered });
      };
    });
  }

  async function writeDocument(board: PersistedBoard, token: string, onlyIfMissing = false): Promise<boolean> {
    const db = await open();
    const { pages, activePageId, ...settings } = board;
    const nextElements = new Map(pages.map((page) => [page.id, page.elements]));
    return new Promise((resolve, reject) => {
      // Queue the page changes and metadata together. Failed writes leave the old board intact.
      const transaction = db.transaction(['board', 'pages'], 'readwrite');
      const metadata = transaction.objectStore('board');
      const payloads = transaction.objectStore('pages');
      const request = metadata.get(DOCUMENT);
      let written = false;
      request.onsuccess = () => {
        const prior: DocumentRecord | undefined = request.result;
        if (prior && onlyIfMissing) return;
        try {
          for (const page of prior?.pages ?? []) {
            if (!nextElements.has(page.id)) payloads.delete(page.id);
          }
          for (const page of pages) {
            if (!prior || prior.revision !== revision || lastElements.get(page.id) !== page.elements) {
              payloads.put(page.elements, page.id);
            }
          }
          metadata.put({
            ...settings,
            revision: token,
            pages: pages.map(({ id, name, background }) => ({ id, name, ...(background ? { background } : {}) })),
          } satisfies DocumentRecord, DOCUMENT);
          metadata.put({ ...getBoardView(board), activePageId, revision: token, token } satisfies ViewRecord, VIEW);
          written = true;
        } catch (error) {
          transaction.abort();
          reject(error);
        }
      };
      transaction.onabort = () => reject(transaction.error);
      transaction.oncomplete = () => {
        if (written) {
          revision = token;
          lastElements = nextElements;
        }
        resolve(written);
      };
    });
  }

  async function writeView(view: BoardView, token: string): Promise<void> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('board', 'readwrite');
      const store = transaction.objectStore('board');
      const request = store.get(DOCUMENT);
      request.onsuccess = () => {
        const prior: DocumentRecord | undefined = request.result;
        // A viewport from an older tab must not overwrite a newly restored board.
        if (prior && prior.revision === revision) {
          try {
            store.put({ ...view, revision, token } satisfies ViewRecord, VIEW);
          } catch (error) {
            transaction.abort();
            reject(error);
          }
        }
      };
      transaction.onabort = () => reject(transaction.error);
      transaction.oncomplete = () => resolve();
    });
  }

  return { read, writeDocument, writeView, get revision() { return revision; } };
}
