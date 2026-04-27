/// <reference lib="webworker" />

import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';

declare const self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();

// `self.__WB_MANIFEST` is injected by vite-plugin-pwa at build time
precacheAndRoute(self.__WB_MANIFEST || []);

/**
 * Privacy guard: never cache requests that may carry private/admin data.
 * Returns true when the request is safe to consider for runtime caching.
 */
function isPublicGetRequest({ url, request }: { url: URL; request: Request }) {
  if (request.method !== 'GET') return false;
  if (url.pathname.startsWith('/api/v1/admin')) return false;
  if (url.pathname.startsWith('/api/v1/auth')) return false;
  if (url.pathname.startsWith('/admin')) return false;
  if (url.searchParams.has('include_private')) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Eksplisit bypass untuk auth/admin: pastikan SW tidak menyimpan response apapun
// ---------------------------------------------------------------------------
registerRoute(
  ({ url }) =>
    url.pathname.startsWith('/api/v1/admin') ||
    url.pathname.startsWith('/api/v1/auth') ||
    url.pathname.startsWith('/admin'),
  new NetworkOnly(),
);

// ---------------------------------------------------------------------------
// Books metadata API (StaleWhileRevalidate, public only)
// ---------------------------------------------------------------------------
registerRoute(
  (params) =>
    isPublicGetRequest(params) &&
    /\/api\/v1\/books(\/[^/]+)?$/.test(params.url.pathname),
  new StaleWhileRevalidate({
    cacheName: 'books-metadata-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  }),
);

// Book covers (CacheFirst, public images)
registerRoute(
  (params) =>
    isPublicGetRequest(params) &&
    /\/api\/v1\/books\/[^/]+\/cover$/.test(params.url.pathname),
  new CacheFirst({
    cacheName: 'book-covers-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 60 }),
    ],
  }),
);

// PDF endpoint: NetworkOnly. Saved to IndexedDB explicitly by client (SaveOfflineButton).
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' && /\/api\/v1\/books\/[^/]+\/pdf$/.test(url.pathname),
  new NetworkOnly(),
);

// ---------------------------------------------------------------------------
// Articles API (StaleWhileRevalidate, public only)
// ---------------------------------------------------------------------------
registerRoute(
  (params) =>
    isPublicGetRequest(params) && params.url.pathname.startsWith('/api/v1/articles'),
  new StaleWhileRevalidate({
    cacheName: 'articles-api-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  }),
);

// Categories & gallery list (low-volume public read endpoints)
registerRoute(
  (params) =>
    isPublicGetRequest(params) &&
    (params.url.pathname.startsWith('/api/v1/categories') ||
      params.url.pathname.startsWith('/api/v1/gallery')),
  new StaleWhileRevalidate({
    cacheName: 'public-api-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 7 }),
    ],
  }),
);

// ---------------------------------------------------------------------------
// Cross-origin images: dharma R2 CDN
// ---------------------------------------------------------------------------
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' &&
    (url.hostname === 'img.ngesti-dharma.com' || url.hostname.endsWith('.r2.dev')),
  new CacheFirst({
    cacheName: 'r2-images-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  }),
);

// Google Fonts
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new StaleWhileRevalidate({ cacheName: 'google-fonts-css-v1' }),
);
registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-files-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  }),
);

// ---------------------------------------------------------------------------
// SPA navigation: NetworkFirst with offline fallback to precached index.html.
// Skip /admin paths so admin shell isn't served stale.
// ---------------------------------------------------------------------------
const navigationRoute = new NavigationRoute(
  new NetworkFirst({
    cacheName: 'app-shell-v1',
    networkTimeoutSeconds: 4,
    plugins: [new CacheableResponsePlugin({ statuses: [200] })],
  }),
  {
    denylist: [/^\/admin/, /^\/api/],
  },
);
registerRoute(navigationRoute);

// Allow client to trigger immediate activation
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
