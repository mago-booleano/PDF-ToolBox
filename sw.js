/* PDF Toolbox — service worker
 * Estratégia: app shell em cache, navegação network-first com fallback
 * offline e cache em tempo de execução para bibliotecas de CDN/fontes.
 */
const APP_VERSION = '1.0.3';
const CACHE_VERSION = '1.0.3-1';
const SHELL_CACHE = `pdf-toolbox-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `pdf-toolbox-runtime-${CACHE_VERSION}`;
const INDEX_URL = new URL('./index.html', self.location).href;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css?v=1.0.3-1',
  './css/responsive.css?v=1.0.3-1',
  './js/app.js?v=1.0.3-1',
  './js/catalog.js',
  './js/utils.js',
  './js/file-handler.js',
  './js/pwa.js?v=1.0.3-1',
  './js/consent.js?v=1.0.3-1',
  './js/tools/local-edit.js',
  './js/tools/document-tools.js',
  './js/tools/server-tools.js',
  './js/tools/reader/reader.js',
  './js/tools/merge/merge.js',
  './js/tools/split/split.js',
  './js/tools/organize/organize.js',
  './js/tools/edit/sign.js',
  './js/tools/edit/watermark.js',
  './js/tools/convert/image-to-pdf.js',
  './js/tools/convert/pdf-to-image.js',
  './js/tools/convert/to-text.js',
  './js/tools/optimize/compress.js',
  './js/tools/pages/rotate.js',
  './js/tools/security/protect.js',
  './js/tools/security/unlock.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/icons/favicon-64.png'
];

const CDN_HOSTS = new Set([
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
]);

self.addEventListener('install', (event) => {
  // Ativa a nova versão imediatamente; o app recarrega uma vez para usá-la.
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch((error) => {
        // Um recurso opcional ausente não deve impedir a instalação inteira.
        console.warn('[PWA] Falha ao pré-cachear o app shell:', error);
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    // no-store evita que o cache HTTP do navegador sirva um index.html antigo.
    const response = await fetch(request, { cache: 'no-store' });
    if (response && response.ok) {
      cache.put(request, response.clone());
      // Só a página inicial pode substituir o fallback offline.
      const path = new URL(request.url).pathname;
      if (path.endsWith('/') || path.endsWith('/index.html')) {
        cache.put(INDEX_URL, response.clone());
      }
    }
    return response;
  } catch (error) {
    const cached = (await cache.match(request)) || (await cache.match(INDEX_URL));
    if (cached) return cached;
    throw error;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request, { cache: 'no-store' })
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || network || Response.error();
}

async function cacheFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    return (await cache.match(request)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.origin === self.location.origin) {
    // O próprio service worker sempre vem da rede para permitir atualizações.
    if (url.pathname.endsWith('/sw.js')) return;
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (CDN_HOSTS.has(url.hostname)) {
    event.respondWith(cacheFirst(request));
  }
});
