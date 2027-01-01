import { readFile } from 'node:fs/promises';
import { WIREFRAMES } from '../src/data/wireframes';
import { expect, test, type Page } from '@playwright/test';
import type { BoardPage, CanvasElement } from '../src/types/canvas';

const storageKey = 'wireboard-pro-v1';
const rect: CanvasElement = {
  id: 'rect', type: 'rect', x: 200, y: 210, w: 80, h: 60,
  stroke: '#334155', fill: 'transparent', strokeWidth: 2,
};
const frame: CanvasElement = {
  ...rect, id: 'frame', type: 'frame', x: 500, y: 190, w: 320, h: 300,
  autoLayout: { enabled: true, direction: 'vertical', gap: 12, padding: 16, justify: 'start', align: 'start', sizing: 'fixed' },
};
const savedBoard = (elements: CanvasElement[]) => ({
  title: 'Smoke test',
  pages: [{ id: 'first', name: 'First', elements, camera: { x: 0, y: 0, zoom: 1 } }],
  activePageId: 'first',
});

async function openBoard(page: Page, board: unknown) {
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.addInitScript(({ board, key }) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key, JSON.stringify(board));
      sessionStorage.setItem('seeded', 'true');
    }
  }, { board, key: storageKey });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Board canvas' })).toBeVisible();
}

async function readDatabase(page: Page): Promise<{
  revision: string;
  activePageId: string;
  pages: BoardPage[];
}> {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('wireboard-pro', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['board', 'pages'], 'readonly');
      const document = tx.objectStore('board').get('document');
      const view = tx.objectStore('board').get('view');
      const payloads = tx.objectStore('pages').getAll();
      const ids = tx.objectStore('pages').getAllKeys();
      tx.onabort = () => { db.close(); reject(tx.error); };
      tx.oncomplete = () => {
        db.close();
        const { revision, pages } = document.result;
        const stored = new Map(ids.result.map((id, index) => [id, payloads.result[index]]));
        resolve({
          revision,
          activePageId: view.result.activePageId,
          pages: pages.map((page: Omit<BoardPage, 'elements' | 'camera'>) => ({
            ...page, camera: view.result.cameras[page.id], elements: stored.get(page.id),
          })),
        });
      };
    };
  }));
}

async function readPages(page: Page): Promise<BoardPage[]> {
  await expect(page.getByRole('region', { name: 'Board canvas' })).toBeVisible();
  return (await readDatabase(page)).pages;
}

test('drops a child into Auto Layout, edits layout, and inserts through the palette', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBoard(page, savedBoard([rect, frame]));

  await page.mouse.move(240, 240);
  await page.mouse.down();
  await page.mouse.move(620, 300, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements.find((el) => el.id === rect.id)).toMatchObject({
    parentFrameId: frame.id,
    layoutPosition: 'flow',
  });
  await page.getByRole('button', { name: 'Child layout and position' }).click();
  await expect(page.getByText('Sizing', { exact: true })).toBeVisible();
  await expect(page.getByText('Align Self', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.mouse.click(710, 192);
  await page.getByRole('button', { name: 'Frame auto layout' }).click();
  await page.getByRole('button', { name: 'Increase gap' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.find((el) => el.id === frame.id)?.autoLayout?.gap).toBe(16);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.find((el) => el.id === frame.id)?.autoLayout?.gap).toBe(12);

  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Type a command or wireframe...').fill('Mini Dashboard');
  await page.getByRole('button', { name: /Insert Mini Dashboard/ }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.some((el) => el.type === 'wf-mf-dashboard')).toBe(true);
  expect(errors).toEqual([]);
});

test('cancels drafts without saving or creating undo history', async ({ page }) => {
  const board = savedBoard([rect]);
  await openBoard(page, board);
  const migratedPages = await readPages(page);

  await page.mouse.move(240, 240);
  await page.mouse.down();
  await page.mouse.move(390, 310);
  await page.getByRole('region', { name: 'Board canvas' }).dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' });
  await page.mouse.up();

  await page.keyboard.press('p');
  await page.mouse.move(390, 310);
  await page.mouse.down();
  await page.mouse.move(440, 375);
  await page.keyboard.press('Escape');
  await page.mouse.up();

  await page.keyboard.press('t');
  await page.mouse.click(390, 310);
  const editor = page.getByRole('textbox', { name: 'Element text' });
  await editor.fill('Discarded draft');
  await editor.press('Escape');
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo (Ctrl+Z)' })).toBeDisabled();
  await page.reload();
  expect(await readPages(page)).toEqual(migratedPages);
});

test('switches from a one-finger stroke to pinch zoom without adding ink', async ({ page, context }) => {
  await openBoard(page, savedBoard([rect]));
  await page.keyboard.press('p');
  const client = await context.newCDPSession(page);
  const point = (x: number, id: number) => ({ x, y: 310, id });
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(390, 1)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(390, 1), point(490, 2)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(350, 1), point(550, 2)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await readPages(page))[0].camera.zoom).toBeGreaterThan(1);
  expect((await readPages(page))[0].elements).toMatchObject([rect]);
});

test('preserves locks and clears connector bindings through shared deletion', async ({ page }) => {
  const locked = { ...rect, id: 'locked', x: 350, locked: true };
  const arrow: CanvasElement = {
    ...rect, id: 'arrow', type: 'arrow', x: 280, y: 240, x2: 350, y2: 240,
    startBind: { id: rect.id, anchor: 'right' }, endBind: { id: locked.id, anchor: 'left' },
  };
  await openBoard(page, savedBoard([rect, locked, arrow]));

  await page.mouse.click(385, 240);
  await expect(page.getByRole('button', { name: 'Delete element' })).toBeDisabled();
  await page.keyboard.press('Delete');
  await page.keyboard.press('e');
  await page.mouse.click(240, 240);
  await expect.poll(async () => (await readPages(page))[0].elements.map((el) => el.id)).toEqual(['locked', 'arrow']);
  const connector = (await readPages(page))[0].elements[1];
  expect(connector).toMatchObject({ x: 280, y: 240, endBind: { id: locked.id, anchor: 'left' } });
  expect(connector.startBind).toBeUndefined();
});

test('duplicates connector endpoints and remaps bindings to copied elements', async ({ page }) => {
  const right = { ...rect, id: 'right', x: 380 };
  const arrow: CanvasElement = {
    ...rect, id: 'arrow', type: 'arrow', x: 280, y: 240, x2: 380, y2: 240,
    startBind: { id: rect.id, anchor: 'right' }, endBind: { id: right.id, anchor: 'left' },
  };
  await openBoard(page, savedBoard([rect, right, arrow]));
  await page.mouse.move(175, 185);
  await page.mouse.down();
  await page.mouse.move(480, 290);
  await page.mouse.up();
  await page.getByRole('button', { name: /Duplicate/ }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.length).toBe(6);
  const [, , , leftCopy, rightCopy, connectorCopy] = (await readPages(page))[0].elements;
  expect(connectorCopy).toMatchObject({
    x: 304, y: 264, x2: 404, y2: 264,
    startBind: { id: leftCopy.id, anchor: 'right' },
    endBind: { id: rightCopy.id, anchor: 'left' },
  });
});

test('flushes committed edits on reload and retries a failed autosave', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  await page.evaluate(() => {
    const setTimeoutOriginal = window.setTimeout.bind(window);
    window.setTimeout = (fn, delay, ...args) => setTimeoutOriginal(fn, delay === 350 ? 60_000 : delay, ...args);
  });
  await page.keyboard.press('r');
  await page.mouse.move(210, 210);
  await page.mouse.down();
  await page.mouse.move(300, 260);
  await page.mouse.up();
  expect((await readPages(page))[0].elements).toHaveLength(0);
  await page.reload();
  expect((await readPages(page))[0].elements).toHaveLength(1);

  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'board' && key === 'document') {
        IDBObjectStore.prototype.put = original;
        throw new DOMException('Storage full', 'QuotaExceededError');
      }
      return original.call(this, value, key);
    };
  });
  await page.keyboard.press('r');
  await page.mouse.move(410, 410);
  await page.mouse.down();
  await page.mouse.move(510, 460);
  await page.mouse.up();
  await expect(page.getByRole('alert')).toContainText('Changes could not be saved');
  expect((await readPages(page))[0].elements).toHaveLength(1);
  await page.getByRole('button', { name: 'Retry save' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await readPages(page))[0].elements).toHaveLength(2);
});

test('retains valid elements when loading malformed saved data', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const legacy = {
    ...savedBoard([]),
    pages: [
      { id: 'first', name: 'Broken', elements: null, camera: { x: null, y: 0, zoom: 0 } },
      { id: 'second', name: 'Recovered', elements: [rect, { id: 'broken', type: 'arrow' }] },
    ],
  };
  await openBoard(page, legacy);
  await expect(page.getByRole('alert')).toContainText('Some saved board data could not be recovered');
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Type a command or wireframe...').fill('Switch to Dark Mode');
  await page.getByRole('dialog').getByRole('button', { name: /Switch to Dark Mode/ }).click();
  await expect.poll(async () => (await readPages(page))[1].elements.map((el) => el.id)).toEqual(['rect']);
  expect((await readPages(page))[0]).toMatchObject({ elements: [], camera: { x: 0, y: 0, zoom: 1 } });
  expect(errors).toEqual([]);
});

async function switchPage(page: Page, name: string) {
  await page.getByRole('button', { name: 'Board pages' }).click();
  await page.getByRole('button', { name, exact: true }).click();
}

async function downloadText(page: Page, button: string) {
  await page.getByRole('button', { name: 'Export or restore board' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click();
  return readFile(await (await pending).path(), 'utf8');
}

async function drawRectangle(page: Page, x: number, y: number) {
  await page.keyboard.press('r');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 50);
  await page.mouse.up();
}

test('keeps independent undo and redo through page switches and deletion', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  await drawRectangle(page, 240, 240);
  await expect.poll(async () => (await readPages(page))[0].elements.length).toBe(1);
  const firstRect = (await readPages(page))[0].elements[0].id;
  await page.getByRole('button', { name: 'Board pages' }).click();
  await page.getByRole('button', { name: 'Add page' }).click();
  await drawRectangle(page, 420, 300);
  await expect.poll(async () => (await readPages(page))[1]?.elements.length).toBe(1);
  const secondRect = (await readPages(page))[1].elements[0].id;
  const undo = page.getByRole('button', { name: 'Undo (Ctrl+Z)' });
  const redo = page.getByRole('button', { name: 'Redo (Ctrl+Shift+Z)' });
  await undo.click();
  await switchPage(page, 'First');
  await expect(redo).toBeDisabled();
  await undo.click();
  await switchPage(page, 'Page 2');
  await expect(undo).toBeDisabled();
  await redo.click();
  await expect.poll(async () => (await readPages(page))[1].elements.map((el) => el.id)).toEqual([secondRect]);

  await page.getByRole('button', { name: 'Board pages' }).click();
  await page.getByRole('button', { name: 'Delete Page 2' }).click();
  await page.getByRole('alertdialog', { name: 'Delete page “Page 2”?' }).getByRole('button', { name: 'Delete page', exact: true }).click();
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect.poll(async () => (await readPages(page)).map((item) => item.elements.map((el) => el.id))).toEqual([[firstRect]]);
});

const embeddedPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQPdkCAAKJAXMK1NThAAAAAElFTkSuQmCC';

test('round-trips a full board backup after explicit confirmation', async ({ page }) => {
  const first = savedBoard([{ ...rect, hidden: true, locked: true }]).pages[0];
  const image = { ...rect, id: 'picture', type: 'image', imageSrc: embeddedPng };
  const second = { id: 'second', name: 'Reference', elements: [image], camera: { x: 18, y: -20, zoom: 1.25 } };
  const board = {
    ...savedBoard([]), title: 'Two-page flow', pages: [first, second], activePageId: second.id,
    theme: 'dark', canvasFont: 'caveat', gridMode: 'cross', snapToGrid: true, sketchMode: true,
  };
  await openBoard(page, board);
  const backup = await downloadText(page, 'Download JSON Backup');
  const compactedSecond = { ...second, elements: [{ ...rect, id: 'picture', type: 'image', imageAssetId: 'asset_1' }] };
  expect(JSON.parse(backup)).toMatchObject({
    format: 'wireboard-pro', version: 1, board: {
      title: board.title, pages: [first, compactedSecond], activePageId: second.id,
      theme: 'dark', canvasFont: 'caveat', gridMode: 'cross', snapToGrid: true, sketchMode: true,
      mediaAssets: { asset_1: embeddedPng },
    },
  });

  await drawRectangle(page, 360, 350);
  await expect.poll(async () => (await readPages(page))[1].elements.length).toBe(2);
  await page.getByRole('button', { name: 'Export or restore board' }).click();
  const input = page.getByLabel('Board backup file');
  await input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByRole('status')).toContainText('Two-page flow');
  expect((await readPages(page))[1].elements).toHaveLength(2);
  await page.getByRole('button', { name: 'Cancel Restore' }).click();
  expect((await readPages(page))[1].elements).toHaveLength(2);
  await input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.getByRole('button', { name: 'Replace Board' }).click();
  await expect(page.getByRole('button', { name: 'Undo (Ctrl+Z)' })).toBeDisabled();
  await page.reload();
  expect(await readPages(page)).toEqual(JSON.parse(backup).board.pages);
  expect(JSON.parse(await downloadText(page, 'Download JSON Backup'))).toEqual(JSON.parse(backup));
});

test('rejects invalid and unsupported backup files and accepts the original one-page format', async ({ page }) => {
  await openBoard(page, savedBoard([rect]));
  const migratedPages = await readPages(page);
  await page.getByRole('button', { name: 'Export or restore board' }).click();
  const input = page.getByLabel('Board backup file');
  const select = async (content: string) =>
    input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(content) });
  await select('{');
  await expect(page.getByRole('alert')).toContainText('not valid JSON');
  await select(JSON.stringify({ format: 'wireboard-pro', version: 2, board: savedBoard([]) }));
  await expect(page.getByRole('alert')).toContainText('version is unsupported');
  await select(JSON.stringify(savedBoard([{ id: 'bad', type: 'rect' } as CanvasElement])));
  await expect(page.getByRole('alert')).toContainText('invalid board data');
  await expect(page.getByRole('button', { name: 'Replace Board' })).toHaveCount(0);
  expect(await readPages(page)).toEqual(migratedPages);

  await select(JSON.stringify({ title: 'Legacy backup', elements: [] }));
  await expect(page.getByRole('status')).toContainText('Legacy backup');
  await page.getByRole('button', { name: 'Replace Board' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements).toEqual([]);
});

test('exports editable SVG geometry and labels, clipped images, and visible bounds', async ({ page }) => {
  const shapes: CanvasElement[] = [
    { ...rect, id: 'box', stroke: '#ff0000', opacity: 0.5, strokeStyle: 'dashed' },
    { ...rect, id: 'label', type: 'text', text: 'A & <B>\nSecond line', w: 160, y: 280 },
    { ...rect, id: 'sketch', type: 'pen-arrow', arrowHead: 'dot', x: 400, points: [{ x: 400, y: 320 }, { x: 430, y: 330 }, { x: 460, y: 340 }] },
    { ...rect, id: 'curve', type: 'arrow', connectorStyle: 'curved', arrowHead: 'double', x: 320, x2: 450, y2: 290 },
    { ...rect, id: 'elbow', type: 'arrow', connectorStyle: 'elbow', arrowHead: 'diamond', x: 440, x2: 530, y2: 290 },
    { ...rect, id: 'diamond', type: 'diamond', x: 600 },
    { ...rect, id: 'photo', type: 'image', imageSrc: embeddedPng, radius: 12, y: 400 },
    { ...rect, id: 'hidden', type: 'text', text: 'Hidden text', hidden: true, x: 9000 },
    { ...frame, text: 'Frame label' },
    { ...rect, id: 'widget', type: 'wf-button', text: 'Widget label', x: 440, y: 420 },
  ];
  await openBoard(page, { ...savedBoard(shapes), theme: 'dark' });
  const svg = await downloadText(page, 'Download Vector SVG');
  const result = await page.evaluate(async (markup) => {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
    await image.decode();
    const [x, y] = doc.documentElement.getAttribute('viewBox')!.split(' ').map(Number);
    const buffer = document.createElement('canvas');
    buffer.width = image.naturalWidth;
    buffer.height = image.naturalHeight;
    const context = buffer.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const imagePixel = Array.from(context.getImageData(240 - x, 430 - y, 1, 1).data);
    URL.revokeObjectURL(image.src);
    return {
      imagePixel,
      valid: !doc.querySelector('parsererror'),
      imageDecoded: image.naturalWidth > 0,
      width: Number(doc.documentElement.getAttribute('width')),
      text: Array.from(doc.querySelectorAll('text'), (label) => label.textContent),
      fill: doc.querySelector('rect')?.getAttribute('fill'),
      curved: !!doc.querySelector('path[d^="M320 210 C"]'),
      elbow: !!doc.querySelector('path[d^="M440 210 L485 210 L485 290 L530 290"]'),
      diamond: !!doc.querySelector('path[d^="M640 210 L680 240 L640 270"]'),
      diamondHead: !!doc.querySelector('path[transform*="translate(530 290)"]'),
      transparency: !!doc.querySelector('path[stroke="#ff0000"][fill="none"][opacity="0.5"][stroke-dasharray]'),
      image: doc.querySelector('image')?.getAttribute('href'),
      clip: !!doc.querySelector('clipPath path'),
    };
  }, svg);
  expect(result).toMatchObject({
    valid: true, imageDecoded: true, fill: '#121215', curved: true, elbow: true, diamond: true,
    diamondHead: true, transparency: true, image: embeddedPng, clip: true, imagePixel: [37, 201, 132, 255],
  });
  expect(result.width).toBeLessThan(1000);
  expect(result.text).toEqual(expect.arrayContaining(['A & <B>', 'Second line', 'Frame label ↕', 'Widget label']));
  expect(result.text).not.toContain('Hidden text');
});

test('exports the entire wireframe catalog as SVG drawing operations', async ({ page }) => {
  const elements = WIREFRAMES.map((widget, index): CanvasElement => ({
    ...rect,
    id: widget.id, type: widget.id, x: (index % 8) * 760, y: Math.floor(index / 8) * 760,
    w: widget.w, h: widget.h, text: widget.text,
  }));
  await openBoard(page, { ...savedBoard(elements), sketchMode: true });
  const svg = await downloadText(page, 'Download Vector SVG');
  const result = await page.evaluate((markup) => {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    return { valid: !doc.querySelector('parsererror'), paths: doc.querySelectorAll('path').length, labels: doc.querySelectorAll('text').length };
  }, svg);
  expect(result.valid).toBe(true);
  expect(result.paths).toBeGreaterThan(WIREFRAMES.length);
  expect(result.labels).toBeGreaterThan(WIREFRAMES.length);
});

test('selects, moves and edits canvas layers with a keyboard', async ({ page }) => {
  const heading = { ...rect, id: 'heading', type: 'text', text: 'Heading', x: 430 };
  await openBoard(page, savedBoard([rect, heading]));
  const canvas = page.getByRole('region', { name: 'Board canvas' });
  await page.keyboard.press('Tab');
  await expect(canvas).toBeFocused();
  await page.keyboard.press('Enter');
  const layers = page.getByRole('complementary', { name: 'Layers (2)' });
  const title = layers.getByRole('button', { name: 'Heading (Text)', exact: true });
  const rectangle = layers.getByRole('button', { name: 'Rectangle', exact: true });
  await expect(title).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rectangle).toBeFocused();
  await page.keyboard.press('Space');
  await expect(rectangle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(title).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('F2');
  const editor = page.getByRole('textbox', { name: 'Element text' });
  await expect(editor).toBeFocused();
  await editor.fill('Discarded');
  await editor.press('Escape');
  await expect(title).toBeFocused();
  await page.keyboard.press('F2');
  await editor.fill('Revised heading');
  await editor.press('Control+Enter');
  const edited = layers.getByRole('button', { name: 'Revised heading (Text)', exact: true });
  await expect(edited).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(canvas).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await expect.poll(async () => (await readPages(page))[0].elements.find((el) => el.id === heading.id))
    .toMatchObject({ x: 431, y: 220, text: 'Revised heading' });

  await page.keyboard.press('+');
  await expect.poll(async () => (await readPages(page))[0].camera.zoom).toBeGreaterThan(1);
  await page.keyboard.press('-');
  await expect.poll(async () => (await readPages(page))[0].camera.zoom).toBeCloseTo(1);
});

test('navigates command results by arrow key and runs the first match from search', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  const search = palette.getByPlaceholder('Type a command or wireframe...');
  await expect(search).toBeFocused();
  await search.fill('Insert');
  const results = palette.getByRole('group', { name: 'Matching commands' }).getByRole('button');
  await search.press('ArrowDown');
  await expect(results.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(results.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(search).toBeFocused();
  await search.fill('Mini Dashboard');
  await search.press('Enter');
  await expect(palette).toHaveCount(0);
  await expect.poll(async () => (await readPages(page))[0].elements.map((el) => el.type)).toEqual(['wf-mf-dashboard']);
});

test('keeps Layers and zoom in the viewport on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openBoard(page, savedBoard([rect]));
  await page.getByRole('button', { name: 'Layers & Outliner' }).click();
  const layers = page.getByRole('complementary', { name: 'Layers (1)' });
  await expect(layers).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('toolbar', { name: 'Zoom controls' })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('meta[name="viewport"]')).not.toHaveAttribute('content', /user-scalable|maximum-scale/);
});

test('ungroups a device shell into editable parts and keeps its original connector binding', async ({ page }) => {
  const phone = {
    ...rect, id: 'phone', type: 'wf-phone', x: 350, y: 110, w: 240, h: 460, text: 'My device',
    opacity: 0.75, fill: '#ffedcc', fontFamily: 'Georgia',
  };
  const arrow: CanvasElement = {
    ...rect, id: 'connector', type: 'arrow', x: 260, y: 340, x2: 350, y2: 340,
    endBind: { id: phone.id, anchor: 'left' },
  };
  await openBoard(page, savedBoard([phone, arrow]));
  await page.mouse.click(470, 250);
  await page.getByRole('button', { name: 'Ungroup elements' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.filter((el) => el.type === 'path').length).toBeGreaterThan(2);

  const parts = (await readPages(page))[0].elements;
  expect(parts.find((el) => el.id === phone.id)).toMatchObject({
    type: 'frame', containerOnly: true, x: 350, y: 110, w: 240, h: 460,
  });
  expect(parts.find((el) => el.id === arrow.id)?.endBind).toEqual(arrow.endBind);
  const label = parts.find((el) => el.type === 'text' && el.text === phone.text);
  expect(label).toMatchObject({ parentFrameId: phone.id, fontFamily: 'Georgia', opacity: 0.75 });
  expect(parts.filter((el) => el.type === 'path').every((el) => !!el.vector?.path)).toBe(true);

  await page.reload();
  await page.getByRole('button', { name: 'Layers & Outliner' }).click();
  const layer = page.getByRole('button', { name: 'My device (Text), in frame', exact: true });
  await layer.focus();
  await layer.press('F2');
  const editor = page.getByRole('textbox', { name: 'Element text' });
  await editor.fill('Edited device label');
  await editor.press('Control+Enter');
  await expect.poll(async () => (await readPages(page))[0].elements.find((el) => el.id === label?.id)?.text).toBe('Edited device label');
  const svg = await downloadText(page, 'Download Vector SVG');
  expect(svg).toContain('Edited device label');
  expect(svg).toContain('matrix(');
  expect(svg).not.toContain('>My device<');
});

test('ungroups complex mid-fi widgets in one undo step', async ({ page }) => {
  const widget = {
    ...rect, id: 'calendar', type: 'wf-mf-dashboard', x: 300, y: 160, w: 540, h: 310,
    text: 'Custom analytics\nUsers | Conversion | Revenue\n100 | 9% | $20',
  };
  await openBoard(page, savedBoard([widget]));
  await page.mouse.click(410, 230);
  await page.getByRole('button', { name: 'Ungroup elements' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.length).toBeGreaterThan(12);
  expect((await readPages(page))[0].elements.filter((el) => el.type === 'text').map((el) => el.text))
    .toEqual(expect.arrayContaining(['Custom analytics', 'Users', '$20']));
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.map((el) => el.type)).toEqual([widget.type]);
});

test('commits the last resize sample when release precedes the scheduled paint', async ({ page }) => {
  await openBoard(page, savedBoard([frame]));
  await page.mouse.click(810, 340);
  await page.mouse.move(820, 340);
  await page.mouse.down();
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    for (const x of [860, 900, 940]) {
      canvas.dispatchEvent(new PointerEvent('pointermove', {
        bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: 340, buttons: 1,
      }));
    }
    canvas.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: 940, clientY: 340,
    }));
  });
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements[0].w).toBe(440);
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements[0].w).toBe(320);
});

test('repaints while the laser fades and then stops requesting frames', async ({ page }) => {
  await page.addInitScript(() => {
    const requestFrame = window.requestAnimationFrame.bind(window);
    document.documentElement?.setAttribute('data-board-frames', '0');
    let count = 0;
    window.requestAnimationFrame = (callback) => requestFrame((time) => {
      document.documentElement.setAttribute('data-board-frames', String(++count));
      callback(time);
    });
  });
  await openBoard(page, savedBoard([]));
  const frames = async () => Number(await page.locator('html').getAttribute('data-board-frames'));
  await page.keyboard.press('k');
  await page.mouse.move(240, 240);
  await page.mouse.down();
  await page.mouse.move(330, 280, { steps: 3 });
  await page.mouse.up();
  const afterRelease = await frames();
  await expect.poll(frames).toBeGreaterThan(afterRelease + 2);
  // The laser trail intentionally animates for 750ms.
  await page.waitForTimeout(850);
  const idle = await frames();
  await page.waitForTimeout(120);
  expect(await frames()).toBe(idle);
});

test('migrates legacy pages and keeps viewport updates out of the document and page records', async ({ page }) => {
  const board = {
    ...savedBoard([rect]),
    pages: [
      savedBoard([rect]).pages[0],
      { id: 'second', name: 'Second', elements: [], camera: { x: 0, y: 0, zoom: 1 } },
    ],
  };
  await openBoard(page, board);
  const original = (await readDatabase(page)).revision;
  await page.evaluate(() => {
    const writes: string[] = [];
    Object.assign(window, { boardWrites: writes });
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      writes.push(String(key));
      return original.call(this, value, key);
    };
  });
  const zoom = page.getByRole('button', { name: 'Zoom in' });
  await zoom.click();
  await expect(page.getByRole('button', { name: 'Fit content, canvas zoom 115 percent' })).toBeVisible();
  await expect.poll(async () => (await readPages(page))[0].camera.zoom).toBeCloseTo(1.15);

  await switchPage(page, 'Second');
  await expect.poll(async () => (await readDatabase(page)).activePageId).toBe('second');
  expect((await readDatabase(page)).revision).toBe(original);
  expect(await page.evaluate(() => Reflect.get(window, 'boardWrites'))).toEqual(['view', 'view']);
  await switchPage(page, 'First');
  await drawRectangle(page, 320, 320);
  await expect.poll(async () => (await readDatabase(page)).pages[0].elements.length).toBe(2);
  expect((await page.evaluate(() => Reflect.get(window, 'boardWrites'))).filter((key: string) => key !== 'view'))
    .toEqual(['first', 'document']);
  await switchPage(page, 'Second');
  await expect.poll(async () => (await readDatabase(page)).activePageId).toBe('second');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Fit content, canvas zoom 100 percent' })).toBeVisible();
  await switchPage(page, 'First');
  await expect(page.getByRole('button', { name: 'Fit content, canvas zoom 115 percent' })).toBeVisible();
});

test('draws embedded images again after switching pages and pruning the canvas cache', async ({ page }) => {
  const image = { ...rect, id: 'image', type: 'image', imageSrc: embeddedPng };
  const initial = savedBoard([image]);
  await openBoard(page, {
    ...initial,
    gridMode: 'none',
    pages: [
      initial.pages[0],
      { id: 'second', name: 'Empty', elements: [], camera: { x: 0, y: 0, zoom: 1 } },
    ],
  });
  const pixel = () => page.getByRole('region', { name: 'Board canvas' }).evaluate((el: HTMLCanvasElement) => {
    const scale = el.width / el.clientWidth;
    return Array.from(el.getContext('2d')!.getImageData(240 * scale, 240 * scale, 1, 1).data);
  });
  await expect.poll(pixel).toEqual([37, 201, 132, 255]);
  await switchPage(page, 'Empty');
  await expect.poll(pixel).toEqual([248, 249, 250, 255]);
  await switchPage(page, 'First');
  await expect.poll(pixel).toEqual([37, 201, 132, 255]);
});

test('restores and reloads a board larger than the legacy localStorage quota', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  const longLabel = 'a'.repeat(6 * 1024 * 1024);
  const backup = { format: 'wireboard-pro', version: 1, board: savedBoard([{ ...rect, text: longLabel }]) };
  await page.getByRole('button', { name: 'Export or restore board' }).click();
  await page.getByLabel('Board backup file').setInputFiles({
    name: 'large-board.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole('button', { name: 'Replace Board' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements[0]?.text?.length).toBe(longLabel.length);
  await page.reload();
  expect((await readPages(page))[0].elements[0]?.text?.length).toBe(longLabel.length);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).pages[0].elements.length, storageKey)).toBe(0);
});

test('replays the tab recovery checkpoint if the final IndexedDB transaction cannot finish', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  const before = (await readDatabase(page)).revision;
  await page.evaluate(() => {
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (stores, mode, options) {
      if (mode === 'readwrite') throw new DOMException('Interrupted', 'AbortError');
      return original.call(this, stores, mode, options);
    };
  });
  await drawRectangle(page, 300, 290);
  await expect(page.getByRole('alert')).toContainText('Changes could not be saved');
  expect((await readDatabase(page)).revision).toBe(before);
  await page.reload();
  await expect.poll(async () => (await readPages(page))[0].elements.length).toBe(1);
  expect((await readDatabase(page)).revision).not.toBe(before);
  expect(await page.evaluate(() => sessionStorage.getItem('wireboard-pro-pending-save'))).toBeNull();
});

test('loads one font stylesheet and defers the wireframe, export, and minimap modules', async ({ page }) => {
  const assets: string[] = [];
  page.on('response', (response) => assets.push(new URL(response.url()).pathname));
  await openBoard(page, savedBoard([rect]));
  await expect(page.locator('head link[rel="stylesheet"][href*="fonts.googleapis.com"]')).toHaveCount(1);
  const deferred = /\/(wireframes|renderMidFiWireframe|exportSvg|exportPng|ungroup|BoardMinimap)-[^/]+\.js$/;
  expect(assets.filter((path) => deferred.test(path))).toEqual([]);

  await page.getByRole('button', { name: 'Wireframe Library (W)', exact: true }).click();
  await expect.poll(() => assets.some((path) => /\/wireframes-[^/]+\.js$/.test(path))).toBe(true);
  expect(assets.filter((path) => /\/(exportSvg|exportPng|ungroup|BoardMinimap)-[^/]+\.js$/.test(path))).toEqual([]);
});

test('exports visible page pixels to a 2× PNG', async ({ page }) => {
  const board = savedBoard([{ ...rect, fill: '#00bb44' }, { ...rect, id: 'hidden', x: 12000, hidden: true }]);
  await openBoard(page, { ...board, pages: [{ ...board.pages[0], background: '#ffefd5' }] });
  await page.getByRole('button', { name: 'Export or restore board' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG (2×)' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const png = await readFile(await download.path());
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([320, 280]);
  const pixels = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    return [[0, 0], [160, 140]].map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data));
  }, png.toString('base64'));
  expect(pixels).toEqual([[255, 239, 213, 255], [0, 187, 68, 255]]);
});

test('reports oversized PNGs and leaves SVG export available', async ({ page }) => {
  await openBoard(page, savedBoard([{ ...rect, w: 5000 }]));
  await page.getByRole('button', { name: 'Export or restore board' }).click();
  await page.getByRole('button', { name: 'Download PNG (2×)' }).click();
  await expect(page.getByRole('alert')).toContainText('too large for a 2× PNG');
  await expect(page.getByRole('button', { name: 'Download Vector SVG' })).toBeVisible();
});

test('opens the minimap on demand and navigates the board by keyboard', async ({ page }) => {
  await openBoard(page, savedBoard([{ ...rect, x: 2200, y: 1600 }]));
  const minimap = page.getByRole('button', { name: 'Board minimap', exact: true });
  const toggle = page.getByRole('button', { name: 'Toggle minimap', exact: true });
  await expect(minimap).toHaveCount(0);
  await toggle.click();
  await expect(minimap).toBeVisible();
  await minimap.press('Enter');
  await expect.poll(async () => (await readDatabase(page)).pages[0].camera).toEqual({ x: -1690, y: -1250, zoom: 1 });
  await minimap.press('ArrowRight');
  await expect.poll(async () => (await readDatabase(page)).pages[0].camera.x).toBeLessThan(-1690);
  await toggle.click();
  await expect(minimap).toHaveCount(0);
});

test('creates standalone lines and freehand arrows without changing the laser shortcut', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  const tools = page.getByRole('toolbar', { name: 'Drawing tools' });
  await page.keyboard.press('l');
  await expect(tools.getByRole('button', { name: 'Line (L)', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(340, 300);
  await page.mouse.down();
  await page.mouse.move(420, 360);
  await page.mouse.up();
  await page.keyboard.press('Shift+p');
  await expect(tools.getByRole('button', { name: 'Freehand Pen Arrow (Shift+P)', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(460, 300);
  await page.mouse.down();
  await page.mouse.move(500, 350, { steps: 5 });
  await page.mouse.move(560, 320, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([
    { type: 'line', arrowHead: 'none' },
    { type: 'pen-arrow', arrowHead: 'arrow' },
  ]);
  await page.keyboard.press('k');
  await expect(tools.getByRole('button', { name: 'Laser Pointer (K)', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('keeps coalesced pen ink visible through a touch contact and commits it on pen-up', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  await page.keyboard.press('p');
  const canvas = page.getByRole('region', { name: 'Board canvas' });
  const ink = page.locator('[data-live-ink]');
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', pointerType: 'pen', button: 'left', buttons: 1, clickCount: 1,
    x: 400, y: 300, force: 0.5,
  });

  // Inject a separate touch contact alongside the real pen. Synthetic pointers
  // cannot be captured by the browser, so allow capture for only this contact.
  await canvas.evaluate((target) => {
    const surface = target as HTMLCanvasElement;
    const capture = surface.setPointerCapture.bind(surface);
    surface.setPointerCapture = (id) => { if (id !== 91) capture(id); };
    surface.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 91, pointerType: 'touch', clientX: 455, clientY: 320, buttons: 1,
    }));
  });
  await expect.poll(() => ink.evaluate((overlay: HTMLCanvasElement) => (
    overlay.getContext('2d')?.getImageData(400 * devicePixelRatio, 300 * devicePixelRatio, 1, 1).data[3]
  ))).toBeGreaterThan(0);

  // Preserve both intermediate samples even though the browser delivered one move.
  await canvas.evaluate((target) => {
    target.addEventListener('pointermove', (event) => {
      const move = event as PointerEvent;
      Object.defineProperty(move, 'getCoalescedEvents', {
        value: () => [
          new PointerEvent('pointermove', { clientX: 410, clientY: 300 }),
          new PointerEvent('pointermove', { clientX: 410, clientY: 315 }),
        ],
      });
    }, { once: true });
  });
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', pointerType: 'pen', buttons: 1, x: 430, y: 315, force: 0.6,
  });
  expect((await readPages(page))[0].elements).toHaveLength(0);
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', pointerType: 'pen', button: 'left', buttons: 0, clickCount: 1, x: 435, y: 317,
  });
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([
    { type: 'pen', points: [{ x: 400, y: 300 }, { x: 410, y: 300 }, { x: 410, y: 315 }, { x: 430, y: 315 }, { x: 435, y: 317 }] },
  ]);
  await expect.poll(() => ink.evaluate((overlay: HTMLCanvasElement) => (
    overlay.getContext('2d')?.getImageData(400 * devicePixelRatio, 300 * devicePixelRatio, 1, 1).data[3]
  ))).toBe(0);
  expect((await readPages(page))[0].camera).toEqual({ x: 0, y: 0, zoom: 1 });
});

test('pen takes over a touch draft without leaving stray ink', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  await page.keyboard.press('p');
  const canvas = page.getByRole('region', { name: 'Board canvas' });
  await canvas.evaluate((target) => {
    const surface = target as HTMLCanvasElement;
    const capture = surface.setPointerCapture.bind(surface);
    surface.setPointerCapture = (id) => { if (id !== 91) capture(id); };
    for (const [type, x] of [['pointerdown', 380], ['pointermove', 420]] as const) {
      surface.dispatchEvent(new PointerEvent(type, {
        bubbles: true, pointerId: 91, pointerType: 'touch', clientX: x, clientY: 280, buttons: 1,
      }));
    }
  });
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', pointerType: 'pen', button: 'left', buttons: 1, clickCount: 1, x: 500, y: 350,
  });
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', pointerType: 'pen', buttons: 1, x: 540, y: 355,
  });
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', pointerType: 'pen', button: 'left', buttons: 0, clickCount: 1, x: 540, y: 355,
  });
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([
    { type: 'pen', points: [{ x: 500, y: 350 }, { x: 540, y: 355 }] },
  ]);
});

test('virtualizes large Layers lists and preserves offscreen navigation and action focus', async ({ page }) => {
  const elements = Array.from({ length: 500 }, (_, index): CanvasElement => ({
    ...rect, id: `rect-${index}`, type: 'text', text: `Layer ${index}`, x: 1800 + index,
  }));
  await openBoard(page, savedBoard(elements));
  const toggle = page.getByRole('button', { name: 'Layers & Outliner' });
  await toggle.click();
  const layers = page.getByRole('complementary', { name: 'Layers (500)' });
  const row = (index: number) => layers.getByRole('button', { name: `Layer ${index} (Text)`, exact: true });
  await expect(row(499)).toBeFocused();
  expect(await layers.getByRole('listitem').count()).toBeLessThan(40);
  await row(499).press('End');
  await expect(row(0)).toBeFocused();
  await row(0).press('ArrowUp');
  await expect(row(1)).toBeFocused();
  await row(1).press('Enter');
  await expect(row(1)).toHaveAttribute('aria-pressed', 'true');
  await layers.getByRole('button', { name: 'Delete Layer 1 (Text)', exact: true }).click();
  const updated = page.getByRole('complementary', { name: 'Layers (499)' });
  await expect(updated.getByRole('button', { name: 'Layer 0 (Text)', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(updated.getByRole('button', { name: 'Layer 499 (Text)', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
});

test('pen-only drawing uses a finger to pan while the pen tool is selected', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  await page.keyboard.press('p');
  const toggle = page.getByRole('button', { name: 'Pen-only drawing', exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 390, y: 310 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 485, y: 330 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await readPages(page))[0]).toMatchObject({
    elements: [], camera: { x: 95, y: 20, zoom: 1 },
  });
});

test('snaps new connectors and resized endpoints to the topmost eligible anchor', async ({ page }) => {
  const lower = { ...rect, id: 'lower', x: 690, y: 400, h: 80 };
  const upper = { ...lower, id: 'upper' };
  const hidden = { ...upper, id: 'hidden-anchor', hidden: true };
  const third = { ...rect, id: 'third', x: 870, y: 225 };
  await openBoard(page, savedBoard([rect, lower, upper, hidden, third]));
  await page.keyboard.press('a');
  await page.mouse.move(283, 241);
  await page.mouse.down();
  await page.mouse.move(687, 441);
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements.at(-1)).toMatchObject({
    type: 'arrow', x: 280, y: 240, x2: 690, y2: 440,
    startBind: { id: rect.id, anchor: 'right' }, endBind: { id: upper.id, anchor: 'left' },
  });

  await page.keyboard.press('v');
  await page.mouse.click(485, 340);
  await page.mouse.move(690, 440);
  await page.mouse.down();
  await page.mouse.move(867, 255);
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements.at(-1)).toMatchObject({
    x2: 870, y2: 255, endBind: { id: third.id, anchor: 'left' },
  });
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.at(-1)?.endBind).toEqual({ id: upper.id, anchor: 'left' });
});

test('sweeps a stylus eraser between sparse samples and commits one undo step', async ({ page }) => {
  const left = { ...rect, id: 'left', x: 320, y: 320, w: 44, h: 44 };
  const locked = { ...left, id: 'locked', x: 400, locked: true };
  const hidden = { ...left, id: 'hidden', x: 470, hidden: true };
  const right = { ...left, id: 'right', x: 510 };
  const dot: CanvasElement = { ...left, id: 'dot', type: 'pen', x: 625, y: 344, points: [{ x: 625, y: 344 }] };
  const connector: CanvasElement = {
    ...left, id: 'bound', type: 'arrow', x: 342, y: 320, x2: 342, y2: 245,
    startBind: { id: left.id, anchor: 'top' },
  };
  const before = [left, locked, hidden, right, dot, connector];
  await openBoard(page, savedBoard(before));
  await page.keyboard.press('e');
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', pointerType: 'pen', button: 'left', buttons: 1, clickCount: 1, x: 290, y: 344,
  });
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', pointerType: 'pen', buttons: 1, x: 580, y: 344,
  });
  expect((await readPages(page))[0].elements.map((element) => element.id)).toEqual(before.map((element) => element.id));
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', pointerType: 'pen', button: 'left', buttons: 0, clickCount: 1, x: 650, y: 344,
  });
  await expect.poll(async () => (await readPages(page))[0].elements.map((element) => element.id)).toEqual(['locked', 'hidden', 'bound']);
  const after = (await readPages(page))[0].elements.at(-1);
  expect(after?.startBind).toBeUndefined();
  expect(after).toMatchObject({ x: 342, y: 320, x2: 342, y2: 245 });
  const undo = page.getByRole('button', { name: 'Undo (Ctrl+Z)' });
  await undo.click();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject(before);
  await expect(undo).toBeDisabled();
});

test('cancels an eraser sweep without deleting content or making undo history', async ({ page }) => {
  const second = { ...rect, id: 'other', x: 365 };
  await openBoard(page, savedBoard([rect, second]));
  await page.keyboard.press('e');
  await page.mouse.move(230, 240);
  await page.mouse.down();
  await page.mouse.move(430, 240);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Undo (Ctrl+Z)' })).toBeDisabled();
  expect((await readPages(page))[0].elements).toMatchObject([rect, second]);
});

test('moves a selected shape and its legacy connector chain without changing the undo snapshot', async ({ page }) => {
  const first: CanvasElement = {
    ...rect, id: 'attached', type: 'arrow', x: 280, y: 240, x2: 440, y2: 240,
    startBind: { id: rect.id, anchor: 'right' },
  };
  const chained: CanvasElement = {
    ...rect, id: 'chained', type: 'line', x: 360, y: 240, x2: 420, y2: 170,
    startBind: { id: first.id, anchor: 'top' },
  };
  const untouched: CanvasElement = {
    ...rect, id: 'untouched', type: 'pen', x: 1720, y: 1270, points: [{ x: 1720, y: 1270 }, { x: 1725, y: 1276 }],
  };
  const before = [rect, first, chained, untouched];
  await openBoard(page, savedBoard(before));
  await page.getByRole('button', { name: 'Snap to Grid', exact: true }).click();
  await page.mouse.move(240, 240);
  await page.mouse.down();
  await page.mouse.move(275, 325);
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([
    { id: rect.id, x: 232, y: 290 },
    { id: first.id, x: 312, y: 320 },
    { id: chained.id, x: 376, y: 240 },
    untouched,
  ]);
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject(before);
});

test('opens starter flows as new pages and requires confirmation to replace content', async ({ page }) => {
  await openBoard(page, savedBoard([rect]));
  const starter = async () => {
    await page.getByRole('button', { name: 'Wireframe Library (W)', exact: true }).click();
    await page.getByRole('button', { name: /^Starter Flows/ }).click();
    await page.getByRole('button', { name: /^Mobile FinTech Flow/ }).click();
    return page.getByRole('dialog', { name: 'Mobile FinTech Flow', exact: true });
  };

  const chooser = await starter();
  await expect(chooser.getByRole('button', { name: 'New page from starter flow' })).toBeFocused();
  await chooser.getByRole('button', { name: 'New page from starter flow' }).click();
  await expect.poll(async () => (await readPages(page)).map((item) => item.name)).toEqual(['First', 'Mobile FinTech Flow']);
  const [source, created] = await readPages(page);
  expect(source.elements).toMatchObject([rect]);
  expect(created.elements.length).toBeGreaterThan(1);
  const header = await page.getByRole('banner').boundingBox();
  const firstContentY = Math.min(...created.elements.map((element) => element.y));
  expect(created.camera.y + firstContentY * created.camera.zoom).toBeGreaterThan(header!.y + header!.height);
  await expect(page.getByRole('button', { name: 'Undo (Ctrl+Z)' })).toBeDisabled();

  await switchPage(page, 'First');
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Type a command or wireframe...').fill('Desktop SaaS Multi-Screen Suite');
  await page.getByRole('button', { name: /Start from Desktop SaaS Multi-Screen Suite/ }).click();
  const paletteChooser = page.getByRole('dialog', { name: 'Desktop SaaS Suite', exact: true });
  await paletteChooser.getByRole('button', { name: 'Replace current page…' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Replace page “First”?' });
  await expect(confirm.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await confirm.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await readPages(page))[0].elements).toMatchObject([rect]);

  await (await starter()).getByRole('button', { name: 'Replace current page…' }).click();
  await confirm.getByRole('button', { name: 'Replace page', exact: true }).click();
  await expect.poll(async () => (await readPages(page))[0].elements.some((item) => item.type === 'wf-phone')).toBeTruthy();
  expect((await readPages(page)).map((item) => item.name)).toEqual(['First', 'Mobile FinTech Flow']);
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([rect]);
});

test('clears only the named active page after confirmation and keeps the operation undoable', async ({ page }) => {
  const board = savedBoard([rect]);
  const other = { ...board.pages[0], id: 'second', name: 'Second', elements: [{ ...rect, id: 'other' }] };
  await openBoard(page, { ...board, pages: [...board.pages, other] });
  const clearButton = page.getByRole('button', { name: 'Clear page…', exact: true });
  const confirm = page.getByRole('alertdialog', { name: 'Clear page “First”?' });
  await clearButton.click();
  await expect(confirm.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await confirm.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(clearButton).toBeFocused();
  expect((await readPages(page))[0].elements).toMatchObject([rect]);

  await clearButton.click();
  await confirm.getByRole('button', { name: 'Clear page', exact: true }).click();
  await expect.poll(async () => (await readPages(page))[0].elements).toEqual([]);
  expect((await readPages(page))[1].elements).toMatchObject(other.elements);
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([rect]);
});

test('corrects utility keyboard orientation and exposes named tooltips and export dialog', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 880 });
  await openBoard(page, savedBoard([rect]));
  const utilities = page.getByRole('toolbar', { name: 'Board utilities' });
  await expect(utilities).toHaveAttribute('aria-orientation', 'vertical');
  const layers = utilities.getByRole('button', { name: 'Layers & Outliner' });
  await layers.focus();
  await page.keyboard.press('ArrowDown');
  const command = utilities.getByRole('button', { name: 'Command Palette (Ctrl+K)' });
  await expect(command).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(command).toBeFocused();

  const tools = page.getByRole('toolbar', { name: 'Drawing tools' });
  const pan = tools.getByRole('button', { name: 'Pan (2)', exact: true });
  await page.mouse.move(450, 325);
  await pan.hover();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Pan (2)' })).toBeVisible();
  await page.mouse.move(450, 325);
  await pan.focus();
  await page.keyboard.press('ArrowRight');
  await expect(tools.getByRole('button', { name: 'Pen (3)', exact: true })).toBeFocused();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Pen (3)' })).toBeVisible();

  await page.getByRole('button', { name: 'Export or restore board', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export or restore board', exact: true });
  await expect(dialog.getByRole('heading', { name: 'Export or restore board', exact: true })).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-labelledby', /\S+/);
});

test('changes dark toolbar foreground and background together', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 880 });
  await openBoard(page, savedBoard([rect]));
  const pan = page.getByRole('button', { name: 'Pan (2)', exact: true });
  const before = await pan.evaluate((button) => getComputedStyle(button.querySelector('svg')!).stroke);
  await pan.evaluate((button) => {
    const dock = button.closest('[role="toolbar"]')!;
    const oldBackground = getComputedStyle(dock).backgroundColor;
    const observer = new MutationObserver(() => {
      if (getComputedStyle(dock).backgroundColor === oldBackground) return;
      (button as HTMLElement).dataset.observedStroke = getComputedStyle(button.querySelector('svg')!).stroke;
      observer.disconnect();
    });
    observer.observe(dock, { attributes: true, attributeFilter: ['class'] });
  });
  await page.getByRole('button', { name: 'Switch to Dark Mode', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Switch to Light Mode', exact: true })).toBeVisible();
  await expect(pan).toHaveAttribute('data-observed-stroke', 'rgb(212, 212, 223)');
  expect(before).not.toBe('rgb(212, 212, 223)');
});

test.describe('tablet page controls', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

  test('keeps labels reachable and supports explicit rename and protected deletion by touch', async ({ page }) => {
    await openBoard(page, savedBoard([rect]));
    const tools = page.getByRole('toolbar', { name: 'Drawing tools' });
    for (const viewport of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize(viewport);
      for (const name of ['Pen (3)', 'Eraser (E)', 'Wireframe Library (W)']) {
        const control = tools.getByRole('button', { name, exact: true });
        await expect(control).toBeInViewport({ ratio: 1 });
        expect(await control.evaluate((button) => {
          const box = button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        })).toBe(true);
      }
    }
    const pages = page.getByRole('button', { name: 'Board pages', exact: true });
    await pages.tap();
    const dialog = page.getByRole('dialog', { name: 'Board pages' });
    await expect(dialog.getByRole('button', { name: 'First', exact: true })).toHaveAttribute('aria-current', 'page');
    await dialog.getByRole('button', { name: 'Rename First', exact: true }).tap();
    const name = dialog.getByRole('textbox', { name: 'Page name', exact: true });
    await name.fill('Tablet sketch');
    await dialog.getByRole('button', { name: 'Save name', exact: true }).tap();
    await expect(dialog.getByRole('button', { name: 'Tablet sketch', exact: true })).toHaveAttribute('aria-current', 'page');

    await dialog.getByRole('button', { name: 'Add page', exact: true }).tap();
    await pages.tap();
    await dialog.getByRole('button', { name: 'Delete Tablet sketch', exact: true }).tap();
    const confirm = page.getByRole('alertdialog', { name: 'Delete page “Tablet sketch”?' });
    await confirm.getByRole('button', { name: 'Cancel', exact: true }).tap();
    await expect(pages).toBeFocused();
    expect((await readPages(page)).map((item) => item.name)).toEqual(['Tablet sketch', 'Page 2']);
    await pages.tap();
    await dialog.getByRole('button', { name: 'Delete Tablet sketch', exact: true }).tap();
    await confirm.getByRole('button', { name: 'Delete page', exact: true }).tap();
    await expect.poll(async () => (await readPages(page)).map((item) => item.name)).toEqual(['Page 2']);
  });
});

test('retains reverse-dragged shapes at the release position and on unexpected capture loss', async ({ page }) => {
  await openBoard(page, savedBoard([]));
  const canvas = page.getByRole('region', { name: 'Board canvas' });
  const client = await page.context().newCDPSession(page);
  await page.keyboard.press('r');
  await client.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x: 565, y: 395,
  });
  await client.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1, x: 455, y: 305,
  });
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([
    { type: 'rect', x: 455, y: 305, w: 110, h: 90 },
  ]);

  await page.keyboard.press('o');
  await page.mouse.move(550, 390);
  await page.mouse.down();
  await page.mouse.move(310, 265, { steps: 4 });
  await canvas.dispatchEvent('lostpointercapture', { pointerId: 1, pointerType: 'mouse' });
  await page.mouse.up();
  await expect.poll(async () => (await readPages(page))[0].elements).toMatchObject([
    { type: 'rect', x: 455, y: 305, w: 110, h: 90 },
    { type: 'ellipse', x: 310, y: 265, w: 240, h: 125 },
  ]);
  await page.reload();
  expect((await readPages(page))[0].elements).toHaveLength(2);
});

test('shows contextual element options in the bottom toolbar for the selected element type', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 880 });
  const arrow: CanvasElement = { ...rect, id: 'arrow', type: 'arrow', x: 430, y: 390, x2: 640, y2: 390 };
  await openBoard(page, savedBoard([rect, arrow]));
  const options = page.getByRole('toolbar', { name: 'Element options' });
  await page.mouse.click(240, 240);
  await expect(options.getByRole('button', { name: 'Stroke color', exact: true })).toBeVisible();
  await expect(options.getByRole('button', { name: 'Background fill', exact: true })).toBeVisible();
  await expect(options.getByRole('button', { name: 'Stroke width and style', exact: true })).toBeVisible();
  await expect(options.getByRole('button', { name: 'Corner radius' })).toBeVisible();
  await expect(options.getByRole('button', { name: 'Dimensions and label' })).toBeVisible();
  await expect(options.getByRole('button', { name: 'Connector routing' })).toHaveCount(0);
  await page.mouse.click(540, 390);
  await expect(options.getByRole('button', { name: 'Connector routing' })).toBeVisible();
  await expect(options.getByRole('button', { name: 'Corner radius' })).toHaveCount(0);
});

test.describe('tablet editor layout', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

  test('supports direct tools, anchored Library popover, and left-rail export', async ({ page }) => {
    await openBoard(page, savedBoard([]));
    const tools = page.getByRole('toolbar', { name: 'Drawing tools' });
    const rectTool = tools.getByRole('button', { name: 'Rectangle (4)', exact: true });
    await rectTool.tap();
    await expect(rectTool).toHaveAttribute('aria-pressed', 'true');

    const libraryButton = tools.getByRole('button', { name: 'Wireframe Library (W)', exact: true });
    await libraryButton.tap();
    const library = page.getByRole('dialog', { name: 'Wireframe & Asset Library' });
    await expect(library).toBeVisible();
    await expect(library).toBeInViewport();
    await library.getByRole('button', { name: /^Mid-Fi Blocks/ }).tap();
    await library.getByPlaceholder('Search wireframes, templates, blocks, notes, stickers, icons…').fill('Mini Dashboard');
    await library.getByRole('button', { name: 'Keep Library open after insertion' }).tap();
    await library.getByRole('button', { name: 'Mini Dashboard', exact: true }).tap();
    await expect(library).toBeVisible();
    await expect.poll(async () => (await readPages(page))[0].elements.map((element) => element.type)).toEqual(['wf-mf-dashboard']);
    await library.getByRole('button', { name: 'Close Library' }).tap();
    await expect(library).toBeHidden();

    const exportButton = page.getByRole('button', { name: 'Export or restore board', exact: true });
    await exportButton.tap();
    const exportPanel = page.getByRole('dialog', { name: 'Export or restore board' });
    await expect(exportPanel.getByRole('group', { name: 'Export current page' })).toBeVisible();
    await expect(exportPanel.getByRole('group', { name: 'Board backup and restore' })).toBeVisible();
    const anchor = (await exportButton.boundingBox())!;
    const options = (await exportPanel.boundingBox())!;
    expect(options.x).toBeGreaterThanOrEqual(anchor.x + anchor.width);
  });
});

test('renders all 88 Soft Autumn shades without categories and scrolls the Library panel', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 880 });
  await openBoard(page, savedBoard([rect]));

  await page.getByRole('button', { name: 'Wireframe Library (W)', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Wireframe & Asset Library' });
  await expect(library).toBeVisible();
  await expect(library.getByRole('heading', { name: 'Device Frames', exact: true })).toBeVisible();
  const scrollMetrics = await library.evaluate((dialog) => {
    const scroller = dialog.querySelector<HTMLElement>('[data-library-gallery]')!;
    const box = scroller.getBoundingClientRect();
    return { scrollHeight: scroller.scrollHeight, clientHeight: scroller.clientHeight, x: box.left + box.width / 2, y: box.top + box.height / 2 };
  });
  expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight);
  await page.mouse.move(scrollMetrics.x, scrollMetrics.y);
  await page.mouse.wheel(0, 420);
  await expect.poll(() => library.evaluate((dialog) => dialog.querySelector<HTMLElement>('[data-library-gallery]')!.scrollTop)).toBeGreaterThan(0);
  await library.getByRole('button', { name: 'Close Library' }).click();

  const options = page.getByRole('toolbar', { name: 'Element options' });
  await options.getByRole('button', { name: 'Stroke color', exact: true }).click();
  const strokeDialog = page.getByRole('dialog', { name: 'Stroke color' });
  await strokeDialog.getByRole('button', { name: /Soft Autumn Palette \(88\)/ }).click();
  const strokeAutumn = strokeDialog.getByRole('group', { name: 'Soft Autumn Palette' });
  await expect(strokeAutumn.locator('button[aria-label^="Stroke #"]')).toHaveCount(88);
  await strokeAutumn.getByRole('button', { name: 'Stroke #ca5137', exact: true }).click();

  await options.getByRole('button', { name: 'Background fill', exact: true }).click();
  const fillDialog = page.getByRole('dialog', { name: 'Background fill' });
  await fillDialog.getByRole('button', { name: /Soft Autumn Palette \(88\)/ }).click();
  const fillAutumn = fillDialog.getByRole('group', { name: 'Soft Autumn Palette' });
  await expect(fillAutumn.locator('button[aria-label^="Fill #"]')).toHaveCount(88);
  await fillAutumn.getByRole('button', { name: 'Fill #f6cb87', exact: true }).click();

  await page.getByRole('button', { name: 'Page background and grid style', exact: true }).click();
  const bgDialog = page.getByRole('dialog', { name: 'Page background and grid style' });
  const bgAutumn = bgDialog.getByRole('group', { name: 'Soft Autumn Palette' });
  await expect(bgAutumn.locator('button[aria-label^="Page background #"]')).toHaveCount(88);
  await bgAutumn.getByRole('button', { name: 'Page background #9ab3b0', exact: true }).click();
  await expect.poll(async () => (await readPages(page))[0].background).toBe('#9ab3b0');
});
