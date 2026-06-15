# A11y Batch 1 — Foundation & Landmarks (Design)

**Tanggal**: 2026-06-15
**Branch**: fix/a11y-batch-1-foundation
**Findings covered**: A11Y-C2, A11Y-C3, A11Y-C4, A11Y-C5, A11Y-H6, A11Y-H8, A11Y-M13

## Scope

7 findings A11y (3 Critical + 1 High + 1 Medium + 2 implicit via deletion) yang
membentuk fondasi aksesibilitas: landmark global, skip-link, ARIA completeness
pada kontrol utama, dan cleanup dead code. Semua tanpa library baru.

## Arsitektur

```
src/components/RootLayout.tsx           ← EDIT (skip-link + <main id="main-content">)
src/components/ThemeToggle.tsx          ← EDIT (aria-label + aria-pressed + lucide icon)
src/components/SiteHeader.tsx           ← EDIT (aria-controls + id="mobile-nav")
src/pages/HomePage.tsx                  ← EDIT (hapus skip-link + <main>)
src/pages/BlogPage.tsx                  ← EDIT (hapus skip-link + <main>)
src/pages/ArticlePage.tsx               ← EDIT (hapus skip-link + <main>, pindah className)
src/pages/GalleryPage.tsx               ← EDIT (hapus skip-link + <main>, pindah className)
src/pages/AboutPage.tsx                 ← EDIT (hapus skip-link + <main>)
src/pages/BooksPage.tsx                 ← EDIT (hapus <main>)
src/pages/OfflineBooksPage.tsx          ← EDIT (hapus <main className="flex-1">)
src/components/app-sidebar.tsx          ← DELETE
src/components/layout/AppLayout.tsx     ← DELETE
src/components/ui/sidebar.tsx           ← DELETE (confirmed unused elsewhere)
index.html                              ← EDIT (tambah <noscript>)
```

**Tidak ada library baru. Tidak ada perubahan build config. Tidak ada perubahan worker/.**

### Strategi Landmark Global

RootLayout menjadi satu-satunya pemilik `<main id="main-content">` + skip-link.
Semua page yang sebelumnya punya `<main>` sendiri dihapus duplikatnya — padding/margin
yang ada di `<main>` lama dipindah ke `<div>` wrapper agar layout tidak shift.

## Daftar Fix

| # | Finding | File | Perubahan |
|---|---------|------|-----------|
| 1 | A11Y-C5 | `ThemeToggle.tsx` | Ganti emoji → lucide Sun/Moon, tambah aria-label dinamis + aria-pressed |
| 2 | A11Y-H6 | `SiteHeader.tsx` | Tambah aria-controls="mobile-nav" + id="mobile-nav" pada SheetContent |
| 3 | A11Y-M13 | `index.html` | Tambah `<noscript>` pesan Bahasa Indonesia di body |
| 4 | A11Y-C4+H8 | `app-sidebar.tsx`, `AppLayout.tsx`, `ui/sidebar.tsx` | DELETE dead code |
| 5 | A11Y-C2 | `RootLayout.tsx` | Tambah skip-link + `<main id="main-content">` global |
| 6 | A11Y-C2+C3 | 7 page files | Hapus duplikat `<main>` + skip-link, pindah className |

## Urutan Eksekusi

```
Task 1: ThemeToggle (standalone, low-risk warmup)
Task 2: SiteHeader aria-controls (standalone)
Task 3: noscript index.html (standalone)
Task 4: Hapus dead code sidebar (standalone)
Task 5: RootLayout skip-link + main (prerequisite Task 6)
Task 6: Cleanup duplikat main di 7 page (depends Task 5)
Post-flight: bun lint + bun build + bun run test -- --run
```

## Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| Page kehilangan padding setelah `<main>` dihapus | Pindahkan className ke `<div>` wrapper |
| Nested `<main>` kalau cleanup tidak menyeluruh | Grep `<main` di src/pages/ setelah Task 6 |
| `ui/sidebar.tsx` ternyata dipakai | Pre-flight grep confirmed: hanya app-sidebar + AppLayout |
| ThemeToggle visual berubah | Lucide icon konsisten dengan site (Menu, ChevronLeft dll) |
| CSP block inline style di noscript | CSP style-src sudah 'unsafe-inline' — confirmed safe |

## Commit Strategy

```
fix(a11y): add aria-label and aria-pressed to ThemeToggle
fix(a11y): add aria-controls to SiteHeader mobile menu
fix(a11y): add noscript fallback message to index.html
fix(a11y): remove unused app-sidebar and AppLayout dead code
fix(a11y): add global skip-link and main landmark to RootLayout
fix(a11y): remove duplicate main landmarks from page components
```

## Out of Scope (batch berikutnya)

- **Batch 2**: A11Y-H4, H5, M9, M10, M11 (reduced-motion + contrast)
- **Batch 3**: A11Y-H1, H2, H3, H7, H10, M7 (reader a11y completeness)
- **Batch 4**: A11Y-M1, M2, M3, M4, M12 (forms & misc)
- **Batch 5**: A11Y-M5, M8 (heading hierarchy — depends SEO PR merged)
- **Batch 6**: A11Y-C1 (PDF text layer — high risk, isolated)
- **Defer**: A11Y-H9, H11 (Disqus 3rd-party), M6 (reCAPTCHA)

## Verification

```bash
bun lint              # → exit 0
bun build             # → success
bun run test -- --run # → all pass
grep -rn "<main" src/pages/  # → 0 matches after Task 6
```
