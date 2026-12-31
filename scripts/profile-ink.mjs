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
try {
  browser = await chromium.launch({ channel: process.env.WIREBOARD_CHROME_CHANNEL });
  console.log(JSON.stringify({ browser: browser.version(), cpu: cpus()[0]?.model, os: `${platform()} ${release()}`, viewport: '1100x760', dpr: 2 }));
  for (const layers of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await page.addInitScript(() => {
      window.commitCount = 0;
      window.paintCounts = { scene: 0, ink: 0 };
      const original = CanvasRenderingContext2D.prototype.setTransform;
      CanvasRenderingContext2D.prototype.setTransform = function (...args) {
        if (args.length === 6 && args[0] === 2 && args[3] === 2 && args[4] === 0 && args[5] === 0) {
          if (this.canvas.getAttribute('aria-label') === 'Board canvas') window.paintCounts.scene++;
          if (this.canvas.hasAttribute('data-live-ink')) window.paintCounts.ink++;
        }
        return original.apply(this, args);
      };
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true, inject: () => 1, onCommitFiberRoot: () => { window.commitCount++; },
        onCommitFiberUnmount() {},
      };
      const elements = Array.from({ length: 5000 }, (_, i) => {
        const x = 90 + (i % 100) * 8;
        const y = 120 + Math.floor(i / 100) * 11;
        const element = { id: String(i), type: 'rect', x, y, w: 8, h: 8, stroke: '#334155', fill: '#e0e7ff', strokeWidth: 2 };
        if (i % 5 !== 0) return element;
        return { ...element, type: 'pen', points: Array.from({ length: 40 }, (_, j) => ({ x: x + j / 2, y: y + j % 7 })) };
      });
      localStorage.setItem('wireboard-pro-v1', JSON.stringify({
        title: 'Ink profile', activePageId: 'one',
        pages: [{ id: 'one', name: 'One', elements, camera: { x: 0, y: 0, zoom: 1 } }],
      }));
      window.addEventListener('pointerup', () => {
        const released = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => {
          window.releaseToSecondFrame = performance.now() - released;
        }));
      }, true);
    });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('region', { name: 'Board canvas' }).waitFor();
    if (layers) {
      await page.getByRole('button', { name: 'Layers & Outliner' }).click();
      await page.getByRole('heading', { name: 'Layers (5000)' }).waitFor();
    }
    // Layers takes keyboard focus, so activate the tool through its toolbar.
    const pen = page.getByRole('button', { name: 'Pen (3)', exact: true });
    await pen.click();
    if (await pen.getAttribute('aria-pressed') !== 'true') throw new Error('The pen tool did not activate.');
    const rows = await page.locator('aside ul li:not([aria-hidden="true"])').count();
    const run = [];
    for (let i = 0; i < 5; i++) {
      await page.mouse.move(400, 260 + i * 35);
      const before = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        window.releaseToSecondFrame = null;
        return { commits: window.commitCount, ...window.paintCounts };
      });
      await page.mouse.down();
      for (let step = 1; step <= 12; step++) {
        await page.mouse.move(400 + step * 10, 260 + i * 35 + step % 3 * 5);
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
      }
      const during = await page.evaluate(() => ({ commits: window.commitCount, ...window.paintCounts }));
      await page.mouse.up();
      await page.waitForFunction(() => window.releaseToSecondFrame !== null);
      const after = await page.evaluate(() => ({ commits: window.commitCount, ms: window.releaseToSecondFrame }));
      run.push({
        scenePaints: during.scene - before.scene, inkPaints: during.ink - before.ink,
        drawCommits: during.commits - before.commits, releaseCommits: after.commits - during.commits,
        releaseToSecondFrameMs: Math.round(after.ms),
      });
    }
    await page.waitForFunction(() => new Promise((resolve) => {
      const request = indexedDB.open('wireboard-pro');
      request.onsuccess = () => {
        const database = request.result;
        const tx = database.transaction('pages');
        const payload = tx.objectStore('pages').get('one');
        tx.oncomplete = () => {
          database.close();
          const elements = payload.result;
          resolve(Array.isArray(elements) && elements.length === 5005 && elements.slice(-5).every((el) => el.type === 'pen'));
        };
      };
    }), null, { timeout: 5000, polling: 100 });
    console.log(JSON.stringify({ layers, rows, run }));
    await context.close();
  }
} finally {
  await browser?.close();
  server.close();
}
