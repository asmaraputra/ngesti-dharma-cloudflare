# Setup Linux — Ngesti Dharma

Catatan setup dual-OS (Windows 11 ↔ Linux). Working copy Linux: `~/coding/ngesti-dharma-cloudflare`.

## Mengapa tidak develop di HDD Windows?

Path HDD eksternal (contoh: `/run/media/.../DATA-KOP/...`) memakai **NTFS (`fuseblk`)**. Di situ:

- `node_modules` Windows (binary native) tidak jalan di Linux
- symlink / permission sering bermasalah
- I/O lebih lambat

**Gunakan filesystem native Linux** (`~/coding/`). HDD hanya sumber salinan secrets / backup.

## Yang sudah dilakukan (2026-07-12)

| Langkah | Status | Detail |
|---------|--------|--------|
| Buat `~/coding/` | ✅ | Folder proyek Linux |
| Salin source (bukan full HDD) | ✅ | `rsync` dari HDD **tanpa** `node_modules`, `dist`, `.wrangler` |
| Secrets | ✅ | `.dev.vars`, `.env.local`, `wrangler.jsonc` ikut tersalin; mode `600` pada env files |
| `bun install` | ✅ | Fresh install Linux (bindings native Linux) |
| Wrangler lokal | ✅ | via `node_modules` — `wrangler@4.100.0` |
| D1 migrations lokal | ✅ | `0001` … `0012` applied |
| Verifikasi kolom `books` | ✅ | Ada `pageImageManifestKey`, `pageImageReady`, `pageImageVersion` |
| `scripts/dev-all.sh` | ✅ | Parity `dev:all` untuk Mac/Linux → `bun run dev:all:sh` |
| `package.json` scripts | ✅ | `dev:all:sh`; `analyze` / `build:analyze` lintas-platform |
| esbuild override | ✅ | `esbuild@0.28.1` + `overrides` — binary `0.27.x` SIGSEGV di Fedora 44 kernel ini |
| CRLF fix | ✅ | `scripts/performance-check.sh` → LF |
| Docs | ✅ | README setup Linux; AGENTS command table; CHANGELOG `[Unreleased]` |
| Verify | ✅ | `bun lint` exit 0; `bun build` exit 0; `bun run test -- --run` → 98 passed, 2 skipped |
| `db:pull` (prod → lokal) | ⏭ | Dijalankan manual oleh developer |
| `wrangler login` | ⏭ | Sudah dilakukan user (sebelum setup) |
| GitHub CLI login | ⏭ | Sudah dilakukan user (`gh auth login`) |

### Catatan clone GitHub

`git clone https://github.com/...` sempat gagal (belum ada credential di non-interactive shell). Source disalin dari HDD + `.git` history. Setelah `gh auth login`, push/pull bisa lewat:

```bash
cd ~/coding/ngesti-dharma-cloudflare
gh auth setup-git   # once, agar git pakai token gh
git pull origin main
```

Atau clone ulang di masa depan:

```bash
gh repo clone asmaraputra/ngesti-dharma-cloudflare ~/coding/ngesti-dharma-cloudflare
```

## Prasyarat toolchain (mesin ini)

| Tool | Versi / path |
|------|----------------|
| Bun | `1.3.14` → `~/.bun/bin/bun` |
| Node | Target `v24.22.1` LTS dari `.nvmrc`; sebelumnya tercatat `v24.18.0`, versi aktif Linux belum diverifikasi ulang |
| npm | ikut nvm |
| Wrangler | project-local: `./node_modules/.bin/wrangler` (juga lewat `bunx wrangler` / `bun run`) |
| GitHub CLI | `gh` logged in as `asmaraputra` |

Pastikan PATH mencakup Bun (dan nvm bila perlu):

```bash
export PATH="$HOME/.bun/bin:$PATH"
# nvm biasanya sudah di ~/.bashrc
```

Sebelum build atau deploy, jalankan `nvm install` lalu `nvm use` dari root proyek dan verifikasi `node -p "process.version + ' ' + process.execPath"`. Node 24 harus minimal 24.22.1 untuk patch CVE-2026-111497; instalasi dependency tidak memperbarui runtime.

## Perintah harian (Linux)

```bash
cd ~/coding/ngesti-dharma-cloudflare

# Dev (direkomendasikan — Vite + @cloudflare/vite-plugin)
bun run dev
# → http://localhost:3002  |  admin: /admin

# Alternatif: worker wrangler + vite terpisah
bun run dev:all:sh

# Quality gates
bun lint
bun run build
bun run test -- --run

# Data production → lokal (buku, cover, PDF)
bun run db:pull
bun run db:pull -- --dry-run
bun run db:pull -- --with-pages

# Deploy
bun run deploy:code:sh    # code only
bun run deploy:full       # code + data sync
```

## Secrets (jangan di-commit)

| File | Isi (keys saja) |
|------|-----------------|
| `.dev.vars` | `ADMIN_PASSWORD`, `RECAPTCHA_*`, `SESSION_SECRET` |
| `.env.local` | `VITE_RECAPTCHA_SITE_KEY`, `VITE_TINYMCE_API_KEY`, `VITE_DISQUS_SHORTNAME` |
| `wrangler.jsonc` | account / binding Cloudflare |

Semua ada di `.gitignore`. Salin antar mesin lewat channel aman (USB/HDD, password manager), **bukan** lewat git.

Salin ulang dari HDD (jika perlu):

```bash
HDD="/run/media/asmaraputra/DATA-KOP/coding/ngesti-dharma-cloudflare"
DEST="$HOME/coding/ngesti-dharma-cloudflare"
cp "$HDD/.dev.vars" "$HDD/.env.local" "$HDD/wrangler.jsonc" "$DEST/"
chmod 600 "$DEST/.dev.vars" "$DEST/.env.local"
```

## Dual-OS workflow

1. Commit di mesin aktif → `git push origin <branch>`
2. Di mesin lain: `git pull` → jika lockfile berubah, `bun install`
3. Jangan bagikan `node_modules` / `.wrangler` antar OS
4. D1/R2 **lokal** terpisah per mesin; konten production di-pull dengan `bun run db:pull` bila perlu

## Migrasi D1 lokal (referensi)

```bash
for f in migrations/schema/0*.sql; do
  bunx wrangler d1 execute ngesti-dharma --local --file "$f"
done
```

**Jangan** `wrangler d1 migrations apply` (folder `migrations/` berisi file non-schema).

## Gotcha: esbuild 0.27.x SIGSEGV (Fedora / kernel baru)

Di mesin ini (`Linux fedora 7.1.3-200.fc44.x86_64`), binary `@esbuild/linux-x64@0.27.x` crash (`SIGSEGV`). `0.28.1` jalan normal.

Mitigasi di repo:

```json
// package.json
"devDependencies": { "esbuild": "0.28.1", ... },
"overrides": { "esbuild": "0.28.1" }
```

Setelah pull di Linux, jika vitest gagal dengan "The service was stopped" / segfault: `rm -rf node_modules && bun install`.

## Perubahan kode untuk parity Linux

| Path | Perubahan |
|------|-----------|
| `scripts/dev-all.sh` | Baru — mirror `dev-all.ps1` |
| `package.json` | `dev:all:sh`; `analyze` / `build:analyze` cross-platform; `esbuild@0.28.1` + overrides |
| `scripts/performance-check.sh` | Line ending LF |
| `README.md` | Setup Linux, migration 0011–0012, `bun run dev` |
| `AGENTS.md` | Tabel command `dev:all:sh` |
| `CHANGELOG.md` | Entry `[Unreleased]` |
| `SETUP-LINUX.md` | File ini |

## Checklist “siap develop”

- [x] Repo di `~/coding/ngesti-dharma-cloudflare`
- [x] `.dev.vars` + `.env.local` + `wrangler.jsonc`
- [x] `bun install` sukses
- [x] Migrations 0001–0012 lokal
- [ ] `bun run db:pull` (opsional, manual)
- [ ] `bun run dev` → buka `http://localhost:3002` (manual QA)
- [ ] `gh auth setup-git` + `git pull`/`push` teruji
