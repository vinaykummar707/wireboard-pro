import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import type { Plugin } from 'vite';

function collectDistFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collectDistFiles(full, rootDir, out);
    } else {
      const rel = relative(rootDir, full).split('\\').join('/');
      if (rel === 'sw.js' || rel.endsWith('.map')) continue;
      out.push('/' + posix.normalize(rel));
    }
  }
  return out;
}

function buildServiceWorkerSource(version: string, precacheUrls: string[]): string {
  return `/* WireBoard Pro Production Service Worker — Generated at build time */
const BUILD_VERSION = ${JSON.stringify(version)};
const PRECACHE_NAME = 'wireboard-pro-precache-' + BUILD_VERSION;
const RUNTIME_FONT_CACHE = 'wireboard-pro-fonts-v1';
const RUNTIME_MEDIA_CACHE = 'wireboard-pro-runtime-v1';

const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(PRECACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response.ok) await cache.put(url, response);
          } catch {
            // Skip transient errors during precache; runtime cache will populate on demand.
          }
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([PRECACHE_NAME, RUNTIME_FONT_CACHE, RUNTIME_MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && (response.ok || response.type === 'opaque')) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);
  return cached || (await networkPromise) || new Response('', { status: 504, statusText: 'Offline' });
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(PRECACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put('/index.html', response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return (
      (await cache.match('/index.html')) ||
      (await cache.match('/')) ||
      new Response('WireBoard Pro is offline. Reconnect once to finish caching.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    );
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Google Fonts stylesheets & font binaries (offline typography support)
  if (url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, RUNTIME_FONT_CACHE));
    return;
  }
  if (url.origin === 'https://fonts.googleapis.com') {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_FONT_CACHE));
    return;
  }

  // Only handle same-origin app requests beyond fonts
  if (url.origin !== self.location.origin) return;

  // 2. SPA navigation requests: NetworkFirst with cached /index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  // 3. Immutable Vite hashed assets & static icons: CacheFirst
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(cacheFirst(request, PRECACHE_NAME));
    return;
  }

  // 4. Manifest & other static files: StaleWhileRevalidate
  event.respondWith(staleWhileRevalidate(request, RUNTIME_MEDIA_CACHE));
});
`;
}

export function wireboardPwaPlugin(): Plugin {
  let outDir = 'dist';

  return {
    name: 'wireboard-pro-pwa',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = collectDistFiles(outDir, outDir).sort();
      const hash = createHash('sha256');
      for (const file of files) {
        const diskPath = join(outDir, file.replace(/^\//, ''));
        hash.update(file);
        hash.update(readFileSync(diskPath));
      }
      const version = hash.digest('hex').slice(0, 12);
      const precacheUrls = Array.from(new Set(['/', '/index.html', ...files]));
      const swSource = buildServiceWorkerSource(version, precacheUrls);
      writeFileSync(join(outDir, 'sw.js'), swSource, 'utf8');
    },
  };
}
