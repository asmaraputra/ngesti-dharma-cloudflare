# Perf Batch 4 — CSS Jank & Build Hygiene Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 7 Medium/Low Perf findings (PERF-M7, M8, M9, M10, L5, L6, L8) without adding any new library or touching migrations / package.json.

**Architecture:** Two CSS edits (index.css), inline critical CSS block in index.html, one vite.config.ts comment guard + two one-line changes, one worker/index.ts line simplification. No component or TypeScript changes. No new files beyond docs.

**TDD strategy:** No unit tests for these config/CSS changes. `bun lint && bun run build && bun run test -- --run` after each commit verifies nothing is broken.

**Notes from validation:**
- PERF-M11 (font fallback) — SKIP. CSS fallback stacks already present. Font loads via non-blocking CDN. No code change needed.
- PERF-L4 (`drop_console: true`) — SKIP. Intentional production optimization.
- PERF-L5 (`process.env.NODE_ENV` in worker) — simplify to `import.meta.env.DEV` only.
- PERF-M10 (`watchDependenciesPlugin` guard) — `configureServer` is already dev-only by Vite design, but add explicit guard for clarity.

**Reference:** Design doc `docs/plans/2026-06-15-perf-batch-4-css-build-design.md`.

---

### Task 1: PERF-M7 + PERF-M8 — CSS scroll jank + background-attachment breakpoint

**Files:**
- Modify: `src/index.css`

**Why M7:** `scroll-behavior: smooth` on the `html` element forces smooth-scroll for all scroll events globally, which causes jank on low-end devices. The `@media (prefers-reduced-motion: reduce)` block at line 156 already resets this via `* { scroll-behavior: auto !important }`. Removing the global declaration is cleaner and avoids the jank for users who haven't set reduced-motion.

**Why M8:** `background-attachment: fixed` creates a stacking context and forces a GPU compositor layer repaint on scroll. The override to `scroll` only kicks in at `max-width: 1024px`, leaving 1024–1366px laptops (common in Indonesia) with the expensive fixed attachment.

**Step 1: Remove scroll-behavior:smooth from html**

Edit `src/index.css`. Find:

```css
html {
	scroll-behavior: smooth;
	-webkit-font-smoothing: antialiased;
	-moz-osx-font-smoothing: grayscale;
}
```

Replace with:

```css
html {
	-webkit-font-smoothing: antialiased;
	-moz-osx-font-smoothing: grayscale;
}
```

**Step 2: Extend background-attachment breakpoint to 1366px**

Edit `src/index.css`. Find:

```css
@media (max-width: 1024px) {
	body {
		background-attachment: scroll;
	}
}
```

Replace with:

```css
@media (max-width: 1366px) {
	body {
		background-attachment: scroll;
	}
}
```

**Step 3: Verify lint**

Run: `bun lint` → Exit 0.

**Step 4: Commit**

```bash
git add src/index.css
git commit -m "fix(perf): remove smooth scroll global + extend background-attachment breakpoint

PERF-M7: scroll-behavior:smooth on html causes scroll jank on low-end
devices. The prefers-reduced-motion block already resets this via *.
Removing the global declaration is cleaner.

PERF-M8: background-attachment:fixed creates an expensive GPU
compositor layer on scroll. Override to scroll only fired at <=1024px,
leaving 1024-1366px laptops with the penalty. Raise breakpoint to
<=1366px.

Fixes: PERF-M7, PERF-M8"
```

---

### Task 2: PERF-M9 + PERF-M10 — Inline critical CSS + watchDepsPlugin guard

**Files:**
- Modify: `index.html`
- Modify: `vite.config.ts`

**Why M9:** No inline `<style>` exists in `<head>`. Before `index.css` loads (via Vite's injected `<link>`), the page renders with browser defaults — white background, black text, default font. Adding ~160 bytes of critical CSS prevents this FOUC.

**Why M10:** `watchDependenciesPlugin` lacks an explicit guard. `configureServer` only runs during `vite dev` (Vite design), but the intent isn't obvious from reading the code. Adding a `command === 'build'` check documents this.

**Step 1: Add inline critical CSS to index.html**

Edit `index.html`. Find the closing `</head>` tag (line 49) and insert before it:

```html
    <!-- Inline critical styles to prevent FOUC before main stylesheet loads -->
    <style>
      body {
        margin: 0;
        background-color: #f9f5ee;
        color: #231c15;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      #root { min-height: 100vh; }
    </style>
```

**Step 2: Add explicit guard to watchDependenciesPlugin**

Edit `vite.config.ts`. Find inside the `configureServer` function body (the opening of it):

```ts
		configureServer(server: any) {
```

The first statement after this line — add a guard as first line in the function body. Find the exact opening pattern in the file and add the early return.

**Step 3: Verify lint + build + tests**

Run: `bun lint` → Exit 0.
Run: `bun run build` → Succeeds.
Run: `bun run test -- --run` → All pass.

**Step 4: Commit**

```bash
git add index.html vite.config.ts
git commit -m "fix(perf): add inline critical CSS to prevent FOUC + guard watchDepsPlugin

PERF-M9: no inline style existed in <head>, causing FOUC before the
main stylesheet loaded. ~160 bytes of critical CSS sets body
background/color/font-family and #root min-height.

PERF-M10: watchDependenciesPlugin had no explicit mode guard. Added
command==='build' early return in configureServer for clarity
(configureServer is already dev-only by Vite design).

Fixes: PERF-M9, PERF-M10"
```

---

### Task 3: PERF-L5 + PERF-L6 + PERF-L8 — Worker logger + build target + dead config

**Files:**
- Modify: `worker/index.ts`
- Modify: `vite.config.ts`

**Why L5:** `import.meta.env?.DEV ?? process.env.NODE_ENV === "development"` in worker is
over-engineered. `process.env.NODE_ENV` is not available in Cloudflare Workers runtime —
it always evaluates to `undefined`, making the `??` fallback never actually useful. Simplify
to `import.meta.env.DEV` (set by Wrangler/Vite: `true` in dev, `false` in production build).
Also remove the `?.` optional chain — `import.meta.env` is always defined in Vite builds.

**Why L6:** `build.target: "esnext"` targets the absolute latest JS spec, which may not be
supported by older Chromium versions common in Indonesia. `es2020` is supported by >98% of
browsers and is the safe modern baseline.

**Why L8:** `sourcemapExcludeSources: false` is dead config — `sourcemap: false` (same
object) disables sourcemaps entirely, so this setting has no effect. Remove to avoid
confusion.

**Step 1: Simplify worker logger condition**

Edit `worker/index.ts`. Find:

```ts
if (import.meta.env?.DEV ?? process.env.NODE_ENV === "development") {
```

Replace with:

```ts
if (import.meta.env.DEV) {
```

**Step 2: Lower build target to es2020**

Edit `vite.config.ts`. Find:

```ts
			target: "esnext", // Vite 7 optimization: Use modern JS for smaller bundles
```

Replace with:

```ts
			target: "es2020", // broad browser support (>98%) while still using modern syntax
```

**Step 3: Remove dead sourcemapExcludeSources config**

Edit `vite.config.ts`. Find and remove the line:

```ts
				sourcemapExcludeSources: false,
```

**Step 4: Verify lint + build + tests**

Run: `bun lint` → Exit 0.
Run: `bun run build` → Succeeds.
Run: `bun run test -- --run` → All pass.

**Step 5: Commit**

```bash
git add worker/index.ts vite.config.ts
git commit -m "chore(perf): simplify worker logger + lower build target + remove dead config

PERF-L5: process.env.NODE_ENV is not available in CF Workers runtime
(always undefined). Simplify logger condition to import.meta.env.DEV
only, which Wrangler sets correctly for dev vs. production.

PERF-L6: build.target 'esnext' may miss older Chromium versions.
Lower to 'es2020' for >98% browser support with minimal size impact.

PERF-L8: sourcemapExcludeSources:false is dead config since
sourcemap:false disables sourcemaps entirely. Remove to avoid confusion.

Fixes: PERF-L5, PERF-L6, PERF-L8"
```

---

### Post-flight verification

After Task 3:

**Step 1: Lint** → `bun lint` → Exit 0.

**Step 2: Build** → `bun run build` → Succeeds.

**Step 3: Full test suite** → `bun run test -- --run` → All pass.

**Step 4: Diff hygiene** → `git diff main --stat` → only:
- `src/index.css` (M7, M8)
- `index.html` (M9)
- `vite.config.ts` (M10, L6, L8)
- `worker/index.ts` (L5)
- `docs/plans/2026-06-15-perf-batch-4-css-build-design.md`
- `docs/plans/2026-06-15-perf-batch-4-css-build.md`

No changes to `package.json`, `migrations/`, `src/components/`, or `src/pages/`.

**Step 5: Do NOT push** — leave branch local for review.
