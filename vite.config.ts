import { defineConfig, loadEnv } from "vite";
import path from "path";
import react from "@vitejs/plugin-react";
import { exec } from "node:child_process";
import pino from "pino";
import { cloudflare } from "@cloudflare/vite-plugin";
import { visualizer } from "rollup-plugin-visualizer";
import { VitePWA } from "vite-plugin-pwa";
import glsl from "vite-plugin-glsl";

const logger = pino();

const stripAnsi = (str: string) =>
  str.replace(
    // eslint-disable-next-line no-control-regex -- Allow ANSI escape stripping
    /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g,
    ""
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
  clearScreen: () => { },
  hasWarned: false,
};

function watchDependenciesPlugin() {
  return {
    // Plugin to clear caches when dependencies change
    name: "watch-dependencies",
    configureServer(server: any) {
      const filesToWatch = [
        path.resolve("package.json"),
        path.resolve("bun.lock"),
      ];

      server.watcher.add(filesToWatch);

      server.watcher.on("change", (filePath: string) => {
        if (filesToWatch.includes(filePath)) {
          console.log(
            `\n📦 Dependency file changed: ${path.basename(
              filePath
            )}. Clearing caches...`
          );

          // Run the cache-clearing command
          exec(
            "rm -f .eslintcache tsconfig.tsbuildinfo",
            (err, stdout, stderr) => {
              if (err) {
                console.error("Failed to clear caches:", stderr);
                return;
              }
              console.log("✅ Caches cleared successfully.\n");
            }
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
      glsl({
        // Inline .glsl/.vert/.frag/.comp imports as raw strings.
        // Required for the WebGL flipbook custom shaders.
        include: ['**/*.glsl', '**/*.vert', '**/*.frag'],
      }),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        injectRegister: false,
        manifest: false, // Use the static public/manifest.webmanifest
        injectManifest: {
          // PDF and large images are NOT precached — handled by runtime caching
          // and IndexedDB. Keep precache focused on the JS/CSS/HTML shell.
          globPatterns: ['**/*.{js,mjs,css,html,svg,woff2,ico}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          globIgnores: ['**/node_modules/**', 'stats.html', 'manifest.webmanifest'],
        },
        devOptions: {
          enabled: false,
        },
      }),
      watchDependenciesPlugin(),
      mode !== 'lib' ? visualizer({
        filename: "dist/client/stats.html",
        open: false,
        gzipSize: true,
        brotliSize: true,
      }) : null,
    ],
    build: {
      target: "esnext", // Vite 7 optimization: Use modern JS for smaller bundles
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
          sourcemapExcludeSources: false,
          // Stable chunk splitting - avoid aggressive vendor fragmentation
          manualChunks(id) {
            const normalizedId = id.split(path.sep).join('/');

            if (normalizedId.includes('/node_modules/')) {
              if (
                normalizedId.includes('/node_modules/react/') ||
                normalizedId.includes('/node_modules/react-dom/') ||
                normalizedId.includes('/node_modules/react-router/') ||
                normalizedId.includes('/node_modules/react-router-dom/') ||
                normalizedId.includes('/node_modules/scheduler/')
              ) {
                return 'vendor-react';
              }
              if (normalizedId.includes('/node_modules/@radix-ui/')) {
                return 'vendor-radix';
              }
              if (normalizedId.includes('/node_modules/@tanstack/')) {
                return 'vendor-query';
              }
              if (
                normalizedId.includes('/node_modules/framer-motion/') ||
                normalizedId.includes('/node_modules/motion/')
              ) {
                return 'vendor-motion';
              }
              if (normalizedId.includes('/node_modules/pdfjs-dist/')) {
                return 'vendor-pdf';
              }
              // Three.js + react-three-fiber + drei powering the WebGL
              // flipbook engine. Lazy-loaded with the reader so it does
              // not impact initial page load.
              if (
                normalizedId.includes('/node_modules/three/') ||
                normalizedId.includes('/node_modules/@react-three/')
              ) {
                return 'vendor-three';
              }
              if (normalizedId.includes('/node_modules/browser-image-compression/')) {
                return 'vendor-image-compression';
              }
            }
          },
        },
        // Aggressive tree-shaking
        treeshake: {
          moduleSideEffects: false,
          propertyReadSideEffects: false,
          tryCatchDeoptimization: false,
        },
      },
    },
    customLogger: env.VITE_LOGGER_TYPE === 'json' ? customLogger : undefined,
    // Enable source maps in development too
    css: {
      devSourcemap: true,
    },
    server: {
      allowedHosts: ["localhost", "127.0.0.1", ".ngesti-dharma.com"], // Vite 7 security: explicit allowlist instead of boolean
      proxy: {
        '/api': {
          target: 'http://localhost:8787',
          changeOrigin: true,
          secure: false,
          cookieDomainRewrite: 'localhost',
          cookiePathRewrite: {
            '*': '/',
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
