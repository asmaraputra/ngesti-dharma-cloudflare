# Sesi 2026-07-13 — Ponytail-audit full cleanup

Dokumentasi khusus sesi ini (izin eksplisit user; mengecualikan rule “no new docs” untuk satu file ini).

| | |
|---|---|
| **Tanggal** | 2026-07-13 |
| **Pemicu** | `/ponytail full` → `/caveman` → `/ponytail-audit` → eksekusi semua temuan |
| **Scope** | Over-engineering & dead code only (bukan bug correctness/security/perf khusus) |
| **Verifikasi** | `bun lint` OK · `bun test` 98 pass / 2 skip · `bun run build` OK |
| **Skala** | ~24 000 baris dihapus, ~38 paket dihapus dari install tree |

---

## 1. Konteks

1. Mode **ponytail full** + **caveman** aktif (solusi minimal, jawaban ringkas).
2. **`/ponytail-audit`**: scan repo-wide, ranking “biggest cut first”.
3. User setuju **semua** temuan → eksekusi cleanup.
4. User minta dokumen sesi; `CHANGELOG.md` dikembalikan ke state commit (tidak diisi narasi sesi); dokumen ini dibuat terpisah.

---

## 2. Ringkasan temuan audit (yang dieksekusi)

| Prioritas | Tag | Temuan |
|-----------|-----|--------|
| 1 | delete | Pipeline page-image WebP (R2 tiles) tidak dipakai reader publik |
| 2 | delete | ~28+ deps shadcn/Radix & sisa unused |
| 3 | delete | `docs/` one-shot plans/audits |
| 4 | delete | Dual lockfile (`package-lock.json` + `bun.lock`) |
| 5 | yagni | Dual mount API `/api` + `/api/v1` |
| 6 | yagni | Swagger/OpenAPI (`worker/api-docs.ts`) |
| 7 | yagni | Stub Durable Object pasca-migrasi D1 |
| 8 | shrink | Client error-reporter 8 file |
| 9 | shrink | `web-vitals.ts` terlalu gemuk |
| 10 | stdlib | Logger Vite pakai `pino` |
| 11 | delete | File mati (ImageUploader, alert, mock-data, assets template, PrefetchLink) |
| 12 | delete | DevDeps tak dipakai (jsdom, react-grab, …) |
| 13 | yagni | Dual motion: framer-motion + FadeInView CSS |
| 14 | yagni | `performanceBudgets` di package.json |
| 15 | shrink | Tiga handler R2 publik hampir identik |
| 16 | native | `isomorphic-dompurify` di SPA → `dompurify` |

---

## 3. Detail perubahan per area

### 3.1 Pipeline page-image buku (WebP) — dihapus

**Alasan:** reader publik selalu PDF + pdf.js. Konversi admin ke tile WebP + route serve halaman tidak ada consumer di path baca publik.

| Aksi | Path |
|------|------|
| Hapus converter | `src/lib/pdf-page-image-converter.ts` |
| Hapus mode/gate publish | `src/lib/book-page-images.ts` + `src/lib/__tests__/book-page-images.test.ts` |
| Hapus UI progress konversi | `src/components/admin/BookConversionProgress.tsx` |
| Sederhanakan form admin buku | `src/pages/admin/AdminBooksPage.tsx` (tanpa convert, allowPdfFallback, badge WebP) |
| Potong route/handler page | `worker/routes/books.ts` (~400 baris) |
| Bersihkan DTO | `shared/types.ts`, `worker/book-utils.ts` |
| Hapus test route page-image | `worker/__tests__/routes.test.ts` (5 case) |
| Update test util | `worker/__tests__/book-utils.test.ts` |

**DB (sengaja tidak di-DROP):**

- Kolom `books.pageImageManifestKey`, `pageImageReady`, `pageImageVersion` tetap ada (compat).
- INSERT buku baru mengisi `null` / `0` untuk kolom itu.
- Dicatat di `SCHEMA.md` sebagai **legacy unused**.

**R2:**

- Prefix `books/pages/` mungkin masih berisi objek lama.
- `worker/r2-usage.ts` masih bisa menghitung referensi orphan dari kolom legacy.
- Admin storage masih bisa list/hapus manual.

**Bukan dihapus:** state `pageImages` di flipbook reader = raster client-side dari PDF di memori, **bukan** pipeline R2.

### 3.2 Dependensi

**Dihapus (runtime, contoh):**

- 21 paket `@radix-ui/*` yang tidak di-import (hanya tersisa: alert-dialog, dialog, label, progress, select, slot)
- `cmdk`, `vaul`, `input-otp`, `react-day-picker`, `react-resizable-panels`, `immer`
- `@hono/zod-openapi`, `@hono/swagger-ui`, `cloudflare` (npm SDK; beda dari `cloudflare:workers`)
- `pino`, `framer-motion`, `isomorphic-dompurify`

**Ditambah:**

- `dompurify` + `@types/dompurify` (pengganti isomorphic)

**Dev dihapus:**

- `jsdom` (vitest pakai `happy-dom`), `baseline-browser-mapping`, `caniuse-lite`, `@vitest/ui`, `react-grab`

**Lain:**

- Hapus script `test:ui`
- Hapus blok `performanceBudgets` di `package.json` (budget tetap di `scripts/check-bundle-size.js`)
- Hapus `package-lock.json` — satu lockfile: `bun.lock`
- `bun install` setelah prune

### 3.3 File & folder mati

| Hapus | Alasan |
|-------|--------|
| `src/components/admin/ImageUploader.tsx` | Hanya `CompactImageUploader` dipakai |
| `src/components/ui/alert.tsx` | Tidak di-import (yang dipakai `alert-dialog`) |
| `src/components/PrefetchLink.tsx` | Diganti `NavLink` di `SiteHeader.tsx` |
| `shared/mock-data.ts` | Tidak direferensi |
| `src/App.css`, `src/assets/react.svg`, `src/assets/Cloudflare_Logo.svg` | Sisa template |
| Seluruh `docs/*` (plan/audit one-shot) | Diganti oleh file sesi ini saja di `docs/` |
| `.playwright-mcp/` | Artefak tooling, bukan produk |

### 3.4 Worker / API / Wrangler

| Perubahan | Detail |
|-----------|--------|
| Dual API | Hapus mount legacy `/api` (semua route modul). Client sudah `/api/v1/*`. |
| Client errors | Tetap `POST /api/client-errors` di app root (`worker/routes/errors.ts`) — **bukan** di bawah v1. |
| Swagger | Hapus `worker/api-docs.ts` + pemanggilan `setupApiDocs` |
| Durable Object | Hapus `worker/migrations.ts` + export class; hapus binding `MIGRATIONS_DO` di `wrangler.jsonc`; migrasi tag **`v2`** `deleted_classes: ["GlobalDurableObject"]` (tag `v1` new class tetap di history) |
| R2 public serve | Satu loop prefix: `uploads`, `body`, `articles` di `worker/index.ts` |
| Web vitals | Client POST ke `/api/v1/analytics/web-vitals` |

### 3.5 Frontend slim

| Area | Sebelum | Sesudah |
|------|---------|---------|
| Error reporter | 8 file (~888 baris) | 1 file `src/lib/error-reporter/index.ts` |
| Web vitals | ~250+ baris | ~70 baris |
| Vite logger | `pino` + custom logger | Dihapus (default Vite) |
| Motion | framer-motion di About/Books/Blog/Article/Gallery + `motion.ts` | Elemen statis; home tetap `FadeInView` (CSS) |
| `main.tsx` | `import('react-grab')` di DEV | Dihapus |
| DOMPurify | `isomorphic-dompurify` | `dompurify` |

### 3.6 Dokumentasi proyek yang di-update (bukan file sesi)

- `SCHEMA.md` — kolom pageImage* = legacy unused; R2 `books/pages/` legacy
- `AGENTS.md` — catatan migration 0010 / page-image
- `ARCHITECTURE.md` — tree folder (hapus entri file yang sudah tidak ada)

`CHANGELOG.md` **sengaja tidak** memuat narasi sesi ini (direstore ke commit terakhir atas permintaan user).

---

## 4. Yang sengaja tidak disentuh

- Flipbook / pdf.js reader (termasuk state raster halaman di client)
- Auth, CSRF, magic-bytes upload, rate-limit
- DROP COLUMN pageImage* di D1
- Folder `mcps/` (tooling agent)
- Isi R2 production `books/pages/**` (bersih manual opsional)

---

## 5. Risiko & follow-up deploy

1. **Deploy code** lewat skrip proyek (`deploy:code:sh` / setara) — jangan `wrangler deploy` mentah.
2. **Migrasi DO `v2`** harus berhasil di production (hapus class `GlobalDurableObject`). Jika deploy gagal karena DO, cek status migrasi di dashboard/CLI.
3. **API legacy** `/api/...` tanpa `v1` putus untuk klien eksternal (jika ada). Path internal app sudah v1.
4. **Orphan R2** `books/pages/**` — opsional hapus lewat `/admin/storage`.
5. **Worker types** (`worker-configuration.d.ts`) mungkin masih menyebut `GlobalDurableObject` sampai `bun run cf-typegen` dijalankan ulang setelah deploy/config stabil.

---

## 6. Cara memverifikasi ulang

```bash
bun lint
bun run test -- --run
bun run build
```

Opsional:

```bash
bun run typecheck
```

---

## 7. Daftar file utama yang berubah (indikatif)

**Dihapus (produk):**  
`pdf-page-image-converter.ts`, `book-page-images.ts`, `BookConversionProgress.tsx`, `ImageUploader.tsx`, `alert.tsx`, `PrefetchLink.tsx`, `mock-data.ts`, `motion.ts`, `api-docs.ts`, `migrations.ts` (DO), modul error-reporter kecuali `index.ts`, `package-lock.json`, tree `docs/` lama.

**Dimodifikasi (inti):**  
`AdminBooksPage.tsx`, `worker/routes/books.ts`, `worker/index.ts`, `worker/book-utils.ts`, `shared/types.ts`, `wrangler.jsonc`, `package.json`, `vite.config.ts`, `web-vitals.ts`, `error-reporter/index.ts`, `SiteHeader.tsx`, halaman About/Books/Blog/Article/Gallery, `main.tsx`, `SCHEMA.md`, `AGENTS.md`, `ARCHITECTURE.md`.

**Ditambah (sesi ini):**  
`docs/sesi-2026-07-13-ponytail-audit-cleanup.md` (file ini).

---

## 8. Status git (saat penulisan dokumen)

Perubahan cleanup **belum di-commit** (kecuali jika user commit setelah dokumen ini). Working tree berisi diff cleanup + file dokumen ini; `CHANGELOG.md` bersih relatif ke `HEAD` untuk narasi sesi.

---

*Akhir dokumen sesi. Pertanyaan lanjutan: commit, deploy, atau bersihkan R2 `books/pages`.*
