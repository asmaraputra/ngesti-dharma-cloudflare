# Audit Optimasi Mobile Performance — Pura Ngesti Dharma

> **Status:** Audit ONLY — tidak ada kode yang diubah. Implementasi dikerjakan di sesi terpisah.

---

## Stack Relevan

- React 18 + Tailwind v3.4 + shadcn/ui + pdfjs-dist
- Engine mobile: `MobilePageReader` (< 768px) — single-page, pinch-zoom, pan
- Engine desktop: `FlipbookNormalView` (≥ 768px) — react-pageflip, two-page spread
- Build: Vite + Terser + manualChunks + vite-plugin-pwa (injectManifest)
- Deploy: Cloudflare Workers (Hono) + R2 + D1

---

## Kategori 1: Gesture Performance (`MobilePageReader.tsx`)

### Temuan

| ID | Masalah | Lokasi | Dampak | Prioritas |
|----|---------|--------|--------|-----------|
| G1 | `setScale()` + `setPan()` dipanggil setiap `pointermove` event → React re-render seluruh komponen (toolbar, scrubber, semua tombol) saat jari masih bergerak | `MobilePageReader.tsx:199-200, 215-221` | **Jank utama** pada pinch-zoom/pan di mobile. 60–120fps event rate × re-render cost = frame drop | **P0** |
| G2 | `getBoundingClientRect()` dipanggil per `pointermove` di `stageViewport()`, `stageContent()`, `stageRelative()` — memicu forced layout/reflow | `MobilePageReader.tsx:108, 115, 122, 213-214` | Layout thrashing saat gesture aktif, ~1–3ms per call × 2–3 calls per event | **P0** |
| G3 | `useCallback` dependencies `[pan, scale, ...]` → handler re-created setiap state change selama gesture, mengalahkan memoization | `MobilePageReader.tsx:162, 232, 250, 301, 311` | Cascade re-render + GC pressure dari closure allocation | **P1** |
| G4 | Toolbar button `className="h-8 w-8"` (32×32px) override CSS global `min-height: 44px` hanya height, width tetap 32px | `MobilePageReader.tsx:456, 504, 518, 531, 544` | Touch target 32×44px < 44×44px WCAG 2.5.8 recommended | **P1** |
| G5 | Tidak ada adjacent-page prefetch di MobilePageReader — `src = pageImages[currentPage]` langsung, pindah halaman selalu tunggu `renderPage()` selesai | `MobilePageReader.tsx:408` | Perceived latency saat navigasi halaman (spinner muncul) | **P2** |

### Rekomendasi

**G1 — Imperatif transform (ganti React state per-move)**

Simpan `scale`/`pan` di ref, write langsung ke DOM via `requestAnimationFrame`. Hanya `setState` saat gesture selesai (untuk UI toolbar sync).

```tsx
// Pseudo-code: replace setScale/setPan in handlePointerMove
const transformRef = useRef({ scale: MIN_SCALE, pan: { x: 0, y: 0 } });
const rafRef = useRef<number>(0);

// Inside handlePointerMove:
transformRef.current.scale = newScale;
transformRef.current.pan = clamped;
if (!rafRef.current) {
  rafRef.current = requestAnimationFrame(() => {
    const el = stageRef.current;
    if (el) {
      el.style.transform = `translate(${transformRef.current.pan.x}px, ${transformRef.current.pan.y}px) scale(${transformRef.current.scale})`;
    }
    rafRef.current = 0;
  });
}

// On pointerUp / gesture end:
setScale(transformRef.current.scale);
setPan(transformRef.current.pan);
```

**G2 — Cache rects di gesture start**

Simpan viewport/content rect di `pinchAnchorRef` saat pointerDown, gunakan cached value selama gesture. Invalidate hanya pada `resize` event.

```tsx
// Di handlePointerDown saat gesture dimulai:
const cachedViewport = stageViewport();
const cachedContent = stageContent();
pinchAnchorRef.current = { ...existing, viewport: cachedViewport, content: cachedContent };

// Di handlePointerMove: gunakan anchor.viewport & anchor.content
// Jangan panggil stageViewport()/stageContent() lagi
```

**G3 — Stabilkan handler deps**

Gunakan ref untuk `scale`/`pan` yang dibaca di handler, bukan dependency closure.

```tsx
const scaleRef = useRef(MIN_SCALE);
const panRef = useRef<Point>({ x: 0, y: 0 });
// Sync ref di setiap setScale/setPan (atau gunakan setter wrapper)
// useCallback deps: [] (stabil)
```

**G4 — Touch target 44×44px**

Gunakan padding invisible atau `min-w-11` pada tombol toolbar. Alternatif: bungkus stage dengan `touch-action` region yang lebih besar.

```tsx
// Option A: padding invisible
<Button className="h-11 w-11 shrink-0 ..."> {/* dari h-8 w-8 → h-11 w-11 */}
  <ChevronLeft className="h-5 w-5" />
</Button>

// Option B: preserve visual size, expand hit area
<Button className="h-8 w-8 -m-1.5 p-1.5 ...">
  <ChevronLeft className="h-5 w-5" />
</Button>
```

**G5 — Prefetch halaman tetangga**

Saat `currentPage` berubah, trigger render halaman ±1 jika belum rasterized. Gunakan `requestIdleCallback` agar tidak mengganggu current page paint.

---

## Kategori 2: PDF Render Pipeline Mobile (`CleanFlipbookReader.tsx`)

### Temuan

| ID | Masalah | Lokasi | Dampak | Prioritas |
|----|---------|--------|--------|-----------|
| P1 | Semua halaman PDF di-render eager ke JPEG bahkan di mobile (loop 1→total). Mobile CPU lambat, memori terbatas | `CleanFlipbookReader.tsx:487-528` | 100-halaman buku = ~100 canvas render + 100 toBlob("image/jpeg") = menit pertama CPU spike + ~50–150MB blob URLs | **P0** |
| P2 | Render scale sama desktop/mobile: `PORTRAIT_TARGET_PX=1500`, `LANDSCAPE_TARGET_PX=2600`. Mobile screen max ~430px wide, scale berlebihan | `CleanFlipbookReader.tsx:40-41, 427-434` | Canvas 1500px → JPEG ~200–400KB per halaman, padahal mobile hanya butuh ~800px | **P1** |
| P3 | `INITIAL_EAGER_PAGES = 4` sama desktop/mobile — mobile mungkin hanya butuh 1–2 halaman awal | `CleanFlipbookReader.tsx:56, 486` | Delay sebelum halaman pertama terlihat (LCP) | **P2** |
| P4 | Tidak ada blob URL eviction — semua URL disimpan sampai unmount. Mobile memory pressure bisa trigger tab crash | `CleanFlipbookReader.tsx:472, 545-550` | Untuk buku 200+ halaman: ~200 blob URLs aktif bersamaan | **P2** |
| P5 | `canvas.toBlob("image/jpeg", 0.88)` — quality fixed, tidak adaptif berdasarkan ukuran halaman atau koneksi | `CleanFlipbookReader.tsx:467` | Over-quality untuk mobile: 0.88 vs 0.72 bisa hemat ~30% ukuran tanpa visible difference di layar kecil | **P3** |

### Rekomendasi

**P1 — Windowed render (mobile: current ± N)**

Ganti eager full-book loop dengan windowed approach:

```tsx
// Konstanta baru
const MOBILE_RENDER_WINDOW = 4;  // render current ± 2
const DESKTOP_RENDER_WINDOW = 8; // render current ± 4

// Di mobile path:
const windowSize = isMobileViewport ? MOBILE_RENDER_WINDOW : total;
const startPage = Math.max(1, currentPage - Math.floor(windowSize / 2));
const endPage = Math.min(total, startPage + windowSize - 1);

// Render loop: hanya halaman di window
// Saat currentPage berubah, extend window + evict yang jauh
```

**P2 — Adaptive render scale untuk mobile**

```tsx
const MOBILE_PORTRAIT_TARGET = 800;   // cukup untuk retina 430px
const MOBILE_LANDSCAPE_TARGET = 1200;

const targetPx = isMobileViewport
  ? (isLandscapePage ? MOBILE_LANDSCAPE_TARGET : MOBILE_PORTRAIT_TARGET)
  : (isLandscapePage ? LANDSCAPE_TARGET_PX : PORTRAIT_TARGET_PX);
```

**P4 — LRU blob URL eviction**

```tsx
// Evict blob URLs yang > N halaman dari posisi baca
const EVICTION_DISTANCE = 10;
for (const [pageNum, url] of blobUrlsRef.current.entries()) {
  if (Math.abs(pageNum - currentPage) > EVICTION_DISTANCE) {
    URL.revokeObjectURL(url);
    blobUrlsRef.current.delete(pageNum);
    // Re-render on demand jika user kembali ke halaman ini
  }
}
```

---

## Kategori 3: Touch Target & Accessibility Mobile

### Temuan

| ID | Masalah | Lokasi | Dampak | Prioritas |
|----|---------|--------|--------|-----------|
| T1 | CSS global `min-height: 44px` (`@media pointer: coarse`) sudah ada tapi tidak enforce `min-width`. Tombol icon toolbar reader pakai `w-8` (32px) | `index.css:142-150`, `MobilePageReader.tsx:456` | Width 32px < 44px recommended. Height 44px sudah tercover | **P1** |
| T2 | `prefers-reduced-motion: reduce` sudah di-handle global (`index.css:154-163`) — disable semua animation + transition. ✅ **Tidak perlu fix** | `index.css:154-163` | ✅ Sudah OK | **OK** |
| T3 | `viewport-fit=cover` sudah set — safe area untuk notch/home indicator. ✅ | `index.html:17` | ✅ Sudah OK | **OK** |
| T4 | `touch-action: "none"` di stage reader — benar untuk mencegah browser scroll hijack selama gesture | `MobilePageReader.tsx:416` | ✅ Sudah OK | **OK** |
| T5 | Scrubber (`role="slider"`) target area `h-6` (24px) — terlalu kecil untuk finger drag | `MobilePageReader.tsx:474` | Susah di-tap/drag di mobile, user sering miss | **P1** |
| T6 | `preconnect` sudah ada untuk Google Fonts + domain utama. ✅ Tapi tidak ada preconnect untuk R2 image CDN (`img.ngesti-dharma.com`) | `index.html:31-33` | R2 image request menunggu DNS + TLS handshake | **P2** |

### Rekomendasi

**T1 — Expand toolbar button hit area**

Sudah dijelaskan di G4. Prioritas: naikkan ke `min-w-11 w-11` atau gunakan negative margin + padding.

**T5 — Expand scrubber hit area**

```tsx
// Tambah padding invisible di scrubber container
className="group relative flex h-10 min-w-0 flex-1 cursor-pointer items-center touch-none ..."
// Inner track tetap h-[3px] visual, tapi container h-10 (40px)
```

**T6 — Preconnect R2 CDN**

```html
<!-- Tambah di index.html -->
<link rel="preconnect" href="https://img.ngesti-dharma.com" crossorigin />
```

---

## Kategori 4: Bundle & Image Payload

### Temuan

| ID | Masalah | Lokasi | Dampak | Prioritas |
|----|---------|--------|--------|-----------|
| B1 | `manualChunks` sudah benar: pdf.js dibiarkan natural split (bukan vendor-pdf). Route-level `React.lazy` + `Suspense` sudah ada. ✅ | `vite.config.ts:189-228`, `main.tsx:21-29` | ✅ Sudah OK — pdf.js tidak bocor ke halaman non-reader | **OK** |
| B2 | `OptimizedImage` sudah support `srcSet`/`sizes` + Cloudflare Image Transformations (`format: "auto"` = WebP/AVIF otomatis). ✅ | `OptimizedImage.tsx:129-138, 257-258` | ✅ Sudah OK | **OK** |
| B3 | MobilePageReader `<img>` tidak pakai `OptimizedImage` — langsung `src` blob URL tanpa srcset/sizes/priority hints | `MobilePageReader.tsx:432-439` | Tidak ada format negotiation (tapi blob URL = local, jadi ini expected). Missing: `fetchpriority` untuk first page | **P3** |
| B4 | CSS sudah non-blocking via `media="print" onload` swap plugin. ✅ | `vite.config.ts:157-171` | ✅ Sudah OK — tidak ada render-blocking CSS | **OK** |
| B5 | `build.target: "es2020"` — broad support tapi bisa include polyfill untuk fitur yang sudah stabil di mobile browsers modern | `vite.config.ts:174` | Minor: beberapa polyfill mungkin unnecessary | **P3** |
| B6 | Terser minification + tree-shaking aktif + `chunkSizeWarningLimit: 420`. ✅ | `vite.config.ts:175-185` | ✅ Sudah OK | **OK** |
| B7 | `precacheAndRoute` PWA glob hanya `{js,mjs,css,html,svg,woff2,ico}` — PDF standard_fonts dan cmaps tidak di-precach (benar, terlalu besar). ✅ | `vite.config.ts:133` | ✅ Sudah OK | **OK** |
| B8 | SW runtime caching: books metadata (StaleWhileRevalidate), book covers (CacheFirst), R2 images (CacheFirst). ✅ Tidak ada caching untuk page-image blob URLs (expected — blob URLs ephemeral) | `sw.ts:52-145` | ✅ Sudah OK | **OK** |

### Rekomendasi

**B3 — Priority hint untuk first page image**

```tsx
// Di MobilePageReader, saat currentPage === 0:
<img
  ...
  {...(currentPage === 0 ? { fetchpriority: "high" } : {})}
/>
```

**B5 — Evaluasi build target**

Pertimbangkan `es2022` untuk mengurangi polyfill output. Cek browser support matrix:

```ts
// Jika target audience > 95% modern mobile:
build: { target: "es2022" }
```

---

## Roadmap Prioritas Implementasi

### P0 — Must Fix (Biggest Impact)

| # | Item | File | Effort | Expected Impact |
|---|------|------|--------|-----------------|
| 1 | Imperatif transform di gesture handler (G1) | `MobilePageReader.tsx` | Medium | Eliminasi jank pinch/pan, 60fps gesture |
| 2 | Cache getBoundingClientRect di gesture start (G2) | `MobilePageReader.tsx` | Small | Hapus layout thrashing ~2-3ms/event |
| 3 | Windowed PDF render untuk mobile (P1) | `CleanFlipbookReader.tsx` | Large | Kurangi initial load dari menit ke detik di mobile |

### P1 — Should Fix

| # | Item | File | Effort | Expected Impact |
|---|------|------|--------|-----------------|
| 4 | Stabilkan useCallback deps via ref (G3) | `MobilePageReader.tsx` | Medium | Kurangi GC pressure + unnecessary re-render |
| 5 | Touch target 44×44 toolbar buttons (G4/T1) | `MobilePageReader.tsx` | Small | WCAG 2.5.8 compliance |
| 6 | Expand scrubber hit area (T5) | `MobilePageReader.tsx` | Small | Usability improvement |
| 7 | Adaptive render scale mobile (P2) | `CleanFlipbookReader.tsx` | Small | ~50% lebih kecil JPEG per halaman |

### P2 — Nice to Have

| # | Item | File | Effort | Expected Impact |
|---|------|------|--------|-----------------|
| 8 | Adjacent page prefetch (G5) | `MobilePageReader.tsx` | Small | Kurangi spinner saat navigasi |
| 9 | Blob URL LRU eviction (P4) | `CleanFlipbookReader.tsx` | Medium | Cegah tab crash buku 200+ halaman |
| 10 | Preconnect R2 CDN (T6) | `index.html` | Trivial | ~100-200ms faster first image load |
| 11 | Reduce INITIAL_EAGER_PAGES mobile (P3) | `CleanFlipbookReader.tsx` | Trivial | Faster first paint |

### P3 — Low Priority

| # | Item | File | Effort | Expected Impact |
|---|------|------|--------|-----------------|
| 12 | fetchpriority first page image (B3) | `MobilePageReader.tsx` | Trivial | Minor LCP improvement |
| 13 | Adaptive JPEG quality (P5) | `CleanFlipbookReader.tsx` | Small | ~30% size reduction per page |
| 14 | Evaluasi build target es2022 (B5) | `vite.config.ts` | Trivial | Minor bundle size reduction |

---

## Catatan untuk Sesi Implementasi

### Preseden Arsitektur

`CleanFlipbookReader` sudah punya pola **subscription pattern** (`PageImageRegistry`) untuk mencegah mid-flip jitter di desktop. Pendekatan imperatif transform di G1/G2 konsisten dengan filosofi ini: **hindari React state churn di hot path, write langsung ke DOM**.

### Testing Strategy

1. **Gesture math** (`mobile-gesture.ts`) sudah punya unit tests — pastikan tidak regresi
2. **Manual testing wajib** — dev server dilarang per AGENTS.md, QA via DevTools device emulation
3. **Verifikasi objective**: `bun lint` + `bun build` exit 0
4. **Chrome DevTools Performance tab** — record pinch gesture, cek frame rate target 60fps

### Constraints

- Tailwind v3 only (bukan v4)
- `react-pageflip` tidak boleh di-split ke vendor chunk sendiri (TDZ error)
- PWA dev mode disabled — SW hanya aktif di production build
- Force-remount pattern: `key={`${pageWidth}x${pageHeight}`}` pada `<HTMLFlipBook>` + `startPage` (bukan `initialPage`)

### File yang Akan Berubah

| File | Kategori | Items |
|------|----------|-------|
| `src/components/books/MobilePageReader.tsx` | Gesture + A11y | G1, G2, G3, G4, G5, T1, T5 |
| `src/components/books/CleanFlipbookReader.tsx` | PDF Pipeline | P1, P2, P3, P4, P5 |
| `index.html` | Bundle | T6 |
| `vite.config.ts` | Bundle | B5 |
