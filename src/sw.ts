/// <reference lib="webworker" />

import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import {
	CacheFirst,
	NetworkFirst,
	NetworkOnly,
	StaleWhileRevalidate,
} from "workbox-strategies";
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { ExpirationPlugin } from "workbox-expiration";
import { getRuntimeCachePolicy } from "./lib/sw-cache-policy";

declare const self: ServiceWorkerGlobalScope;

// ponytail: no top-level skipWaiting — new SW waits until next navigation.
// Immediate activation (old autoUpdate path) caused mid-session reloads on mobile.
// skipWaiting is still triggered via postMessage("SKIP_WAITING") if needed.
clientsClaim();

cleanupOutdatedCaches();

// `self.__WB_MANIFEST` is injected by vite-plugin-pwa at build time
precacheAndRoute(self.__WB_MANIFEST || []);

// ---------------------------------------------------------------------------
// Private/admin/detail API requests always bypass Cache Storage.
// ---------------------------------------------------------------------------
registerRoute(
	({ url, request }) =>
		getRuntimeCachePolicy({ url, method: request.method }) === "network-only",
	new NetworkOnly(),
);

// ---------------------------------------------------------------------------
// Books metadata API (StaleWhileRevalidate, public only)
// ---------------------------------------------------------------------------
registerRoute(
	(params) =>
		getRuntimeCachePolicy({
			url: params.url,
			method: params.request.method,
		}) === "public-api" && params.url.pathname === "/api/v1/books",
	new StaleWhileRevalidate({
		cacheName: "books-metadata-v1",
		plugins: [
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({
				maxEntries: 60,
				maxAgeSeconds: 60 * 60 * 24 * 30,
			}),
		],
	}),
);

// ---------------------------------------------------------------------------
// Articles API (StaleWhileRevalidate, public only)
// ---------------------------------------------------------------------------
registerRoute(
	(params) =>
		getRuntimeCachePolicy({
			url: params.url,
			method: params.request.method,
		}) === "public-api" && params.url.pathname === "/api/v1/articles",
	new StaleWhileRevalidate({
		cacheName: "articles-api-v1",
		plugins: [
			new CacheableResponsePlugin({ statuses: [200] }),
			new ExpirationPlugin({
				maxEntries: 100,
				maxAgeSeconds: 60 * 60 * 24 * 30,
			}),
		],
	}),
);

// Categories & gallery list (low-volume public read endpoints)
registerRoute(
	(params) =>
		getRuntimeCachePolicy({
			url: params.url,
			method: params.request.method,
		}) === "public-api" &&
		(params.url.pathname.startsWith("/api/v1/categories") ||
			params.url.pathname.startsWith("/api/v1/gallery")),
	new StaleWhileRevalidate({
		cacheName: "public-api-v1",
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
		getRuntimeCachePolicy({ url, method: request.method }) === "public-image",
	new CacheFirst({
		cacheName: "r2-images-v1",
		plugins: [
			new CacheableResponsePlugin({ statuses: [0, 200] }),
			new ExpirationPlugin({
				maxEntries: 80,
				maxAgeSeconds: 60 * 60 * 24 * 30,
			}),
		],
	}),
);

// Google Fonts
registerRoute(
	({ url }) => url.origin === "https://fonts.googleapis.com",
	new StaleWhileRevalidate({ cacheName: "google-fonts-css-v1" }),
);
registerRoute(
	({ url }) => url.origin === "https://fonts.gstatic.com",
	new CacheFirst({
		cacheName: "google-fonts-files-v1",
		plugins: [
			new CacheableResponsePlugin({ statuses: [0, 200] }),
			new ExpirationPlugin({
				maxEntries: 30,
				maxAgeSeconds: 60 * 60 * 24 * 365,
			}),
		],
	}),
);

// ---------------------------------------------------------------------------
// SPA navigation: NetworkFirst with offline fallback to precached index.html.
// Skip /admin paths so admin shell isn't served stale.
// ---------------------------------------------------------------------------
const navigationRoute = new NavigationRoute(
	new NetworkFirst({
		cacheName: "app-shell-v1",
		networkTimeoutSeconds: 4,
		plugins: [new CacheableResponsePlugin({ statuses: [200] })],
	}),
	{
		denylist: [/^\/admin/, /^\/api/],
	},
);
registerRoute(navigationRoute);

// Allow client to trigger immediate activation
self.addEventListener("message", (event) => {
	if (event.data?.type === "SKIP_WAITING") {
		self.skipWaiting();
	}
});
