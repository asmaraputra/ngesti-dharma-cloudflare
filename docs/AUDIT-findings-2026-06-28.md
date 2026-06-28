# Audit Temuan + Plan — Worker, Admin, Homepage, Lib/Hooks

> **Status:** Dokumentasi temuan — belum ada perubahan kode. Untuk dieksekusi di sesi baru.
> **Tanggal:** 2026-06-28
> **Metode:** 4 explore subagent paralel (read-only), satu per scope.
> **Mode:** ponytail — fix terkecil yang benar, deletion over addition, tandai ceiling.

Scope reader & blog/artikel sudah diaudit + di-merge sebelumnya (`fix/book-reader-audit`,
`fix/blog-article-audit`). Dokumen ini mencakup sisanya: Worker backend, Admin UI,
Homepage, Lib & hooks.

Urutan eksekusi yang disarankan: **Keamanan dulu (S-block) → bug korektnes → perf → dead code.**
Tiap blok = satu branch + commit atomik. Verifikasi tiap langkah: `bun lint` (exit 0),
`bun build`, `bun run test -- --run`.

---

## 🔴 PRIORITAS 1 — Keamanan (kerjakan lebih dulu)

### S1 — XSS via JSON-LD breakout (High)
**File:** `src/components/JsonLd.tsx:23` + sumber `src/lib/structured-data.ts:72,100`
`JSON.stringify(block)` di-inject ke `<script type="application/ld+json">` lewat
`innerHTML`. `JSON.stringify` tidak meng-escape `<` atau `/`. Field user-controlled
(title/excerpt/author/description dari `articleSchema`/`bookSchema`) yang memuat
`</script>` bisa keluar dari tag → stored XSS.
**Fix (1 baris):** escape setelah stringify di `JsonLd.tsx`:
```ts
JSON.stringify(block).replace(/</g, "\\u003c")
```
**Check:** unit kecil — assert hasil tak mengandung `</script>` untuk input title `"</script><img>"`.

### S2 — Visitor tracking non-atomik (High, korektnes + 500)
**File:** `worker/routes/analytics.ts:309-372`
Check-then-insert `visitor_hashes` lalu read-then-write `visitor_stats`. Dua request
hash sama bersamaan → keduanya lolos cek `existing` → `INSERT` kedua kena konflik
PRIMARY KEY → throw → 500. Hitungan juga racy (increment hilang).
**Fix:** `INSERT OR IGNORE INTO visitor_hashes ...`, deteksi dup via
`result.meta.changes === 0` (skip increment); increment atomik:
```sql
UPDATE visitor_stats
SET total_visitors = total_visitors + 1,
    today_visitors = CASE WHEN last_reset_date = ?1 THEN today_visitors + 1 ELSE 1 END,
    last_reset_date = ?1
WHERE id='global'
```

### S3 — Rate-limit check-then-act race (Med, security)
**File:** `worker/core-utils.ts:211-240`
`SELECT count` lalu `UPDATE count+1`. Antara baca dan keputusan `count >= max`,
request bersamaan baca count sama → semua lolos. Melemahkan limit brute-force login
(5/15min) saat burst.
**Fix:** upsert atomik kembalikan count baru:
```sql
INSERT INTO rate_limits(key,count,reset_at) VALUES(?,1,?)
ON CONFLICT(key) DO UPDATE SET count = count+1
RETURNING count, reset_at
```
lalu bandingkan count yang dikembalikan. Satu round-trip, atomik.

### S4 — errorReporter bocorkan query string (Med, PII)
**File:** `src/lib/error-reporter/global-handlers.ts:20`, `console-interceptors.ts:80`, web-vitals
Tiap payload kirim `window.location.href` penuh — termasuk query (`?include_private`,
token/reset params) → bocor ke `/api/client-errors`. SW privacy guard bypass
`?include_private` tapi reporter tidak.
**Fix:** strip query+hash sebelum kirim:
```ts
const u = new URL(location.href); u.search = ""; u.hash = ""; // pakai u.toString()
```

### S5 — Auth token tak bisa di-revoke (Med, dokumentasikan atau perbaiki)
**File:** `worker/middleware/auth.ts:63-102,131`
`sid` random tapi tak pernah dipersist/dicek. `verifySession` hanya cek HMAC + `exp`.
Logout cuma hapus cookie di klien; token yang dicuri tetap valid 24h.
**Keputusan diperlukan:** simpan `sid` di D1 saat login + cek di `verifySession` +
hapus saat logout, ATAU dokumentasikan sebagai tradeoff yang diterima dengan
`ponytail:` comment. Default lazy: dokumentasikan (single-admin, blast radius kecil).

### S6 — `payload.exp` tanpa guard tipe (Low)
**File:** `worker/middleware/auth.ts:71-97`
`JSON.parse(atob(...))` percaya bentuk; bila `exp` hilang → `undefined < now` false →
dianggap valid. Gate signature bikin pemalsuan sulit, tapi token self-signed malformed
bisa lewati expiry.
**Fix:** `if (typeof payload.exp !== 'number') return invalid;` sebelum banding.

---

## 🟠 PRIORITAS 2 — Bug korektnes

### C1 — GalleryEditorForm reset saat parent re-render (High, data loss)
**File:** `src/pages/admin/AdminGalleryPage.tsx:156` + `GalleryEditorForm.tsx:34-40`
`initialData={editingImage ?? {}}` kirim literal `{}` baru tiap render di add-mode.
`useEffect([initialData, form])` panggil `form.reset()` tiap parent re-render
(mis. saat `submitMutation.isPending` flip) → menghapus input user.
**Fix:** `initialData={editingImage ?? undefined}` (pertahankan cabang undefined),
atau bungkus fallback di `useMemo`.

### C2 — useBlocker false-positive setelah simpan (High, UX)
**File:** `src/pages/admin/ArticleEditorPage.tsx:183-186,292`
`useBlocker` cek `form.formState.isDirty`, tapi `onSubmit`/`saveDraft` `navigate()`
tanpa reset dirty. Setelah publish sukses form masih dirty → dialog "Tinggalkan
halaman?" muncul saat navigate programatik.
**Fix:** `form.reset(values)` saat sukses sebelum `navigate`, atau ref `justSaved`
yang dicek blocker.

### C3 — RichTextEditor regex hapus huruf "o" sembarang (High, korupsi konten)
**File:** `src/components/admin/RichTextEditor.tsx:79`
`.replace(/o\s+/g, '')` dimaksud strip bullet Word tapi unanchored — hapus tiap
`o` diikuti spasi di mana saja ("Solo ", "do it", "kado "). Korupsi konten sah.
**Fix:** anchor ke awal baris `/^\s*o\s+/gm`, atau buang aturan ini.

### C4 — page/limit NaN → SQL rusak (Med)
**File:** `worker/routes/articles.ts:33-43`
`?page=abc` → `NaN`; `offset=(NaN-1)*NaN=NaN`; bind NaN ke LIMIT/OFFSET → error D1
atau kosong. `page` negatif → OFFSET negatif → error. `gallery.ts` sudah guard, articles tidak.
**Fix:** tiru gallery — `Math.max(parseInt(...)||DEFAULT,1)` untuk page, clamp limit.

### C5 — copyPublicLink unhandled rejection (Med)
**File:** `src/pages/admin/AdminBooksPage.tsx:275-278` (dipanggil `:354`)
`await navigator.clipboard.writeText` tanpa catch; di insecure context / izin ditolak →
unhandled rejection + tak ada feedback.
**Fix:** try/catch + toast fallback.

### C6 — broadcast() close() terlalu cepat (Med)
**File:** `src/lib/offline-books.ts:61-66`
`broadcast()` buka `BroadcastChannel` baru, `postMessage`, lalu `close()` sinkron.
`close()` langsung setelah `postMessage` bisa drop pesan di sebagian engine.
**Fix:** `setTimeout(() => ch.close(), 0)`, atau pakai satu channel module-level yang tetap terbuka.

### C7 — OptimizedImage imperative src retry desync (Med, latent)
**File:** `src/components/OptimizedImage.tsx:186-196`
Retry mutasi `imgRef.current.src` imperatif (`img.src=""` lalu setTimeout reset)
sementara React kendalikan `src` via `key`. Tulis DOM langsung bisa desync dari nilai
controlled saat re-render konkuren. Edge case (hanya saat error retry).
**Fix:** reload via state (bump `reloadKey`) alih-alih mutasi DOM.

### C8 — BookFileUploader commit pdfKey sebelum konversi sukses (Med)
**File:** `src/components/admin/BookFileUploader.tsx:86-91`
`onChange(uploaded.key)` set `pdfKey` sebelum `onUploadSuccess` (konversi). Bila
konversi throw, catch hanya toast — `pdfKey` sudah ter-commit padahal `pageImageReady`
false. Bisa double-report error.
**Fix:** urutkan `onChange` setelah sukses, atau clear key saat gagal. (Acceptable
karena ada fallback checkbox — Low-Med.)

---

## 🟡 PRIORITAS 3 — Performa

### P1 — Book cover priority saingi LCP hero (High)
**File:** `src/components/home/HomeBooksSection.tsx:82`
`priority={index < 2}` → 2 cover buku `loading="eager"` + `fetchpriority="high"`,
padahal di bawah fold. Saingi bandwidth hero LCP.
**Fix:** `priority={false}` — biarkan lazy-load.

### P2 — Hero preload srcset ≠ runtime srcset (Med, LCP)
**File:** `index.html:45` vs `src/lib/image-transform.ts:26`
Preload `imagesrcset` widths [640,1024,1920] ≠ runtime `SRCSET_WIDTHS`
[320,640,768,1024,1280,1920]. Di viewport ~768/1280px browser preload 1024/1920 tapi
`<img>` pilih 768/1280 → dua download hero, LCP terbuang.
**Fix:** samakan preload srcset dengan `SRCSET_WIDTHS` (tambah 320,768,1280). Sekalian
align fallback `href` w=1280 → w=1920 (`index.html:44`).

### P3 — OptimizedImage console.* di produksi (Med)
**File:** `src/components/OptimizedImage.tsx:82,163,177,201`
`console.warn`/`console.error` ikut ke produksi, jalan tiap error/retry gambar.
**Fix:** gate di balik `import.meta.env.DEV`.

### P4 — MobilePreview re-sanitisasi tiap keystroke (Med)
**File:** `src/components/admin/MobilePreview.tsx:151` + `ArticleEditorPage.tsx:174-181`
`previewData` object baru tiap render; MobilePreview + `DOMPurify.sanitize` jalan tiap
render meski ada `useDeferredValue`.
**Fix:** `useMemo` `previewData` pada `deferredWatched`; `export const MobilePreview = memo(...)`;
opsional `useMemo` panggilan sanitize.

### P5 — ArticleEditorPage categories sebagai server-state di useState (Med)
**File:** `src/pages/admin/ArticleEditorPage.tsx:61-94`
Kategori = server state di `useState` + `useEffect` fetch manual — langgar AGENTS.md
(server state → TanStack Query). Tak ada cache/refetch/retry.
**Fix:** `useQuery({ queryKey: queryKeys.categories, queryFn })`; ganti `setCategories`
dengan `invalidateQueries`.

### P6 — Index `articles.created_at` hilang (Low-Med)
**File:** `worker/routes/analytics.ts:184-208`
Trend query `WHERE created_at >= ... GROUP BY DATE(created_at)` pada `articles` tanpa
index `created_at` (gallery sudah punya `idx_gallery_created`). Admin-only, frekuensi rendah.
**Fix:** migrasi `CREATE INDEX idx_articles_created ON articles(created_at)`.

### P7 — Gallery over-fetch limit=8 (Low)
**File:** `src/pages/HomePage.tsx` (gallery query) — hanya 7 tile dipakai
(`HOME_GALLERY_MASONRY_LENGTH=7`).
**Fix:** `limit=7`.

### P8 — Analytics writes on GET (Med, dokumentasikan)
**File:** `worker/routes/analytics.ts:18-64`
GET `/analytics/visitor-count` lakukan INSERT/UPDATE (init + daily reset). Side effect
di GET; tak cacheable, racy saat reset.
**Fix:** pindah reset/init ke POST, atau minimal guard reset `WHERE last_reset_date != ?`.
(Selesai sebagian oleh S2.)

---

## ⚪ PRIORITAS 4 — Dead code & kebersihan

| ID | File:line | Item | Aksi |
|----|-----------|------|------|
| D1 | `worker/core-utils.ts:349-354` | `detectImageMimeFromBytes` alias @deprecated, tanpa caller | hapus |
| D2 | `src/lib/error-reporter/index.ts:83,171` | `createConsoleInterceptor`/`processQueue`/`errorQueue` unreachable (immediate interceptor menang) | hapus path queue console, atau dokumentasikan queue = rejection-only |
| D3 | `src/lib/web-vitals.ts:208-210,43` | cabang `onFID` mati (web-vitals v5 hapus FID) + `THRESHOLDS.FID` | hapus blok FID |
| D4 | `src/lib/web-vitals.ts:67` | `String.prototype.substr` deprecated | `.slice(2, 11)` |
| D5 | `src/components/LazyGoogleMap.tsx:51-54` | `lat/lng/zoom/tileUrl` dihitung tapi `tileUrl` tak dirender | hapus 4 baris + komentar menyesatkan |
| D6 | `src/components/admin/RichTextEditor.tsx:144,182` | `editorRef` di-set tapi tak pernah dibaca | hapus ref + import useRef |
| D7 | `src/lib/transform-content-images.ts:141` | `preloadContentImages` tak direferensikan di `src/` | hapus bila tetap tak dipakai |
| D8 | `src/components/admin/ImageInserterDialog.tsx:31-36` | dua prop callback `onInsertImage` + `onInsert`, satu diabaikan | kolaps jadi satu |
| D9 | `src/components/admin/CompactImageUploader.tsx:90` | `const isLoading = isUploading` alias redundan | inline |

Low lain (opsional):
- `CompactImageUploader.tsx:39` / `ImageUploader.tsx:40`: `response.json()` di cabang
  `!ok` bisa throw pada body non-JSON → `.json().catch(() => ({}))`.
- `ImageUploader.tsx:153`: teks "up to 5MB" tanpa guard ukuran klien (beda dari BookFileUploader).
- `ImageInserterDialog.tsx:34`: bangun `<img>` via interpolasi string `alt`/`src` — escape quote atau bangun via DOM.
- `worker/routes/articles.ts:55-58`: search `content LIKE '%term%'` full scan — `ponytail:` ceiling, FTS5 bila latensi search jadi masalah.
- `worker/core-utils.ts:200-245`: tabel `rate_limits` tak pernah di-prune — piggyback `DELETE WHERE reset_at < ?` di `pruneErrorLogs`.
- `worker/index.ts:286-312`: tiap route didaftarkan dua kali (`/api` + `/api/v1`) — back-compat, rencanakan sunset.

---

## Catatan struktur (AGENTS.md)

- **`src/pages/admin/ArticleEditorPage.tsx` = 604 baris — di atas batas 600.** Kandidat
  split: ekstrak dialog manajemen kategori + handler AI-summary/save-draft ke hook/subkomponen.
- `AdminBooksPage.tsx` ~575 (aman), sisanya lebih kecil.

## Yang bersih (tak ada temuan)
- Admin: `BookConversionProgress`, `AdminArticlesChart`, `AdminLoginPage`,
  `AdminAnalyticsPage`, `AdminErrorsPage`, `AdminDashboardPage`. Tak ada object-URL leak
  (semua uploader pakai URL dari server).
- Homepage: `HomePage` (3 query paralel, staleTime wajar), `UpcomingEventsSection`
  (cleanup carousel benar), hero (width/height eksplisit, no CLS). `HomeHeroPanelLegacy`
  tak ada di tree (hanya disebut CHANGELOG) → nol bobot bundle.

---

## Rencana eksekusi (urutan branch)

1. **`fix/security-hardening`** — S1, S2, S3, S4, S6 (+ keputusan S5). Branch terpisah karena paling penting; tiap fix punya check kecil.
2. **`fix/admin-correctness`** — C1, C2, C3, C5, C8 + P4, P5 + D6, D8, D9. (Split ArticleEditorPage bila menyentuhnya.)
3. **`fix/home-perf`** — P1, P2, P3, P7 + D5 + C7.
4. **`fix/worker-cleanup`** — C4, P6, P8 + D1 + rate_limits prune.
5. **`fix/lib-cleanup`** — C6 + D2, D3, D4, D7.

Tiap branch: `bun lint` exit 0 · `bun build` sukses · `bun run test -- --run` hijau ·
update `CHANGELOG.md` `[Unreleased]` · commit atomik · merge ke main + push + hapus branch.

Verifikasi manual khusus:
- S1: render artikel dengan title berisi `</script>` → tak break.
- S2/S3: tak bisa direproduksi mudah tanpa beban konkuren; andalkan idempotensi SQL.
- C1: ketik di GalleryEditorForm add-mode saat mutation pending → input tak hilang.
- C3: paste teks "Solo travel do it" ke RichTextEditor → huruf "o" utuh.
- P1/P2: DevTools Network — hero LCP image satu download, cover buku lazy.
