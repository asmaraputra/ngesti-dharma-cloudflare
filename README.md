# Dharma Sanctuary: Pura Ngesti Dharma

🌐 **Live Site:** [https://ngesti-dharma.com](https://ngesti-dharma.com)

Digital sanctuary for Pura Ngesti Dharma - a modern web experience featuring React frontend on Cloudflare Workers with Hono backend, elegant design, and seamless image management via Cloudflare R2.

## Key Features

- **Stunning Homepage:** Full-screen hero optimized for mobile performance
- **Rich Text Articles:** TinyMCE editor with auto image upload to R2
- **Immersive Gallery:** Masonry layout with lightbox viewer
- **Admin Dashboard:** Manage articles, gallery, and content
- **Image Optimization:** Client-side compression, lazy loading, responsive srcSet
- **Responsive Design:** Mobile-first, works on all devices
- **AI-Powered Summaries:** Cloudflare Workers AI generates article summaries
- **Mobile Preview:** Real-time iPhone-style preview for articles
- **Dynamic Categories:** User-managed article categories with database storage
- **Comment Section:** Disqus integration with guest/anonymous commenting support

## Technology Stack

| Category | Technologies |
|----------|-------------|
| **Frontend** | React 18, React Router v6, Vite, TypeScript |
| **Backend** | Hono v4 on Cloudflare Workers |
| **Database** | Cloudflare D1 (SQLite) |
| **Storage** | Cloudflare R2 (bucket: `ngestidharma-images`) |
| **Styling** | Tailwind CSS v3, shadcn/ui, Framer Motion |
| **Rich Text** | TinyMCE with auto R2 upload |
| **State** | Zustand, TanStack Query v5 |
| **Auth** | Google reCAPTCHA v2 |
| **AI** | Cloudflare Workers AI (Llama 3.1 8B) |
| **Comments** | Disqus (disqus-react) |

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
bun dev
```

Server runs at `http://localhost:3000`. Frontend hot-reloads, worker rebuilds on changes.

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
├── src/                  # React frontend
│   ├── components/       # UI components
│   ├── pages/            # Route pages
│   ├── hooks/            # Custom hooks
│   └── lib/              # Utilities
├── worker/               # Hono backend
│   ├── routes/           # API routes
│   └── index.ts          # Worker entry
├── shared/               # Shared types
├── migrations/           # D1 migrations
└── public/               # Static assets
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

## Deployment

> **Note:** Avoid direct `wrangler deploy` for this setup. Use version-based deployment scripts (`versions upload` + `versions deploy`).

### Code-Only Deploy
```sh
bun run deploy:code    # Windows - automated (recommended)
```

Or manually:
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

## Scripts

| Command | Description |
|---------|-------------|
| `bun dev` | Start dev server |
| `bun run build` | Build for production |
| `bun lint` | Run ESLint |
| `bun run deploy:code` | Build + deploy code only (Windows) |
| `bun run deploy:full:win` | Build + deploy + sync data (Windows) |
| `bun run db:export` | Export local D1 to SQL |
| `bun run db:import` | Import SQL to production D1 |

## License

MIT License - see `LICENSE` file for details.
