# Changelog

Semua perubahan signifikan pada proyek Pura Ngesti Dharma dicatat di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
dan proyek ini mengikuti [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Changed
- **Satukan pengiriman PDF buku (`shared/book-pdf.ts`, `src/lib/fetch-book-pdf.ts`, `worker/routes/book-reader-routes.ts`):** pindahkan builder path (`bookCoverPath`, `bookPdfPath`) dan parser timestamp UTC SQLite (`parseBookTimestampMs`) ke `shared/book-pdf.ts`, satukan probe `HEAD /read` di `probeBookPdfMetadata()` dengan `credentials: "same-origin"` dan `BOOK_PDF_FETCH_HEADERS` penuh (dipakai `SaveOfflineButton` dan `useOfflineBookFreshness`), serta satukan `resolveBookAccess()` dan `createEnvelopedPdfResponse()` di route Worker.

### Fixed
- **Satukan kebijakan & modul aset R2 (`worker/r2-assets.ts`, `shared/r2-keys.ts`):** perbaiki ekstensi unggah sampul/PDF buku di `book-admin-routes.ts` agar berasal dari MIME terverifikasi, tambahkan guard `isSafeR2Key` + `isBookAssetKey` pada `GET /api/v1/books/files/*`, perbaiki cleanup hapus galeri di `gallery.ts` memakai `resolveOwnedPublicImageKey` (URL penuh milik situs dan `/api/v1/images/*` ikut terhapus, URL eksternal/`books/*` tetap aman), kembalikan `url: null` untuk objek non-publik di `/upload/objects` dan `/upload/list/:folder`, serta selaraskan `books/pdf/` di `AdminStoragePage.tsx`, `AdminWorkspace.test.tsx`, `ARCHITECTURE.md`, dan `SCHEMA.md`.
- **Satukan kontrak header gambar publik & `R2_BASE_URL`:** `/${prefix}/*` dan `/api/v1/images/:path` kini berbagi `servePublicR2Image()` (`Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, `ETag`, `X-R2-Size`); `ai.ts` memakai `isDecisionImageKey()`; `AboutPage.tsx` dan `components/home/constants.ts` mengimpor `R2_BASE_URL` dari `src/lib/image-transform.ts`.
- **Kalender Hari Suci 2027:** koreksi tanggal Nyepi 2027 dari 9 Maret ke 8 Maret 2027 (sesuai SKB 3 Menteri, 9 Maret adalah Ngembak Geni) dan lengkapi 10 rerainan 2027 yang belum tercantum (Siwaratri, Saraswati, Pagerwesi, siklus kedua Galungan/Kuningan, dan Tumpek 2027) dari `kalenderbali.org` dan siklus Pawukon 210 hari.
- **Validasi upload gambar:** `POST /api/v1/upload/image` kini menolak `folder` di luar prefix gambar publik atau berisi traversal dengan 400, serta menurunkan ekstensi objek R2 dari MIME type yang lolos magic bytes alih-alih `file.name`.
- **Skrip analisis bundle:** arahkan `build:analyze` dan `analyze` di `package.json` ke `dist/client/stats.html` mengikuti output Vite.
- **Tes `ErrorBoundary`:** aktifkan kembali dua tes yang sebelumnya di-skip (render normal dan fallback plus pelaporan error).

### Changed
- **Hapus dependency `recharts`:** tidak lagi diimpor setelah refresh workspace admin dari Pencil.
- **Dokumentasi `ARCHITECTURE.md`:** selaraskan catatan overlap `GET /api/v1/images/:path` (bukan unversioned) dan hapus klaim read-through `caches.default` yang sudah tidak dipakai.

### Added
- **Cloudflare Web Analytics:** worker menyuntikkan beacon `static.cloudflareinsights.com` ke HTML saat secret `CF_ANALYTICS_TOKEN` diisi (tanpa token, tidak ada beacon); CSP existing sudah mengizinkan origin tersebut. Endpoint `POST /api/v1/analytics/web-vitals`, modul client `src/lib/web-vitals.ts` (tidak terpakai), dan dependency `web-vitals` dihapus. Teks kebijakan privasi diselaraskan.

### Security
- **Node2Shell (CVE-2026-111497):** batasi `engines.node` ke `^22.23.4 || ^24.22.1 || ^26.12.1`, pin Node 24.22.1 LTS dalam `.nvmrc` untuk ketiga job CI, dan migrasikan seluruh JavaScript actions ke versi berbasis Node 24. Panduan setup/deploy membedakan Node tooling dari runtime Workers serta binary internal runner; instalasi Node global dan patch production tidak diklaim berubah. Binary Windows resmi diverifikasi SHA-256 sebelum validasi terisolasi. Frozen install, lint, typecheck, build client/Worker/SW, smoke Brotli sync/streaming/fetch/Undici, serta health/404 bundle Worker di workerd lokal lulus. Suite final setelah perbaikan fixture lifecycle flipbook dan pembatalan probe penyimpanan menghasilkan 424 lulus, 2 skip, tanpa kegagalan.

### Added
- **Integrasi opsional Gemini Decision 1 (`gemini-decision-1`):** modul Worker `worker/lib/gemini-decision.ts`, migrasi D1 `0013_add_error_log_triage.sql`, triase `error_logs` otomatis di latar belakang (saat secret `GEMINI_API_KEY` aktif) serta manual lewat `POST /api/v1/errors/:id/triage` dengan filter kategori triase di `/admin/errors`, saran kategori otomatis dari tabel `categories` di editor artikel dan dialog buku (`POST /api/v1/ai/category-suggest`), quality gate non-blocking untuk teks artikel dan gambar galeri/sampul buku/artikel (`POST /api/v1/ai/quality-check/article` dan `/api/v1/ai/quality-check/image`), serta skrip QA screenshot lokal `scripts/qa-decision.mjs` (`bun run qa:screenshot`).
- **Akses cepat kebutuhan umat:** empat kartu dari Pencil sesudah agenda beranda, menuju artikel dan kategori Renungan, agenda dengan animasi gulir existing, galeri, profil pura, serta Google Maps. Bagian ini disembunyikan pada mobile di bawah 768px untuk menghemat ruang, dengan dua kolom tablet dan empat kolom desktop.
- **Regresi reader dan offline:** cakupan untuk prioritas halaman tersimpan, pembatalan render dan save, pergantian PDF, konsistensi cache gambar, transaksi IndexedDB, timestamp UTC, serta lifecycle wrapper flipbook nyata. Teardown saat flip aktif dan pemulihan hi-res setelah remount diverifikasi dengan wrapper dan engine asli.

### Changed
- **Migrasi domain:** situs pindah ke `https://ngestidharma.web.id` dan host gambar `https://img.ngestidharma.web.id`; URL domain lama yang masih tersimpan di D1 ditulis ulang saat render.
- **Optimasi beranda dan ikon:** pengukuran geometri timeline ditunda saat agenda berada di luar viewport, lalu disinkronkan saat masuk kembali tanpa menunda pembaruan pilihan hari suci. Ikon Lucide yang terpakai digabung dalam satu chunk bersama agar tidak terpecah menjadi banyak permintaan kecil.
- **Urutan Agenda mobile:** timeline tampil paling atas, diikuti garis pemisah, detail tanggal/hari suci, dan navigasi. Teks petunjuk geser dihapus pada semua ukuran layar; susunan tablet/desktop tetap dipertahankan.
- **Hero mobile responsif:** judul 24–32px, deskripsi 14px dengan jarak baris lebih lega, padding section 24px dan jarak blok 20px, foto mengikuti layar tanpa menjadi terlalu tipis, serta dua tombol berjajar dengan area sentuh 44px. Layar pendek tetap dapat digulir.
- **Urutan hero mobile:** slideshow beserta keterangannya tampil setelah deskripsi dan sebelum tombol agenda/lokasi serta alamat singkat, khusus layar di bawah 768px.
- **Panduan kembali ke desain lama:** README mencatat commit acuan sebelum pen.dev, pembandingan melalui worktree terpisah, revert admin saja atau seluruh refresh, verifikasi, dan deploy code only tanpa rollback data D1/R2.
- **Login dan seluruh workspace admin dari Pencil:** terapkan login desktop/mobile serta sidebar/header; lengkapi dasbor editorial dan review kategori, galeri dengan pencarian/keterangan, katalog kartu buku, analitik jangkauan/kualitas/publikasi, log responsif dengan detail terpilih, serta penjelajah penyimpanan. Semua isi berasal dari API existing; aksi edit/upload/baca/salin dan konfirmasi hapus dipertahankan. File dipakai/tidak diketahui tidak dapat dihapus dari UI, dan aset buku tidak dibuka lewat URL mentah. Grafik lama diganti susunan pen.dev tanpa dependency baru. Sinkronkan kontrak visual, alur admin, endpoint analitik, istilah penggunaan file, dan prefix `books/pdfs/` dalam dokumentasi sistem.
- **Dokumentasi refresh UI:** README mengikuti hero terpisah dan fitur Akses cepat; ARCHITECTURE mencatat pemilik komponen serta pemuatan data beranda; DESIGN merangkum breakpoint, tujuan tautan, agenda dua kolom, dan sumber animasi yang digunakan.
- **Agenda dua kolom:** pengantar dihapus; tanggal, detail hari suci, dan tombol navigasi berada di kiri, sementara timeline dengan efek gulir tetap di kanan. Mobile menyusun kedua bagian secara vertikal.
- **Garis lime header:** ketebalan disamakan dengan Pencil, 4px pada mobile dan 5px pada desktop.
- **Footer mengikuti Pencil:** identitas teks, tiga kelompok tautan, garis lime, dan baris hak cipta/privasi yang lebih ringkas. Navigasi mobile memakai dua kolom; alamat, email, media sosial, dan Google Maps tetap tersedia.
- **Penyesuaian beranda tahap berikutnya:** navigasi desktop berada di tengah dengan tombol Kunjungi Pura menuju Google Maps, hero mempertahankan tiga foto asli meski data lokal belum lengkap, dan agenda diringkas mengikuti Pencil sambil mempertahankan animasi timeline dan navigasi gulir.
- **Refresh style `ngesti-dharma.pen`:** palet teal-lime, Montserrat lokal, tombol pill, surface putih, serta style header/footer, artikel, dan admin diselaraskan. Penyesuaian tata letak mencakup hero teks/foto terpisah memakai dokumentasi asli Pura Ngesti Dharma, navigasi tengah, agenda dua kolom, Akses cepat tablet/desktop, dan footer. Halaman lain serta alur fitur dipertahankan; `DESIGN.md` menjadi acuan identitas dan tata letak yang disetujui.
- **Script deploy:** keempat jalur code/full untuk PowerShell dan Bash menjalankan Wrangler project-local melalui Node, bukan Wrangler global 4.115.0 yang terpilih saat shim `.cmd` tidak tersedia pada instalasi Bun Windows. `bun run deploy` kini memilih script version-based sesuai OS. Smoke terisolasi membuktikan CLI 4.149.0, penghentian saat build gagal, dan penolakan dependency lokal yang hilang; upload/deploy production tidak dijalankan. Sinkronisasi data existing tidak diubah.
- **Auth preflight deploy:** periksa token environment atau saved OAuth setelah `.env.local` dimuat dan sebelum build, tanpa mencetak JSON yang berisi secret. `CI=true` tetap dipertahankan; kredensial yang tidak tersedia menghasilkan petunjuk login ulang lewat CLI lokal atau token CI, bukan account `--temporary`. Regresi native membuktikan script berhenti sebelum build tanpa kredensial serta menerima input environment/OAuth tanpa kebocoran token. Preflight tidak membuktikan izin deployment; upload/deploy production tidak dijalankan.
- **Security dependencies:** DOMPurify 3.4.16, Hono 4.13.13, PostCSS 8.5.29 dan Vitest 4.1.11; salinan transitif diperbarui dalam range induk. Sanitasi artikel diverifikasi di Chromium, route/CORS/cache Hono melalui smoke dependency nyata, dan suite existing tetap lulus. Advisory yang masih tertahan induk tidak diabaikan.
- **Toolchain Cloudflare/PWA:** plugin Cloudflare 1.63.1, Wrangler 4.149.0, workers-types 5.20261006.1, esbuild 0.28.2 (pin dan override), Vite 8.3.4, PWA 1.3.0 dan seluruh Workbox 7.4.1 diselaraskan. Build client/Worker/SW dan typecheck lulus; D1/R2 existing berhasil dibaca melalui CLI target pada salinan state terisolasi. Batas runtime mengikuti `engines` dan `.nvmrc`. Wrangler global tetap terpisah dari dependency proyek.
- **Router 7.18.4 dengan React 18:** hapus future flags obsolete dari browser router dan sembilan wrapper test. Dirty editor kini berlangganan `isDirty` saat render, dan reset form dikomit sebelum navigasi sesudah save/publish. Tiga regresi menutup cancel/proceed dan reset; smoke bundle nyata mencakup auth, active link, query history/back dan 404, dengan API terkontrol dan TinyMCE CDN di luar bukti integrasi.
- **PDF.js 6.4.299:** salin seluruh decoder `wasm/*`, tambahkan `wasmUrl`, dan precache 189 font/CMap/decoder runtime agar buku tersimpan bisa dirender tanpa jaringan. Fixture CCITT benar-benar menghasilkan enam payload pada WASM dan fallback JS; Chromium memverifikasi reader untuk vector/font standar, CJK, CCITT/JBIG2, JPEG2000, CMYK dan buku R2 existing di bawah CSP production yang tidak dilonggarkan. Smoke SW/IndexedDB membuktikan offline read dan worker baru tetap waiting pada tab aktif; browser lain dan transisi tab dari bundle v5 belum dibuktikan.
- **Patch rutin dan kompatibilitas Tailwind v3:** terapkan 17 patch UI/state/testing/tooling dalam batch terverifikasi; `tailwind-merge` kini 2.6.0 agar override outline Tailwind v3 tidak mempertahankan shorthand transparan yang berkonflik. Regresi consumer gagal pada versi existing dan lulus setelah penyelarasan. Kandidat `@unhead/react` 3.1.8 ditahan karena peer React >=19.2.4 bertentangan dengan React 18 yang dipertahankan.
- **Audit residual:** `postcss-selector-parser` 6.1.4 diterapkan dalam range Tailwind 3/postcss-nested 6 dan menutup GHSA-w9m9-85wc-3x92. Audit tetap gagal untuk [braces 3.0.3](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), tanpa versi fix terbit, dan [selector-parser 6.1.4](https://github.com/advisories/GHSA-rj75-hqrm-r3gf), yang memerlukan 7.1.6 di luar range induk. Tidak ada major override atau advisory ignore. Final gate setelah integrasi upstream: typecheck, lint, build dan 51 file test lulus (322 pass, 2 skip). Smoke Worker gabungan membuktikan CSP tanpa `unsafe-eval` serta GET/HEAD/POST reader tanpa header yang diwajibkan ditolak dengan 403.
- **Performa reader:** prioritaskan halaman aktif/progres tersimpan sebelum raster latar; hitung hi-res dari lebar halaman CSS, zoom, dan DPR; upgrade bitmap mobile saat pindah ke desktop tanpa menurunkan resolusi cache yang lebih tajam; batasi hi-res ke halaman terlihat. Hilangkan satu salinan penuh buffer PDF dan gunakan R2 `head` untuk probe metadata tanpa membuka body. Batas resolusi dan ukuran window render tetap dipertahankan.

### Fixed
- **Fixture lifecycle flipbook:** berikan geometri terukur 800×600 karena Happy DOM tidak menghitung layout; sebelumnya flip ditolak sebelum animasi dimulai. Pulihkan seluruh spy sesudah setiap test. Assertion tetap membuktikan gate kembali ke `read` tanpa memajukan halaman dan tanpa RAF tersisa; kode reader production tidak diubah.
- **Workflow pengelolaan buku:** simpan menunggu unggahan sampul/PDF selesai; penutupan editor membatalkan upload dan hasil operasi lama tidak mengubah editor berikutnya. Slug mengikuti judul hingga diedit manual. Admin dapat memuat halaman koleksi berikutnya dan mencoba lagi tanpa kehilangan buku yang sudah dimuat.
- **Navigasi dan pemulihan pembaca:** mobile menampilkan halaman aktif/total, input lompat halaman tervalidasi, serta tombol navigasi yang tetap tersedia saat toolbar zoom dilipat. Galat render PDF menyediakan Coba Lagi yang mempertahankan posisi baca.
- **Konfirmasi simpan offline:** dialog langsung terbuka; pemeriksaan ukuran/ruang bersifat opsional, dibatasi delapan detik, dan dibatalkan saat dialog ditutup sehingga jaringan lambat tidak menahan konfirmasi. Signal yang sama membatalkan transaksi baca IndexedDB dan menghentikan penantian pembukaan database/estimasi kuota; pembatalan tidak mengubah buku tersimpan. Regresi gagal sebelum perbaikan dan lulus sesudahnya; Chromium dengan IndexedDB nyata membuktikan transaksi dibatalkan serta PDF lama tetap utuh.
- **Tindak lanjut audit UI/UX:** header tampil selama menerima fokus keyboard; pencarian Blog mengikuti URL saat Back/Forward tanpa menambah riwayat tiap ketikan; filter kategori mempertahankan posisi gulir; katalog buku membaca seluruh halaman metadata agar pencarian lengkap, dengan tampilan bertahap 50 kartu dan tombol muat lebih banyak.
- **Galeri Kegiatan di Home:** kotak foto menentukan rasio mobile dan ukuran grid desktop, sementara tombol foto mengisi kotak sepenuhnya agar gambar tidak keluar dari baris atau menumpuk.
- **Konfigurasi Vite/Vitest:** ganti `__dirname` dengan `import.meta.dirname` untuk path aset PDF dan alias agar kompatibel dengan `configLoader: 'native'`, tanpa menyembunyikan warning.
- **Reader dan lifecycle flipbook:** perbaiki tombol `Coba Lagi` agar memulai request PDF baru, navigasi keyboard mobile, penggabungan event zoom dalam satu frame, serta sinkronisasi skala dan kontrol setelah resize. Hasil render/encoding yang sudah dibatalkan tidak dapat masuk ke window atau PDF pengganti; eviction memperbarui registry dan state gambar tanpa mengulang loading awal. Snapshot hi-res dipulihkan saat wrapper remount. Patch Bun tersimpan untuk `react-pageflip@2.0.3` dan `page-flip@2.0.7` menghentikan RAF/listener yang tertinggal dan melepas gate flip aktif saat teardown tanpa memajukan halaman.
- **Konsistensi offline:** pembatalan, pergantian buku, dan unmount menghentikan operasi save yang masih berjalan tanpa menimpa salinan lama. Controller dan timer progres dimiliki operasi aktif; save mengembalikan `Promise<boolean>` sehingga refresh dan notifikasi sukses hanya terjadi setelah penyimpanan selesai. `updatedAt` berasal dari header `Last-Modified` respons PDF, dengan fallback metadata; timestamp SQLite ditafsirkan sebagai UTC pada client dan Worker. `touchLastRead` memakai satu transaksi readwrite agar tidak membatalkan refresh atau menghidupkan kembali buku yang dihapus oleh tab lain.
- **Bukti audit sebelum penghentian pengujian:** pada build lokal dengan PDF publik 11 halaman, halaman terakhir tersimpan tampil sekitar 5,61 s menjadi 1,08 s (11 menjadi 1 raster sebelum terlihat); callback idle setelah empat siklus overlay 261 menjadi 52 per 500 ms; alokasi buffer eksplisit helper untuk PDF 32 MiB turun 64 menjadi 32 MiB. Suite saat itu lulus 379 test (2 skip), build dan typecheck lulus. Temuan lint ref-cleanup telah disesuaikan. Preflight commit berikutnya meluluskan lint, typecheck, dan build; test/regresi final serta QA browser tidak dijalankan ulang sesuai permintaan pengembang.

## [1.7.0] - 2026-08-05

### Added
- **Satu audit interface lintas-disiplin (UI, tipografi, aksesibilitas, warna, bahasa):** perombakan polish yang dikonsolidasikan lewat skill `better-interface`. Fondasi sudah kuat (native elements, focus ring, skip link, `motion-reduce`, `text-wrap: balance/pretty`, `.image-edge` outline hitam murni); audit menemukan dan meratakan celah-celah kecil di lima domain sekaligus.

### Changed
- **Kontras teks emas di latar terang:** `text-brand-accent`/`text-brand-saffron`/`text-brand-accent-hover` yang dipakai sebagai teks kecil di atas beige/putih gagal AA (2.89–3.98:1). Diganti `text-brand-primary` (maroon, 10.7:1) di kicker, link, badge, dan paragraf besar; `text-brand-text-muted/75` dirapatkan ke opacity penuh (6.4:1). Ikon dekoratif emas dibiarkan (pengecualian GS), link emas di footer gelap tetap emas (5.63:1).
- **Bobot font hanya yang dimuat:** `font-bold` (700) dan `font-medium` (500) pada Lora dan Cormorant Garamond disintesis browser karena hanya wajah 400/600 yang diload. Semua dipetakan ke `font-semibold` (600) yang sudah ada — tidak ada lagi fake-bold/berat yang tidak tersedia.
- **Measure artikel dibatasi:** `max-w-none` dihapus dari kolom konten artikel, memulihkan cap `65ch` prose. Di layar ≥2xl lebar kolom nyaris 1000px (~90 karakter/baris) sebelum ini.
- **Floor ukuran teks:** label/badge/kicker 10px (`text-2xs`, `text-[10px]`) dinaikkan ke `text-xs` (12px).
- **Line-height judul:** `CardTitle`/`DialogTitle` dari `leading-none` (1) ke `leading-tight` (1.25) supaya judul yang wrap dua baris tidak rapat.
- **Umpan tekan konsisten `scale(0.96)`:** ikon sosial footer `0.92`, arrows Hari Suci `0.95`, dan nilai menyimpang (0.97/0.985) dirapatkan ke kanon 0.96; kartu besar tetap 0.98 (sengaja halus).
- **Bahasa Indonesia penuh di UI `lang="id"`:** `aria-label`/`SheetTitle`/`SheetDescription` header, label navigasi footer, `sr-only` carousel, dan "breadcrumb" disetempatkan; `diupload`/`upload` → `diunggah`/`unggah`; kartu admin `Error` → `Kesalahan`.

### Fixed
- **Aksesibilitas tombol icon-only uploader:** dua tombol pratinjau/hapus di `CompactImageUploader` tanpa nama (pembaca layar tidak bisa mengidentifikasinya) kini diberi `aria-label`, ikon `aria-hidden`, dan target sentuh 44px (dari 32px).

## [1.6.0] - 2026-07-31

### Fixed
- **Penanda `orphan` di `/admin/storage` menandai 9 aset hidup sebagai lepas:** `buildR2UsageIndex` hanya memindai D1 (`books.coverKey`/`pdfKey`, `gallery_images.src`, `articles.imageUrl` + HTML kontennya) plus folder `body/hero-bgn/`. Gambar yang di-hardcode di komponen, `index.html`, atau `seo-config.ts` tidak terjangkau pemindaian itu, jadi tampil `orphan` padahal dipakai — dan penanda itu menggerakkan tombol hapus yang tidak bisa dibatalkan. Menghapus `body/Icon-Site-Gold.png` saja mematikan ikon di SiteHeader, SiteFooter, AdminLayout, dan AdminLoginPage. `STATIC_ASSET_KEYS` di `shared/r2-keys.ts` menutup kesembilan positif palsu itu. Daftarnya cermin dari literal di kode, jadi bisa basi: tes di `shared/__tests__/r2-keys.test.ts` memindai `src/` (tanpa fixture tes) dan `index.html` lewat `import.meta.glob`, lalu gagal kalau ada kunci hardcode yang belum terdaftar — dibuktikan load-bearing dengan melepas satu kunci. Penanda ini tetap bersifat anjuran, bukan otoritatif: rujukan di luar D1 dan daftar ini tidak terlihat olehnya.
- **Objek R2 orphan setiap hapus gambar galeri ber-prefix `/articles/`:** pembersihan R2 di `worker/routes/gallery.ts` menyimpan salinan separuh daftar prefix publik (`/uploads/` dan `/body/` saja), jadi baris galeri dengan `src` di bawah `/articles/` terhapus dari D1 tapi objeknya tertinggal di bucket. Daftar prefix kini dimiliki `shared/r2-keys.ts` dan route memakai `isPublicImagePath` plus `isSafeR2Key`. Tes regresi di `gallery-routes.test.ts` dibuktikan load-bearing: dengan logika lama ia gagal tepat pada `articles/three.jpg`.

### Added
- **`src/components/books/ReaderToolbar.tsx`**: primitif toolbar Pembaca (`ReaderToolbarButton`, `ReaderToolbarDivider`, `ReaderToolbarExtras`) yang dipakai ketiga varian tampilan. Yang diserap dan sebelumnya ditulis ulang per file: chrome tombol (14 ulangan), pasangan `title`/`aria-label` kembar (13), guard `tabIndex` untuk panel terlipat (9), dan divider (7). `label` tunggal mengisi `title` sekaligus `aria-label` supaya tooltip tidak bisa berbeda dari yang dibacakan pembaca layar; `focusable={false}` menurunkan `tabIndex` ke -1 untuk tombol di dalam panel yang terlipat (terlihat tidak ada tapi masih bisa di-Tab adalah perangkap fokus); `size="touch"` adalah target sentuh 44px. Susunan toolbar **tidak** disatukan: ketiga varian memang berbeda komposisi (inline punya scrubber dan tidak melipat, overlay menaruh zoom sebelum navigasi, mobile membalik urutannya), jadi satu interface `onPrev/onNext/zoom` hanya akan mengembalikan perbedaan itu sebagai props per-varian. Net -74 baris.
- **`shared/visibility.ts`**: pemilik tunggal aturan visibilitas publik Artikel dan Buku. Mengekspor fragmen SQL (`ARTICLE_PUBLIC_SQL`, `ARTICLE_DRAFT_SQL`, `BOOK_PUBLIC_SQL`, `BOOK_PRIVATE_SQL`) dan predikat baris (`isArticleVisibleToPublic`, `isBookVisibleToPublic`). Sebelumnya aturan yang sama ditulis dalam empat dialek di enam file, dan `routes/analytics.ts` menandai risikonya sendiri lewat dua komentar "must stay in step with stores/*.ts". Semua fragmen SQL terkurung agar aman disisipkan ke `WHERE` maupun `CASE WHEN`; tanpa kurung, `OR` di predikat artikel menangkap kondisi tetangga.
- **`shared/r2-keys.ts`**: pemilik tunggal daftar prefix R2 gambar publik. Bentuk path (`PUBLIC_IMAGE_PATH_PREFIXES`) diturunkan dari bentuk kunci (`PUBLIC_IMAGE_PREFIXES`) supaya keduanya tidak bisa berbeda isi. Di luar cakupan secara sengaja: `isSafeR2Key` (guard traversal, berlaku untuk semua kunci termasuk folder) dan `PRESET_PREFIXES` di `AdminStoragePage` (daftar folder penjelajah admin, memuat `books/pdf/` yang bukan gambar publik).
- **`RULES.md`**: extracted symbolic-bound rules from `AGENTS.md` into a dedicated root file. `AGENTS.md` now points to `RULES.md` as the authoritative rule source instead of duplicating them.

### Changed
- **Clamp pan inline Pembaca berhenti mengeja rumusnya sendiri:** `FlipbookNormalView` menghitung batas overhang drag-pan inline secara lokal, padahal geometrinya sama dengan overlay zoom (buku adalah viewport-nya sendiri). Dibuktikan identik dengan `clampPanToSelf` di `reader-gesture.ts` lewat 2.100 kombinasi skala/ukuran/offset, nol beda, lalu kode lokalnya dihapus. Dua tes baru mengunci kesetaraannya di seluruh `INLINE_ZOOM_STEPS` supaya salah satu sisi tidak menyimpang lagi.
- **AGENTS.md**: removed duplicated rule sections (documentation policy, dev-server ban, em-dash ban, verify checklist, git workflow, code style, state management, Hono patterns, error handling, comments, UI consistency, security patterns). All now live in `RULES.md`. AGENTS.md retains only commands, db:pull docs, codebase-memory-mcp, external services pointers, and known gotchas.
- **ARCHITECTURE.md**: updated folder structure to show `error-reporter/index.ts` (was `errorReporter.ts`) and added `hero.ts` route file to `worker/routes` list and `heroRoutes` to the backend request flow diagram.
- **Label deploy bisa menunjuk commit yang tidak memuat kodenya:** `bun run build` membundel working tree, bukan `HEAD`, jadi deploy dengan perubahan belum ter-commit mengirim kode yang tidak ada di commit yang jadi tag. Riwayat Cloudflare lalu menyesatkan (terjadi pada version `e3e0f663`, bertag `12fab185` padahal memuat perbaikan Hari Suci). Kedua skrip deploy (`deploy-code.ps1` dan mirror `.sh`) kini memeriksa `git status --porcelain`, menandai version seperti itu `<sha>-dirty`, dan memperingatkan operator. Tag ini label, bukan gerbang: deploy tetap jalan.
- **Panel detail Hari Suci tertinggal di belakang timeline:** kartu detail hanya bertukar pada event `settle` Embla, yang menunggu pegas snap benar-benar berhenti, lalu memainkan `animate-fade-in-up` sepanjang 800ms. Node dan garis progress bergerak live lewat rAF, jadi kartunya terasa lambat dan tidak mengikuti kecepatan swipe. Kini bertukar pada event `select` (saat snap target berubah) dengan animasi `animate-detail-swap` 200ms. `settle` tetap dipasang untuk kasus snap-back, yaitu drag yang dilepas sebelum ambang dan kembali ke indeks asal tanpa pernah memicu `select`.
- **Live region Hari Suci ikut di-remount setiap pergantian:** `key={detailKey}` terpasang pada elemen yang sekaligus memegang `aria-live="polite"`, jadi region-nya dibongkar-pasang tiap tukar dan pembaca layar tidak mengumumkannya dengan andal. Region kini tetap ter-mount; hanya isinya yang remount untuk memainkan animasi. Diikat dua tes baru.

### Changed
- **Satu easing untuk semua perubahan state interaktif:** token `ease-smooth` (`cubic-bezier(0.2, 0, 0, 1)`) ditambahkan ke `tailwind.config.js` dan dipakai pada hover kartu, zoom gambar, filter blog, dan drawer mobile. Sebelumnya `ease-out` bawaan Tailwind bercampur dengan `cubic-bezier(0.16, 1, 0.3, 1)` milik entrance, jadi hover terasa berhenti mendadak sementara reveal terasa lembut.
- **`transition-all` diganti properti eksplisit** di 7 lokasi (filter & pencarian blog, kartu artikel, kartu buku, tombol scroll-to-top, nav pembaca, bar penyimpanan, node timeline). `transition-all` menganimasikan properti layout juga, jadi hover kartu ikut men-transisi `box-shadow` plus apapun yang berubah bersamaan.
- **Umpan tekan tombol dinaikkan ke `scale(0.96)`** (dari `0.98`) di seluruh varian `Button`, dan tombol filter kategori blog kini punya umpan tekan yang sama. `0.98` praktis tidak terasa di layar sentuh.
- **Angka yang berubah pakai `tabular-nums`:** progres baca buku, kuota penyimpanan offline, tanggal timeline Hari Suci, paginasi log error admin, dan seluruh isi `Button`. Digit proporsional membuat nilai bergeser saat naik-turun.
- **Reveal scroll lebih awal:** `FadeInView` memakai `threshold: 0.1` + `rootMargin: -8%` (dulu `0.25`), jadi blok tinggi tidak lagi baru animasi setelah mengisi viewport.
- **Skeleton dan overlay drawer pakai token brand:** skeleton dari `bg-primary/10` (gold shadcn) ke `bg-brand-text/[0.07]`, overlay `Sheet` dari `bg-black/80` ke `bg-brand-deep/55` + blur tipis. Overlay hitam pekat memutus kesan hangat latar beige.

### Added
- **Hairline pada gambar (`.image-edge`):** outline `1px oklch(0 0 0 / 0.1)` pada `OptimizedImage` dan gambar konten `.prose`, supaya foto terang tetap terbaca sebagai bidang di atas latar beige. Warnanya hitam murni, bukan netral bernada, agar tidak menangkap kehangatan latar dan terlihat kotor di tepi.
- **`text-wrap: pretty` pada teks isi** (`p`, `li`, `blockquote`, `figcaption`) untuk menghindari satu kata sendirian di baris terakhir. Heading sudah `balance` sebelumnya.

### Fixed
- **Gerbang typecheck tidak memeriksa apa pun:** `bun run typecheck` menjalankan `tsc --noEmit` pada root `tsconfig.json` yang berisi `files: []` + project references, jadi selalu exit 0 tanpa membuka proyek yang direferensikan. Kini `tsc -b` (build mode). Ditemukan 60 error laten (plus 8 setelah `strict` dinyalakan) yang tidak pernah terdeteksi lint maupun `vite build`. Seluruh 68 error ditutup tanpa `any`/`@ts-ignore`: konflik tipe DOM vs `@cloudflare/workers-types` diselesaikan di `tsconfig.worker.json` (buang lib `WebWorker`, `caches.default`/`Headers.getAll`/R2 kembali ke satu sumber global), `ArticleCard`/`AdminArticlesChart` pindah ke `ArticleSummary` (respons daftar memang tanpa `content`), `useBookPageRendering` memakai tipe asli pdfjs-dist (`Pick`), `fetchBookPdfBytes` mengembalikan `Uint8Array<ArrayBuffer>` (Blob/pdf.js menolak `ArrayBufferLike` TS 5.7+), `Env.AI` diperluas untuk model `@cf/meta/llama-3.1-8b-instruct` yang absen dari `AiModels`, `SEO` mengirim `articleAuthor` sebagai array sesuai `MetaFlat` unhead, dan `v7_startTransition` (milik `RouterProvider`) dihapus dari `createBrowserRouter`.

### Changed
- **`tsconfig.app.json` menyalakan `strict: true`** sesuai `Agents.md`, dan `include` kini mencakup `shared/` secara eksplisit (dulu hanya ikut lewat import, dengan globals DOM untuk tes node). Lib naik ke ES2022 untuk `Array.prototype.at` di tes.

### Added
- **Workflow CI `.github/workflows/ci.yml`:** lint + `tsc -b --force` + `vitest --run` + build di setiap push/PR ke `main`/`develop`, menutup lubang typecheck untuk semua kontributor. (`performance.yml` sudah memanggil `bun run typecheck`, tapi perintahnya dulu no-op.)

### Fixed
- **Mutasi galeri admin menembak route yang tidak ada:** `AdminGalleryPage` memanggil `/api/gallery` (POST/PUT/DELETE), padahal `galleryRoutes` hanya terdaftar di `/api/v1`; router `/api` cuma memuat auth. Request jatuh ke catch-all SPA dan menerima HTML, bukan JSON. Ketiganya kini `/api/v1/gallery`.
- **Daftar artikel basi setelah publish:** `ArticleEditorPage` adalah satu-satunya halaman admin yang tidak memakai `useMutation`, jadi tidak pernah `invalidateQueries`. Dashboard (`queryKeys.articles.all`, tanpa `staleTime`) bisa menampilkan baris lama setelah simpan draft, publikasi, atau ganti slug. Semua jalur tulis kini lewat `useAdminMutation`, yang memiliki invalidasi.
- **Cache key galeri Home tidak cocok dengan permintaannya:** key menyebut `limit: 8` sementara URL meminta `limit=7`. Key dan URL diketik terpisah di setiap call site, jadi tidak ada yang mendeteksi. Masonry memang merender 7 tile, jadi 7 yang benar. Kini keduanya berasal dari satu tempat dan diikat tes.
- **`id` route galeri dan kategori bisa `undefined`:** `c.req.param("id")` bertipe `string | undefined`, tapi dipakai langsung pada PUT/DELETE `/gallery/:id` dan DELETE `/categories/:id`. Kini ditolak 400 lebih dulu.
- **Bentuk `title` galeri tidak konsisten:** `POST /gallery` menjawab `title: ""` sementara `GET /gallery` menjawab `null` untuk baris yang sama (baris sebelum migrasi 0011). Normalisasi kini di satu tempat, `toGalleryImage` di store.

### Changed
- **Satu modul query per resource:** 20 call site `useQuery` inline di halaman publik dan admin diganti hook dari `src/lib/queries/` (`articles`, `books`, `gallery`, `categories`). Sebelumnya daftar artikel yang sama diambil dengan 3 `staleTime` berbeda dan 2 bentuk key berbeda tergantung halaman mana yang meminta; daftar buku dengan 3 kebijakan retry berbeda. Kini key, URL, tipe envelope, dan kebijakan cache diputuskan satu kali per resource. Tipe envelope lokal yang diketik ulang (`GalleryListResponse` 2x, `AdminBookListResponse`) ikut hilang.
- **Akses D1 di balik store per tabel:** SQL tersebar di 74 call site `prepare()` termasuk di `lib/seo-meta.ts`, `lib/spa-route-status.ts`, dan `routes/sitemap.ts`. Kini ada `worker/stores/` (articles, books, gallery, categories) plus `lib/query-helpers.ts` untuk clamp paginasi (dulu 5 salinan) dan pembangun UPDATE dinamis (dulu 3 salinan). Kebijakan visibilitas publik yang dulu ditulis ulang di 13+ tempat dalam dua bahasa kini tinggal satu konstanta per tabel. Dua aturan itu tetap dipisah: artikel toleran `status IS NULL`, buku tidak.
- **Pipeline hi-res masuk ke seam rendering:** `useBookPageRendering` dulu mengembalikan `activeRenderTaskRef` dan `isFlippingRef`, jadi orchestrator memakai keduanya untuk menjalankan pipeline render kedua sepanjang 140 baris dengan cap skala dan format gambar berbeda. Kini kebijakan pembatalan, gerbang flip, dan masa hidup blob dimiliki satu modul. `CleanFlipbookReader` turun dari 547 ke 357 baris.
- **Aritmetika spread pembaca:** `spreadStep`, `atEnd`, `pageLabel`, dan daftar halaman terlihat dulu disalin di tiga komponen (penyebab bug tombol Next pada buku dua halaman). Kini di `flipbook-spread.ts`, bersama `flipbookConfig` yang memegang 20 prop `HTMLFlipBook` yang dulu identik di dua view kecuali 5 nilai.
- **Seam mutasi admin:** `useAdminMutation` (`src/lib/admin-mutation.ts`) memegang satu pola tulis admin: jalankan request, toast hasilnya, invalidasi setiap resource terdampak. Enam halaman (`AdminBooksPage`, `AdminGalleryPage`, `AdminDashboardPage`, `AdminStoragePage`, `AdminErrorsPage`, `ArticleEditorPage`) tidak lagi menulis ulang pola itu sendiri. Invalidasi jadi properti mutasi, bukan properti halaman pemanggilnya, jadi pemanggil baru tidak bisa lupa. `ArticleEditorPage` kehilangan 3 flag loading manual, diganti `isPending`.
- **Agenda Hari Suci vs mesin carousel:** `UpcomingEventsSection` (637 baris, hanya ~31 baris logika agenda) dipecah: geometri rail + pelacakan pointer ke `use-timeline-rails.ts`, logika tanggal dan indeks snap ke `event-timeline.ts` (murni), node timeline ke `TimelineNode.tsx`. Komponen sisanya komposisi, dan menerima `events` + `now` sebagai input.
- **Layout pembaca satu algoritma:** `computeZoomLayout` di `FlipbookZoomView` adalah salinan `computeLayout` dengan konstanta berbeda, plus `DEFAULT_PAGE_RATIO` dan ambang landscape yang ditulis ulang (dengan komentar yang mengakui duplikasi). Keduanya kini lewat `fitPages` di `book-reader-layout.ts` dengan varian `inline` dan `zoom`, jadi tidak bisa bergeser diam-diam.
- **Matematika gesture pembaca:** `mobile-gesture.ts` menjadi `reader-gesture.ts` karena kini melayani mobile dan overlay zoom. `clampPan` dan `focalTranslate` versi zoom (rumus identik, tidak diuji) diganti pembungkus tuple `clampPanToSelf` dan `focalTranslate` di atas fungsi yang sudah diuji.
- **Satu komponen halaman flipbook:** `ZoomFlipPage` adalah duplikat `FlipPage` (~50 baris, beda hanya warna placeholder), lengkap dengan tipe registry paralel. Keduanya kini `FlipPage.tsx` dengan prop `surface`, dan satu `PageImageRegistry`.

### Added
- **`CONTEXT.md`:** glosarium domain (Artikel, Buku, Hari Suci, Envelope NDHARMA, dll) plus kosakata arsitektur, termasuk aturan visibilitas publik dan kejanggalan yang sudah ada (route campur dua bahasa, kolom D1 campur konvensi).
- **Tes untuk logika yang sebelumnya tidak terjangkau:** `computeLayout` dan `computeZoomLayout` (16 tes, termasuk aturan spread yang dulu merusak tombol Next pada PDF landscape), `flipbook-spread` (15), `event-timeline` (13), kesepakatan key vs URL untuk semua modul query (12), route galeri (10, termasuk tiga jalur CSRF), route kategori (9, dulu mustahil dijalankan), `useAdminMutation` (8), pembungkus gesture (7), dan `UpcomingEventsSection` kini bisa menyatakan copy tanggal dengan jam yang diinjeksi. Total suite 202 ke 271 tes.
- **Route galeri dan kategori akhirnya bisa dites:** fake D1 bersama mencocokkan string SQL dan hanya punya cabang di `.all()`, jadi `first()` melempar `Unhandled SQL` begitu store memakai teks query yang sama untuk baca satu baris. `first()` kini mendelegasikan ke cabang `all()`, dan tes route baru menyubstitusi store (dua adapter: D1 di produksi, in-memory di tes) alih-alih mengemulasi SQLite.
- **robots.txt (SEO ops):** Worker `GET /robots.txt` (`buildRobotsTxt`) memaksa `Sitemap:` + `Disallow: /admin` `/api`, agar tidak tertimpa Cloudflare Managed robots di Assets.
- **A11y focus ring global:** `ui/button.tsx` tidak punya `focus-visible:ring` sama sekali, jadi semua tombol publik + admin mengandalkan outline default browser. Base class kini `focus-visible:ring-2 ring-brand-accent ring-offset-2`, plus `transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out` agar `active:scale-[0.98]` tidak menyentak.
- **A11y tombol ikon admin:** 5 tombol icon-only tanpa nama aksesibel (2 di antaranya destruktif) kini punya `aria-label` kontekstual berisi judul artikel/buku: edit + hapus di `AdminDashboardPage`, salin link + edit + hapus di `AdminBooksPage`. Ikon di dalamnya `aria-hidden`.
- **Touch target form:** `ui/input.tsx` dan `ui/select.tsx` naik dari `h-9` (36px) ke `h-11`, memenuhi token `spacing-touch` 44px yang sudah ada. Border pindah dari `border-input` ke `border-brand-accent/25`, focus state `ring-2 ring-brand-accent/30` + pergeseran warna border. Berdampak ke seluruh dialog `AdminBooksPage`.
- **Hairline ganda admin:** `border rounded-lg` di dalam `Card` yang sudah ber-border (`AdminDashboardPage`, `AdminBooksPage`) menghasilkan dua garis datar bertumpuk, bukan lapisan konsentris. Wrapper kini `overflow-hidden rounded-lg` saja.
- **Filter kategori melayang di `/blog`:** bar filter + pencarian tidak lagi `sticky top-20 z-30` dengan latar `/90` + `backdrop-blur-md`. Saat digulir, bar menempel di bawah header dan kartu artikel terlihat menembus di belakangnya (efek overlay). Kini bar mengalir bersama konten dengan latar solid `bg-brand-background`.
- **Repaint GPU dari blur:** hapus `backdrop-blur` dari 4 badge non-fixed di dalam kartu yang menggulir (`BlogPage`, `BooksPage`); opasitas latar dinaikkan agar keterbacaan tetap.
- **Viewport jump iOS Safari:** `min-h-screen` ke `min-h-[100dvh]` di 7 halaman (`BlogPage`, `GalleryPage`, `BooksPage`, `NotFoundPage`, `PrivacyPage`, `OfflineBooksPage`), menyamakan dengan `min-h-svh` yang sudah dipakai `AdminLoginPage`. `NotFoundPage` sebelumnya menumpuk `min-h-screen` di wrapper dan `Container`, kini hanya di `Container`.

## [1.5.0] - 2026-07-25

### Fixed
- **SPA crawlable body:** `injectSeoMeta` mengisi `#root` dengan H1, deskripsi, nav internal (Home/Blog/Gallery/Buku/About), dan gambar ber-alt; `index.html` shell + `hero-lcp` alt agar audit non-JS tidak lagi "H1 missing / ~1 words / 0 links".

### Removed
- **Dead code (knip):** hapus `ImageInserterDialog`, `ui/progress`, `use-mobile`; deps `@radix-ui/react-progress` + `react-photo-album`; drop `isStr`, `preloadImage`, `extractImageUrls`, type `PuraEvent`; unexport `requireAuth` + analytics recent shapes internal ke `AnalyticsOverview`.

### Changed
- **Admin login UI:** hybrid Ritual Soft (panel kiri deep + lattice/vignette) + gate card C (card surface mengambang, corner gold, toggle kata sandi); auth/reCAPTCHA tidak berubah.
- **Deploy scripts:** `deploy-code.sh` / `deploy-code.ps1` kirim `--message` + `--tag` dari git SHA/subject (hindari "message skipped"), parsing Version ID lebih longgar, catatan bahwa tree UI Wrangler + `--yes` tetap non-interaktif.
- **Copy voice:** larangan em dash (`—`) di `AGENTS.md` + global Grok (`~/.grok/AGENTS.md`, `~/.grok/rules/no-em-dash.md`); copy user-facing dibersihkan; detail di `DESIGN.md` § Copy Voice.
- **Home Hari Suci:** timeline peziarah (eyebrow + detail kiri, waypoint kanan); progress line diukur ke pusat node aktif (bukan `scrollProgress` kasar), drag tanpa lag CSS, settle/click soft 300ms.
- **Home Artikel & Wawasan:** layout editorial featured + list (featured kiri, daftar kanan, CTA “Lihat semua artikel”) mengikuti redesign clean.
- **Home Pustaka Digital:** copy kiri + cascade cover kanan, CTA “Buka Pustaka” / “Baca Offline” — bukan grid 4 kolom.
- **Agent tooling:** retire CodeGraphContext / ladybugdb; switch code-graph MCP to `codebase-memory-mcp` (Grok `config.toml` + `AGENTS.md` / `ARCHITECTURE.md`).
- **Home agenda cards:** kartu “Agenda & Upacara Terdekat” memakai layout card padat (tanggal besar + badge + judul) ala branch arena, dengan token brand (`brand-surface` / `brand-saffron` / `brand-accent`) — bukan palet apple/glass global.
- **Gallery UI/UX:** ubah `/gallery` menjadi editorial archive—desktop menampilkan lima momen acak dengan panel expand-on-hover sebelum koleksi dibuka, koleksi memakai grid persegi reguler yang rapi, dan pagination bernomor memuat 10 foto per halaman tanpa menumpuk seluruh koleksi.
- **Admin UI/UX:** rombak navigasi admin ke `AdminLayout` bersama — sidebar kiri (desktop) + drawer (mobile) dengan active state, menghapus header "Kembali/Beranda/Keluar" duplikat di 8 halaman. Header halaman distandarkan via `AdminPageHeader` (title + description + actions). Dashboard kini menampilkan stat artikel nyata (total/terbit/draf) menggantikan grid 6 kartu link. Editor artikel mendapat sticky action bar (Simpan Draft/Publikasikan selalu terlihat). Login admin memakai split layout dengan panel identitas pura `bg-brand-deep`. Aksen warna analytics disatukan ke `brand-accent` (hapus cyan/purple/emerald stray).

### Fixed
- **PWA auto-refresh mobile:** ganti `registerType: "autoUpdate"` ke `"prompt"` dan hapus `self.skipWaiting()` di level atas SW — mencegah Service Worker baru mengaktifkan dirinya di tengah sesi dan memicu `location.reload()` otomatis (menyebabkan halaman refresh sendiri 2-5 detik setelah load dan scroll position reset ke atas).
- **Dev React Refresh preamble:** SPA CSP di `localhost`/`127.0.0.1` mengizinkan Vite inline preamble (`'unsafe-inline'` / `'unsafe-eval'` + `ws:`) agar tidak memblokir `@vitejs/plugin-react` HMR. Production tetap hash-pinned.
- **Security hardening:** isolate private/admin responses from Service Worker and HTTP caches; restrict anonymous R2 serving to public image prefixes; cap request bodies before parsing; validate reCAPTCHA hostname; enforce SPA CSP; centralize DOMPurify with SVG namespace defense; update vulnerable runtime and build dependencies to patched releases.
- **Article page mobile chrome:** sembunyikan “Artikel Terkait”, “Artikel Terbaru”, dan “Tentang Pura” di <lg; rapatkan jarak header → “Kembali ke Blog”; breadcrumb hanya `Beranda / Blog` (tanpa judul kecil dobel); separator breadcrumb plain text (bukan SVG), `BreadcrumbItem` tidak lagi `inline-flex` (penyebab teks & `/` tidak sejajar). Admin R2 breadcrumb ikut teks `/`.
- **Article/blog a11y + filter bar:** breadcrumb pakai `text-brand-text-muted` (≥4.5:1) + `min-h-11` tap target; filter kategori di `/blog` sticky fixed di bawah header (tidak lagi hide-on-scroll mengikuti menu utama).
- **Gallery desktop motion:** animasikan lebar top moments melalui target numerik `flexGrow` milik Motion, bukan melompat antar-nilai inline style React.
- **Admin mobile polish:** sticky action bar editor diberi offset `top-[57px]` di <lg agar tidak tertutup top bar mobile; stat cards dashboard jadi 1 kolom di mobile (`grid-cols-1 sm:grid-cols-3`); `min-h-screen` diganti `min-h-svh` di AdminLayout & AdminLoginPage; touch target 44px (`min-h-touch`) untuk item nav sidebar/drawer, tombol hamburger, dan tombol aksi editor.
- **Windows deploy:** jangan perlakukan warning `stderr` Wrangler sebagai kegagalan ketika native exit code tetap 0.
- **Maintenance tooling:** gunakan paket `dompurify` yang terpasang, aktifkan future flags React Router hanya pada test router admin, dan segarkan metadata kompatibilitas browser.
- **Offline book fallback:** buka PDF IndexedDB saat metadata API gagal dan isolasi state PDF/cache per slug.
- **Offline book refresh:** muat blob IndexedDB terbaru ke reader aktif setelah “Perbarui”.
- **PDF raster lifecycle:** serialkan eager/window rendering, revoke URL halaman sebelum overwrite, dan hancurkan loading task pdf.js saat data berubah atau reader unmount.
- **Hero slideshow:** pertahankan rotasi background 5 detik meski pengaturan animasi OS dinonaktifkan.
- **Hero mobile:** stabilkan tinggi viewport agar background tidak tampak membesar/mengecil saat browser chrome berubah ketika scroll.
- **Admin login + console:** restore `/api/admin/*`, require and immediately show reCAPTCHA on production, and remove CSP/preload warnings for inline assets and Cloudflare Web Analytics.
- **Admin content:** article dashboard/editor use `/api/v1/articles`.
- **Header menu motion:** hide/show 500ms soft settle; desktop nav hover lift; mobile sheet ease-out + staggered link entrance.
- **Typecheck (TS 6):** `ignoreDeprecations: "6.0"` on root + app tsconfig so `bun run typecheck` no longer fails on deprecated `baseUrl`.
- **Header hide/show transition:** animasi scroll-hide header kembali lewat `translate3d` CSS (bukan Tailwind `--tw-translate-y` yang sering snap setelah framer-motion dihapus); rAF scroll + reset visible on route change.
- **SEO (homepage Assets bypass):** `assets.run_worker_first: true` so `/` goes through Worker `injectSeoMeta` + HTML security headers (canonical, OG, HSTS, CSP) instead of raw `index.html`.
- **SEO title double-escape:** `inject-seo` no longer pre-escapes title text (`Blog &amp;amp; Artikel` → `Blog & Artikel`).
- **SEO meta length:** clamp title ≤60 / description ≤160 in `resolveSeoMeta` (long article excerpts no longer flood snippets).
- **SERP error pollution:** public list error UIs use `data-nosnippet` so “Gagal memuat…” is less likely to appear in Google snippets.
- **JSON-LD `@id`:** break circular `seo-meta` ↔ `json-ld` init so publisher id is `https://ngesti-dharma.com/#organization` (not `undefined/#organization`).

### Performance
- **Home scroll paint:** `body` `background-attachment: scroll` (bukan `fixed`) agar gradient tidak recomposite tiap frame; `OptimizedImage` load reveal hanya opacity (hapus blur/scale filter); hero slideshow pause via IntersectionObserver saat off-screen.
- **PDF download memory:** prealokasi buffer dari `Content-Length`, tolak response terpotong/berlebih, dan pertahankan concat sebagai fallback tanpa header.
- **Offline book cards:** lewati lookup IndexedDB dan BroadcastChannel per kartu karena `BooksPage` sudah menyinkronkan `cachedSlugs` secara terpusat.
- **Book covers:** stream body R2 langsung ke response Worker tanpa `arrayBuffer()`.

### Added
- **SSR JSON-LD:** Organization (home), BlogPosting + BreadcrumbList (articles), Book + BreadcrumbList (books) injected in HTML head.
- **Trailing-slash 301:** strip trailing slashes on public paths (`/blog/` → `/blog`).
- **Book reader crawlable summary:** `sr-only` title/description block for PDF-only pages.
- **Admin R2 storage:** `/admin/storage` browse/preview/delete object; API `GET /api/v1/upload/objects` (prefix + cursor + delimiter); harden `DELETE /upload/image/*` path validation; badge **on/off** (terpakai / tidak) dari referensi D1 + folder hero.
- **Linux dev parity:** `scripts/dev-all.sh` + `bun run dev:all:sh`; `analyze`/`build:analyze` lintas-platform (`xdg-open`/`open`/`start`); `SETUP-LINUX.md` (catatan setup dual-OS); pin `esbuild@0.28.1` (+ overrides) karena binary 0.27.x SIGSEGV di Fedora 44.

### Changed
- **Book reader maintenance:** pecah lifecycle/rendering reader, route buku Worker, dan regression suite per domain agar setiap file tetap di bawah batas 600 baris tanpa mengubah perilaku.
- **Toasts:** replace Sonner UI with `goey-toast` (morphing notifications); mount via `src/components/ui/goey-toaster.tsx`; peer `framer-motion`; direct `sonner` dep removed.
- **Home hero SEO:** H1 = “Pura Ngesti Dharma”; tagline “Keheningan Dalam Dharma” as subtitle; body copy mentions Sumberjo/Banyuwangi; hero slide `alt` from slide data.
- **Listing meta descriptions:** blog / buku / gallery expanded toward ~150–160 chars (client + SSR).
- **Book cover upload:** `BookFileUploader` compress client-side (WebP, max 0.5MB / 1600px) sebelum `POST /books/upload/cover` — samakan path gallery; cover lama di R2 tidak di-reprocess.
- **Perf (PSI 90+):** beranda eager-load (`main.tsx`); hero `placeholderData` + lazy slide 2+; font subset `display=optional`; carousel tanpa framer-motion + reserved height; section bawah fold lazy; cover buku via `cdn-cgi`; endpoint `POST /api/v1/analytics/web-vitals` (204).
- **UI/UX audits:** execution plan anti-slop + open findings recorded in `UI_UX_ANTI_SLOP_PLAN.md`; previous audit set `Card` default `rounded-lg`, hero `min-h-[100dvh]`, reduced Padma repetition, added homepage empty/error states, removed dark mode, and deleted 28 unused shadcn components.

### Added
- **Kebijakan Privasi:** `/privacy` (faktual: Cloudflare, web-vitals, Disqus, reCAPTCHA admin, offline buku, error report); tautan footer; sitemap.
- **HTTP SPA 404:** worker set status 404 untuk path publik tidak dikenal + artikel/buku hilang (shell SPA tetap, meta `noindex`); `worker/lib/spa-route-status.ts`.
- **Client 404:** route `*` → `NotFoundPage` (beranda + halaman sebelumnya, `noindex`) — unknown URL tidak lagi lewat error-reporting UI.

### Changed
- **Public card grammar (slice 1):** `HomeArticlesSection` + About Visi/Misi — image/typography + saffron rule, less surface+border+shadow containers.
- **Public card grammar (slice 2 / Blog):** listing featured+grid tanpa surface/shadow; filter kategori underline (bukan pill); kategori label teks.
- **a11y copy residual:** `aria-label` hero → “Bagian utama”; fallback alt galeri → “Foto galeri”.
- **Events UI:** flatten card elevation; pagination = labelled buttons (`role=group`), bukan orphan `tab`/`tablist`.

### Fixed
- **Footer nav:** tambah `Buku` + `About` (lima rute primer); `theme-color` → `#B88A1F` (`brand-accent`). Tidak menambah tautan privacy/terms tanpa salinan disetujui.
- **Contrast (public text):** tautan/label normal di permukaan terang pakai `brand-primary` alih-alih `brand-accent` (gold tetap untuk dekorasi, border, dan teks di permukaan gelap).
- **Gallery errors:** tombol “Coba Lagi” (bukan teks pasif); empty state tetap terpisah.
- **Books empty:** CTA “Ke Beranda” menggantikan “Kembali ke Blog” yang tidak relevan.
- **PageLoader a11y:** `role="status"` + teks “Memuat halaman…” untuk screen reader.
- **Blog list errors:** tampilkan “Gagal memuat artikel” + “Coba Lagi” (bukan empty state); hapus overlay `/noise.png` yang hilang di production.
- **Admin login overlay:** hapus `#hero-lcp` (fixed fullscreen di `index.html`) di non-home routes — form `/admin/login` tertutup background hero.
- **Admin login:** UI ikut `RECAPTCHA_ENABLED` via `GET /api/admin/login-config` (prod `false` → captcha tidak wajib); toast menampilkan error server (termasuk rate-limit).
- **Audit 2026-06-28 (ponytail):** keamanan — JSON-LD escape `<` (S1); visitor tracking atomik `INSERT OR IGNORE` + `UPDATE` (S2); rate-limit upsert `RETURNING` (S3); error reporter strip query/hash URL (S4); guard `payload.exp` tipe (S6); dokumentasi sid non-revokable (S5).
- **Audit 2026-06-28:** admin — GalleryEditorForm reset add-mode (C1); ArticleEditor `form.reset` sebelum navigate (C2); RichTextEditor anchor bullet Word (C3); copyPublicLink try/catch (C5); BookFileUploader commit pdfKey pasca-konversi (C8); kategori via TanStack Query (P5); MobilePreview memo+useMemo (P4).
- **Audit 2026-06-28:** perf/bersih — cover buku lazy (P1); hero preload srcset selaras `SRCSET_WIDTHS` (P2); OptimizedImage log DEV-only + reload via state (P3/C7); gallery limit 7 (P7); hapus dead code (D1–D9); `articles` pagination guard (C4); migrasi `idx_articles_created` (P6); prune `rate_limits` expired; BroadcastChannel close defer (C6).

### Added
- **Hero background slideshow**: `GET /api/v1/hero-backgrounds` lists `body/hero-bgn/` di R2; beranda crossfade 4 detik, fallback ke gambar hero lama jika folder kosong.
- **Hero AVIF load fix**: hero background skip `cdn-cgi/image` (AVIF → 415); serve langsung dari `/body/hero-bgn/`.
- **Hero crossfade fix**: ganti `OptimizedImage` dengan `<img loading="eager">` — lazy + opacity internal blok rotasi slide.
- **Hero home immersive**: slideshow 5 detik, `min-h-screen` full-bleed, header transparan di `/` sampai scroll.
- **Beranda Stitch** (`feature/stitch-beranda-homepage`): implementasi screen "Beranda — Pura Ngesti Dharma" dari Google Stitch Design System.
  - `HomeHeroSection` — hero cinematic centered `min-h-[90vh]`, Padma ornament, headline "Keheningan Dalam Dharma", CTA gold pill "Agenda & Upacara" (`#events`) + "Lokasi Kami".
  - `HomeHeroPanelLegacy` — panel kiri-atas lama disimpan untuk restore; tidak dirender.
  - `HomeArticlesSection`, `HomeBooksSection`, `HomeGallerySection`, `HomeLocationSection` — ekstraksi section dari `HomePage.tsx`.
  - `PadmaOrnament`, `constants.ts`, `home-gallery-utils.ts` — utilitas shared homepage.
- **Error tracking (Layer #12)**: persistensi `error_logs` (D1) dari `POST /api/client-errors` + `app.onError`; retensi `pruneErrorLogs()` (>90 hari, cap 1000); admin API/UI `/admin/errors`; tests `worker/__tests__/errors.test.ts`; docs `ARCHITECTURE.md`.
- **CodeGraphContext MCP**: entry ZCode `mcp.codegraphcontext`; docs `ARCHITECTURE.md` § CodeGraphContext; fix ladybugdb lock Error 33.
- **`db:pull`** (`scripts/db-pull.mjs`): sinkronisasi production → lokal (D1 + R2 cover/PDF, opsi `--with-pages`).
- **Gallery lightbox judul foto**: migration `0011`, field admin, API POST/PUT, plugin Captions di `GalleryPage`/`HomePage`.
- **Related content API**: `GET /api/v1/articles/:slug/related`; komponen `RelatedArticles` (mounted).
- **`MobilePageReader`** + `mobile-gesture.ts` (11 tests): engine mobile <768px di `CleanFlipbookReader`; pinch/double-tap/drag-pan; navigasi tombol + scrubber.
- **Motion terpusat**: `src/lib/motion.ts` (`fadeUp`, `staggerContainer`, dll.).
- **Audit buku offline**: `docs/offline-books-findings.md`, `docs/superpowers/specs/offline-books-audit-{spec,report}.md`.

### Changed
- **Footer kontak**: alamat satu baris; hapus nomor telepon; pertahankan email `sekretariat@ngesti-dharma.com`.
- **Beranda Stitch** — visual refresh sesuai design system Stitch, fungsi & konten nyata dipertahankan:
  - Hero image: `Sunrise-NgestiDharma.webp` → `hero-pura-ngestidharma.avif` (R2 + preload `index.html`).
  - `HomePage.tsx` disederhanakan (~90 baris) menjadi orchestrator; query TanStack + lightbox tetap di page.
  - Artikel: grid 2-kolom (bukan bento), copy deskripsi Stitch, shadow maroon-tinted.
  - Pustaka Digital: header kiri + link "Lihat Semua Koleksi" kanan, cover `aspect-[2/3]`.
  - Galeri: masonry 7-tile dipertahankan, `rounded-lg` + token Stitch.
  - Lokasi: judul "Lokasi & Kunjungan", layout info kiri / peta kanan; alamat Banyuwangi, etika berkunjung, `LazyGoogleMap` tidak berubah.
  - `UpcomingEventsSection`: `id="events"`, styling kartu Stitch.
  - Scroll halus: tombol hero "Agenda & Upacara" / "Lokasi Kami" → section `#events` / `#location`; `FloatingScrollToTop` via `src/lib/smooth-scroll.ts` — animasi eased 600ms (`requestAnimationFrame`), bukan lompatan instan; hormati `prefers-reduced-motion`.
- **Docs sync**: `ARCHITECTURE.md` (PDF `/read` + IDM envelope, offline flow, `errors.ts`/`book-pdf.ts`, `queryKeys.errorLogs`); `DESIGN.md` (`/admin/errors`, admin shell, copy voice); `Agents.md` (IDM gotchas, admin UI, migrasi 0011); `README.md` hapus link `ROADMAP.md`, arahkan ke root reference docs.
- **Admin audit** (`fix/admin-audit`): (1) kartu artikel → `<Link>` `#artikel`, nav Kembali ke Dashboard/Beranda; (2) lokalisasi ID halaman admin + uploaders/Zod; (3) `stone-*` → token brand, 6 halaman pakai `<Container>`; (4) `MobilePreview` on-brand.
- **`brand-deep`**: `#4A0A0A` → `#1f1712` — `tailwind.config.js`, `DESIGN.md`, prose `pre` ArticlePage.
- **Design audit Fase 2**: GalleryPage, BooksPage, OfflineBooksPage, ArticlePage, BookReaderPage chrome, shared (`ErrorFallback`, `SiteFooter`, `OptimizedImage`, dll.) — token brand + copy ID.
- **Frontend redesign (cultural maximalist)**: token `brand-ink`/`brand-saffron`, font Lora + Cormorant Garamond, `<Container>` + `RootLayout` header/footer, card/ornamen Padma, hero panel kiri-atas, hapus gradient noise.
- **Step 3 evolution**: heading hierarchy AboutPage; padding 3-tier; `fadeUp` Gallery/Article; Maps URL footer.
- **Mobile responsive**: `ArticleSidebar` inline di mobile; AuthorCard/ArticleNavigation/hero polish; lazy image timeout 8s.
- **Landscape PDF raster**: target px per orientasi di `CleanFlipbookReader` (`PORTRAIT_TARGET_PX=1500`, `LANDSCAPE_TARGET_PX=2600`).

### Removed
- **Beranda**: section inline "Tentang Pura Kami" dihapus (konten tersedia di `/about`).

### Fixed
- **Blog/artikel audit** (`fix/blog-article-audit`): hapus duplikat `getTrendingArticles` (== `getLatestArticles`) + list sidebar "Sedang Dibaca" (tak ada metrik view); hapus `readingTime` hardcoded "5 menit baca" di `AuthorCard`; prop `trendingArticles` dihapus dari `ArticleSidebar`.
- **Reader audit** (`fix/book-reader-audit`): tipe props hi-res (`onRequestHiRes`/`hiResImages`) di `FlipbookNormalViewProps`; hapus prop mati `pendingHiResPages` + machinery `forcePendingTick`/`bumpPendingTick` (dead code, affordance tak pernah dirender); guard `onDoubleClick` overlay dari sintetis mouse-after-touch (cegah zoom dobel).
- **IDM / download intercept**: envelope `NDHARMA\0` + `X-Dharma-Reader`; POST `/read`, GET `/pdf` → redirect; client `fetch-book-pdf.ts`; tests terkait.
- **Reader (konsolidasi)**: TDZ `isMobileViewport`; landscape `turnToPage()`; GPU zoom/pan + hi-res `requestHiRes()`; toolbar satu baris + auto-hide mobile; overlay `fixed z-50`; crisp `physicalScale`/`cssScale`; filter vendor nag di error-reporter.

### Performance
- **Artikel sanitisasi** (`fix/blog-article-audit`): `useMemo` hasil `DOMPurify.sanitize(transformContentImages(content))` di `ArticlePage` — tak lagi re-sanitisasi seluruh konten tiap toggle lightbox.
- **Reader memory** (`fix/book-reader-audit`): windowed render desktop (`DESKTOP_RENDER_WINDOW=60`, current ±30) gantikan render-semua-halaman — buku besar tak lagi tahan ratusan blob WebP; worker `/read` stream envelope (`streamPdfWithEnvelope`) gantikan buffer penuh + copy 2× (hindari limit 128MB Worker), Range path tak berubah.
- **Lighthouse 63 → 91**: hapus `pdfjs-dist` dari `manualChunks`; critical CSS inline; CDN icon; `LazyGoogleMap`; hapus delay query HomePage; route `/articles/*`; cache API 300s.
- **Image cache 4h → 1y**: `normalizeImageUrl`, `serveR2Asset`, preload/srcset selaras, `preconnect` ke origin utama.

### Accessibility
- Skip-link + `<main>` di `RootLayout`; hapus duplikat 7 halaman; `ThemeToggle` aria; mobile nav `aria-controls`; `<noscript>` ID.

### Tests
- Related articles/books di `routes.test.ts` (+4); total 54 passed (2 skipped) saat penambahan.

### Removed
- **Dead code cleanup**: `GET /api/v1/books/:slug/related` + `queryKeys.books.related`; `SocialShare.tsx`; `widgets/` (`HinduCalendarWidget`, `VisitorCounterWidget`); deep link `?page=` di `BookReaderPage` (progress tetap via `localStorage`).
- Dead code: `app-sidebar.tsx`, `AppLayout.tsx`, `ui/sidebar.tsx`; CSS `.book-flip`; gradient `rainbow`/`mesh` tailwind.

### Chores
- Format-only cleanup `worker/index.ts`, `validation.test.ts`; untrack `tsconfig.tsbuildinfo`.

---

## [0.8.1] - 2026-05-24

### Security
- Audit + remediasi 13 temuan (`fix(security):`): hapus `/api/admin/login2` + log noise; CORS ditolak → `undefined` (bukan `null`); CSRF Origin/Referer di `requireAuth`; rate-limit IP hanya `CF-Connecting-IP`; `checkRateLimit(failMode)`; `isValidUrl(url, host)`; cookie Secure exact hostname; cap `POST /api/client-errors`; magic-byte verify upload (`core-utils.ts`); CSP JSON ketat + HTML report-only (hash inline `index.html`).
- Fix INSERT/PUT artikel kolom `category`; delete-guard kategori resolve nama dulu.
- Tests: +16 security (`detectMimeFromBytes`, `isValidUrl`, CSRF) — total 50 passed.
- **Operator**: rotasi reCAPTCHA (pernah `VITE_*` di `.env.local`); apply `wrangler.jsonc` manual; set secrets; enforce CSP setelah QA admin/article/login.

---

## [0.8.0] - 2026-05-23

### Added
- **Offline UX**: simpan dari kartu `BooksPage`; banner versi baru di reader; progress bar storage + tombol hapus N terlama (`OfflineBooksPage`).

### Changed
- Untrack `.pi/`, `.pi-lens/`, `.kiro/` dari git + `.gitignore`.

---

## [0.7.3] - 2026-05-23

### Added
- Toolbar inline zoom + `FlipbookZoomView` overlay (zoom/pan/flip); keyboard scrubber; PDF fetch timeout 60s; restore document title.

### Changed
- Drop `react-zoom-pan-pinch` (~33KB); mouse drag = pan di layar penuh; refactor props `FlipbookNormalView`; `fetchpriority` lowercase React 18; cover URL reuse offline; IDM headers di `useOfflineBook`; `BooksPage` limit 50.

### Fixed
- Duplikat Save Offline; wheel zoom tanpa modifier; spread two-page; flexbox clip top/left; test `book-utils` path; ESLint ignore skill dirs.

### Removed
- `react-zoom-pan-pinch`.

---

## [0.7.2] - 2026-05-10

### Fixed
- **Flipbook**: shadow blink (`maxShadowOpacity 0.18`), jitter mid-flip (subscription `PageImageRegistry`), pause render saat flip + cancel task, `flippingTime` 500ms, memo toolbar.
- **Dev/setup**: port 9229 conflict (`inspectorPort: false`); `/admin` 404 (SPA assets); login 500 tanpa `SESSION_SECRET`; migration `0010` books; memo/rAF resize optimizations.

### Changed
- Ekspor tipe registry flipbook; `pageImagesRef` di `CleanFlipbookReader`; README setup PC baru; AGENTS gotchas.

---

## [0.7.0] - 2026-05-09

### Changed
- **Flipbook redesign**: split `CleanFlipbookReader` / `FlipbookNormalView` / `FlipbookZoomView`; scrubber bawah; zoom overlay; Blob URL pipeline; progressive render; ResizeObserver.

---

## [0.6.0] - 2026-05-08

### Added
- **Offline + PWA**: IndexedDB `offline-books.ts`, hooks, `OfflineBooksPage`, `SaveOfflineButton`; SW `injectManifest` + manifest shortcuts; `HEAD` PDF metadata.

### Changed
- AGENTS.md offline/PWA gotchas.

### Fixed
- PDF ArrayBuffer detach (clone `Uint8Array`); `OfflineBanner` tidak sticky (konflik header).

---

## [0.5.0] - 2026-05-07

### Added
- Metadata buku (author/description/category/year); search/filter `BooksPage`; resume reading + progress UI; admin analytics dashboard.

### Performance
- Bounded PDF render (sliding window + blob URLs); fix render loop ref; fullscreen jitter memo.

### Fixed
- HQ zoom race; `initialPage` bounds; `react-pageflip` chunk TDZ.

---

## [0.4.0] - 2026-05-01

### Added
- **Buku digital**: `PdfFlipbook`, `BookReaderPage`, `BooksPage`, `AdminBooksPage`; API books + Range PDF; migration `0008`; nav Buku.

### Performance
- Migrasi TanStack Query; lazy lightbox/charts; cache headers D1; bundle split; `drop_console`.

### Fixed
- `QueryClientProvider`; React Router v7 flags; blank page setelah deploy (cache purge).

### Changed
- Gallery pagination 24; Blog load-more; dev port `3002`, `bun dev:all`.

---

## [0.3.0] - 2025-12-24

### Added
- Widget kalender Hindu + visitor counter; lightbox wheel zoom; `deploy:code`; image transform `?w=&q=&f=`.

### Performance
- R2 cache 1 tahun; `OptimizedImage` srcSet WebP.

### Fixed
- `OptimizedImage` collapsed container + cache detect; scroll-to-top on mount; blog width; nav `min-height` coarse pointer.

### Changed
- Deploy scripts `--env=""`; gallery mobile 2×3; favicon/icon site gold.

---

## [0.2.0] - 2025-12-10

### Added
- Disqus; R2 routes `/uploads/*` `/body/*`; kontak WA; mobile preview editor; AI summary (`POST /api/v1/ai/summary`); kategori dinamis; auto-slug.

### Security
- Admin login: Google reCAPTCHA v2 (ganti Turnstile).

### Changed
- R2 custom domain `img.ngesti-dharma.com`; default light theme; label UI Indonesia; editor 500px.

### Fixed
- Session admin persist; gallery lightbox; Disqus `colorScheme`; Safari image load; validasi URL relatif.

---

## [0.1.0] - 2025-11-19

### Added
- Redesign blog + sidebar widgets; artikel prev/next; domain `ngesti-dharma.com`; Uploadthing CDN auto.

### Changed
- `ArticlePage` single-column; `OptimizedImage` mass-replace; `AuthorCard` compact.

### Fixed
- Padding hero image; sidebar overflow.

---

## Notes

### Roadmap
- Thumbnail strip panel di flipbook reader
- Full-text search untuk artikel dan buku
- Kalender piodalan interaktif
- Trending articles berdasarkan view count (field `views` sudah direncanakan di `Article` interface)

### Template konten bulanan (ops)
Target ringan per bulan (admin `/admin`):
1. **Artikel (1x):** judul faktual + excerpt ≤160 char + kategori + 1 cover; outline 5 subjudul H2.
2. **Galeri (3–5 foto):** `alt` deskriptif (wajib), `title` caption lightbox (wajib isi, jangan kosong).
3. **Buku (opsional 0–1):** PDF + cover WebP; status published; deskripsi singkat.
4. **Hygiene:** cek sitemap memuat slug baru; tidak ada excerpt dengan `&amp;` ganda di editor.
5. **SEO:** setelah publish, Search Console → URL Inspection → Request indexing (home + artikel baru).
