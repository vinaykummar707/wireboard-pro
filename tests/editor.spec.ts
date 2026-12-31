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
  await expect(page.locator('canvas')).toBeVisible();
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
  await expect(page.locator('canvas')).toBeVisible();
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
  await page.locator('canvas').dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' });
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

test('switches from a pen gesture to pinch zoom without adding a stroke', async ({ page, context }) => {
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
  await page.getByRole('button', { name: 'First', exact: true }).click();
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
  expect(JSON.parse(backup)).toMatchObject({
    format: 'wireboard-pro', version: 1, board: {
      title: board.title, pages: [first, second], activePageId: second.id,
      theme: 'dark', canvasFont: 'caveat', gridMode: 'cross', snapToGrid: true, sketchMode: true,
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
  const title = layers.getByRole('button', { name: 'Heading (text)', exact: true });
  const rectangle = layers.getByRole('button', { name: 'rect', exact: true });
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
  const edited = layers.getByRole('button', { name: 'Revised heading (text)', exact: true });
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
  const layer = page.getByRole('button', { name: 'My device (text), in frame', exact: true });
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
  const pixel = () => page.locator('canvas').evaluate((el: HTMLCanvasElement) => {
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
