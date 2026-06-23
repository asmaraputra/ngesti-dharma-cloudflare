# Architecture — Pura Ngesti Dharma (Part 3: Book Reader & PWA)

## Book Reader Engine Switch

Located in `CleanFlipbookReader.tsx`:

```
containerSize.width < 768  →  MobilePageReader     (single-page, pinch-zoom, pan)
containerSize.width >= 768 →  FlipbookNormalView   (react-pageflip, two-page spread)
                              + FlipbookZoomView   (overlay, desktop only)
```

### Key Components

| File | Role |
|------|------|
| `CleanFlipbookReader.tsx` | Orchestrator: PDF load, render pipeline, engine switch, blob URL lifecycle |
| `FlipbookNormalView.tsx` | Desktop: `HTMLFlipBook` + toolbar + `PageImageRegistry` subscription pattern |
| `FlipbookZoomView.tsx` | Desktop overlay: own `HTMLFlipBook`, drag-pan, Ctrl+wheel zoom, fullscreen |
| `MobilePageReader.tsx` | Mobile: single `<img>`, pointer events, pinch-zoom + pan + double-tap |
| `mobile-gesture.ts` | Pure functions: `clampScale`, `clampPan`, `adjustPanForScale`, `nextDoubleTapScale` |

### PDF → Page Image Pipeline

```
PDF fetched from R2 (Range request supported)
    │
    ├── Cloned to Uint8Array (avoid ArrayBuffer detach in pdf.js worker)
    ├── pdfjs-dist renders pages to canvas
    ├── canvas.toBlob() → URL.createObjectURL() (not toDataURL — 30% less memory)
    ├── PageImageRegistry (Map<pageNumber, src>) — subscription pattern
    │       ├── FlipPage self-manages src via subscribe()
    │       └── pageImages state never flows into HTMLFlipBook children
    └── Sliding render window [currentPage-3 .. currentPage+8]
            eviction outside [currentPage-8 .. currentPage+16]
```

### Jitter-Prevention Patterns

1. **Subscription pattern**: `pageElements` deps = `[numPages, registry]` (stable after PDF load) → no HTMLFlipBook remount mid-flip.
2. **Flip-activity gate (`isFlippingRef`)**: listen `onChangeState` from page-flip, pause render loop while state ≠ `'read'`, cancel in-flight pdfjs render via `activeRenderTaskRef.current?.cancel()`.
3. **Post-flip flush**: queued subscriber notifications spread over `requestAnimationFrame` batches (4/frame).
4. **`renderOnlyPageLengthChange={true}`** as safety net.
5. **`maxShadowOpacity={0.18}`** (default 1.0 causes visible black blink at 0.5).
6. **Force-remount on resize**: `key={`${pageWidth}x${pageHeight}`}` on `<HTMLFlipBook>`.

### Mobile Gesture Model

- `clampPan` receives the **image's rendered bounding box** (`imgRef.getBoundingClientRect()`), NOT stage size — `<img>` uses `object-contain`.
- `nextDoubleTapScale` uses `SCALE_EPSILON` (1e-6) tolerance.
- Page navigation: **buttons only** (no swipe) — prevents gesture conflicts.

### Navigation API

| Context | Method |
|---------|--------|
| Desktop normal | `turnToPage(currentPage ± step)` (NOT `flipPrev/Next` — they fail in landscape single-page mode) |
| Mobile | `setCurrentPage` via `goPrev/goNext/goTo` callbacks |
| Keyboard | `←/→` flip, `+/-` zoom, `0` reset, `Esc` exit overlay |

---

## Offline Reading & PWA

### Architecture

```
┌─────────────────────────────────────────────┐
│ User clicks "Simpan Offline" in reader      │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│ useOfflineBook.save(slug)                   │
│   1. HEAD /api/v1/books/:slug/pdf           │
│      → Content-Length (size probe)          │
│      → Last-Modified (freshness check)      │
│   2. fetch PDF as ArrayBuffer               │
│   3. IndexedDB.put({slug, pdfBlob,          │
│      lastModified, size, savedAt})          │
│   4. BroadcastChannel('offline-books')      │
│      .postMessage({type:'saved', slug})     │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│ On next visit to book:                      │
│   useOfflineBookFreshness checks            │
│   server Last-Modified vs cached            │
│   → if newer, show amber banner             │
└─────────────────────────────────────────────┘
```

### IndexedDB Schema (`offline-books` DB)

| Store | Key | Fields |
|-------|-----|--------|
| `books` | `slug` | `slug, title, coverBlob, pdfBlob, lastModified, size, savedAt, lastReadAt, pageCount` |

### Service Worker (`src/sw.ts`)

- **Precache**: app shell, critical assets
- **Runtime cache**:
  - Covers, fonts: StaleWhileRevalidate, 30 days
  - Article thumbnails: CacheFirst, 30 days
  - API metadata: NetworkFirst, 5 min
- **Privacy guard**: bypass `/admin`, `/api/admin`, `/auth`, `?include_private`
- **PWA dev mode disabled**: `devOptions.enabled: false` — SW only in production/preview

### Multi-Tab Sync

`BroadcastChannel('offline-books')` — events: `saved`, `removed`, `read`. Multiple tabs stay consistent without polling.

---

## State Management Rules

| State type | Tool | Example |
|------------|------|---------|
| Server data | TanStack Query | Articles, books, gallery, analytics |
| Auth session | Zustand | Admin user, login state |
| UI toggles | Zustand | Mobile menu, theme, modal open |
| Form state | React Hook Form | Article editor, book upload |
| Reading progress | localStorage | `book-progress.ts` (slug → last page) |
| Offline books | IndexedDB | `offline-books.ts` |

**Never duplicate server state in Zustand.**

---

## Security Layers

| Layer | Implementation |
|-------|----------------|
| CSRF | `requireAuthCompat`: Origin/Referer check on mutations |
| Session | Signed cookie with `SESSION_SECRET`, HttpOnly, SameSite=Strict |
| Rate limit | `checkRateLimit` keyed on `CF-Connecting-IP` only |
| File upload | `verifyImageMagicBytes` — 16-byte header check, rejects HEIC/HEIF |
| SQL | All D1 queries use `prepare(...).bind(...)` — no interpolation |
| CORS | `cors()` callback returns `undefined` (not `null`) when denying |
| CSP | Per-route via `applyHtmlSecurityHeaders`, inline scripts hashed in `index.html` |
| HTML | `sanitizeHtml()` worker-side (tripwire) + DOMPurify on frontend (real defense) |
| URL validation | `isValidUrl(url, host)` — exact hostname match, no `String.includes` |
| Cookie Secure | Checked via `new URL(c.req.url).hostname === 'localhost'` (exact) |

---

## Deployment Flow

```
Code-only (recommended):
  bun run deploy:code       (Windows)
  bun run deploy:code:sh    (Mac/Linux)
    → bun run build (Vite + Worker)
    → wrangler versions upload
    → wrangler versions deploy
    → CI=true (no confirm() prompts)

With data sync (use when articles/gallery changed locally):
  bun run deploy:full:win   / bun run deploy:full
    → code deploy
    → D1 export → production (appends, errors on duplicate IDs)
    → R2 upload (covers, PDFs)
```

Scripts force npm-global `wrangler.cmd` on Windows to avoid Bun shim PATH issues.
