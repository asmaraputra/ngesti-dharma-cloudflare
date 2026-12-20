# Dharma Sanctuary: Pura Ngesti Dharma

🌐 **Live Site:** [https://ngestidharma.web.id](https://ngestidharma.web.id)

> Domain lama `ngesti-dharma.com` sudah tidak aktif. Hubungi pengelola lewat
> `sekretariat@ngestidharma.web.id`.

Digital sanctuary for Pura Ngesti Dharma - a modern web experience featuring React frontend on Cloudflare Workers with Hono backend, elegant design, and seamless image management via Cloudflare R2.

## Key Features

- **Homepage:** Split hero with three authentic Pura photos, a compact holy-day timeline, articles, digital books, gallery, and location
- **Quick Access:** Article, agenda, gallery, and temple shortcuts on tablet/desktop; hidden below 768px to save mobile space
- **Pencil Design Refresh:** Local Montserrat fonts, teal/lime palette, refreshed public navigation/footer, and responsive login/admin layouts from `ngesti-dharma.pen`. Admin includes an editorial dashboard, photo/book catalogs, analytics, log review, and storage browser using the existing APIs. Visual contracts live in [DESIGN.md](DESIGN.md); data ownership and query limits are documented in [ARCHITECTURE.md](ARCHITECTURE.md#admin-workspace).
- **Rich Text Articles:** TinyMCE editor with auto image upload to R2
- **Immersive Gallery:** Masonry layout with lightbox viewer
- **Digital Book Library (Buku Digital):** PDF flipbook reader dengan animasi flip halaman, zoom, fullscreen, thumbnail panel, keyboard navigation, resume reading, dan progress indicators
- **Book Search & Filter:** Cari buku berdasarkan judul/penulis/deskripsi + filter kategori
- **Navigasi baca mobile:** posisi halaman dan input lompat halaman tetap tersedia saat toolbar zoom dilipat; galat PDF menyediakan tombol Coba Lagi. Admin dapat memuat koleksi bertahap dan penyimpanan menunggu unggahan file selesai.
- **Admin Dashboard:** Manage articles, gallery, books, and content
- **Image Optimization:** Client-side compression, lazy loading, responsive srcSet
- **Responsive Design:** Mobile-first, works on all devices
- **AI-Powered Summaries:** Cloudflare Workers AI generates article summaries
- **Mobile Preview:** Real-time iPhone-style preview for articles
- **Dynamic Categories:** User-managed article categories with database storage
- **Comment Section:** Disqus integration with guest/anonymous commenting support

## Technology Stack

| Category | Technologies |
|----------|-------------|
| **Frontend** | React 18.3, React Router v7.18, Vite 8.3, TypeScript (strict) |
| **Backend** | Hono v4.13 on Cloudflare Workers |
| **Database** | Cloudflare D1 (SQLite) |
| **Storage** | Cloudflare R2 (bucket: `ngestidharma-images`, images & PDFs) |
| **Styling** | Tailwind CSS v3.4, shadcn/ui (Radix), Framer Motion v12 |
| **Rich Text** | TinyMCE dengan auto R2 upload |
| **PDF Reader** | `react-pageflip` + `pdfjs-dist` (DPR-aware, blob URL rendering) |
| **State** | Zustand v5, TanStack Query v5 |
| **Forms** | React Hook Form v7 + Zod |
| **Auth** | Google reCAPTCHA v2 |
| **AI** | Cloudflare Workers AI (Llama 3.1 8B Instruct) |
| **Comments** | Disqus (`disqus-react`) |

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) package manager
- [Node.js](https://nodejs.org/) 22.23.4+ pada jalur 22, 24.22.1+ pada jalur 24, atau 26.12.1+ pada jalur 26. Rekomendasi development/build/deploy: Node 24.22.1 LTS sesuai `.nvmrc`; seluruh job CI memakai file yang sama. Node EOL dan versi sebelum patch tidak didukung.
- [Cloudflare account](https://dash.cloudflare.com/sign-up)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) authenticated (`node node_modules/wrangler/bin/wrangler.js login`)

Runtime Node wajib diperbarui untuk [CVE-2026-111497 (Node2Shell)](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases); `bun install` atau `npm audit fix` tidak mengganti binary Node. Dengan nvm di Linux/macOS, jalankan `nvm install` lalu `nvm use` dari root proyek. Di Windows, instal versi pada `.nvmrc` melalui installer resmi atau version manager, lalu buka terminal baru. Verifikasi `node -p "process.version + ' ' + process.execPath"` sebelum build/deploy; `engines` dan `.nvmrc` tidak otomatis mengganti Node aktif.

Backend production memakai Cloudflare Workers (V8/workerd), bukan server Node.js. Flag `nodejs_compat` menyediakan API kompatibel, bukan memilih versi Node production. Patch runtime Cloudflare dikelola penyedia; versi Node lokal atau build sukses bukan bukti status patch production. Runtime internal JavaScript actions GitHub juga dikelola runner dan tidak diganti oleh `actions/setup-node`; periksa pembaruan runner serta versi runtime action secara terpisah.

### Setup di PC Baru (Lengkap)

Ikuti langkah-langkah ini secara berurutan setiap kali setup di device baru.

> **Linux:** working copy disarankan di filesystem native (mis. `~/coding/`), **bukan** di mount NTFS HDD Windows. Jangan salin `node_modules` dari Windows. Catatan dual-OS: lihat `SETUP-LINUX.md`.

#### 1. Clone & Install

```sh
# Prefer: clone via GitHub CLI (sudah login)
gh repo clone asmaraputra/ngesti-dharma-cloudflare ~/coding/ngesti-dharma-cloudflare
cd ~/coding/ngesti-dharma-cloudflare
bun install
```

Atau:

```sh
git clone https://github.com/asmaraputra/ngesti-dharma-cloudflare.git
cd ngesti-dharma-cloudflare
bun install
```

#### 2. Buat file `.dev.vars` (backend secrets)

File ini tidak di-commit. Buat manual di root project (atau salin dari mesin Windows yang sudah setup):

```env
ADMIN_PASSWORD=password-dev-kamu
RECAPTCHA_SECRET_KEY=<google-recaptcha-test-secret-key>
RECAPTCHA_ENABLED=false
SESSION_SECRET=dev-secret-key-ngesti-dharma-minimal-32chars
```

> `RECAPTCHA_SECRET_KEY` di atas adalah Google test key — aman untuk dev.
> `SESSION_SECRET` wajib ada, minimal 32 karakter, boleh string apapun untuk dev.

#### 3. Buat file `.env.local` (frontend env)

```env
VITE_RECAPTCHA_SITE_KEY=<google-recaptcha-test-site-key>
VITE_TINYMCE_API_KEY=<your-tinymce-api-key>
VITE_DISQUS_SHORTNAME=<your-disqus-shortname>
```

> `VITE_RECAPTCHA_SITE_KEY` di atas adalah Google test key — selalu valid untuk dev.

#### 4. Salin `wrangler.jsonc`

File ini di-gitignore karena berisi account ID dan secret keys. Salin dari PC lain via secure channel (password manager, dll.), atau minta dari anggota tim.

#### 5. Apply semua database migrations

```sh
# Apply semua migration schema ke local D1 (0001..0012)
for f in migrations/schema/0*.sql; do
  wrangler d1 execute ngesti-dharma --local --file "$f"
done
```

Atau satu per satu:

```sh
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0001_init_schema.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0002_seed_data.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0003_add_rate_limits_and_error_logs.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0004_add_indexes_and_constraints.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0005_add_article_category.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0006_add_article_status.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0007_add_visitor_counter.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0008_create_books.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0009_add_book_metadata.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0010_add_book_page_images.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0011_add_gallery_title.sql
wrangler d1 execute ngesti-dharma --local --file migrations/schema/0012_add_articles_created_index.sql
```

> **Penting:** Jangan gunakan `wrangler d1 migrations apply` — command itu akan mencoba apply file non-schema di folder `migrations/` (backup.sql, dll.) yang akan error. Jalankan file schema satu per satu seperti di atas.

Verifikasi semua kolom `books` sudah ada:
```sh
wrangler d1 execute ngesti-dharma --local --command="PRAGMA table_info(books)"
```
Harus ada kolom: `pageImageManifestKey`, `pageImageReady`, `pageImageVersion`.

#### 6. Jalankan dev server

```sh
# Cukup untuk day-to-day (Vite + Cloudflare plugin)
bun run dev

# Atau worker + Vite terpisah:
# Windows:  bun run dev:all
# Mac/Linux: bun run dev:all:sh
```

Buka `http://localhost:3002`. Admin panel di `http://localhost:3002/admin`.

#### 7. (Opsional) Tarik data production → lokal

```sh
bun run db:pull
```

---

### Cloudflare Setup (Pertama Kali / Project Baru)

Hanya perlu dilakukan sekali saat membuat project dari nol:

1. **Create D1 Database:**
   ```sh
   wrangler d1 create ngesti-dharma
   ```

2. **Create R2 Bucket:**
   ```sh
   wrangler r2 bucket create ngestidharma-images
   ```

3. **Set Environment Variables** di Cloudflare Dashboard (Workers → Settings → Variables):
   - `ADMIN_PASSWORD` - Password login admin
   - `RECAPTCHA_SECRET_KEY` - Google reCAPTCHA secret key (production)
   - `RECAPTCHA_ENABLED` - Set `true`
   - `SESSION_SECRET` - Random string panjang untuk signing session token

### Menambah Migration Baru

Saat menambah kolom/tabel baru, buat file di `migrations/schema/` dengan nomor urut berikutnya, lalu:

```sh
# Apply ke local
wrangler d1 execute ngesti-dharma --local --file migrations/schema/XXXX_nama_migration.sql

# Apply ke production
wrangler d1 execute ngesti-dharma --remote --file migrations/schema/XXXX_nama_migration.sql
```

Update juga langkah 5 di atas dengan file migration baru.

## Project Structure

```
├── src/                       # React frontend
│   ├── components/
│   │   ├── books/             # PdfFlipbook, ThumbnailPanel, BookFileUploader
│   │   ├── blog/              # CommentSection, article components
│   │   └── admin/             # Admin UI components
│   ├── pages/
│   │   ├── BooksPage.tsx      # Book library with search & filter
│   │   ├── BookReaderPage.tsx # Immersive PDF reader
│   │   └── admin/             # Admin pages
│   ├── hooks/                 # Custom hooks
│   └── lib/
│       └── book-progress.ts   # localStorage reading progress utility
├── worker/                    # Hono backend (Cloudflare Workers)
│   ├── routes/                # ai, analytics, articles, books, ...
│   ├── middleware/auth.ts     # Auth guard
│   ├── book-utils.ts          # Book validation & parsing
│   └── index.ts               # Worker entry
├── shared/types.ts            # Shared TypeScript types
├── migrations/                # D1 SQL migrations (0001..0009)
├── scripts/                   # Deployment scripts (deploy-code.ps1, ...)
└── public/                    # Static assets
```

## Image Upload & Optimization

Images are stored in Cloudflare R2 with the following optimizations:

| Feature | Implementation |
|---------|---------------|
| Client compression | Max 1MB, 1920px before upload |
| Supported formats | JPEG, PNG, GIF, WebP, AVIF |
| Caching | `Cache-Control: max-age=31536000, immutable` |
| Lazy loading | Intersection Observer via `OptimizedImage` |
| Responsive | srcSet with multiple widths |

### Upload Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/upload/image` | POST | Upload image (multipart/form-data) |
| `/api/images/:path` | GET | Serve image with caching |
| `/api/upload/image/:path` | DELETE | Delete image |
| `/api/upload/list/:folder` | GET | List images in folder |

### AI Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/ai/summary` | POST | Generate article summary (requires title, content) |

### Category Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/categories` | GET | List all categories |
| `/api/v1/categories` | POST | Create new category |
| `/api/v1/categories/:id` | DELETE | Delete category |

### Book Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/books` | GET | List books (pagination, status filter) |
| `/api/v1/books` | POST | Create book (admin) |
| `/api/v1/books/:slug` | GET | Get book detail |
| `/api/v1/books/:slug` | PUT | Update book (admin) |
| `/api/v1/books/:slug` | DELETE | Delete book (admin) |
| `/api/v1/books/:slug/pdf` | GET | Stream PDF dengan HTTP Range support |

## Deployment

> **Note:** Avoid direct `wrangler deploy` for this setup. Use version-based deployment scripts (`versions upload` + `versions deploy`).

### Code-Only Deploy
`bun run deploy` memilih script code-only sesuai OS (PowerShell di Windows, Bash di Linux/Mac).

```sh
# Windows (PowerShell)
bun run deploy:code

# Linux/Mac (bash)
bun run deploy:code:sh
```

Or manually (cross-platform):
```sh
bun run build
node node_modules/wrangler/bin/wrangler.js versions upload
node node_modules/wrangler/bin/wrangler.js versions deploy <version-id>@100 --yes
```

### Deploy with Data Sync
```sh
# Windows
bun run deploy:full:win

# Linux/Mac
bun run deploy:full
```

### Wrangler Version Consistency

Semua script deploy menjalankan `node node_modules/wrangler/bin/wrangler.js`, sehingga versi CLI mengikuti dependency project, bukan Wrangler global atau shim Bun/npm.

- Jalankan `bun install` sebelum deploy; script berhenti jika CLI lokal tidak ditemukan.
- Gunakan Node sesuai `engines` di `package.json`.
- Di awal deploy script tampil `Using Wrangler: node ...` dan hasil `--version`.
- Cek CLI lokal tanpa deploy: `node node_modules/wrangler/bin/wrangler.js --version`.

Script deploy mempertahankan `CI=true` dan memeriksa ketersediaan kredensial sebelum build melalui `auth token --json`; output token dibuang, tidak dicetak. Cache OAuth yang expired dan tidak bisa diperbarui memerlukan login ulang lewat CLI lokal, bukan `--temporary` yang memakai account lain.

Untuk login ulang di PowerShell:

```powershell
Remove-Item Env:CI -ErrorAction SilentlyContinue
node node_modules/wrangler/bin/wrangler.js login
```

Di Bash, jalankan `unset CI` lalu perintah login yang sama. Untuk CI, sediakan `CLOUDFLARE_API_TOKEN` melalui secret environment; saat lokal, variabel ini juga bisa berada di `.env.local` yang di-gitignore. Jangan memakai prefix `VITE_`. Preflight memeriksa ketersediaan/refresh kredensial, bukan membuktikan izin upload atau validitas API token di server.

## Cross-Platform Development (Windows ↔ Linux)

Project ini bisa dikerjakan lintas OS (Windows & Linux) menggunakan Windsurf atau editor lain. Berikut panduan setup-nya.

### Line Endings

File `.gitattributes` sudah dikonfigurasi untuk normalisasi line endings:

- Default: **LF** untuk semua source code (`.ts`, `.tsx`, `.js`, `.json`, `.md`, `.css`, `.sh`, dll.)
- **CRLF** dipaksa untuk script Windows-only (`.ps1`, `.cmd`, `.bat`)
- File binary (gambar, font, PDF) di-skip dari diff/merge

**Saat pertama kali setup di OS baru** (atau setelah `.gitattributes` ditambah), re-normalize working tree:

```sh
git add --renormalize .
git commit -m "chore: normalize line endings"
```

**Git config rekomendasi:**
```sh
# Windows
git config --global core.autocrlf true

# Linux/Mac
git config --global core.autocrlf input
```

### Per-Machine Setup (Wajib di setiap mesin)

1. **Install dependencies:** `bun install` (jangan sync `node_modules` antar OS — native binary berbeda)
2. **Authenticate Wrangler:** `node node_modules/wrangler/bin/wrangler.js login`; OAuth tersimpan di direktori config Wrangler milik user (legacy `~/.wrangler` atau direktori XDG config).
3. **Copy `.dev.vars`** lewat secure channel (password manager, dll.) — file ini di-gitignore, tidak ikut `git pull`
4. **Linux only:** Set executable bit untuk shell script:
   ```sh
   chmod +x scripts/*.sh
   git update-index --chmod=+x scripts/deploy-code.sh
   git update-index --chmod=+x scripts/deploy-with-data.sh
   ```

### Script Mapping per OS

| Task | Windows | Linux/Mac |
|------|---------|-----------|
| Dev server | `bun dev:all` | `bun dev:worker` + `bun dev` (2 terminal) |
| Build | `bun run build` | `bun run build` |
| Lint | `bun lint` | `bun lint` |
| Deploy code | `bun run deploy:code` | `bun run deploy:code:sh` |
| Deploy + data | `bun run deploy:full:win` | `bun run deploy:full` |

> **Catatan:** Script `dev:all` adalah Windows-only (memakai `Start-Process powershell`). Di Linux jalankan worker & frontend di dua terminal terpisah.

### Workflow Pindah OS

1. **Sebelum berpindah:** `git add . && git commit && git push`
2. **Di OS lain:** `git pull && bun install`
3. **Lanjutkan kerja** — `.dev.vars` & wrangler auth sudah ter-setup permanen per mesin

## Kembali ke desain lama

Desain sebelumnya tetap tersedia dalam riwayat Git. Titik acuan yang sudah diverifikasi:

| Commit | Tampilan |
|--------|----------|
| `239472d19` | Sebelum seluruh pembaruan desain pen.dev |
| `360a1baef` | Pembaruan desain publik, sebelum pembaruan login/admin |
| `2fc51f77a` | Pembaruan login dan seluruh workspace admin |

**Untuk membandingkan tanpa mengubah pekerjaan saat ini**, buka versi lama di worktree terpisah:

```bash
git worktree add --detach ../ngesti-dharma-design-lama 239472d19
```

Folder tersebut berisi seluruh kode pada commit lama, bukan hanya desainnya. Dependency, konfigurasi lokal, dan file rahasia yang diabaikan Git tidak ikut disalin. Ini tidak mengubah website production.

**Untuk mengembalikan desain pada kode aktif**, simpan perubahan yang belum di-commit, lalu buat branch dari versi terbaru yang ingin dibatalkan:

```bash
git status
git switch -c rollback/design-lama
```

Pilih **salah satu** langkah berikut, bukan keduanya:

```bash
# Hanya kembalikan login/admin, pertahankan desain publik saat ini
git revert --no-commit 2fc51f77a
```

```bash
# Kembalikan seluruh pembaruan pen.dev, dari commit terbaru ke yang lebih lama
git revert --no-commit 2fc51f77a 360a1baef
```

Revert membatalkan seluruh perubahan dalam commit yang dipilih, termasuk dokumentasi terkait. Perubahan lain di luar kedua commit tersebut dipertahankan. Jika salah satu commit sudah pernah dibatalkan, jangan membatalkannya lagi tanpa memeriksa riwayat. Jika terjadi konflik, ikuti `git status` untuk menyelesaikannya; `git revert --abort` membatalkan proses revert yang sedang konflik.

Periksa diff, jalankan verifikasi, lalu commit dan push branch rollback setelah hasilnya ditinjau:

```bash
git diff --cached
bun lint
bun run build
bun run test -- --run
git commit -m "revert: restore previous design"
git push -u origin HEAD
```

Push hanya memperbarui repository. Untuk menampilkan desain lama di production, integrasikan branch rollback sesuai workflow proyek, lalu gunakan **deploy code only** (`bun run deploy:code` pada Windows atau `bun run deploy:code:sh` pada Mac/Linux), sesuai [Deployment Flow](ARCHITECTURE.md#deployment-flow). Jangan memakai deploy full untuk rollback tampilan: D1 dan R2 tidak perlu dikembalikan. Hindari `git reset --hard` dan force push pada riwayat yang sudah dibagikan.

## Scripts

| Command | Description |
|---------|-------------|
| `bun dev:all` | Start dev server (Vite + worker) di `localhost:3002` |
| `bun run build` | Build frontend + worker untuk production |
| `bun preview` | Preview production build secara lokal |
| `bun lint` | Run ESLint |
| `bun test` | Run Vitest tests |
| `bun run deploy:code` | Build + deploy code only (Windows / PowerShell) |
| `bun run deploy:code:sh` | Build + deploy code only (Linux/Mac / bash) |
| `bun run deploy:full:win` | Build + deploy + sync data (Windows) |
| `bun run deploy:full` | Build + deploy + sync data (Linux/Mac) |
| `bun run db:export` | Export local D1 to `migrations/backup.sql` |
| `bun run db:import` | Import `backup.sql` ke production D1 |

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Stack, data flow, auth, book reader, PWA, security, deployment
- **[SCHEMA.md](./SCHEMA.md)** — Tabel D1, layout R2, riwayat migrasi
- **[DESIGN.md](./DESIGN.md)** — Brand tokens, information architecture, motion, SEO baseline
- **[CHANGELOG.md](./CHANGELOG.md)** — Riwayat perubahan signifikan
- **[AGENTS.md](./AGENTS.md)** — Panduan teknis untuk AI agents & contributor (development patterns, gotchas, deployment workflow)

## License

MIT License - see `LICENSE` file for details.
