# Bug Analysis: Book Reader (Tampilan Buku)

> **Status:** Plan / Documentation only — no code changes applied yet.
> **Date:** 2026-06-23
> **Scope:** `src/components/books/*`, `src/pages/BookReaderPage.tsx`, `src/hooks/use-offline-book-freshness.ts`

## Methodology

Analysis performed using CodeGraphContext index (`ladybugdb`) covering the
`ngesti-dharma-cloudflare` repository (1,149 files, 1,826 functions).
Approach:

1. Identify the most complex functions via `find_most_complex_functions`.
2. Read top-offending files in full (`CleanFlipbookReader.tsx` complexity 195,
   `MobilePageReader.tsx` complexity 126).
3. Trace callers/callees and data flow between reader components, the page
   wrapper, and backend routes.
4. Manual review of effect lifecycle, ref usage, blob URL management, and
   gesture state transitions.

---

## Bug Risk: High

### #1 — Memory Leak: Hi-res Blob URLs Not Revoked on Book Switch

**Severity:** High
**Location:** `src/components/books/CleanFlipbookReader.tsx` — main PDF load effect (~line 411)

**Description**

The main PDF loading effect resets low-res blob URLs on re-run:

```ts
blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
blobUrlsRef.current.clear();
```

However, the **hi-res blob URLs** stored in `hiResBlobUrlsRef` are only
cleaned up by `clearHiRes()`, which is invoked on exit-zoom and unmount —
**not** at the start of the main effect.

When a user navigates from book A → book B without unmounting the component
(route param `slug` changes while `CleanFlipbookReader` stays mounted) while
the zoom overlay is open, the hi-res blob URLs from book A remain in memory
until unmount. Each blob holds a JPEG canvas (up to ~4000px wide) so this is
a meaningful leak on long reading sessions.

**Reproduction**

1. Open book A in the reader.
2. Tap the "Layar Penuh" button to open the zoom overlay.
3. Pinch to zoom — triggers `requestHiRes()` which populates
   `hiResBlobUrlsRef`.
4. While the overlay is still open, click a link to book B (or change the
   route param `slug`).
5. The main effect re-runs, low-res URLs are revoked, but hi-res URLs from
   book A linger.

**Impact**

- Memory growth proportional to number of pages rendered at hi-res in the
  previous book (worst case: entire book rasterised at up to 4000px wide).
- On low-end devices this can trigger OOM crashes after 3–4 book switches.

**Proposed Fix**

At the top of the main PDF load effect (after the existing
`blobUrlsRef.current.clear()`), add equivalent cleanup for hi-res state:

```ts
// Revoke hi-res blob URLs from previous session.
hiResRenderTaskRef.current?.cancel();
hiResRenderTaskRef.current = null;
hiResRequestedRef.current.clear();
hiResZoomFactorsRef.current.clear();
pendingHiResRef.current.clear();
hiResBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
hiResBlobUrlsRef.current.clear();
setHiResImages(new Map());
```

Optionally also reset `isZoomed` to `false` so the overlay doesn't reopen
over a half-loaded book.

---

### #2 — `currentPage` Not Reset When `initialPage` Changes Mid-lifecycle

**Severity:** High
**Location:** `src/components/books/CleanFlipbookReader.tsx` (~line 165)

**Description**

`currentPage` is initialised from `initialPage` only:

```ts
const [currentPage, setCurrentPage] = useState(initialPage);
```

`useState(initialValue)` only applies on the **initial mount**. If the parent
(`BookReaderPage`) updates `initialPage` because the user resumed reading
book B at page 42 while the reader is already mounted (e.g. navigating
between books in a single-page-app route), `currentPage` retains the value
from book A.

Symptoms:
- `jumpToPage` / `goTo` operate on the stale page number.
- The flipbook opens at the wrong page (or attempts to flip beyond the new
  book's page count, which silently fails).
- `onPageChange` fires with a stale value, persisting wrong progress via
  `setBookProgress`.

**Reproduction**

1. Open book A (100 pages), read to page 50.
2. Navigate to book B (20 pages) without unmounting the reader.
3. The reader attempts to display page 50 of a 20-page book → blank page /
   no-op flip.

**Impact**

- Wrong page shown after cross-book navigation.
- Persisted reading progress is corrupted.

**Proposed Fix**

Add an effect that syncs `currentPage` whenever `initialPage` changes:

```ts
const prevInitialPageRef = useRef(initialPage);
useEffect(() => {
  if (initialPage !== prevInitialPageRef.current) {
    prevInitialPageRef.current = initialPage;
    setCurrentPage(initialPage);
  }
}, [initialPage]);
```

---

### #3 — Windowed Render Effect Can Read Stale `renderPageRef`

**Severity:** High
**Location:** `src/components/books/CleanFlipbookReader.tsx` — mobile windowed render effect (~line 633)

**Description**

The mobile windowed render effect reads:

```ts
const pdf = pdfRef.current;
const renderPage = renderPageRef.current;
if (!pdf || !renderPage) return;
```

A null guard exists, but it bails out of the entire effect run. When the
main PDF load effect is re-running (book switch), there is a window where
`pdfRef.current` and `renderPageRef.current` are both `null` (cleared in the
effect's cleanup) but the windowed effect fires anyway because
`currentPage`/`numPages` update as part of the new load.

The effect returns early and **never re-runs** for that `currentPage` value
once the refs are populated, because the dependency array
(`[currentPage, isMobileViewport, numPages, notifyPage]`) didn't change
again. The pages around `currentPage` are then never rendered on mobile
until the user manually flips.

**Reproduction**

1. On mobile, open book A and navigate to page 10.
2. Switch to book B (same page count, so `numPages` doesn't change).
3. The windowed effect doesn't re-run — pages around page 10 of book B stay
  unrendered; the user sees the mobile placeholder spinner indefinitely.

**Impact**

- Mobile readers may show blank pages with an infinite spinner after
  switching books of identical page count.
- Users must manually flip to trigger a re-render.

**Proposed Fix**

Add `pdfUrl` (or a derived "book session id") to the windowed effect's
dependency array so it re-runs whenever the underlying PDF changes:

```ts
}, [currentPage, isMobileViewport, numPages, notifyPage, pdfUrl]);
```

---

## Bug Risk: Medium

### #4 — Division by Zero in Progress Display When `numPages === 0`

**Severity:** Medium
**Location:** `src/components/books/CleanFlipbookReader.tsx` (~line 1050)

**Description**

The progress overlay computes:

```tsx
{Math.min(Math.round((numPages * renderProgress) / 100), numPages)}
```

The surrounding `{numPages > 0 && (...)}` guard protects the UI, but if a
corrupt PDF returns `pdf.numPages === 0`, `updateProgress(0)` is called
inside the load loop, producing `0 / 0 = NaN`. While the guard hides this
from the user, the `renderProgress` state itself becomes inconsistent and
any downstream consumer without a guard would display `NaN`.

**Impact**

- Latent: currently masked by `numPages > 0` guard, but fragile if the
  guard is refactored.
- A corrupt PDF leaves the reader in "Memuat PDF…" state forever with no
  recovery path.

**Proposed Fix**

Guard `updateProgress` against `total === 0`:

```ts
const updateProgress = (current: number) => {
  if (total === 0) return;
  const percent = Math.round((current / total) * 100);
  if (percent === lastProgressPercent) return;
  lastProgressPercent = percent;
  startTransition(() => setRenderProgress(percent));
};
```

Also surface a load error when `pdf.numPages === 0`:

```ts
if (total === 0) throw new Error("PDF has no pages");
```

---

### #5 — Mobile Pinch Zoom State Not Reset on Page Change

**Severity:** Medium
**Location:** `src/components/books/MobilePageReader.tsx`

**Description**

`MobilePageReader` holds zoom/pan state:

```ts
const [scale, setScale] = useState(MIN_SCALE);
const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
```

When the user pinches to zoom on page 5 and then taps the "next page"
button, `currentPage` prop changes but `scale` and `pan` are **not reset**.
The new page appears zoomed-in at the same focal point — disorienting, and
the user may not realise they're on a new page.

The component's header comment explicitly states "page navigation is
button-only — no swipe — so finger gestures never compete with page
changes", but omits the corollary: gesture state must be reset on page
change.

**Impact**

- UX: disorienting zoom carry-over between pages.
- Users may think the next-page button is broken because the view looks
  identical (just a different zoomed region).

**Proposed Fix**

Add an effect that resets gesture state when `currentPage` changes:

```ts
useEffect(() => {
  setScale(MIN_SCALE);
  setPan({ x: 0, y: 0 });
  // Also reset imperative transform via rAF if used.
}, [currentPage]);
```

---

### #6 — Zoom Overlay Renders Null Page Images Without Fallback

**Severity:** Medium
**Location:** `src/components/books/FlipbookZoomView.tsx`

**Description**

The zoom overlay is mounted when `firstPageReady && layoutReady`, but
`pageImages` may still contain `null` entries for pages that haven't been
rasterised yet (progress < 100%). `FlipbookZoomView` receives the raw
`pageImages` array and the `ZoomFlipPage` component renders:

```tsx
{src ? (
  <img src={src} ... />
) : (
  <div className="... items-center justify-center bg-white">
    <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
  </div>
)}
```

The spinner fallback exists, but in the zoom overlay context (full-screen
dark background) a white box with a tiny grey spinner on unrendered pages
is jarring and looks like a broken page rather than a loading state. There
is also no trigger to request hi-res for pages that are still null when the
overlay opens.

**Impact**

- UX: visible "broken" pages in the zoom overlay when opened before
  background rasterisation completes.
- No mechanism to backfill null pages once the overlay is open.

**Proposed Fix**

1. In `FlipbookZoomView`, request hi-res for visible pages on mount even if
   `pageImages[i]` is null — the parent's `requestHiRes` can trigger the
   low-res render as a side effect.
2. Replace the white-box spinner fallback with a translucent dark overlay
   matching the overlay's background, so unrendered pages blend in.

---

## Summary Table

| # | Severity | Component | Bug |
|---|----------|-----------|-----|
| 1 | High | `CleanFlipbookReader` | Hi-res blob URL leak on book switch |
| 2 | High | `CleanFlipbookReader` | `currentPage` not reset on `initialPage` change |
| 3 | High | `CleanFlipbookReader` | Stale `renderPageRef` in windowed mobile render |
| 4 | Medium | `CleanFlipbookReader` | Division by zero / no recovery for 0-page PDFs |
| 5 | Medium | `MobilePageReader` | Zoom/pan state carries over across page changes |
| 6 | Medium | `FlipbookZoomView` | Null page images in zoom overlay, poor fallback |

## Next Steps

1. Review and prioritise fixes (recommend P0 for #1 and #2 — data loss /
   memory; P1 for #3 and #5 — UX breaking; P2 for #4 and #6).
2. After implementing, run `cgc index` to refresh the graph and re-verify
   callers/callees for unintended side effects.
3. Add regression tests:
   - #2: `BookReaderPage` navigation between two books asserts
     `currentPage` resets.
   - #3: Mobile windowed render effect re-runs on `pdfUrl` change.
   - #5: `MobilePageReader` resets `scale` on `currentPage` change.
