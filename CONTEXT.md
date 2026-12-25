# Context: Bahasa Domain Pura Ngesti Dharma

Glosarium istilah domain dan kosakata arsitektur untuk proyek ini. Dibaca sebelum menamai modul, tabel, route, atau string UI baru.

Dokumen lain: `ARCHITECTURE.md` (stack, alur data), `SCHEMA.md` (tabel D1, R2), `DESIGN.md` (token brand, copy voice), `Agents.md` (aturan agent).

---

## Bahasa domain

Istilah di kolom **Domain** adalah yang dipakai di copy UI. Kolom **Kode** adalah nama yang dipakai di TypeScript dan SQL. Kalau keduanya beda, itu disengaja dan jangan disatukan tanpa migrasi.

| Domain | Kode | Arti |
|--------|------|------|
| Artikel | `Article`, tabel `articles` | Tulisan blog. Identitas = `slug`, dan `id` selalu sama dengan `slug`. Punya dua status: `draft` (belum publik) dan `published`. |
| Ringkasan artikel | `ArticleSummary` | Artikel tanpa `content`. Dipakai semua tampilan daftar dan kartu supaya body HTML tidak ikut terkirim. |
| Artikel bersebelahan | `AdjacentArticlesResponse` | Artikel sebelum/sesudah plus daftar terbaru untuk sidebar halaman detail. Dihitung di server agar klien tidak menarik seluruh daftar. |
| Buku | `DigitalBook`, tabel `books` | Buku digital berbasis satu file PDF. Status: `published` (publik) atau `private` (hanya admin). Identitas = `slug`. |
| Buku (admin) | `DigitalBookAdmin` | Buku plus `coverKey` dan `pdfKey`. Kunci R2 tidak pernah bocor ke respons publik. |
| Galeri | `GalleryImage`, tabel `gallery_images` | Satu foto arsip. `alt` wajib (aksesibilitas), `title` opsional (caption lightbox). |
| Kategori | `Category`, tabel `categories` | Label bersama untuk artikel dan buku. Direferensikan **by name**, bukan foreign key. |
| Hari Suci | `HolyDay`, `src/lib/holy-days.ts` | Rerainan Hindu menurut Kalender Bali. Data statis 2026–2027 di kode, bukan di D1. |
| Agenda | bagian Home "Hari Suci" | Daftar Hari Suci terdekat dari tanggal hari ini. Bukan entitas tersimpan. |
| Pembaca | `CleanFlipbookReader` dan turunannya | Mesin baca PDF di browser. Tiga varian tampilan: inline (dua halaman), overlay zoom, dan mobile satu halaman. |
| Simpan Offline | `useOfflineBook`, `offline-books.ts` | Menyimpan PDF buku ke IndexedDB agar bisa dibaca tanpa jaringan. |
| Kesegaran (freshness) | `use-offline-book-freshness.ts` | Perbandingan `Last-Modified` buku tersimpan dengan server. Kalau server lebih baru, muncul banner amber. |
| Progres baca | `book-progress.ts` | Halaman terakhir per buku, disimpan di localStorage. Bukan server state. |
| Envelope NDHARMA | `shared/book-pdf.ts` | 8 byte `NDHARMA\0` di depan bytes PDF. Pertahanan terhadap download manager. Klien wajib `stripBookPdfEnvelope()` sebelum pdf.js. |
| Pengunjung | tabel `visitor_stats`, `visitor_hashes` | Penghitung kunjungan unik harian. Dedup lewat hash IP+UA, bukan penyimpanan IP. |
| Log galat | `ErrorLog`, tabel `error_logs` | Galat klien dan server yang tersimpan di D1 untuk ditinjau di `/admin/errors`. Retensi 90 hari, maksimum 1000 baris. |
| Dipakai | R2 usage `used` | File masih direferensikan oleh konten, aset tetap, atau kumpulan file aktif. Bukan kandidat hapus langsung dari UI Penyimpanan. |
| Tidak direferensikan | R2 usage `orphan` | Indeks penggunaan tidak menemukan referensi aktif. Masih perlu ditinjau sebelum dihapus; bukan jaminan bahwa file tidak dibutuhkan. |
| Batas laju | tabel `rate_limits` | Kunci `ip:endpoint` dengan jendela waktu. Kunci IP **hanya** dari `CF-Connecting-IP`. |
| Visibilitas publik | `shared/visibility.ts` | Pemilik tunggal aturan mana Artikel dan Buku yang terlihat publik. Mengekspor fragmen SQL (`ARTICLE_PUBLIC_SQL`, `BOOK_PUBLIC_SQL`, plus pasangan `ARTICLE_DRAFT_SQL` / `BOOK_PRIVATE_SQL`) dan predikat baris (`isArticleVisibleToPublic`, `isBookVisibleToPublic`). Dipakai worker **dan** admin React. |
| Prefix gambar publik | `shared/r2-keys.ts` | Pemilik tunggal kebijakan prefix R2 (`uploads`, `body`, `articles` untuk gambar publik, plus `books/covers/` dan `books/pdf/` untuk aset buku non-publik, serta daftar host situs/R2 yang dikenal). Bentuk kunci (`PUBLIC_IMAGE_PREFIXES`, tanpa slash) dan bentuk path (`PUBLIC_IMAGE_PATH_PREFIXES`, berslash) plus predikat klasifikasi kunci dan host. Di luar cakupan: `isSafeR2Key` (guard traversal) dan `PRESET_PREFIXES` admin (daftar folder, termasuk `books/pdf/` dan `books/pages/`). |
| Aset R2 | `worker/r2-assets.ts` | Modul tunggal Worker untuk validasi unggah R2 (ekstensi selalu dari MIME terverifikasi), penyajian gambar publik dengan satu kontrak header, pembuatan preview URL nullable (`null` untuk aset buku), dan resolusi kunci gambar publik milik situs untuk cleanup hapus galeri. |

### Aturan penamaan yang mengikat

- **Slug adalah identitas**, bukan angka. Artikel dan buku dirujuk lewat `slug` di URL, di cache key, dan di R2.
- **Visibilitas publik**: artikel publik = `status = 'published' OR status IS NULL` (baris lama tidak punya status). Buku publik = `status = 'published'`. Dua aturan ini berbeda, jangan disatukan.
- **`published` vs `private`** untuk buku, **`published` vs `draft`** untuk artikel. Tidak saling tukar.
- **Aturan visibilitas tidak ditulis ulang di luar `shared/visibility.ts`.** Kalau butuh bentuk baru (mis. agregat), tambahkan ekspor di modul itu, jangan mengeja predikatnya di call site. Semua fragmen SQL di sana terkurung supaya aman disisipkan ke `WHERE` maupun `CASE WHEN`.
- **Daftar prefix gambar publik tidak ditulis ulang di luar `shared/r2-keys.ts`.** Mengejanya per call site pernah melewatkan `/articles/` di pembersihan R2 saat hapus galeri, dan objeknya jadi orphan.

### Kejanggalan yang sudah ada (jangan diperparah, jangan diam-diam diganti)

- Route publik campur dua bahasa: `/buku`, `/buku/offline` (Indonesia) tapi `/gallery`, `/about`, `/blog`, `/privacy` (Inggris). Mengubahnya butuh redirect 301 dan pembaruan sitemap, jadi bukan pekerjaan sampingan.
- Kolom D1 campur konvensi: `imageUrl`, `coverKey`, `pageCount` camelCase, tapi `created_at`, `updated_at`, `user_agent` snake_case. Baris D1 sering dilempar langsung sebagai tipe API, jadi konvensi ini ikut bocor ke bentuk JSON.
- Kolom `pageImageManifestKey`, `pageImageReady`, `pageImageVersion` di `books` adalah sisa pipeline page-image yang sudah dihapus. Pembaca sekarang PDF-only. Kolom disimpan demi kompatibilitas DB.

---

## Kosakata arsitektur

Dipakai persis seperti ini saat membahas desain. Jangan bergeser ke "component", "service", "layer", atau "boundary".

| Istilah | Arti |
|---------|------|
| **Modul** (module) | Satu unit yang punya interface dan implementasi. Bisa berupa file, hook, atau komponen. |
| **Interface** | Permukaan yang dilihat pemanggil: parameter, props, nilai kembali, tipe. |
| **Implementasi** | Isi modul yang tersembunyi dari pemanggil. |
| **Kedalaman** (depth) | Rasio implementasi terhadap interface. Modul **dalam** (deep) menyembunyikan banyak di balik interface kecil. Modul **dangkal** (shallow) punya interface hampir serumit implementasinya, jadi tidak menyembunyikan apa pun. |
| **Seam** | Tempat dua modul bertemu. Seam yang baik bisa disubstitusi (D1 di produksi, in-memory di tes). Seam **bocor** kalau detail internal harus dipegang pemanggil. |
| **Adapter** | Implementasi alternatif di belakang satu seam. Satu adapter = seam hipotetis. Dua adapter = seam nyata. |
| **Leverage** | Satu interface melayani banyak call site. |
| **Lokalitas** (locality) | Satu konsep hidup di satu tempat. Lokalitas buruk = harus buka lima file untuk paham satu perilaku. |
| **Uji penghapusan** (deletion test) | Kalau modul ini dihapus dan isinya di-inline, apakah kompleksitas **terkonsentrasi** (berarti modul itu layak ada) atau cuma **berpindah** (berarti modul itu dangkal)? |

Prinsip yang dipegang di repo ini:

- Interface adalah permukaan uji. Kalau sesuatu sulit diuji, biasanya seam-nya salah tempat, bukan tesnya kurang.
- Fungsi murni yang diekstrak hanya demi testability tidak membantu kalau bug sebenarnya ada di kode pemanggilnya.
- Kebijakan (visibilitas, cache, batas laju, retensi) dimiliki satu modul. Kebijakan yang ditulis ulang di banyak tempat akan bergeser.
