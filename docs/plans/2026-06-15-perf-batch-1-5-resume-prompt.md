# Performance Audit Remediation — Full Resume Prompt

> **Gunakan prompt ini untuk melanjutkan semua sisa pekerjaan dari sesi sebelumnya.**
> Sesi sebelumnya sudah selesai **Batch 1 (PERF-C1)** — branch `fix/perf-batch-1-pdf-stability` sudah dibuat dan di-commit (3 files, +111 -16). Sisa: **Batch 2–5**.

---

## 🚀 QUICK START

**Langkah 1**: Baca konteks lengkap di bagian **"STATE AWAL"** di bawah.
**Langkah 2**: Ikuti **WORKFLOW UTAMA** (4 fase).
**Langkah 3**: Eksekusi **Batch 2** (H1, H3, H4) — gunakan template plan + commit message di **BAGIAN BATCH 2**.
**Langkah 4**: Setelah Batch 2 selesai, ulangi pola yang sama untuk **Batch 3, 4, 5** (template tersedia).
**Langkah 5**: Setelah semua batch selesai, jalankan **FASE FINAL** (verification + PR).

---

## STATE AWAL (Baca Dulu)

### Branch & Commit State

```bash
# Current branch
git branch --show-current
# Expected: fix/perf-batch-1-pdf-stability

# Recent commit
git log --oneline -5
# Expected:
# e3fae73 fix(perf): clone PDF buffer before passing to pdf.js getDocument
```

### Repo Context

- **Repo**: `https://github.com/asmaraputra/ngesti-dharma-cloudflare.git`
- **Project**: React + Vite + Hono (Cloudflare Workers) + D1 + R2
- **Branch strategy**: 1 branch per performance concern
- **Commit prefix**: `fix(perf):` / `chore(perf):` / `docs(perf):`
- **Docs**: `AGENTS.md` (wajib baca)
- **Test**: Vitest + happy-dom (`bun run test -- --run <path>`)
- **Lint**: `bun lint`
- **Build**: `bun run build`
- **Perf budget check**: `bun run perf:check`

### Findings (25 total)

Lokasi: `docs/security-audit-remediation-design` branch → `docs/audit-reports/2026-06-14-performance-audit.md` (atau `.tmp-audit/perf-findings.md` di working tree).

**Status**:
- ✅ Batch 1 DONE: PERF-C1 (PDF buffer clone) + PERF-H5 (sudah optimal)
- ⏳ **Batch 2 TODO**: H1 (Disqus eager), H3 (reCAPTCHA eager), H4 (disqusConfig no useMemo)
- ⏳ **Batch 3 TODO**: H2 (route prefetch), M1 (gcTime), M2 (staleTime/refetchOnWindowFocus), M3 (gallery random cache)
- ⏳ **Batch 4 TODO**: M7 (scroll-behavior), M8 (background-attachment), M9 (inline critical CSS), M10 (watchDeps guard), M11 (font fallback), L4 (drop_console note), L5 (logger env), L6 (build target), L8 (dead sourcemap config)
- ⏳ **Batch 5 TODO**: M4 (article SELECT *), M5 (cover N+1), M6 (count OVER), L1 (@fontsource dead), L2 (react-grab DEV-only), L3 (deps → devDeps), L7 (recharts note)

### Batching Strategy (Opsi B - per sub-tema)

| Batch | Sub-tema | Findings | Branch |
|-------|----------|----------|--------|
| **1** | PDF Stability | C1 | `fix/perf-batch-1-pdf-stability` ✅ DONE |
| **2** | Third-Party Lazy-Load | H1, H3, H4 | `fix/perf-batch-2-third-party` |
| **3** | React Query & Routing | H2, M1, M2, M3 | `fix/perf-batch-3-query-routing` |
| **4** | CSS Jank & Build Hygiene | M7, M8, M9, M10, M11, L4, L5, L6, L8 | `fix/perf-batch-4-css-build` |
| **5** | Backend & Deps Cleanup | M4, M5, M6, L1, L2, L3, L7 | `fix/perf-batch-5-backend-deps` |

### Decisions Already Made (JANGAN re-debate)

1. **Sub-pilihan B (defensive clone)** — sudah diimplementasikan di Batch 1, terbukti benar
2. **Test approach 1 (extract pure helper + unit test)** — sudah terbukti, 6 tests pass
3. **Opsi B (per sub-tema batching)** — sudah disetujui
4. **Batch 1 = murni C1 only** — sudah selesai, jangan mix
5. **Tidak ada dev server** — `bun dev` TIDAK BOLEH dijalankan
6. **File < 600 lines** — split jika lebih
7. **No `any` types** — strict TypeScript
8. **No commented-out code**
9. **No documentation files** (kecuali design doc + plan untuk batch baru, mengikuti pola Security)
10. **No `console.log` left behind**

---

## WORKFLOW UTAMA (4 FASE per Batch)

### FASE 1: Research & Validation

**Untuk setiap finding di batch yang akan dikerjakan:**

1. **Baca AGENTS.md** (jika belum baca di sesi ini) — `D:/project/ngesti-dharma-cloudflare/AGENTS.md`
2. **Cek file terkait** — baca source code aktual, jangan percaya finding report mentah
3. **Validasi** — apakah finding masih valid? Apakah ada perubahan dari Batch 1?
4. **Riset library** (jika perlu) — gunakan `context7` atau `web_search` untuk pattern terbaru
5. **Catat** — apakah butuh helper function baru? Apakah perlu test? Apakah ada risiko?

**Output FASE 1**: Daftar fix yang akan dilakukan (tabel) + keputusan teknis untuk setiap fix.

### FASE 2: Design Doc + Implementation Plan

**Untuk setiap batch baru:**

1. **Buat design doc**: `docs/plans/YYYY-MM-DD-perf-batch-N-<sub-tema>-design.md`
   - Section: Konteks, Tujuan & Non-Goals, Daftar Fix, Architecture, Risiko & Mitigasi, Strategi Verifikasi, Out of Scope, Commit Strategy, Referensi
   - Lihat contoh: `docs/plans/2026-06-15-perf-batch-1-pdf-stability-design.md`
   - Lihat contoh Security: `docs/security-audit-remediation-design` branch
2. **Buat implementation plan**: `docs/plans/YYYY-MM-DD-perf-batch-N-<sub-tema>.md`
   - Format task-by-task (lihat `2026-06-15-perf-batch-1-pdf-stability.md`)
   - Tulis pure code di plan, bukan pseudo-code

### FASE 3: Eksekusi (Branch + Code + Test)

**Untuk setiap batch:**

1. **Buat branch**:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b fix/perf-batch-N-<sub-tema>
   ```

2. **Install deps** (jika ada dep baru):
   ```bash
   bun install
   ```

3. **Implement**:
   - Edit/create files sesuai plan
   - Ikuti pola: helper functions pure + unit tests, lazy-load via `React.lazy`, `useMemo` untuk derived values, `useCallback` untuk event handlers
   - Untuk lazy-load:
     ```ts
     const ComponentName = lazy(() => import('./ComponentName').then(m => ({ default: m.ComponentName })));
     // Usage:
     <Suspense fallback={<PageLoader />}>
       <ComponentName />
     </Suspense>
     ```
   - Untuk `useMemo`:
     ```ts
     const memoizedValue = useMemo(() => ({ ... }), [dep1, dep2]);
     ```
   - Untuk QueryClient config:
     ```ts
     const queryClient = new QueryClient({
       defaultOptions: {
         queries: {
           staleTime: 5 * 60 * 1000, // 5 min
           gcTime: 10 * 60 * 1000, // 10 min
           refetchOnWindowFocus: false,
           retry: 1,
         },
       },
     });
     ```

4. **Verifikasi**:
   ```bash
   bun lint
   bun run build
   bun run test -- --run
   ```

5. **Commit atomic** (1 commit per batch, kecuali Batch 4/5 yang besar bisa 2-3):
   ```bash
   git add <files>
   git commit -m "fix(perf): <description>

   <body explaining why + what changed>

   Fixes: PERF-X, PERF-Y"
   ```

### FASE 4: Post-Flight Checklist

Untuk setiap batch:
- [ ] `bun lint` → exit 0
- [ ] `bun run build` → success
- [ ] `bun run test -- --run` → all pass
- [ ] `bun run perf:check` → no budget violation
- [ ] No files outside scope
- [ ] No `any` types
- [ ] Files < 600 lines
- [ ] No commented-out code
- [ ] Commit message follows convention

---

## BAGIAN BATCH 2 — Third-Party Lazy-Load (H1, H3, H4)

### Findings Detail

**PERF-H1** — Disqus dimuat eager
- Lokasi: `src/components/blog/CommentSection.tsx:11-30` (static `import { DiscussionEmbed } from 'disqus-react'`)
- Lokasi usage: `src/pages/ArticlePage.tsx`
- Fix: Lazy-load `CommentSection` via `React.lazy` + `Suspense`. Mount saat section mendekati viewport via IntersectionObserver (advanced).
- File edit: `src/components/blog/CommentSection.tsx` (export as default), `src/pages/ArticlePage.tsx` (lazy import)

**PERF-H3** — `react-google-recaptcha` eager di admin login
- Lokasi: `src/pages/admin/AdminLoginPage.tsx:10` (static `import ReCAPTCHA from 'react-google-recaptcha'`)
- Fix: Dynamic import saat user fokus password input / submit form
- File edit: `src/pages/admin/AdminLoginPage.tsx`

**PERF-H4** — `disqusConfig` object baru tiap render
- Lokasi: `src/components/blog/CommentSection.tsx:12-18`
- Fix: Bungkus dengan `useMemo([slug, title, url])`
- File edit: `src/components/blog/CommentSection.tsx`

### Plan (Template — ikuti pola ini)

**Task 1: Add `useMemo` to disqusConfig (H4 — trivial)**
- Edit `src/components/blog/CommentSection.tsx`:
  - Add import: `import { useMemo } from 'react';`
  - Wrap config:
    ```ts
    const disqusConfig = useMemo(() => ({
      url: url || `https://ngesti-dharma.com/blog/${slug}`,
      identifier: slug,
      title: title,
      language: 'id',
      colorScheme: 'light',
    }), [slug, title, url]);
    ```
- Run `bun lint && bun run build`
- Commit: `fix(perf): memoize disqusConfig to prevent Disqus iframe re-mount`

**Task 2: Lazy-load CommentSection (H1)**
- Edit `src/components/blog/CommentSection.tsx`:
  - Add `export default` di samping named export
- Edit `src/pages/ArticlePage.tsx`:
  - Replace static import dengan:
    ```ts
    const CommentSection = lazy(() => import('@/components/blog/CommentSection').then(m => ({ default: m.CommentSection })));
    ```
  - Wrap usage:
    ```tsx
    <Suspense fallback={<div className="h-32" />}>
      <CommentSection slug={slug} title={title} />
    </Suspense>
    ```
- Run verification commands
- Commit: `fix(perf): lazy-load Disqus CommentSection to defer ~100KB third-party script`

**Task 3: Lazy-load reCAPTCHA (H3)**
- Edit `src/pages/admin/AdminLoginPage.tsx`:
  - Remove static: `import ReCAPTCHA from 'react-google-recaptcha'`
  - Add type-only: `import type { ReCAPTCHA as ReCAPTCHAInstance } from 'react-google-recaptcha'`
  - Add state: `const [ReCAPTCHAComponent, setReCAPTCHAComponent] = useState<typeof ReCAPTCHA | null>(null)`
  - Add focus handler on password input:
    ```ts
    const handlePasswordFocus = () => {
      if (!ReCAPTCHAComponent) {
        import('react-google-recaptcha').then(mod => {
          setReCAPTCHAComponent(() => mod.default);
        });
      }
    };
    ```
  - Render conditional:
    ```tsx
    {ReCAPTCHAComponent ? (
      <ReCAPTCHAComponent ref={recaptchaRef} sitekey={siteKey} onChange={setRecaptchaToken} />
    ) : (
      <div className="h-[78px] animate-pulse bg-gray-100 rounded" />
    )}
    ```
- Run verification commands
- Commit: `fix(perf): lazy-load reCAPTCHA on admin login focus to defer ~70KB script`

**Task 4: Verify & Final Commit**
- `bun lint && bun run build && bun run test -- --run`
- Final commit: `chore(perf): verify Batch 2 third-party lazy-load fixes`

### Risiko & Mitigasi

- **Risiko**: CommentSection lazy-load break SEO (Disqus iframe tidak ter-crawl)
  - **Mitigasi**: Disqus content di-load client-side anyway, tidak ada efek SEO
- **Risiko**: reCAPTCHA tidak load cepat saat user submit
  - **Mitigasi**: Trigger lazy-load saat password input focus (sebelum submit)
- **Risiko**: useMemo dependency array salah → stale config
  - **Mitigasi**: Test dengan slug berbeda di dev (manual)

### Expected Output

- 2 file edit: `CommentSection.tsx`, `ArticlePage.tsx`
- 1 file edit: `AdminLoginPage.tsx`
- Bundle reduction: ~100KB (Disqus) + ~70KB (reCAPTCHA) deferred
- Branch: `fix/perf-batch-2-third-party`
- Commits: 3 (H1, H3, H4)

---

## BAGIAN BATCH 3 — React Query & Routing (H2, M1, M2, M3)

### Findings Detail

**PERF-H2** — Tidak ada prefetch route
- Lokasi: `src/main.tsx:40-125` (router setup)
- Fix: Tambahkan prefetch hover/focus pada `<Link>` untuk rute populer
- Approach: Custom `Link` component wrapper atau `useFetcher` pattern

**PERF-M1** — TanStack Query `gcTime` default (5 menit) tidak di-override
- Lokasi: `src/main.tsx:138-145`
- Fix: Set `gcTime` default eksplisit di `QueryClient`

**PERF-M2** — `staleTime` default 2 menit terlalu pendek + `refetchOnWindowFocus: true`
- Lokasi: `src/main.tsx:141`
- Fix: Naikkan `staleTime` default ke 5–10 menit, set `refetchOnWindowFocus: false` global

**PERF-M3** — Gallery `random=true` tidak di-cache
- Lokasi: `src/lib/query-keys.ts:16-18`; `worker/routes/gallery.ts:43-58`
- Fix: Set `staleTime:0` + `gcTime:0` untuk query random galeri (atau `staleTime: Infinity` + `gcTime: Infinity`)

### Plan (Template)

**Task 1: Update QueryClient defaults (M1 + M2)**
- Edit `src/main.tsx`:
  ```ts
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 min (was 2 min)
        gcTime: 10 * 60 * 1000, // 10 min (was default 5 min)
        refetchOnWindowFocus: false, // was true
        retry: 1,
      },
    },
  });
  ```
- Commit: `fix(perf): tune TanStack Query defaults to reduce refetch churn`

**Task 2: Add route prefetch (H2)**
- Option A: Custom Link component dengan prefetch
  ```ts
  // src/components/PrefetchLink.tsx
  import { Link, useFetcher } from 'react-router-dom';
  import { useCallback } from 'react';
  
  export function PrefetchLink({ to, children, ...props }: LinkProps) {
    const fetcher = useFetcher();
    const handlePrefetch = useCallback(() => {
      fetcher.load(to);
    }, [fetcher, to]);
    return (
      <Link to={to} onMouseEnter={handlePrefetch} onFocus={handlePrefetch} {...props}>
        {children}
      </Link>
    );
  }
  ```
- Option B: Manual prefetch dengan dynamic import
- Replace `<Link>` dengan `<PrefetchLink>` di: `SiteHeader`, `BlogPage`, `BooksPage`, `HomePage` (rute populer)
- Commit: `fix(perf): add route prefetch on hover/focus for popular routes`

**Task 3: Configure gallery random query (M3)**
- Edit `src/lib/query-keys.ts`:
  - Tidak perlu ubah query-keys structure
- Edit gallery hook (cari file `use-gallery.ts` atau similar):
  ```ts
  export function useGalleryRandom(params) {
    return useQuery({
      queryKey: queryKeys.gallery.list({ ...params, random: true }),
      queryFn: () => fetchGallery(params),
      staleTime: 0,
      gcTime: 0,
    });
  }
  ```
- Commit: `fix(perf): disable cache for random gallery queries to prevent memory growth`

**Task 4: Verify**
- `bun lint && bun run build && bun run test -- --run`
- Final commit jika ada perubahan tambahan

### Risiko & Mitigasi

- **Risiko**: `refetchOnWindowFocus: false` → data stale saat user kembali ke tab
  - **Mitigasi**: staleTime 5 menit acceptable untuk konten harian
- **Risiko**: Prefetch trigger saat user belum ingin navigasi → bandwidth waste
  - **Mitigasi**: Hanya trigger pada hover/focus (intent signal)
- **Risiko**: Gallery random cache disabled → request lebih sering
  - **Mitigasi**: Random endpoint harus ringan (server-side cache di D1)

### Expected Output

- 1 file edit: `src/main.tsx`
- 1 file NEW: `src/components/PrefetchLink.tsx` (atau extend `Link`)
- 1-3 file edit: usage sites (SiteHeader, BlogPage, BooksPage, HomePage)
- 1 file edit: gallery hook
- Branch: `fix/perf-batch-3-query-routing`
- Commits: 2-3

---

## BAGIAN BATCH 4 — CSS Jank & Build Hygiene (M7, M8, M9, M10, M11, L4, L5, L6, L8)

### Findings Detail

**PERF-M7** — `scroll-behavior: smooth` di `html` memaksa smooth scroll
- Lokasi: `src/index.css:62`
- Fix: Hapus dari `html`, atau set per-element via `scrollIntoView({ behavior: 'smooth' })`

**PERF-M8** — `background-attachment: fixed` di body untuk range 1025–1366px
- Lokasi: `src/index.css:75-90` (breakpoint saat ini `max-width: 1024px`)
- Fix: Naikkan breakpoint ke `max-width: 1366px`

**PERF-M9** — Inline critical CSS tidak ada
- Lokasi: `index.html:69`
- Fix: Tambahkan inline critical CSS minimal (body bg, font-display, layout shell)

**PERF-M10** — `watchDependenciesPlugin` tidak ada guard `mode !== "production"`
- Lokasi: `vite.config.ts:54-89`
- Fix: Tambahkan guard di `configureServer` atau di plugin registration

**PERF-M11** — Font fallback tidak ada (`@font-face` lokal)
- Lokasi: `index.html:35-48`; `src/index.css:69,97`
- Fix: Impor `@fontsource/playfair-display` (sudah di dep tapi tidak dipakai) — atau cukup tambahkan system font fallback (sudah ada sebenarnya)

**PERF-L4** — `drop_console: true` — catatan saja, tidak fix
- Status: ⚠️ Info only, tidak perlu diubah

**PERF-L5** — `logger` middleware cek `import.meta.env?.DEV ?? process.env.NODE_ENV` di Worker
- Lokasi: `worker/index.ts:63`
- Fix: Gunakan hanya `import.meta.env.DEV` (Workers tidak punya `process.env`)

**PERF-L6** — `build.target: "esnext"` — turunkan ke `es2020` untuk audiens Indonesia
- Lokasi: `vite.config.ts:155`
- Fix: Ubah ke `"es2020"` atau gunakan `baseline-browser-mapping`

**PERF-L8** — `sourcemapExcludeSources: false` dead config
- Lokasi: `vite.config.ts:169`
- Fix: Hapus baris (sourcemap sudah `false`)

### Plan (Template)

**Task 1: Fix CSS jank (M7 + M8)**
- Edit `src/index.css`:
  - Hapus `scroll-behavior: smooth` dari `html` (atau pindahkan ke specific class)
  - Ubah `@media (max-width: 1024px)` → `@media (max-width: 1366px)` untuk `background-attachment: scroll`
- Commit: `fix(perf): remove smooth scroll + extend background-attachment breakpoint to 1366px`

**Task 2: Add inline critical CSS (M9)**
- Edit `index.html`:
  - Tambahkan `<style>` di `<head>` dengan critical CSS minimal:
    ```css
    body { margin: 0; background: #f9f5ee; color: #231c15; font-family: Inter, system-ui, sans-serif; }
    #root { min-height: 100vh; }
    ```
- Commit: `fix(perf): add inline critical CSS to reduce FCP`

**Task 3: Guard watchDependenciesPlugin (M10)**
- Edit `vite.config.ts`:
  ```ts
  function watchDependenciesPlugin() {
    return {
      name: "watch-dependencies",
      configureServer(server: any) {
        if (server.config.mode === "production") return; // GUARD
        // ... existing code
      },
    };
  }
  ```
- Commit: `fix(perf): guard watchDependenciesPlugin to dev mode only`

**Task 4: Fix logger middleware (L5)**
- Edit `worker/index.ts:63`:
  ```ts
  // Before:
  if (import.meta.env?.DEV ?? process.env.NODE_ENV === "development") {
  // After:
  if (import.meta.env.DEV) {
  ```
- Commit: `fix(perf): use import.meta.env.DEV in worker logger middleware`

**Task 5: Lower build target (L6)**
- Edit `vite.config.ts:155`:
  ```ts
  // Before:
  target: "esnext",
  // After:
  target: "es2020",
  ```
- Commit: `fix(perf): lower build target to es2020 for older browser support`

**Task 6: Remove dead config (L8)**
- Edit `vite.config.ts`:
  - Hapus baris `sourcemapExcludeSources: false`
- Commit: `chore(perf): remove dead sourcemapExcludeSources config`

**Task 7: Verify**
- `bun lint && bun run build && bun run test -- --run`
- Final commit jika ada perubahan tambahan

### Risiko & Mitigasi

- **Risiko**: `target: "es2020"` → polyfill hilang untuk browser lama
  - **Mitigasi**: es2020 support >95% browser, cukup aman
- **Risiko**: Inline critical CSS menambah HTML size
  - **Mitigasi**: Hanya critical ~200 bytes, gzip-friendly
- **Risiko**: Hapus `scroll-behavior: smooth` → anchor navigation terasa abrupt
  - **Mitigasi**: Smooth scroll bisa ditambahkan per-element dengan `scrollIntoView({ behavior: 'smooth' })`

### Expected Output

- 3 file edit: `src/index.css`, `index.html`, `vite.config.ts`, `worker/index.ts`
- Branch: `fix/perf-batch-4-css-build`
- Commits: 5-6

---

## BAGIAN BATCH 5 — Backend & Deps Cleanup (M4, M5, M6, L1, L2, L3, L7)

### Findings Detail

**PERF-M4** — Article `/:slug` route `SELECT *` termasuk `content`
- Lokasi: `worker/routes/articles.ts:166-172`
- Fix: Pastikan tidak ada loop memanggil detail untuk banyak slug (audit penggunaan)

**PERF-M5** — Books cover/PDF/page endpoints: N+1 potensial
- Lokasi: `worker/routes/books.ts:405-413, 761-800`
- Fix: Serve cover via R2 custom domain dengan URL yang mengandung slug→key mapping

**PERF-M6** — `count(*) OVER()` di setiap list query
- Lokasi: `worker/routes/articles.ts:70-74`; `books.ts:548-552`; `gallery.ts:62-66`
- Fix: Hapus window function jika pagination count tidak ditampilkan di UI

**PERF-L1** — `@fontsource/playfair-display` dead dep
- Lokasi: `package.json:87`
- Fix: Hapus dari dependencies (tidak dipakai)

**PERF-L2** — `react-grab` DEV-only
- Lokasi: `src/main.tsx:3-5`; `package.json:146`
- Fix: Verifikasi package masih terpakai di prod; jika tidak, hapus dep

**PERF-L3** — `baseline-browser-mapping`, `caniuse-lite` di dependencies
- Lokasi: `package.json:122,124`
- Fix: Pindahkan ke `devDependencies`

**PERF-L7** — `recharts` (^3.8.1) — catatan, lazy-loaded jadi aman
- Status: ⚠️ Info only, tidak perlu diubah (sudah lazy)

### Plan (Template)

**Task 1: Audit article detail usage (M4)**
- Cek apakah ada loop yang memanggil `/articles/:slug` untuk banyak slug
- Jika tidak ada, fix hanya dokumentasi (tidak ada code change)
- Jika ada, refactor untuk batch fetch
- Commit: `chore(perf): document article detail SELECT * audit` atau fix sesuai temuan

**Task 2: Remove window function (M6)**
- Cek UI: apakah pagination count ditampilkan?
- Cek `src/pages/BlogPage.tsx`, `src/pages/BooksPage.tsx`, `src/pages/GalleryPage.tsx`
- Jika tidak ditampilkan, hapus `count(*) OVER()` dari query
- Edit: `worker/routes/articles.ts`, `worker/routes/books.ts`, `worker/routes/gallery.ts`
- Commit: `fix(perf): remove count(*) OVER() from list queries if not displayed`

**Task 3: Investigate cover N+1 (M5)**
- Cek apakah list `/books` benar-benar melakukan N+1
- Jika ya, refactor untuk batch fetch atau gunakan R2 custom domain
- Commit: `fix(perf): batch fetch book covers to eliminate N+1` (atau dokumentasi jika tidak ada masalah)

**Task 4: Remove dead deps (L1 + L3)**
- Edit `package.json`:
  - Hapus `@fontsource/playfair-display` (jika L1 fix = hapus dep)
  - Pindahkan `baseline-browser-mapping`, `caniuse-lite` ke `devDependencies`
- Run `bun install`
- Commit: `chore(perf): remove dead fontsource dep + move browser-mapping to devDeps`

**Task 5: Verify react-grab (L2)**
- Cek apakah `react-grab` dipakai di prod (grep usage)
- Jika tidak, hapus dep
- Commit: `chore(perf): remove unused react-grab dep` (jika applicable)

**Task 6: Verify**
- `bun lint && bun run build && bun run test -- --run`
- Final commit jika ada perubahan tambahan

### Risiko & Mitigasi

- **Risiko**: Hapus `@fontsource/playfair-display` → font hilang
  - **Mitigasi**: Font `Playfair Display` di-load via Google Fonts (`index.html`), masih akan bekerja
- **Risiko**: Pindahkan `baseline-browser-mapping` ke devDeps → runtime error
  - **Mitigasi**: Package hanya dipakai di build time (Vite/Browserslist), aman dipindah
- **Risiko**: Hapus window function → pagination count hilang
  - **Mitigasi**: Audit UI dulu, hanya hapus jika count tidak ditampilkan

### Expected Output

- 2-3 file edit: `worker/routes/*.ts` (M4, M5, M6)
- 1 file edit: `package.json` (L1, L2, L3)
- Branch: `fix/perf-batch-5-backend-deps`
- Commits: 3-5

---

## FASE FINAL (Setelah Semua Batch Selesai)

### 1. Push semua branches
```bash
for branch in fix/perf-batch-1-pdf-stability fix/perf-batch-2-third-party fix/perf-batch-3-query-routing fix/perf-batch-4-css-build fix/perf-batch-5-backend-deps; do
  git checkout $branch
  git push origin $branch
done
```

### 2. Create PRs
Buat 5 PRs terpisah (1 per batch) dengan deskripsi:
- Title: `fix(perf): [Batch N] <sub-tema>`
- Body: Link ke design doc + summary of changes + impact (bundle size, perf metrics)
- Reviewer: assign ke maintainer

### 3. Final verification di main
Setelah semua PR merged:
```bash
git checkout main
git pull origin main
bun install
bun lint
bun run build
bun run test -- --run
bun run perf:check
```

### 4. Cleanup
- Hapus branches lokal yang sudah merged
- Hapus stash entry (jika masih ada): `git stash drop`
- Untracked files: review dan commit atau hapus

---

## CRITICAL REMINDERS

⚠️ **JANGAN**:
- Jalankan `bun dev` (TIDAK BOLEH)
- Buat file dokumentasi baru (kecuali design doc + plan untuk batch baru)
- Pakai `any` type
- Hardcode nilai tanpa constant
- Lupa commit message convention (`fix(perf):` / `chore(perf):`)
- Skip verification (lint + build + test)
- Modify file di luar scope batch

✅ **SELALU**:
- Baca AGENTS.md sebelum edit
- Validasi finding terhadap source code aktual
- Extract pure helper jika logic kompleks
- Tulis unit test untuk helper baru
- Verify dengan `bun lint && bun run build && bun run test -- --run`
- Commit atomic (1 concern per commit)

---

## FILE REFERENCES (untuk navigasi cepat)

- `AGENTS.md` — project rules
- `.tmp-audit/perf-findings.md` — full findings list (working tree)
- `docs/plans/2026-06-15-perf-batch-1-pdf-stability-design.md` — design doc template
- `docs/plans/2026-06-15-perf-batch-1-pdf-stability.md` — implementation plan template
- `docs/security-audit-remediation-design` — Security audit reference (format)
- `docs/plans/2026-06-15-seo-batch-1-foundation-design.md` — SEO design doc (format)
- `docs/plans/2026-06-15-seo-batch-1-foundation.md` — SEO plan (format)
- `vite.config.ts` — build config
- `src/main.tsx` — app entry, QueryClient, router
- `src/index.css` — global CSS
- `index.html` — HTML shell
- `worker/index.ts` — Worker entry
- `worker/routes/articles.ts`, `books.ts`, `gallery.ts` — backend routes
- `src/components/blog/CommentSection.tsx` — Disqus
- `src/pages/admin/AdminLoginPage.tsx` — reCAPTCHA
- `src/lib/query-keys.ts` — TanStack Query keys
- `package.json` — dependencies

---

## QUICK COMMAND REFERENCE

```bash
# Branch
git checkout -b fix/perf-batch-N-<sub-tema>

# Verify
bun lint
bun run build
bun run test -- --run
bun run perf:check

# Install
bun install

# Commit
git add <files>
git commit -m "fix(perf): <description>"

# Push
git push origin <branch>

# Status
git status
git log --oneline -5
git branch --show-current
```

---

**END OF PROMPT**

Jika sesi baru dimulai dengan prompt ini, langsung eksekusi **BAGIAN BATCH 2** (Third-Party Lazy-Load) dengan mengikuti **WORKFLOW UTAMA** (4 fase).
