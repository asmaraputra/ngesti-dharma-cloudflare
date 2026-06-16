# Performance Batch 3 — React Query & Routing (Design)

**Tanggal**: 2026-06-15
**Branch**: `fix/perf-batch-3-query-routing`
**Findings covered**: PERF-H2, PERF-M1, PERF-M2, PERF-M3

---

## 1. Konteks

Lanjutan dari Batch 2 (`fix/perf-batch-2-third-party` — H1, H3, H4 third-party lazy-load). Batch 3
menangani dua kategori:

- **React Query defaults** (PERF-M1, M2): `QueryClient` di `src/main.tsx:138` tidak menetapkan
  `gcTime` (default 5 menit) maupun `refetchOnWindowFocus: false` (default `true`). Akibatnya
  setiap kali user kembali ke tab, semua query yang stale (>2 menit) di-refetch ulang — termasuk
  konten yang jarang berubah (artikel, buku, galeri).

- **Route prefetch** (PERF-H2): Nav links di `SiteHeader.tsx` menggunakan `NavLink` biasa tanpa
  prefetch handler. Chunk halaman baru (lazy-loaded) baru diunduh setelah klik, padahal sinyal
  intent (hover/focus) bisa dipakai untuk memulai download lebih awal.

- **Gallery random cache** (PERF-M3): `useQuery` random gallery di `HomePage.tsx:148` sudah
  punya `staleTime: 10 * 60 * 1000`, tetapi tidak menetapkan `refetchOnWindowFocus: false`.
  Saat user kembali ke tab setelah >2 menit (global staleTime), query dianggap stale dan
  di-refetch — mengganti gambar galeri yang sedang ditampilkan dengan set random baru.

> **Catatan `// Do not touch this code`:** User telah mengkonfirmasi bahwa komentar tersebut
> adalah artefak lama. Edit QueryClient diizinkan.

## 2. Tujuan & Non-Goals

**Tujuan**

- M1: Tambahkan `gcTime: 10 * 60 * 1000` ke `QueryClient.defaultOptions.queries` agar cache
  dipertahankan 10 menit (2× staleTime).
- M2: Tambahkan `refetchOnWindowFocus: false` agar konten tidak di-refetch otomatis saat user
  berpindah tab dan kembali.
- H2: Buat `PrefetchLink` component yang membungkus `Link` react-router-dom dan memicu
  `import()` chunk halaman pada hover/focus (mengurangi navigation latency).
- M3: Tambahkan `refetchOnWindowFocus: false` pada query random gallery di `HomePage.tsx` agar
  gambar tidak terganti saat user kembali ke tab.

**Non-Goals**

- Menambah library prefetch eksternal.
- Mengubah worker, build config, atau migration.
- Mengubah query-keys structure.
- Prefetch data API (hanya prefetch JS chunk).

## 3. Daftar Fix

| ID | Severity | Issue | Fix | Lokasi |
|----|----------|-------|-----|--------|
| **PERF-M1** | Medium | `gcTime` tidak di-set → cache expired setelah 5 menit (default) | Tambah `gcTime: 10 * 60 * 1000` | `src/main.tsx:138` |
| **PERF-M2** | Medium | `refetchOnWindowFocus` default `true` → refetch tiap kembali ke tab | Tambah `refetchOnWindowFocus: false` | `src/main.tsx:138` |
| **PERF-H2** | High | Nav links tidak prefetch chunk → latency saat navigasi pertama ke halaman baru | Buat `PrefetchLink` wrapper, ganti `NavLink` di `SiteHeader` | `src/components/PrefetchLink.tsx` (NEW), `src/components/SiteHeader.tsx` |
| **PERF-M3** | Medium | Random gallery re-fetches on window focus → gambar berubah saat user kembali ke tab | Tambah `refetchOnWindowFocus: false` pada query | `src/pages/HomePage.tsx:148` |

## 4. Architecture

### 4.1 QueryClient defaults (M1 + M2)

```ts
// src/main.tsx:138 — minimal addition, no structural change
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,    // 2 min (unchanged)
      gcTime: 10 * 60 * 1000,      // 10 min (was default 5 min) — PERF-M1
      refetchOnWindowFocus: false,  // was true — PERF-M2
      retry: 1,                     // unchanged
    },
  },
});
```

Rasional `gcTime: 10 * 60 * 1000`: menjaga cache 10 menit = 2× staleTime, memungkinkan
navigasi kembali ke halaman yang sudah dikunjungi dalam 10 menit menggunakan cached data
tanpa flash loading. Background refetch tetap berjalan jika data stale, hanya tidak
terpicu oleh window focus.

### 4.2 PrefetchLink (H2)

```
src/components/
├─ PrefetchLink.tsx          ← NEW: Link wrapper dengan prefetch on hover/focus
├─ SiteHeader.tsx            ← EDIT: import PrefetchLink, ganti 5 NavLink nav items
```

Strategi prefetch: `import()` dinamis pada hover/focus. Ini hanya mengunduh JS chunk;
bukan data API. Chunk sudah ter-define oleh `React.lazy` di `main.tsx` — kita hanya
mengulang import statement yang sama lebih awal.

Setiap route public di `navLinks` sudah punya lazy chunk-nya sendiri. `PrefetchLink`
menerima `to` prop, mencari import function dari route map, dan memanggil-nya.

```tsx
// Pemetaan route → lazy chunk importer
const PREFETCH_MAP: Record<string, () => Promise<unknown>> = {
  '/':        () => import('@/pages/HomePage'),
  '/blog':    () => import('@/pages/BlogPage'),
  '/gallery': () => import('@/pages/GalleryPage'),
  '/buku':    () => import('@/pages/BooksPage'),
  '/about':   () => import('@/pages/AboutPage'),
};
```

Prefetch dipanggil sekali per `to` (debounce via `hasCalledRef`), tidak perlu state.

### 4.3 Gallery random cache (M3)

```ts
// src/pages/HomePage.tsx:148 — add one line
const { data: galleryPreview = [], isPending: isGalleryLoading } = useQuery({
  queryKey: queryKeys.gallery.list({ limit: 8, random: true }),
  queryFn: () => api<GalleryImage[]>('/api/v1/gallery?random=1&limit=8'),
  staleTime: 10 * 60 * 1000,
  refetchOnWindowFocus: false, // PERF-M3: random results should not reshuffle on tab return
  enabled: contentQueriesEnabled,
});
```

## 5. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| `refetchOnWindowFocus: false` global → data stale saat user kembali ke tab setelah lama | `staleTime: 2 * 60 * 1000` masih berlaku — query di-refetch saat *navigasi* atau *mount* berikutnya, hanya bukan dari window focus event |
| `gcTime: 10 * 60 * 1000` → lebih banyak memory dipakai untuk cache | 10 menit adalah nilai konservatif dan sudah menjadi rekomendasi TanStack Query untuk `gcTime = 2 × staleTime`. Konten app tidak besar (artikel, galeri, buku). |
| PrefetchLink `import()` dipanggil berkali-kali saat user hover maju-mundur | `hasCalledRef` per instance mencegah duplicate call. Module sudah di-cache browser setelah import pertama. |
| PrefetchLink mengganti `NavLink` → hilang `isActive` styling | `PrefetchLink` menggunakan `NavLink` di dalamnya (bukan `Link`), jadi `className` active tetap berfungsi. |
| Prefetch memuat chunk yang tidak jadi dikunjungi | Hover/focus adalah strong intent signal. Bandwidth overhead minimal (chunk terkecil <10 kB gzip). |

## 6. Strategi Verifikasi

| Tahap | Command | Expected |
|-------|---------|----------|
| Lint | `bun lint` | Exit 0 |
| Build | `bun run build` | Sukses |
| Full test | `bun run test -- --run` | All pass |
| Bundle | `bun run perf:check` | Tidak ada regresi baru (pre-existing failures sama dengan main) |
| Diff | `git diff main --stat` | Hanya file yang disepakati |

Unit test untuk `PrefetchLink` tidak diwajibkan (logika trivial — attach handler yang
memanggil `import()`), tetapi `bun run test -- --run` tetap harus lolos untuk memastikan
tidak ada regresi pada test suite yang sudah ada.

## 7. Out of Scope

| Batch | Findings |
|-------|----------|
| Batch 4 | PERF-M7–M11, L4, L5, L6, L8 (CSS jank + build hygiene) |
| Batch 5 | PERF-M4–M6, L1, L2, L3, L7 (backend + deps cleanup) |

## 8. Commit Strategy

3 commit atomic:

1. `fix(perf): tune TanStack Query defaults — gcTime + refetchOnWindowFocus` (M1 + M2)
2. `fix(perf): add PrefetchLink to defer chunk download on nav hover/focus` (H2)
3. `fix(perf): disable refetchOnWindowFocus for random gallery query` (M3)

## 9. Referensi

- `docs/plans/2026-06-15-perf-batch-2-third-party-design.md` — format pendahulu
- TanStack Query docs: `gcTime`, `staleTime`, `refetchOnWindowFocus`
- `src/main.tsx:20-27` — existing `React.lazy` imports (chunk importer references)
- `src/components/SiteHeader.tsx:11-17` — `navLinks` array
