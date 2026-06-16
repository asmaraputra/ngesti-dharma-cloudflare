# Performance Batch 5 — Backend & Deps Cleanup (Design)

**Tanggal**: 2026-06-15
**Branch**: `fix/perf-batch-5-backend-deps`
**Findings covered**: PERF-M4, PERF-M5, PERF-M6, PERF-L1, PERF-L2, PERF-L3

---

## 1. Konteks

Batch terakhir dari 5 batch remediasi performa. Menangani backend SQL, dan pembersihan
dependencies yang salah penempatan atau tidak terpakai.

---

## 2. Validasi Temuan (FASE 1 Result)

### PERF-M4 — Article `SELECT *` (Audit Result: NO ACTION)

`worker/routes/articles.ts` list query menggunakan `SELECT ${ARTICLE_SUMMARY_COLUMNS}` —
bukan `SELECT *`. Kolom detail seperti `content` tidak ikut dalam list query. Route detail
`/articles/:slug` menggunakan `SELECT *` tetapi hanya dipanggil satu kali per navigasi ke
halaman artikel. Tidak ada loop N+1. **Tidak ada perubahan kode.**

### PERF-M5 — Books cover N+1 (Audit Result: NO ACTION)

`worker/routes/books.ts` list query menggunakan `SELECT *, COUNT(*) OVER()`. Cover URL
(`cover_url`) adalah field langsung di tabel `books` — tidak ada lookup tambahan per-book.
URL disusun langsung dari `record.cover_url` tanpa DB call tambahan. Tidak ada N+1.
**Tidak ada perubahan kode.**

### PERF-M6 — `count(*) OVER()` (Audit Result: KEEP — UI menggunakannya)

Validasi UI menunjukkan:
- `BlogPage`: menggunakan `pageData.items` dan `pageData.pagination.pages` untuk infinite scroll load-more
- `BooksPage`: menggunakan `data.pagination` untuk infinite scroll
- `GalleryPage`: menggunakan `data.pagination` untuk infinite scroll (`pages: Math.ceil(total / limit)`)

`total` dan `pages` dari window function **aktif dipakai** di ketiga halaman. Menghapusnya
akan merusak pagination. Resume prompt menyarankan untuk cek dulu apakah count ditampilkan
di UI — hasil audit: ya, dipakai. **Tidak ada perubahan kode untuk M6.**

### PERF-L1 — `@fontsource/playfair-display` dead dep (CONFIRMED — FIX)

`package.json:87` dependencies. Zero imports di `src/`. Font Playfair Display di-load via
Google Fonts CDN di `index.html:35-48`. Package ini tidak terpakai.

### PERF-L2 — `react-grab` DEV-only (CONFIRMED — MOVE to devDependencies)

`package.json:146` dependencies. `src/main.tsx:3-5` mengimpornya di dalam `if
(import.meta.env.DEV)` block. Tidak dipakai di production runtime. Seharusnya di
`devDependencies`.

### PERF-L3 — `baseline-browser-mapping` + `caniuse-lite` misplaced (CONFIRMED — MOVE)

`package.json:122,124` dependencies. Kedua package ini adalah build-time tools yang dipakai
oleh Browserslist/Vite untuk browser targeting. Tidak diimport di runtime code.
Seharusnya di `devDependencies`.

---

## 3. Tujuan & Non-Goals

**Tujuan**

- L1: Hapus `@fontsource/playfair-display` dari `dependencies`.
- L2: Pindahkan `react-grab` dari `dependencies` ke `devDependencies`.
- L3: Pindahkan `baseline-browser-mapping` dan `caniuse-lite` dari `dependencies` ke `devDependencies`.

**Non-Goals**

- Mengubah SQL queries (M4, M5, M6 — audit membuktikan tidak ada masalah atau perubahan dilarang karena UI aktif pakai).
- Mengubah `src/main.tsx` DEV import guard (sudah benar).
- Menambah library baru.

---

## 4. Architecture

Semua perubahan di `package.json` saja:

```json
// REMOVE from dependencies:
"@fontsource/playfair-display": "^5.0.23",  // L1: never imported
"react-grab": "^0.1.37",                     // L2: DEV only
"baseline-browser-mapping": "^2.10.36",     // L3: build-time only
"caniuse-lite": "^1.0.30001799",             // L3: build-time only

// ADD to devDependencies:
"react-grab": "^0.1.37",
"baseline-browser-mapping": "^2.10.36",
"caniuse-lite": "^1.0.30001799",
```

Setelah edit: jalankan `bun install` untuk update `bun.lock`.

---

## 5. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| Hapus `@fontsource/playfair-display` → font hilang | Font di-load via Google Fonts CDN di `index.html`, tidak via package. Aman dihapus. |
| Pindah `react-grab` ke devDeps → runtime error | Hanya diimport dalam `if (import.meta.env.DEV)` block. Vite tree-shakes ini dari production bundle. `bun run build` memverifikasi. |
| Pindah `baseline-browser-mapping`/`caniuse-lite` ke devDeps → Vite build error | Package ini hanya dipakai oleh Browserslist di build time (config resolution). Tidak diimport di runtime. Build verification mengkonfirmasi. |

---

## 6. Strategi Verifikasi

| Tahap | Command | Expected |
|-------|---------|----------|
| Install | `bun install` | bun.lock updated, no error |
| Lint | `bun lint` | Exit 0 |
| Build | `bun run build` | Sukses |
| Full test | `bun run test -- --run` | All pass |
| Diff | `git diff main --stat` | Hanya `package.json` + `bun.lock` + docs |

---

## 7. Audit Notes (untuk PR description)

**PERF-M4** — VERIFIED NO ISSUE. Article list uses `ARTICLE_SUMMARY_COLUMNS` (not SELECT *). Detail endpoint called once per article view, no loop.

**PERF-M5** — VERIFIED NO ISSUE. Book cover URLs stored directly in `cover_url` column, assembled at query time without additional DB calls.

**PERF-M6** — VERIFIED IN USE. `total`/`pages` from `COUNT(*) OVER()` are consumed by BlogPage, BooksPage, and GalleryPage for infinite scroll pagination. Removing would break load-more.

**PERF-L7** (`recharts`) — INFO ONLY. Already lazy-loaded. No action.

---

## 8. Commit Strategy

2 commit atomic:

1. `chore(perf): remove dead @fontsource dep + move DEV-only deps to devDependencies` (L1, L2, L3)
2. `docs(perf): Batch 5 design + plan + audit notes for M4, M5, M6`

---

## 9. Referensi

- `docs/plans/2026-06-15-perf-batch-4-css-build-design.md` — format pendahulu
- `package.json` — source of truth untuk deps
- `src/main.tsx:3-5` — react-grab DEV-only import
- `index.html:35-48` — Google Fonts CDN (menggantikan @fontsource)
