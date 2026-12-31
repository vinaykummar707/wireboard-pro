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

const shape = (id, x, y, props = {}) => ({
  id, type: 'rect', x, y, w: 28, h: 22, stroke: '#334155', fill: '#e0e7ff', strokeWidth: 2, ...props,
});

function mixed(count, dense) {
  return Array.from({ length: count - 1 }, (_, i) => {
    const x = (i % 60) * 14 + 85 + (!dense && i >= 80 ? 1700 : 0);
    const y = (Math.floor(i / 60) % 35) * 16 + 105;
    if (i % 10 === 0) {
      const points = Array.from({ length: 100 }, (_, j) => ({ x: x + j / 5, y: y + j % 11 }));
      return shape(`pen${i}`, x, y, { type: 'pen', points });
    }
    return shape(`box${i}`, x, y);
  }).concat(shape('drag', 270, 215, { w: 48, h: 44 }));
}

function nested(count) {
  const autoLayout = { enabled: true, direction: 'vertical', gap: 8, padding: 14, align: 'center', justify: 'start', sizing: 'fixed' };
  const elements = [];
  for (let i = 0; i < count / 10; i++) {
    const x = i ? 1500 + (i % 12) * 500 : 180;
    const y = i ? Math.floor(i / 12) * 500 : 190;
    const outer = shape(`outer${i}`, x, y, { type: 'frame', w: 320, h: 280, autoLayout });
    const inner = shape(`inner${i}`, x + 60, y + 14, { type: 'frame', w: 200, h: 156, autoLayout: { ...autoLayout, direction: 'horizontal' }, parentFrameId: outer.id });
    elements.push(outer, inner);
    for (let k = 0; k < 7; k++) {
      elements.push(shape(`child${i}-${k}`, x + 72 + (k % 5) * 36, y + 85 + (k >= 5 ? (k - 4) * 72 : 0), {
        parentFrameId: k < 5 ? inner.id : outer.id,
      }));
    }
    elements.push(shape(`arrow${i}`, x + 100, y + 96, {
      type: 'arrow', x2: x + 216, y2: y + 96,
      startBind: { id: `child${i}-0`, anchor: 'right' }, endBind: { id: `child${i}-4`, anchor: 'left' },
    }));
  }
  return elements;
}

const samples = Number(process.env.WIREBOARD_PROFILE_FRAMES ?? 45);
const url = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ channel: process.env.WIREBOARD_CHROME_CHANNEL });

  console.log(JSON.stringify({ browser: browser.version(), cpu: cpus()[0]?.model, os: `${platform()} ${release()}`, viewport: '1100x760', dpr: 2, samples }));
  const scenarios = [
    ...[100, 1000, 5000].flatMap((count) => [true, false].flatMap((dense) =>
      ['pan', 'zoom', 'drag'].map((mode) => ({ mode, count, dense })))),
    { mode: 'idle', count: 5000, dense: false },
    { mode: 'nested resize', count: 1500, dense: false },
    { mode: 'nested resize', count: 5000, dense: false },
  ];

  for (const { mode, count, dense } of scenarios) {
    if (process.env.WIREBOARD_PROFILE_MODE && mode !== process.env.WIREBOARD_PROFILE_MODE) continue;
    const elements = mode === 'nested resize' ? nested(count) : mixed(count, dense);
    // Each fixture gets its own storage, including IndexedDB.
    const context = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
    await context.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await context.addInitScript(() => {
      const nativeRaf = window.requestAnimationFrame.bind(window);
      const setTransform = CanvasRenderingContext2D.prototype.setTransform;
      let painted = false;
      window.profile = { callbacks: 0, frames: [], nativeRaf, pointerId: null };
      window.addEventListener('pointerdown', (event) => {
        if (event.target instanceof HTMLCanvasElement) window.profile.pointerId = event.pointerId;
      }, true);
      CanvasRenderingContext2D.prototype.setTransform = function (...args) {
        painted = true;
        return setTransform.apply(this, args);
      };
      window.requestAnimationFrame = (callback) => nativeRaf((time) => {
        painted = false;
        window.profile.callbacks++;
        const start = performance.now();
        callback(time);
        if (painted) window.profile.frames.push(performance.now() - start);
      });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((elements) => {
      localStorage.removeItem('wireboard-pro-view-v1');
      localStorage.setItem('wireboard-pro-v1', JSON.stringify({
        pages: [{ id: 'bench', name: 'Benchmark', elements, camera: { x: 0, y: 0, zoom: 1 } }],
        gridMode: 'none', activePageId: 'bench',
      }));
    }, elements);
    await page.goto(url);
    const canvas = page.getByRole('region', { name: 'Board canvas' });
    await canvas.waitFor();
    await page.waitForTimeout(110);
    if (mode === 'nested resize') {
      await page.mouse.click(492, 330);
      await page.mouse.move(500, 330);
      await page.mouse.down();
    } else if (mode === 'drag') {
      await page.mouse.move(285, 232);
      await page.mouse.down();
    } else if (mode === 'zoom') {
      await canvas.focus();
    }
    const result = await page.evaluate(async ({ mode, samples }) => {
      const canvas = document.querySelector('canvas');
      const profile = window.profile;
      const summary = (list) => {
        if (!list.length) return null;
        const sorted = [...list].sort((a, b) => a - b);
        return [0.5, 0.95].map((q) => +sorted[Math.ceil(q * list.length) - 1].toFixed(2));
      };
      profile.frames = [];
      if ((mode === 'drag' || mode === 'nested resize') && profile.pointerId === null) {
        throw new Error('The probe did not press the board canvas.');
      }
      const startCallbacks = profile.callbacks;
      const input = [];
      const gaps = [];
      let latestX = 0;
      if (mode === 'idle') await new Promise((resolve) => setTimeout(resolve, 1000));
      else {
        let latest = 0;
        for (let i = 0; i < samples + 1; i++) {
          const tick = await new Promise(profile.nativeRaf);
          if (i) gaps.push(tick - latest);
          latest = tick;
          if (i === samples) break;
          const start = performance.now();
          if (mode === 'pan') {
            canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaX: i % 16 < 8 ? 10 : -10, deltaY: -3 }));
          } else if (mode === 'zoom') {
            canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: i % 12 < 6 ? '=' : '-' }));
          } else {
            const x = mode === 'drag' ? 285 : 500;
            const y = mode === 'drag' ? 232 : 330;
            for (let j = 0; j < 3; j++) {
              latestX = Math.round(x + 50 + Math.sin(i / 5) * 35 + j);
              canvas.dispatchEvent(new PointerEvent('pointermove', {
                bubbles: true, pointerId: profile.pointerId, pointerType: 'mouse', buttons: 1,
                clientX: latestX, clientY: Math.round(y + Math.sin(i / 4) * 26),
              }));
            }
          }
          input.push(performance.now() - start);
        }
      }
      return { callbacks: profile.callbacks - startCallbacks, paints: profile.frames.length, gap: summary(gaps), callback: summary(profile.frames), input: summary(input), latestX };
    }, { mode, samples });
    if (mode === 'drag' || mode === 'nested resize') {
      // A real pointer release commits the last synthetic sample without introducing another move.
      await page.mouse.up();
      try {
        await page.waitForFunction(async ({ mode, width }) => {
          const databases = await indexedDB.databases();
          const elements = databases.some((db) => db.name === 'wireboard-pro')
            ? await new Promise((resolve, reject) => {
              const request = indexedDB.open('wireboard-pro');
              request.onerror = () => reject(request.error);
              request.onsuccess = () => {
                const db = request.result;
                const transaction = db.transaction('pages', 'readonly');
                const page = transaction.objectStore('pages').get('bench');
                transaction.oncomplete = () => { db.close(); resolve(page.result); };
                transaction.onabort = () => { db.close(); reject(transaction.error); };
              };
            })
            : JSON.parse(localStorage.getItem('wireboard-pro-v1')).pages[0].elements;
          return mode === 'nested resize' ? elements[0].w === width : elements.at(-1).x > 300;
        }, { mode, width: result.latestX - 180 }, { timeout: 5000, polling: 100 });
      } catch {
        throw new Error(mode + ' did not commit the probe coordinates.');
      }
    }
    if (errors.length) throw new Error(errors.join('\n'));
    delete result.latestX;
    console.log(JSON.stringify({ mode, count, dense, ...result }));
    await context.close();
  }
} finally {
  await browser?.close();
  server.close();
}
