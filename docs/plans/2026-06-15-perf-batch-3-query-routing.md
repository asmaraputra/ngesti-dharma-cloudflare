# Perf Batch 3 — React Query & Routing Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 4 Medium/High Perf findings (PERF-H2, PERF-M1, PERF-M2, PERF-M3) without adding any new library or touching build config / worker / migrations.

**Architecture:** Tune `QueryClient` defaults (gcTime + refetchOnWindowFocus). Create `PrefetchLink` component wrapping `NavLink` with hover/focus chunk prefetch. Disable refetchOnWindowFocus on random gallery query. All changes are isolated — `main.tsx` QueryClient block, one new component, one SiteHeader edit, one HomePage query edit.

**Tech Stack:** React 18, TanStack Query v5 (`QueryClient`), react-router-dom v6 (`NavLink`, `Link`), dynamic `import()` for chunk prefetch.

**TDD strategy:** No unit tests required for these config/trivial-wrapper changes. Run full suite to verify no regressions. `bun lint && bun run build && bun run test -- --run` after each commit.

**Reference:** Design doc `docs/plans/2026-06-15-perf-batch-3-query-routing-design.md`.

---

### Task 1: PERF-M1 + PERF-M2 — Tune QueryClient defaults

**Files:**
- Modify: `src/main.tsx`

**Why:** `gcTime` not set → cache expires in 5 min (TanStack default). `refetchOnWindowFocus` defaults to `true` → every tab return triggers a refetch for all stale queries, wasting bandwidth on content that rarely changes. User confirmed the `// Do not touch this code` comment is an old artifact — edit is authorized.

**Step 1: Edit QueryClient defaultOptions**

Edit `src/main.tsx`. Find the QueryClient instantiation (line ~138):

```ts
// Do not touch this code
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000, // 2 min default
      retry: 1,
    },
  },
});
```

Replace with:

```ts
// Do not touch this code
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,    // 2 min — data considered fresh for 2 min after fetch
      gcTime: 10 * 60 * 1000,      // 10 min — keep unused cache entries for 2× staleTime (PERF-M1)
      refetchOnWindowFocus: false,  // avoid refetch-on-tab-return for content that rarely changes (PERF-M2)
      retry: 1,
    },
  },
});
```

**Step 2: Verify lint + build**

Run: `bun lint` → Exit 0.
Run: `bun run build` → Succeeds.

**Step 3: Commit**

```bash
git add src/main.tsx
git commit -m "fix(perf): tune TanStack Query defaults — gcTime + refetchOnWindowFocus

PERF-M1: gcTime was not set, defaulting to 5 min. Set to 10 min
(2x staleTime) so cached data survives navigation within a session.

PERF-M2: refetchOnWindowFocus defaulted to true, triggering a
network refetch for every query whenever the user returns to the tab.
Set to false — queries are still refetched on mount/navigation after
staleTime expires, just not on window focus alone.

Fixes: PERF-M1, PERF-M2"
```

---

### Task 2: PERF-H2 — Add PrefetchLink for nav chunk prefetch

**Files:**
- Create: `src/components/PrefetchLink.tsx`
- Modify: `src/components/SiteHeader.tsx`

**Why:** Nav links in `SiteHeader.tsx` use plain `NavLink`. When a user clicks a nav link for the first time, React.lazy triggers a dynamic `import()` which starts downloading the chunk only after the click. We can start the download earlier — on hover or focus (strong intent signals) — by calling the same `import()` ourselves. No new library needed.

**Step 1: Create PrefetchLink component**

Create `src/components/PrefetchLink.tsx`:

```tsx
import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import type { NavLinkProps } from 'react-router-dom';

// Map public nav routes to their lazy chunk importers. These must mirror
// the React.lazy() calls in main.tsx so the browser module cache is hit
// (same specifier → same chunk) and the download starts before the click.
const PREFETCH_MAP: Record<string, () => Promise<unknown>> = {
  '/':        () => import('@/pages/HomePage'),
  '/blog':    () => import('@/pages/BlogPage'),
  '/gallery': () => import('@/pages/GalleryPage'),
  '/buku':    () => import('@/pages/BooksPage'),
  '/about':   () => import('@/pages/AboutPage'),
};

type PrefetchLinkProps = NavLinkProps & {
  to: string;
};

/**
 * Drop-in NavLink replacement that kicks off the target route's JS chunk
 * download on hover/focus, before the user clicks. This gives the lazy
 * chunk a head-start so navigation feels instant.
 *
 * Uses a ref so the import is fired at most once per link instance,
 * regardless of how many times the user hovers.
 */
export function PrefetchLink({ to, onMouseEnter, onFocus, ...props }: PrefetchLinkProps) {
  const hasCalledRef = useRef(false);

  const prefetch = () => {
    if (hasCalledRef.current) return;
    const importer = PREFETCH_MAP[to];
    if (importer) {
      hasCalledRef.current = true;
      importer().catch(() => {
        // Prefetch failure is non-fatal — navigation still works via React.lazy.
        hasCalledRef.current = false;
      });
    }
  };

  return (
    <NavLink
      to={to}
      onMouseEnter={(e) => {
        prefetch();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        prefetch();
        onFocus?.(e);
      }}
      {...props}
    />
  );
}
```

**Step 2: Update SiteHeader to use PrefetchLink**

Edit `src/components/SiteHeader.tsx`:

Add import:
```tsx
import { PrefetchLink } from '@/components/PrefetchLink';
```

In the desktop nav, replace the `NavLink` usage with `PrefetchLink`:

Find (desktop nav map):
```tsx
{navLinks.map((link) => (
  <NavLink
    key={link.href}
    to={link.href}
    end={link.href === '/'}
    className={({ isActive }) => cn(
```

Replace with:
```tsx
{navLinks.map((link) => (
  <PrefetchLink
    key={link.href}
    to={link.href}
    end={link.href === '/'}
    className={({ isActive }) => cn(
```

Also replace the closing tag from `</NavLink>` to `</PrefetchLink>` for the desktop nav items.

Do the same for the mobile nav `NavLink` items inside the `Sheet` component.

**Step 3: Verify lint + build + tests**

Run: `bun lint` → Exit 0.
Run: `bun run build` → Succeeds.
Run: `bun run test -- --run` → All pass.

**Step 4: Commit**

```bash
git add src/components/PrefetchLink.tsx src/components/SiteHeader.tsx
git commit -m "fix(perf): add PrefetchLink to prefetch nav chunks on hover/focus

PERF-H2: nav links in SiteHeader used plain NavLink, so the target
route's JS chunk only began downloading after a click. PrefetchLink
wraps NavLink and calls the same dynamic import() on hover/focus
(strong intent signals), giving the chunk a head-start before the
user clicks. Import is fired at most once per link instance via
hasCalledRef. Prefetch failure is silently swallowed — React.lazy
still handles navigation correctly as fallback.

Fixes: PERF-H2"
```

---

### Task 3: PERF-M3 — Disable refetchOnWindowFocus for random gallery query

**Files:**
- Modify: `src/pages/HomePage.tsx`

**Why:** The random gallery query (`HomePage.tsx:148`) has `staleTime: 10 * 60 * 1000`, but
the global `refetchOnWindowFocus: false` we just set in Task 1 is a default that can still
be overridden per-query. Adding it here explicitly documents the intent and guards against
future changes to the global default. Also: even with the global fix, this query has a
different staleTime from the global 2-min default, so it's good to be explicit.

**Step 1: Add refetchOnWindowFocus:false to the gallery random query**

Edit `src/pages/HomePage.tsx`. Find the gallery query:

```ts
	const { data: galleryPreview = [], isPending: isGalleryLoading } = useQuery({
		queryKey: queryKeys.gallery.list({ limit: 8, random: true }),
		queryFn: () => api<GalleryImage[]>("/api/v1/gallery?random=1&limit=8"),
		staleTime: 10 * 60 * 1000,
		enabled: contentQueriesEnabled,
	});
```

Replace with:

```ts
	const { data: galleryPreview = [], isPending: isGalleryLoading } = useQuery({
		queryKey: queryKeys.gallery.list({ limit: 8, random: true }),
		queryFn: () => api<GalleryImage[]>("/api/v1/gallery?random=1&limit=8"),
		staleTime: 10 * 60 * 1000,
		refetchOnWindowFocus: false, // random results should not reshuffle when user returns to tab (PERF-M3)
		enabled: contentQueriesEnabled,
	});
```

**Step 2: Verify lint + build + tests**

Run: `bun lint` → Exit 0.
Run: `bun run build` → Succeeds.
Run: `bun run test -- --run` → All pass.

**Step 3: Commit**

```bash
git add src/pages/HomePage.tsx
git commit -m "fix(perf): disable refetchOnWindowFocus for random gallery query

PERF-M3: the random gallery query uses staleTime:10min but did not
override refetchOnWindowFocus. With the global refetchOnWindowFocus
now false (Task 1), this is redundant but explicit — random results
should never reshuffle when the user returns to the tab.

Fixes: PERF-M3"
```

---

### Post-flight verification

After Task 3:

**Step 1: Lint** → `bun lint` → Exit 0.

**Step 2: Build** → `bun run build` → Succeeds.

**Step 3: Full test suite** → `bun run test -- --run` → All pass.

**Step 4: Bundle check** → `bun run perf:check` → Same pre-existing failures as `main` (no new regression).

**Step 5: Diff hygiene** → `git diff main --stat` → only:
- `src/main.tsx` (M1, M2)
- `src/components/PrefetchLink.tsx` (new, H2)
- `src/components/SiteHeader.tsx` (H2)
- `src/pages/HomePage.tsx` (M3)
- `docs/plans/2026-06-15-perf-batch-3-query-routing-design.md`
- `docs/plans/2026-06-15-perf-batch-3-query-routing.md`

No changes to `worker/`, `vite.config.ts`, `migrations/`, or `package.json`.

**Step 6: Do NOT push** — leave branch local for review.
