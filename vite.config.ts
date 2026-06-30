import { defineConfig, loadEnv } from "vite";
import path from "path";
import react from "@vitejs/plugin-react";
import { exec } from "node:child_process";
import pino from "pino";
import { cloudflare } from "@cloudflare/vite-plugin";
import { visualizer } from "rollup-plugin-visualizer";
import { VitePWA } from "vite-plugin-pwa";
import { viteStaticCopy } from "vite-plugin-static-copy";

const logger = pino();

const stripAnsi = (str: string) =>
	str.replace(
		// eslint-disable-next-line no-control-regex -- Allow ANSI escape stripping
		/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g,
		"",
	);

const LOG_MESSAGE_BOUNDARY = /\n(?=\[[A-Z][^\]]*\])/g;

const emitLog = (level: "info" | "warn" | "error", rawMessage: string) => {
	const cleaned = stripAnsi(rawMessage).replace(/\r\n/g, "\n");
	const parts = cleaned
		.split(LOG_MESSAGE_BOUNDARY)
		.map((part) => part.trimEnd())
		.filter((part) => part.trim().length > 0);

	if (parts.length === 0) {
		logger[level](cleaned.trimEnd());
		return;
	}

	for (const part of parts) {
		logger[level](part);
	}
};

// 3. Create the custom logger for Vite
const customLogger = {
	warnOnce: (msg: string) => emitLog("warn", msg),

	// Use Pino's methods, passing the cleaned message
	info: (msg: string) => emitLog("info", msg),
	warn: (msg: string) => emitLog("warn", msg),
	error: (msg: string) => emitLog("error", msg),
	hasErrorLogged: () => false,

	// Keep these as-is
	clearScreen: () => {},
	hasWarned: false,
};

function watchDependenciesPlugin() {
	return {
		// Plugin to clear caches when dependencies change
		name: "watch-dependencies",
		configureServer(server: any) {
			if (server.config.command === 'build') return; // dev-only plugin, guard for clarity (PERF-M10)
			const filesToWatch = [
				path.resolve("package.json"),
				path.resolve("bun.lock"),
			];

			server.watcher.add(filesToWatch);

			server.watcher.on("change", (filePath: string) => {
				if (filesToWatch.includes(filePath)) {
					console.log(
						`\n📦 Dependency file changed: ${path.basename(
							filePath,
						)}. Clearing caches...`,
					);

					// Run the cache-clearing command
					exec(
						"rm -f .eslintcache tsconfig.tsbuildinfo",
						(err, _stdout, stderr) => {
							if (err) {
								console.error("Failed to clear caches:", stderr);
								return;
							}
							console.log("✅ Caches cleared successfully.\n");
						},
					);
				}
			});
		},
	};
}

// https://vite.dev/config/
export default ({ mode }: { mode: string }) => {
	const env = loadEnv(mode, process.cwd());
	return defineConfig({
		plugins: [
			react(),
			cloudflare({ inspectorPort: false }),
			// Serve pdf.js standard fonts + CMaps so PDFs whose glyphs are not
			// embedded (the 14 base PDF fonts, CJK encodings) render with the
			// correct typefaces instead of generic system-font substitutes.
			viteStaticCopy({
				targets: [
					{
						src: path
							.resolve(
								__dirname,
								"node_modules/pdfjs-dist/standard_fonts/*",
							)
							.replace(/\\/g, "/"),
						dest: "pdf/standard_fonts",
						rename: { stripBase: true },
					},
					{
						src: path
							.resolve(__dirname, "node_modules/pdfjs-dist/cmaps/*")
							.replace(/\\/g, "/"),
						dest: "pdf/cmaps",
						rename: { stripBase: true },
					},
				],
			}),
			VitePWA({
				strategies: "injectManifest",
				srcDir: "src",
				filename: "sw.ts",
				registerType: "autoUpdate",
				injectRegister: false,
				manifest: false, // Use the static public/manifest.webmanifest
				injectManifest: {
					// PDF and large images are NOT precached — handled by runtime caching
					// and IndexedDB. Keep precache focused on the JS/CSS/HTML shell.
					globPatterns: ["**/*.{js,mjs,css,html,svg,woff2,ico}"],
					maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
					globIgnores: [
						"**/node_modules/**",
						"stats.html",
						"manifest.webmanifest",
					],
				},
				devOptions: {
					enabled: false,
				},
			}),
			watchDependenciesPlugin(),
			mode !== "lib"
				? visualizer({
						filename: "dist/client/stats.html",
						open: false,
						gzipSize: true,
						brotliSize: true,
					})
				: null,
				// Convert the Vite-injected render-blocking <link rel="stylesheet"> into a
				// non-blocking async load pattern. The inline critical CSS in index.html
				// already handles the initial paint; this sheet can load in parallel.
				{
					name: "non-blocking-css",
					apply: "build",
					transformIndexHtml(html: string) {
						// Change the stylesheet link to use media="print" + onload swap so it
						// does not block the first paint. The full CSS is still loaded, just
						// asynchronously. A <noscript> fallback ensures non-JS environments still
						// receive the stylesheet. (PERF-M12)
						return html.replace(
							/<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)">/,
							(_, href) =>
								`<link rel="preload" as="style" href="${href}"><link rel="stylesheet" media="print" onload="this.media='all'" crossorigin href="${href}"><noscript><link rel="stylesheet" crossorigin href="${href}"></noscript>`,
						);
					},
				},
			],
		build: {
			target: "es2022", // modern mobile browsers (>95%); reduces polyfill output vs es2020
			modulePreload: {
				// pdfjs must not preload on the home route — only /buku/:slug needs it.
				resolveDependencies: (_filename, deps) =>
					deps.filter(
						(dep) =>
							!dep.includes("/pdf-") &&
							!dep.includes("pdfjs-dist") &&
							!dep.includes("vendor-motion") &&
							!dep.includes("framer-motion"),
					),
			},
			minify: "terser",
			sourcemap: false,
			terserOptions: {
				compress: {
					drop_console: true,
					drop_debugger: true,
				},
				mangle: true,
			},
			// Keep tight warnings, while allowing the lazy-loaded pdfjs reader chunk.
			chunkSizeWarningLimit: 420,
			rollupOptions: {
				output: {
				// Stable chunk splitting - avoid aggressive vendor fragmentation
					manualChunks(id) {
						const normalizedId = id.split(path.sep).join("/");

						if (normalizedId.includes("/node_modules/")) {
							if (
								normalizedId.includes("/node_modules/react/") ||
								normalizedId.includes("/node_modules/react-dom/") ||
								normalizedId.includes("/node_modules/react-router/") ||
								normalizedId.includes("/node_modules/react-router-dom/") ||
								normalizedId.includes("/node_modules/scheduler/")
							) {
								return "vendor-react";
							}
							if (normalizedId.includes("/node_modules/@radix-ui/")) {
								return "vendor-radix";
							}
							if (normalizedId.includes("/node_modules/@tanstack/")) {
								return "vendor-query";
							}
							// framer-motion: avoid a named vendor chunk — rolldown co-locates the
							// vite jsx helper in that chunk, making the entry bundle import all
							// 126 KB of motion on the home page even when no eager module uses it.
						// pdfjs-dist is only dynamically imported (await import('pdfjs-dist') inside
						// CleanFlipbookReader and pdf-page-image-converter). Forcing it into a named
						// vendor chunk caused rolldown to co-locate the vite preload helper in that
						// chunk, making every lazy page chunk depend on vendor-pdf and eagerly load
						// all 429 KB of pdfjs on the home page. Let rolldown split it naturally so
						// pdfjs stays isolated to the BookReader route. (PERF-M11)
							if (
								normalizedId.includes(
									"/node_modules/browser-image-compression/",
								)
							) {
								return "vendor-image-compression";
							}
						}
					},
				},
				// Aggressive tree-shaking
				treeshake: {
					moduleSideEffects: false,
					propertyReadSideEffects: false,
				},
			},
		},
		customLogger: env.VITE_LOGGER_TYPE === "json" ? customLogger : undefined,
		// Enable source maps in development too
		css: {
			devSourcemap: true,
		},
		server: {
			allowedHosts: ["localhost", "127.0.0.1", ".ngesti-dharma.com"], // Vite 7 security: explicit allowlist instead of boolean
			proxy: {
				"/api": {
					target: "http://localhost:8787",
					changeOrigin: true,
					secure: false,
					cookieDomainRewrite: "localhost",
					cookiePathRewrite: {
						"*": "/",
					},
				},
			},
		},
		resolve: {
			alias: {
				"@": path.resolve(__dirname, "./src"),
				"@shared": path.resolve(__dirname, "./shared"),
			},
		},
		optimizeDeps: {
			// This is still crucial for reducing the time from when `bun run dev`
			// is executed to when the server is actually ready.
			include: ["react", "react-dom", "react-router-dom"],
			exclude: ["agents"], // Exclude agents package from pre-bundling due to Node.js dependencies
		},
		define: {
			// Define Node.js globals for the agents package
			global: "globalThis",
		},
		// Clear cache more aggressively
		cacheDir: "node_modules/.vite",
	});
};
