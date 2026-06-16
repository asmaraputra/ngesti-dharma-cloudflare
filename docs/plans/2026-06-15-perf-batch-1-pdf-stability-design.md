# Performance Batch 1 — PDF Buffer Stability (Design)

**Tanggal**: 2026-06-15
**Branch**: `fix/perf-batch-1-pdf-stability`
**Findings covered**: PERF-C1 (Critical), PERF-H5 (catatan — sudah optimal)

---

## 1. Konteks

Audit statis performa (2026-06-14) menemukan 25 issue (1 Critical + 5 High + 11 Medium + 8 Low).
PERF-C1 adalah satu-satunya **Critical** — bug laten yang melanggar aturan eksplisit di
`AGENTS.md` ("pdf.js worker transfers buffer via postMessage — always clone as Uint8Array
before passing to pdf.js").

Bug ini belum manifest di production karena:
1. Effect hanya re-run saat `pdfData`/`pdfUrl` berubah (jarang)
2. StrictMode double-mount hanya aktif di dev (PWA dev disabled)

Tapi akan crash saat:
- React StrictMode double-mount di dev (effect jalan 2× dengan buffer yang sama)
- Future refactor yang re-trigger effect tanpa mengubah `pdfData` reference
- Browser memory pressure yang menyebabkan GC + re-render

PERF-H5 (pdfjs chunking) tervalidasi **sudah optimal** — semua import pdfjs-dist adalah
dynamic `await import()`. Tidak perlu fix, hanya catatan.

## 2. Tujuan & Non-Goals

**Tujuan**

- Fix PERF-C1: clone buffer sebelum diserahkan ke pdf.js `getDocument()`
- Extract pure helper function untuk testability (mengikuti pola `mobile-gesture.ts`)
- Unit test yang membuktikan fix bekerja (simulate buffer detach via `structuredClone`)
- Dokumentasi PERF-H5 sebagai "sudah optimal" di catatan

**Non-Goals**

- Refactor seluruh PDF loading pipeline (out of scope)
- Menambah library baru
- Mengubah `BookReaderPage` state management
- Performance budget tuning (Batch 4)
- Third-party lazy-load (Batch 2)

## 3. Daftar Fix

### 3.1 CRITICAL

| ID | Issue | Fix | Lokasi |
|----|-------|-----|--------|
| **PERF-C1** | `pdfData` Uint8Array diteruskan ke pdf.js tanpa clone. pdf.js transfers buffer ke worker via `postMessage` → buffer ter-detach (`byteLength=0`). Cabang `ArrayBuffer` juga bukan clone (`new Uint8Array(ab)` hanya membuat view di atas buffer yang sama). | Extract helper `cloneForPdfJs(input)` yang: (1) `Uint8Array` → `.slice()` (deep copy), (2) `ArrayBuffer` → `new Uint8Array(input.slice(0))` (clone buffer lalu wrap), (3) `undefined` → `undefined`. Panggil helper di `CleanFlipbookReader.tsx:376`. | `src/components/books/pdf-buffer.ts` (NEW), `src/components/books/__tests__/pdf-buffer.test.ts` (NEW), `src/components/books/CleanFlipbookReader.tsx` (EDIT) |

### 3.2 Catatan (no fix needed)

| ID | Issue | Status |
|----|-------|--------|
| **PERF-H5** | pdfjs-dist chunk size (900KB+) — apakah hanya di-load saat reader? | ✅ Sudah optimal. Semua import `pdfjs-dist` adalah dynamic `await import()` di `CleanFlipbookReader.tsx` dan `pdf-page-image-converter.ts`. Tidak ada static import. Chunk `vendor-pdf` hanya dimuat saat `BookReaderPage` (lazy-loaded). |

## 4. Architecture

```
src/components/books/
├─ pdf-buffer.ts                    ← NEW: pure helper cloneForPdfJs()
├─ __tests__/pdf-buffer.test.ts     ← NEW: unit tests (6 cases)
└─ CleanFlipbookReader.tsx          ← EDIT: import + use helper at line 376
```

### Helper signature

```ts
/**
 * Clone PDF binary data before passing to pdf.js getDocument().
 *
 * pdf.js transfers TypedArray buffers to its worker via postMessage,
 * which detaches the underlying ArrayBuffer (byteLength → 0).
 * Passing the same reference twice (StrictMode, effect re-run, or
 * React state re-use) causes "Cannot use detached ArrayBuffer".
 *
 * This helper always returns a fresh Uint8Array backed by a NEW
 * ArrayBuffer, safe for pdf.js to consume and detach.
 */
export function cloneForPdfJs(
  input: Uint8Array | ArrayBuffer | undefined
): Uint8Array | undefined;
```

### Integration point (CleanFlipbookReader.tsx:376)

Before:
```ts
const sourceData: Uint8Array | undefined =
    pdfData instanceof Uint8Array
        ? pdfData
        : pdfData
            ? new Uint8Array(pdfData)
            : undefined;
```

After:
```ts
import { cloneForPdfJs } from './pdf-buffer';
// ...
const sourceData = cloneForPdfJs(pdfData);
```

## 5. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| `.slice()` allocates memory — PDF bisa 50MB+ | Satu kali per PDF load (effect runs once per `pdfData` change). Memory freed setelah pdf.js transfer ke worker. Net memory sama — sebelumnya pdf.js juga allocate internal copy saat buffer tidak full-utilizes. |
| Helper dipanggil dengan `Uint8Array` yang punya `byteOffset > 0` (sub-view) | `.slice()` pada sub-view menghasilkan full-buffer Uint8Array (spec behavior). Test case ditambahkan. |
| Perubahan break anti-jitter patterns di reader | Tidak menyentuh `PageImageRegistry`, `isFlippingRef`, atau `pageElements`. Hanya mengubah bagaimana buffer disiapkan sebelum `getDocument()` — sebelum render pipeline dimulai. |
| `structuredClone` tidak tersedia di test env | Bun/Node ≥17 support `structuredClone`. Project pakai Bun (latest) + happy-dom. Verified working. |

## 6. Strategi Verifikasi

| Tahap | Command | Expected |
|-------|---------|----------|
| Unit test | `bun run test -- --run src/components/books/__tests__/pdf-buffer.test.ts` | 6 tests pass |
| Lint | `bun lint` | Exit 0 |
| Build | `bun build` | Success (frontend + worker) |
| Full test suite | `bun run test -- --run` | All tests pass |
| Bundle check | `bun run perf:check` | No regression (helper is ~10 lines, negligible) |

## 7. Out of Scope (roadmap batch berikutnya)

| Batch | Sub-tema | Findings |
|-------|----------|----------|
| Batch 2 | Third-Party Lazy-Load | PERF-H1 (Disqus eager), H3 (reCAPTCHA eager), H4 (disqusConfig useMemo) |
| Batch 3 | React Query & Routing | PERF-H2 (route prefetch), M1 (gcTime), M2 (staleTime/refetchOnWindowFocus), M3 (gallery random cache) |
| Batch 4 | CSS Jank & Build Hygiene | PERF-M7 (scroll-behavior), M8 (background-attachment), M9 (inline critical CSS), M10 (watchDeps guard), M11 (font fallback), L4 (drop_console note), L5 (logger env), L6 (build target), L8 (dead sourcemap config) |
| Batch 5 | Backend & Deps Cleanup | PERF-M4 (article SELECT *), M5 (cover N+1), M6 (count OVER), L1 (@fontsource dead), L2 (react-grab DEV-only), L3 (deps → devDeps), L7 (recharts note) |

## 8. Commit Strategy

Satu commit atomic:

```
fix(perf): clone PDF buffer before passing to pdf.js getDocument

pdf.js transfers TypedArray buffers to its worker via postMessage,
detaching the underlying ArrayBuffer. Without cloning, re-running
the effect (StrictMode, dependency change) with the same pdfData
reference causes "Cannot use detached ArrayBuffer".

Extract cloneForPdfJs() helper with unit tests following the
mobile-gesture.ts pattern. Both Uint8Array and ArrayBuffer inputs
are now defensively cloned.

Fixes: PERF-C1
```

## 9. Referensi

- `AGENTS.md` → Known Gotchas → Offline & PWA → "PDF ArrayBuffer detach"
- mozilla/pdf.js PR #15920 — transfer TypedArray by default (no opt-out)
- mozilla/pdf.js Issue #19509 — "getDocument clears passed data" (expected behavior)
- mozilla/pdf.js PR #11123 — removed `postMessageTransfers` parameter
- `src/components/books/mobile-gesture.ts` — pattern reference (pure helper + unit test)
- `src/components/books/__tests__/mobile-gesture.test.ts` — test pattern reference
