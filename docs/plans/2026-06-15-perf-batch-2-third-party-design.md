# Performance Batch 2 — Third-Party Lazy-Load (Design)

**Tanggal**: 2026-06-15
**Branch**: `fix/perf-batch-2-third-party`
**Findings covered**: PERF-H1 (Disqus eager), PERF-H3 (reCAPTCHA eager), PERF-H4 (disqusConfig no memo)

---

## 1. Konteks

Lanjutan dari Batch 1 (`fix/perf-batch-1-pdf-stability` — PERF-C1 PDF buffer clone). Batch 2
menangani tiga finding **High** yang berkaitan dengan third-party script yang dimuat terlalu
cepat / di-reinit berulang:

- **PERF-H1** — `<DiscussionEmbed>` (Disqus) mount segera saat `CommentSection` dirender,
  menarik ~100KB script pihak ketiga di setiap artikel padahal sebagian besar pembaca tidak
  pernah scroll ke komentar.
- **PERF-H3** — `import ReCAPTCHA from 'react-google-recaptcha'` statis di
  `AdminLoginPage.tsx:10` menarik ~70KB script reCAPTCHA ke login chunk saat halaman dibuka,
  sebelum user berinteraksi sama sekali.
- **PERF-H4** — `disqusConfig` adalah object literal baru tiap render (`CommentSection.tsx:12`),
  sehingga identity berubah tiap render → Disqus me-reinit iframe-nya padahal nilai prop sama.

> **Catatan koreksi scope:** laporan resume awal menyebut H1 = "lazy-load `CommentSection`".
> Validasi terhadap source menunjukkan `ArticlePage.tsx:28-32` **sudah** melakukan
> `React.lazy(() => import('@/components/blog/CommentSection'))`. Jadi code-splitting sudah
> selesai — sisa pekerjaan H1 yang sebenarnya adalah menunda **mount `<DiscussionEmbed>`
> di dalam `CommentSection`** sampai section mendekati viewport (via IntersectionObserver).

## 2. Tujuan & Non-Goals

**Tujuan**

- H4: bungkus `disqusConfig` dengan `useMemo([slug, title, url])` agar identity stabil →
  Disqus tidak reinit iframe saat parent re-render dengan nilai identik.
- H1: gate mount `<DiscussionEmbed>` via IntersectionObserver (one-shot, `rootMargin: 300px`)
  sehingga script ~100KB Disqus baru diunduh saat user mendekati section komentar.
- H3: pindahkan `react-google-recaptcha` ke `React.lazy` + gate mount pada interaksi form
  (password `onFocus`/`onChange`) sehingga script ~70KB tidak masuk critical path navigasi.

**Non-Goals**

- Menambah / mengganti library pihak ketiga.
- Mengubah worker, build config, atau migration.
- Menyentuh `ArticlePage.tsx` (lazy-load `CommentSection` sudah ada — verifikasi, bukan edit).
- Mengubah struktur URL / identifier Disqus (hanya menstabilkan identity).

## 3. Daftar Fix

| ID | Severity | Issue | Fix | Lokasi |
|----|----------|-------|-----|--------|
| **PERF-H4** | High | `disqusConfig` object literal baru tiap render → identity tidak stabil → Disqus iframe reinit | `useMemo(() => ({...}), [slug, title, url])` | `src/components/blog/CommentSection.tsx` |
| **PERF-H1** | High | `<DiscussionEmbed>` mount eager saat `CommentSection` render → ~100KB script diunduh di setiap artikel | Gate mount via `IntersectionObserver` one-shot, `rootMargin: '300px'` | `src/components/blog/CommentSection.tsx` |
| **PERF-H3** | High | `import ReCAPTCHA from 'react-google-recaptcha'` statis → ~70KB script di login chunk saat page load | `const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'))` + `formActive` state diaktifkan `onFocus`/`onChange` password | `src/pages/admin/AdminLoginPage.tsx` |

## 4. Architecture

Semua perubahan adalah edit komponen React terisolasi — tidak ada cross-file dependency.

### 4.1 CommentSection (H4 + H1, digabung dalam satu file)

```
src/components/blog/
├─ CommentSection.tsx                    ← EDIT: useMemo + IntersectionObserver gate
└─ __tests__/CommentSection.test.tsx     ← NEW: identity-stability test + gating test
```

```tsx
export function CommentSection({ slug, title, url }: CommentSectionProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  // PERF-H1: defer Disqus (~100KB) until section nears viewport. One-shot.
  useEffect(() => {
    if (inView) return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [inView]);

  // PERF-H4: stable identity → Disqus tidak reinit iframe saat parent re-render.
  const disqusConfig = useMemo(() => ({
    url: url || `https://ngesti-dharma.com/blog/${slug}`,
    identifier: slug,
    title,
    language: 'id',
    colorScheme: 'light',
  }), [slug, title, url]);

  return (
    <section ...>
      <h3 ...>Komentar</h3>
      <div ref={sentinelRef} ...>
        {inView && <DiscussionEmbed shortname={...} config={disqusConfig} />}
      </div>
    </section>
  );
}
```

### 4.2 AdminLoginPage (H3)

```
src/pages/admin/
├─ AdminLoginPage.tsx                    ← EDIT: lazy reCAPTCHA + formActive gate
└─ __tests__/AdminLoginPage.test.tsx     ← NEW: absent-until-interaction + missing-key tests
```

`react-google-recaptcha` v3 punya **default export** (`export default RecaptchaWrapper`),
jadi kompatibel langsung dengan `React.lazy(() => import('react-google-recaptcha'))`. ref
tetap dityped via `import type { ReCAPTCHA }` untuk `useRef<ReCAPTCHA>(null)`.

```tsx
const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));
// ...
const [formActive, setFormActive] = useState(false);
// password Input: onFocus={() => setFormActive(true)} + onChange juga set
// render:
{!siteKey ? (<error/>) : formActive ? (
  <Suspense fallback={<div style={{height:78}} aria-label="Memuat reCAPTCHA" />}>
    <ReCAPTCHAComponent ref={recaptchaRef} sitekey={siteKey} onChange={setRecaptchaToken} />
  </Suspense>
) : null}
```

## 5. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| `useMemo` dependency array salah → config stale saat `slug`/`title` berubah | Deps `[slug, title, url]` lengkap; unit test mengganti props & cek identity berubah saat slug beda |
| IntersectionObserver gate membuat Disqus tidak load bila observer tidak trigger (mis. SSR, browser lama) | Happy-dom test setup sudah mock `IntersectionObserver`; production browser modern (target esnext) semua support. One-shot + `disconnect` di cleanup. Heading "Komentar" tetap tampil (placeholder space) sebelum load. |
| Lazy reCAPTCHA delay → submit button disabled (butuh token) | Gate diaktifkan `onFocus` password (sebelum submit). Autofill tetap memicu `onChange`. Test verifikasi mount setelah `fireEvent.change`. |
| `React.lazy` default export mismatch | Diverifikasi: `react-google-recaptcha@^3.1.0` punya `export default`. Lazy import langsung tanpa `.then`. |
| Identity test mock `DiscussionEmbed` menyembunyikan bug integration asli | Mock hanya untuk assertion identity/gating (cepat, deterministik). Integration Disqus tetap di-QA manual developer (dev server forbidden untuk agent). |

## 6. Strategi Verifikasi

| Tahap | Command | Expected |
|-------|---------|----------|
| Unit (red→green) | `bun run test -- --run src/components/blog/__tests__/CommentSection.test.tsx` | H4 identity test red lalu green; H1 gating test red lalu green |
| Unit (red→green) | `bun run test -- --run src/pages/admin/__tests__/AdminLoginPage.test.tsx` | absent-until-interaction red lalu green; missing-key green |
| Lint | `bun lint` | Exit 0 |
| Build | `bun run build` | Frontend + worker sukses; `react-google-recaptcha` ter-split jadi chunk sendiri |
| Full suite | `bun run test -- --run` | All pass |
| Bundle | `bun run perf:check` | No budget violation (lazy-load mengecil login chunk, tidak menambah budget) |
| Diff hygiene | `git diff main --stat` | Hanya file yang disepakati |

## 7. Out of Scope

| Batch | Findings |
|-------|----------|
| Batch 3 | PERF-H2 (route prefetch), M1 (gcTime), M2 (staleTime/refetchOnWindowFocus), M3 (gallery random cache) |
| Batch 4 | PERF-M7–M11, L4, L5, L6, L8 (CSS jank + build hygiene) |
| Batch 5 | PERF-M4–M6, L1, L2, L3, L7 (backend + deps cleanup) |

## 8. Commit Strategy

3 commit atomic (1 per finding), urutan dari trivial → kompleks:

1. `fix(perf): memoize Disqus config to prevent iframe re-init` (H4)
2. `perf(blog): lazy-mount Disqus via IntersectionObserver` (H1)
3. `perf(admin): lazy-load reCAPTCHA on form interaction` (H3)

## 9. Referensi

- `docs/plans/2026-06-15-perf-batch-1-pdf-stability-design.md` — format & pendahulu
- `src/components/books/mobile-gesture.ts` + `__tests__/mobile-gesture.test.ts` — pattern pure helper + test (Batch 1)
- React docs: `React.lazy`, `Suspense`, `useMemo`, `IntersectionObserver`
- `src/__tests__/setup.ts:15` — global `IntersectionObserver` mock (perlu override per-test untuk gating test)
- `src/pages/__tests__/BooksPage.test.tsx` — pattern render test component + router
