import { classifyRequest } from './classify';

export const OFFLINE_URL = '/offline.html';
export const OFFLINE_ASSETS = [OFFLINE_URL, '/offline.css', '/offline.js', '/offline-tovi.svg'];
export const CACHE_PREFIX = 'foodlister-';
export const STATIC_CACHE_LIMIT = 150;
export const SKIP_WAITING_MESSAGE = 'SKIP_WAITING';
export const DISABLE_MESSAGE = 'DISABLE';

export function workerSource(buildId: string): string {
  return `const PREFIX = ${JSON.stringify(CACHE_PREFIX)};
const OFFLINE_CACHE = PREFIX + 'offline-' + ${JSON.stringify(buildId)};
const STATIC_PREFIX = PREFIX + 'static-';
const STATIC_CACHE = STATIC_PREFIX + ${JSON.stringify(buildId)};
const OFFLINE_ASSETS = ${JSON.stringify(OFFLINE_ASSETS)};
const classify = ${classifyRequest.toString()};
const writes = new Set();
let disabled = false;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(OFFLINE_CACHE);
    await cache.addAll(OFFLINE_ASSETS.map(url => new Request(url, { cache: 'reload' })));
    const names = await caches.keys();
    if (names.some(name => !name.startsWith(PREFIX))) await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const previous = names.filter(name => name.startsWith(STATIC_PREFIX) && name !== STATIC_CACHE).slice(-1);
    const keep = [OFFLINE_CACHE, STATIC_CACHE, ...previous];
    await Promise.all(names.filter(name => !keep.includes(name)).map(name => caches.delete(name)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === ${JSON.stringify(SKIP_WAITING_MESSAGE)}) self.skipWaiting();
  if (event.data && event.data.type === ${JSON.stringify(DISABLE_MESSAGE)}) {
    disabled = true;
    event.waitUntil((async () => {
      await Promise.allSettled([...writes]);
      const names = await caches.keys();
      await Promise.all(names.map(name => caches.delete(name)));
    })());
  }
});

async function navigate(event) {
  try {
    return (await event.preloadResponse) || (await fetch(event.request));
  } catch (error) {
    const page = await caches.match(${JSON.stringify(OFFLINE_URL)}, { cacheName: OFFLINE_CACHE });
    if (page) return page;
    throw error;
  }
}

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - ${STATIC_CACHE_LIMIT})).map(key => cache.delete(key)));
}

async function fromStatic(event) {
  const cached = await caches.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (!disabled && response.ok && response.type === 'basic' && !response.redirected) {
    const copy = response.clone();
    const write = caches.open(STATIC_CACHE).then(async cache => {
      await cache.put(event.request, copy);
      await trim(cache);
    });
    writes.add(write);
    event.waitUntil(write.finally(() => writes.delete(write)));
  }
  return response;
}

async function fromOffline(request) {
  return (await caches.match(request, { cacheName: OFFLINE_CACHE })) || fetch(request);
}

self.addEventListener('fetch', event => {
  const kind = classify(event.request, self.location.origin);
  if (kind === 'navigation') event.respondWith(navigate(event));
  else if (kind === 'static') event.respondWith(fromStatic(event));
  else if (kind === 'offline-asset') event.respondWith(fromOffline(event.request));
});
`;
}

export function disabledWorkerSource(): string {
  return `self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map(name => caches.delete(name)));
    await self.registration.unregister();
  })());
});
`;
}
