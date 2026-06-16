# Performance Batch 4 — CSS Jank & Build Hygiene (Design)

**Tanggal**: 2026-06-15
**Branch**: `fix/perf-batch-4-css-build`
**Findings covered**: PERF-M7, PERF-M8, PERF-M9, PERF-M10, PERF-L5, PERF-L6, PERF-L8

---

## 1. Konteks

Lanjutan dari Batch 3 (`fix/perf-batch-3-query-routing`). Batch 4 menangani CSS paint jank,
missing inline critical CSS, dan beberapa konfigurasi build yang bisa dikurangi atau
dibersihkan.

**PERF-M11 divalidasi — tidak ada perubahan kode.** Explorasi source menunjukkan bahwa
`body` dan `h1–h6` sudah punya fallback stack lengkap (`system-ui`, `Georgia`, `Times New
Roman`, `serif`). Gap yang disebutkan di audit ("`@font-face` lokal") tidak berlaku karena
font sudah di-load via Google Fonts CDN dengan pola non-blocking (`media="print"` +
`onload`). Tidak ada perubahan kode diperlukan.

**PERF-L4 (`drop_console: true`) divalidasi — bukan bug.** Ini adalah optimasi yang disengaja
untuk production. Tidak ada perubahan.

---

## 2. Tujuan & Non-Goals

**Tujuan**

- M7: Hapus `scroll-behavior: smooth` dari `html` selector. Smooth scroll sudah tercakup
  oleh `@media (prefers-reduced-motion: reduce)` override, tapi lebih clean tanpa global
  `smooth` sama sekali — mencegah scroll jank di perangkat lambat.
- M8: Naikkan breakpoint `background-attachment: scroll` dari `max-width: 1024px` ke
  `max-width: 1366px` agar laptop 1366px juga terhindar dari GPU compositor layer penalty.
- M9: Tambahkan inline critical CSS minimal di `<head>` `index.html` untuk mempercepat FCP
  (menghindari flash FOUC sebelum stylesheet utama load).
- M10: Tambahkan guard eksplisit `mode === 'production'` di `watchDependenciesPlugin` untuk
  dokumentasi intent (meski `configureServer` hook sudah dev-only by Vite design).
- L5: Sederhanakan kondisi logger middleware di `worker/index.ts` dari
  `import.meta.env?.DEV ?? process.env.NODE_ENV === "development"` ke `import.meta.env.DEV`
  — `process.env.NODE_ENV` tidak tersedia di Cloudflare Workers runtime.
- L6: Turunkan `build.target` dari `"esnext"` ke `"es2020"` untuk kompatibilitas browser
  yang lebih luas (audiens Indonesia, beberapa memakai Chrome versi lama).
- L8: Hapus baris `sourcemapExcludeSources: false` yang mati (sourcemap sudah `false`).

**Non-Goals**

- Self-hosting font dengan `@font-face` (M11 — tidak diperlukan, fallback sudah ada).
- Menambah library baru.
- Mengubah worker routes, migrations, atau `package.json` deps.
- Mengubah Tailwind config atau komponen UI.

---

## 3. Daftar Fix

| ID | Severity | Issue | Fix | Lokasi |
|----|----------|-------|-----|--------|
| **PERF-M7** | Medium | `scroll-behavior: smooth` global di `html` → smooth scroll jank di perangkat lambat | Hapus dari `html`, biarkan `@media (prefers-reduced-motion: reduce)` override yang ada | `src/index.css:62` |
| **PERF-M8** | Medium | `background-attachment: fixed` hanya di-override ke `scroll` di ≤1024px → laptop 1024–1366px kena GPU compositor penalty | Naikkan breakpoint ke `max-width: 1366px` | `src/index.css:86` |
| **PERF-M9** | Medium | Tidak ada inline critical CSS → FOUC saat stylesheet CDN belum load | Tambahkan `<style>` minimal di `<head>` | `index.html:49` (sebelum `</head>`) |
| **PERF-M10** | Medium | `watchDependenciesPlugin` tidak punya guard eksplisit `mode !== 'production'` | Tambahkan early return di `configureServer` jika `server.config.command === 'build'` | `vite.config.ts:55` |
| **PERF-L5** | Low | `process.env.NODE_ENV` di worker logger tidak tersedia di CF Workers runtime | Sederhanakan ke `import.meta.env.DEV` | `worker/index.ts:63` |
| **PERF-L6** | Low | `build.target: "esnext"` → potensi syntax tidak didukung browser lama | Turunkan ke `"es2020"` | `vite.config.ts:155` |
| **PERF-L8** | Low | `sourcemapExcludeSources: false` — dead config karena `sourcemap: false` | Hapus baris | `vite.config.ts:169` |

---

## 4. Architecture

### 4.1 CSS Jank (M7 + M8)

```css
/* src/index.css — BEFORE */
html {
    scroll-behavior: smooth;  /* ← REMOVE */
    -webkit-font-smoothing: antialiased;
    ...
}
@media (max-width: 1024px) {   /* ← change to 1366px */
    body {
        background-attachment: scroll;
    }
}
```

Keduanya adalah edit satu baris. `prefers-reduced-motion` override yang ada (`scroll-behavior:
auto !important` di `*`) tetap tidak berubah dan masih relevan untuk komponen yang mungkin
menambahkan smooth scroll via JS.

### 4.2 Inline Critical CSS (M9)

Inline CSS minimal mencakup:
- `body`: background-color, color, font-family, margin
- `#root`: min-height
- Tidak duplikasi Tailwind CSS yang di-load dari stylesheet (bukan class-based override)

```html
<!-- index.html — tambahkan sebelum </head> -->
<style>
  /* Critical above-the-fold styles to prevent FOUC before stylesheet load */
  body {
    margin: 0;
    background-color: #f9f5ee;
    color: #231c15;
    font-family: Inter, system-ui, -apple-system, sans-serif;
  }
  #root {
    min-height: 100vh;
  }
</style>
```

~160 bytes gzip-friendly, tidak konflik dengan Tailwind (class-based).

### 4.3 watchDependenciesPlugin guard (M10)

```ts
// vite.config.ts — di dalam configureServer
configureServer(server: any) {
    if (server.config.command === 'build') return; // dev-only plugin, guard for clarity
    ...
}
```

### 4.4 Worker logger simplify (L5)

```ts
// worker/index.ts — BEFORE:
if (import.meta.env?.DEV ?? process.env.NODE_ENV === "development") {
// AFTER:
if (import.meta.env.DEV) {
```

CF Workers runtime tidak menyediakan `process.env` — `process.env.NODE_ENV` selalu
`undefined` di runtime. `import.meta.env.DEV` diset oleh Wrangler/Vite ke `true` di dev
dan `false` di build production.

### 4.5 Build target (L6) + dead config (L8)

Dua edit satu baris di `vite.config.ts`:
- `target: "esnext"` → `target: "es2020"`
- Hapus baris `sourcemapExcludeSources: false`

---

## 5. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| Hapus `scroll-behavior: smooth` → anchor link/navigasi terasa abrupt | Anchor scroll juga bisa ditambahkan per-element dengan `scrollIntoView({ behavior: 'smooth' })`. Saat ini tidak ada anchor navigation di app (SPA, `window.scrollTo` explicit). `prefers-reduced-motion` reset tetap ada. |
| Naikkan breakpoint M8 ke 1366px → laptop 1366px kehilangan fixed parallax | Ini disengaja — `background-attachment: fixed` membutuhkan GPU compositor layer yang mahal di 1366px. Trade-off diterima. |
| Inline critical CSS conflik dengan Tailwind | Critical CSS hanya target `body` dan `#root` dengan property yang sama (tidak ada class override). Tailwind stylesheet yang load kemudian akan override jika ada konflik. |
| `target: "es2020"` → Vite output lebih besar karena polyfill | Ukuran tambahan minimal — es2020 support >98% browser, polyfill hampir tidak ada. Build output terverifikasi dengan `bun run build`. |
| Worker logger simplify → logger aktif di production | `import.meta.env.DEV` di-set oleh Wrangler — `false` di `wrangler deploy`. Test dengan `bun run build` + inspect output. |

---

## 6. Strategi Verifikasi

| Tahap | Command | Expected |
|-------|---------|----------|
| Lint | `bun lint` | Exit 0 |
| Build | `bun run build` | Sukses, `target: es2020` terlihat di build output |
| Full test | `bun run test -- --run` | All pass |
| Diff | `git diff main --stat` | Hanya file yang disepakati |

---

## 7. Out of Scope

| Batch | Findings |
|-------|----------|
| Batch 5 | PERF-M4–M6, L1, L2, L3, L7 (backend + deps cleanup) |

---

## 8. Commit Strategy

3 commit atomic:

1. `fix(perf): remove scroll-behavior smooth + extend background-attachment breakpoint` (M7, M8)
2. `fix(perf): add inline critical CSS to prevent FOUC + guard watchDepsPlugin` (M9, M10)
3. `chore(perf): simplify worker logger + lower build target + remove dead sourcemap config` (L5, L6, L8)

---

## 9. Referensi

- `docs/plans/2026-06-15-perf-batch-3-query-routing-design.md` — format pendahulu
- `src/index.css:155–165` — `prefers-reduced-motion` block (dipertahankan)
- MDN: `background-attachment: fixed` + compositor layer
- Cloudflare Workers docs: `import.meta.env` vs `process.env`
