# Dharma Sanctuary: Pura Ngesti Dharma

🌐 **Live Site:** [https://ngesti-dharma.com](https://ngesti-dharma.com)

Digital sanctuary for Pura Ngesti Dharma - a modern web experience featuring React frontend on Cloudflare Workers with Hono backend, elegant design, and seamless image management via Cloudflare R2.

## Key Features

- **Stunning Homepage:** Full-screen hero optimized for mobile performance
- **Rich Text Articles:** TinyMCE editor with auto image upload to R2
- **Immersive Gallery:** Masonry layout with lightbox viewer
- **Digital Book Library (Buku Digital):** PDF flipbook reader dengan animasi flip halaman, zoom, fullscreen, thumbnail panel, keyboard navigation, resume reading, dan progress indicators
- **Book Search & Filter:** Cari buku berdasarkan judul/penulis/deskripsi + filter kategori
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
| **Frontend** | React 18.3, React Router v6.30, Vite 7, TypeScript (strict) |
| **Backend** | Hono v4.8+ on Cloudflare Workers |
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
- [Node.js](https://nodejs.org/) v20.19+ or v22.12+ (Required for Vite 7)
- [Cloudflare account](https://dash.cloudflare.com/sign-up)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) authenticated

### Cloudflare Setup

1. **Create D1 Database:**
   ```sh
   wrangler d1 create ngesti-dharma
   ```

2. **Create R2 Bucket:**
   ```sh
   wrangler r2 bucket create ngestidharma-images
   ```

3. **Set Environment Variables** in Cloudflare Dashboard:
   - `ADMIN_PASSWORD` - Admin login password
   - `RECAPTCHA_SECRET_KEY` - Google reCAPTCHA secret key
   - `RECAPTCHA_ENABLED` - Set to `true` in production

### Installation

```sh
git clone https://github.com/asmaraputra/ngesti-dharma-cloudflare.git
cd ngesti-dharma-cloudflare
bun install
```

### Local Development

```sh
bun dev:all
```

Server runs at `http://localhost:3002` (Vite frontend + Hono worker). Frontend hot-reloads, worker rebuilds on changes.

### Database Migrations

```sh
wrangler d1 migrations apply ngesti-dharma --local    # local dev
wrangler d1 migrations apply ngesti-dharma --remote   # production
```

Migration files are in `migrations/` (numbered `0001..0009`).

### Environment Files

Create `.dev.vars` for local development:
```env
ADMIN_PASSWORD=your-dev-password
RECAPTCHA_SECRET_KEY=your-test-key
RECAPTCHA_ENABLED=false
```

Create `.env.local` for frontend:
```env
VITE_TINYMCE_API_KEY=your-tinymce-key
VITE_RECAPTCHA_SITE_KEY=your-site-key
VITE_DISQUS_SHORTNAME=your-disqus-shortname
```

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
│   ├── hooks/                 # Custom hooks (use-theme, use-mobile)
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
```sh
# Windows (PowerShell)
bun run deploy:code

# Linux/Mac (bash)
bun run deploy:code:sh
```

Or manually (cross-platform):
```sh
bun run build
wrangler versions upload
wrangler versions deploy <version-id>@100 --yes
```

### Deploy with Data Sync
```sh
# Windows
bun run deploy:full:win

# Linux/Mac
bun run deploy:full
```

### Wrangler Version Consistency (Windows)

Saat menjalankan deploy via `bun run ...`, PATH Windows bisa memilih Wrangler lama dari Bun shim.

- Script deploy di project ini sudah memaksa penggunaan npm-global Wrangler (`%APPDATA%\npm\wrangler.cmd`)
- Di awal deploy script akan tampil baris `Using Wrangler: ...` dan output `--version`
- Pastikan versi yang tampil sesuai versi terbaru yang terpasang di mesin kamu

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
2. **Authenticate Wrangler:** `wrangler login` (token disimpan di `~/.config/.wrangler/` di Linux, `%USERPROFILE%\.wrangler\` di Windows)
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

## Roadmap & Documentation

- **[ROADMAP.md](./ROADMAP.md)** — Rencana fitur ke depan (bookmark reader, full-text search, PWA, kalender piodalan, dll.)
- **[CHANGELOG.md](./CHANGELOG.md)** — Riwayat perubahan signifikan
- **[AGENTS.md](./AGENTS.md)** — Panduan teknis untuk AI agents & contributor (development patterns, gotchas, deployment workflow)

## License

MIT License - see `LICENSE` file for details.
