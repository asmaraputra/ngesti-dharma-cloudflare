# Perf Batch 5 — Backend & Deps Cleanup Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Clean up 3 dependency findings (PERF-L1, L2, L3). No backend SQL changes — M4, M5, M6 audited and verified clean or intentionally kept.

**Architecture:** All changes in `package.json` only. Remove `@fontsource/playfair-display` (never imported). Move `react-grab`, `baseline-browser-mapping`, `caniuse-lite` from `dependencies` to `devDependencies`. Run `bun install` to update lockfile.

**Audit results (no code change):**
- **M4**: Article list uses `ARTICLE_SUMMARY_COLUMNS` (not `SELECT *`). No N+1.
- **M5**: Book cover URL is a direct column, no per-book DB lookup.
- **M6**: `COUNT(*) OVER()` is actively used by BlogPage/BooksPage/GalleryPage for infinite scroll pagination. Removing it would break load-more.
- **L7**: `recharts` already lazy-loaded. No action.

**Reference:** Design doc `docs/plans/2026-06-15-perf-batch-5-backend-deps-design.md`.

---

### Task 1: PERF-L1 + PERF-L2 + PERF-L3 — Deps cleanup

**Files:**
- Modify: `package.json`
- Auto-update: `bun.lock` (via `bun install`)

**Why L1:** `@fontsource/playfair-display` is in `dependencies` but never imported anywhere in `src/`. Playfair Display is loaded via Google Fonts CDN in `index.html`. Dead weight.

**Why L2:** `react-grab` is in `dependencies` but only imported inside `if (import.meta.env.DEV)` in `src/main.tsx`. Vite tree-shakes it from production bundle but it still inflates `node_modules` in production deploys.

**Why L3:** `baseline-browser-mapping` and `caniuse-lite` are build-time Browserslist tools. They are never imported in runtime code. Belong in `devDependencies`.

**Step 1: Remove @fontsource/playfair-display from dependencies**

Edit `package.json`. Find and remove:
```json
"@fontsource/playfair-display": "^5.0.23",
```

**Step 2: Move react-grab to devDependencies**

Edit `package.json`:
- Remove `"react-grab": "^0.1.37"` from `dependencies`
- Add `"react-grab": "^0.1.37"` to `devDependencies`

**Step 3: Move baseline-browser-mapping + caniuse-lite to devDependencies**

Edit `package.json`:
- Remove `"baseline-browser-mapping": "^2.10.36"` from `dependencies`
- Remove `"caniuse-lite": "^1.0.30001799"` from `dependencies`
- Add both to `devDependencies`

**Step 4: Run bun install**

Run: `bun install`
Expected: Lockfile updated, no errors.

**Step 5: Verify lint + build + tests**

Run: `bun lint` → Exit 0.
Run: `bun run build` → Succeeds (confirms tree-shaking still works, Browserslist still resolves).
Run: `bun run test -- --run` → All pass.

**Step 6: Commit**

```bash
git add package.json bun.lock
git commit -m "chore(perf): remove dead fontsource dep + move DEV-only deps to devDependencies

PERF-L1: @fontsource/playfair-display is never imported in src/.
Playfair Display is loaded via Google Fonts CDN in index.html.

PERF-L2: react-grab is only used inside if(import.meta.env.DEV) in
main.tsx. Move to devDependencies where it belongs.

PERF-L3: baseline-browser-mapping and caniuse-lite are build-time
Browserslist tools, not runtime imports. Move to devDependencies.

Fixes: PERF-L1, PERF-L2, PERF-L3"
```

---

### Post-flight verification

**Step 1: Lint** → `bun lint` → Exit 0.

**Step 2: Build** → `bun run build` → Succeeds.

**Step 3: Full test suite** → `bun run test -- --run` → All pass.

**Step 4: Diff hygiene** → `git diff main --stat` → only:
- `package.json`
- `bun.lock`
- `docs/plans/2026-06-15-perf-batch-5-backend-deps-design.md`
- `docs/plans/2026-06-15-perf-batch-5-backend-deps.md`

No changes to `worker/`, `src/`, `vite.config.ts`, `index.html`.

**Step 5: Do NOT push** — leave branch local for review.
