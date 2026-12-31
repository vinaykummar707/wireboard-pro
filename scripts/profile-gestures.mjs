import { chromium } from '@playwright/test';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { cpus, platform, release } from 'node:os';

const dir = resolve(process.argv[2] ?? 'dist');
await stat(resolve(dir, 'index.html'));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (request, response) => {
  const path = resolve(dir, `.${new URL(request.url, 'http://localhost').pathname}`);
  const file = path === dir ? resolve(dir, 'index.html') : path;
  if (!file.startsWith(dir + sep) || !mime[extname(file)]) return response.writeHead(404).end();
  try {
    await stat(file);
    response.setHeader('Content-Type', mime[extname(file)]);
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve, reject) => {
  server.on('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});

let browser;
const statistics = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p) => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2));
  return { p50: at(0.5), p95: at(0.95) };
};

try {
  browser = await chromium.launch({ channel: process.env.WIREBOARD_CHROME_CHANNEL });
  console.log(JSON.stringify({ browser: browser.version(), cpu: cpus()[0]?.model, os: `${platform()} ${release()}`, viewport: '1100x760', dpr: 2 }));
  for (const mode of ['select', 'connector', 'eraser']) {
    const context = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await page.addInitScript((mode) => {
      const shape = (id, x, y, w = 32, h = 32) => ({
        id, type: 'rect', x, y, w, h, stroke: '#334155', fill: '#e0e7ff', strokeWidth: 2,
      });
      const elements = Array.from({ length: 5000 }, (_, i) => {
        const x = 1500 + i % 100 * 54;
        const y = 120 + Math.floor(i / 100) * 32;
        const element = shape(String(i), x, y);
        if (mode !== 'select' || i % 5 !== 0) return element;
        return { ...element, type: 'pen', points: Array.from({ length: 120 }, (_, j) => ({ x: x + j / 4, y: y + j % 12 })) };
      });
      if (mode === 'select') elements.push(shape('target', 380, 300, 50, 50));
      if (mode === 'connector') elements.push(shape('start', 300, 305), shape('end', 740, 305));
      if (mode === 'eraser') elements.push(...Array.from({ length: 9 }, (_, i) => shape(`erase-${i}`, 320 + i * 48, 305)));
      localStorage.setItem('wireboard-pro-v1', JSON.stringify({
        title: 'Gesture profile', pages: [{ id: 'bench', name: 'One', elements, camera: { x: 0, y: 0, zoom: 1 } }],
        activePageId: 'bench',
      }));
      window.profile = { pointerId: null, down: [], move: [], up: [], paint: [], held: false };
      const nativeRaf = window.requestAnimationFrame.bind(window);
      const setTransform = CanvasRenderingContext2D.prototype.setTransform;
      let painted = false;
      CanvasRenderingContext2D.prototype.setTransform = function (...args) {
        if (this.canvas.getAttribute('aria-label') === 'Board canvas') painted = true;
        return setTransform.apply(this, args);
      };
      window.requestAnimationFrame = (callback) => nativeRaf((time) => {
        const started = performance.now();
        painted = false;
        callback(time);
        if (painted && window.profile.held) window.profile.paint.push(performance.now() - started);
      });
      const onCanvas = (event) => event.target?.getAttribute('aria-label') === 'Board canvas';
      for (const [eventName, key] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up']]) {
        let start;
        window.addEventListener(eventName, (event) => {
          if (!onCanvas(event)) return;
          if (key === 'down') {
            window.profile.pointerId = event.pointerId;
            window.profile.held = true;
          }
          if (key === 'up') window.profile.held = false;
          if (key !== 'move' || event.buttons) start = performance.now();
        }, true);
        window.addEventListener(eventName, (event) => {
          if (!onCanvas(event) || start === undefined) return;
          window.profile[key].push(performance.now() - start);
          start = undefined;
        });
      }
    }, mode);
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('region', { name: 'Board canvas' }).waitFor();
    if (mode === 'connector') await page.keyboard.press('7');
    if (mode === 'eraser') await page.getByRole('button', { name: 'Eraser (E)', exact: true }).click();

    const from = mode === 'select' ? 400 : mode === 'connector' ? 332 : 325;
    const to = mode === 'select' ? 480 : mode === 'connector' ? 740 : 710;
    const y = 321;
    const client = await context.newCDPSession(page);
    const mouse = (type, x, buttons) => client.send('Input.dispatchMouseEvent', {
      type, x, y, button: 'left', buttons, clickCount: 1,
    });
    if (mode === 'select') {
      // Repeated press/release at the same point isolates pointer-down from the drag.
      for (let i = 0; i < 15; i++) {
        await mouse('mousePressed', from, 1);
        await mouse('mouseReleased', from, 0);
      }
    }
    await page.evaluate(() => { window.profile.paint = []; });
    await mouse('mousePressed', from, 1);
    await page.evaluate(async ({ from, to, y, mode }) => {
      const canvas = document.querySelector('[aria-label="Board canvas"]');
      if (window.profile.pointerId === null) throw new Error('The probe did not press the board.');
      const frames = mode === 'eraser' ? 2 : 24;
      const samples = mode === 'eraser' ? 1 : 4;
      for (let i = 0; i < frames; i++) {
        for (let j = 0; j < samples; j++) {
          const progress = (i * samples + j + 1) / (frames * samples);
          canvas.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true, pointerId: window.profile.pointerId, pointerType: 'mouse', buttons: 1,
            clientX: from + (to - from) * progress, clientY: y,
          }));
        }
        await new Promise(requestAnimationFrame);
      }
    }, { from, to, y, mode });
    await mouse('mouseReleased', to, 0);
    const savedResult = () => page.evaluate(async (mode) => {
      const elements = await new Promise((resolve, reject) => {
        const request = indexedDB.open('wireboard-pro');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('pages');
          const data = tx.objectStore('pages').get('bench');
          tx.oncomplete = () => { db.close(); resolve(data.result); };
          tx.onabort = () => { db.close(); reject(tx.error); };
        };
      });
      if (!elements) return false;
      if (mode === 'select') return elements.at(-1)?.x > 400 && { movedX: elements.at(-1).x };
      if (mode === 'connector') {
        const arrow = elements.at(-1);
        return arrow?.startBind?.id === 'start' && arrow.endBind?.id === 'end' && { start: arrow.startBind, end: arrow.endBind };
      }
      const removed = 5009 - elements.length;
      return removed > 0 && { removed };
    }, mode);
    let result = await savedResult();
    for (let attempt = 0; !result && attempt < 50; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      result = await savedResult();
    }
    if (!result) throw new Error(`The ${mode} probe did not save the expected gesture.`);
    if (mode === 'eraser' && process.env.WIREBOARD_EXPECT_SWEEP === '1' && result.removed !== 9) {
      throw new Error(`Expected a complete sweep, removed ${result.removed} elements.`);
    }
    const { down, move, up, paint } = await page.evaluate(() => window.profile);
    console.log(JSON.stringify({ mode, down: statistics(down), move: statistics(move), up: statistics(up), paint: paint.length ? statistics(paint) : null, samples: move.length, result }));
    await context.close();
  }
} finally {
  await browser?.close();
  server.close();
}
