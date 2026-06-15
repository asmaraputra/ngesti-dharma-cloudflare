# A11y Batch 1 — Foundation & Landmarks Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Establish global landmark structure, skip-link, ARIA completeness on core controls, and remove dead code — covering 7 A11y findings (A11Y-C2, C3, C4, C5, H6, H8, M13).

**Architecture:** RootLayout becomes the single source of truth for `<main>` landmark + skip-link. All page-level duplicates removed. Dead code (AppSidebar/AppLayout) deleted. ThemeToggle and SiteHeader get proper ARIA attributes.

**Tech Stack:** React 18, Tailwind CSS v3, lucide-react (already installed), Radix UI Sheet.

---

### Task 1: ThemeToggle — aria-label + lucide icons (A11Y-C5)

**Files:**
- Modify: `src/components/ThemeToggle.tsx`

**Step 1: Replace ThemeToggle implementation**

```tsx
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = "absolute top-4 right-4" }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <Button
      onClick={toggleTheme}
      variant="ghost"
      size="icon"
      aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      aria-pressed={isDark}
      className={`${className} hover:scale-110 hover:rotate-12 transition-all duration-200 active:scale-90 z-50`}
    >
      {isDark
        ? <Sun className="h-5 w-5" aria-hidden="true" />
        : <Moon className="h-5 w-5" aria-hidden="true" />}
    </Button>
  );
}
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success (no import errors — lucide-react already in deps)

**Step 3: Commit**

```bash
git add src/components/ThemeToggle.tsx
git commit -m "fix(a11y): add aria-label and aria-pressed to ThemeToggle"
```

---

### Task 2: SiteHeader — aria-controls on mobile menu (A11Y-H6)

**Files:**
- Modify: `src/components/SiteHeader.tsx`

**Step 1: Add aria-controls to SheetTrigger Button**

In `SiteHeader.tsx`, find the SheetTrigger Button (around line 100) and add `aria-controls="mobile-nav"`:

```tsx
<Button
  variant="ghost"
  size="icon"
  aria-label="Toggle navigation menu"
  aria-expanded={isMobileMenuOpen}
  aria-controls="mobile-nav"
>
```

**Step 2: Add id to SheetContent**

Find `<SheetContent side="right"` (around line 105) and add `id="mobile-nav"`:

```tsx
<SheetContent id="mobile-nav" side="right" className="w-[300px] sm:w-[400px] border-l border-black/10 bg-brand-background">
```

**Step 3: Verify build**

Run: `bun build`
Expected: Success

**Step 4: Commit**

```bash
git add src/components/SiteHeader.tsx
git commit -m "fix(a11y): add aria-controls to SiteHeader mobile menu"
```

---

### Task 3: index.html — noscript fallback (A11Y-M13)

**Files:**
- Modify: `index.html`

**Step 1: Add noscript block after div#root**

Insert between `<div id="root"></div>` and the first `<script>`:

```html
<noscript>
  <p style="padding:2rem;text-align:center;font-family:system-ui,sans-serif;font-size:1.125rem;color:#231C15;background:#F9F5EE">
    Situs ini membutuhkan JavaScript untuk berjalan. Mohon aktifkan JavaScript
    di browser Anda untuk melihat konten Pura Ngesti Dharma.
  </p>
</noscript>
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success (index.html is just copied, no transform needed)

**Step 3: Commit**

```bash
git add index.html
git commit -m "fix(a11y): add noscript fallback message to index.html"
```

---

### Task 4: Delete dead code — AppSidebar + AppLayout (A11Y-C4 + H8)

**Files:**
- Delete: `src/components/app-sidebar.tsx`
- Delete: `src/components/layout/AppLayout.tsx`
- Delete: `src/components/ui/sidebar.tsx`

**Step 1: Pre-flight check**

Run: `grep -rn "from.*sidebar" src/ --include="*.tsx" --include="*.ts" | grep -v "app-sidebar\|AppLayout"`
Expected: Only `app-sidebar.tsx` and `AppLayout.tsx` reference sidebar — no other consumers.

**Step 2: Delete files**

```bash
rm src/components/app-sidebar.tsx
rm src/components/layout/AppLayout.tsx
rm src/components/ui/sidebar.tsx
```

**Step 3: Verify build**

Run: `bun build`
Expected: Success (no broken imports since files were never imported elsewhere)

**Step 4: Verify lint**

Run: `bun lint`
Expected: Exit 0

**Step 5: Commit**

```bash
git add -A
git commit -m "fix(a11y): remove unused app-sidebar and AppLayout dead code"
```

---

### Task 5: RootLayout — global skip-link + main landmark (A11Y-C2)

**Files:**
- Modify: `src/components/RootLayout.tsx`

**Step 1: Update RootLayout**

Replace entire file content:

```tsx
import { Outlet } from "react-router-dom";
import { Toaster } from '@/components/ui/sonner';
import { FloatingScrollToTop } from '@/components/FloatingScrollToTop';
import { OfflineBanner } from '@/components/OfflineBanner';

export function RootLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-background text-brand-text font-sans">
      <a href="#main-content" className="skip-to-content">
        Lompat ke konten utama
      </a>
      <OfflineBanner />
      <main id="main-content" className="flex-grow">
        <Outlet />
      </main>
      <FloatingScrollToTop />
      <Toaster richColors />
    </div>
  );
}
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add src/components/RootLayout.tsx
git commit -m "fix(a11y): add global skip-link and main landmark to RootLayout"
```

---

### Task 6: Remove duplicate main landmarks from 7 pages (A11Y-C2 + C3)

**Files:**
- Modify: `src/pages/HomePage.tsx`
- Modify: `src/pages/BlogPage.tsx`
- Modify: `src/pages/ArticlePage.tsx`
- Modify: `src/pages/GalleryPage.tsx`
- Modify: `src/pages/AboutPage.tsx`
- Modify: `src/pages/BooksPage.tsx`
- Modify: `src/pages/OfflineBooksPage.tsx`

**Step 1: HomePage.tsx**

Remove skip-link (line 179-181):
```tsx
// DELETE these lines:
<a href="#main-content" className="skip-to-content">
  Skip to main content
</a>
```

Replace `<main id="main-content">` (line 275) with just a fragment continuation (remove the tag entirely — content flows directly):
```tsx
// BEFORE:
<main id="main-content">

// AFTER: (delete the line, content continues without wrapper)
```

Replace `</main>` (line 594) — delete the closing tag.

**Step 2: BlogPage.tsx**

Remove skip-link (lines 169-171):
```tsx
// DELETE:
<a href="#main-content" className="skip-to-content">
  Skip to main content
</a>
```

Replace `<main id="main-content">` (line 174) → delete tag.
Replace `</main>` (line 421) → delete closing tag.

**Step 3: ArticlePage.tsx**

Remove skip-link (lines 479-481):
```tsx
// DELETE:
<a href="#main-content" className="skip-to-content">
  Skip to main content
</a>
```

Replace `<main id="main-content" className="py-10 md:py-24">` (line 483) → `<div className="py-10 md:py-24">`.
Replace corresponding `</main>` (line 485) → `</div>`.

**Step 4: GalleryPage.tsx**

Remove skip-link (lines 143-145):
```tsx
// DELETE:
<a href="#main-content" className="skip-to-content">
  Skip to main content
</a>
```

Replace `<main id="main-content" className="py-16 sm:py-20 md:py-28">` (line 148) → `<div className="py-16 sm:py-20 md:py-28">`.
Replace corresponding `</main>` (line 215) → `</div>`.

**Step 5: AboutPage.tsx**

Remove skip-link (lines 19-21):
```tsx
// DELETE:
<a href="#main-content" className="skip-to-content">
  Lompat ke konten utama
</a>
```

Replace `<main id="main-content">` (line 54) → delete tag.
Replace corresponding `</main>` (line 202) → delete closing tag.

**Step 6: BooksPage.tsx**

Replace `<main>` (line 105) → delete tag (no className to preserve).
Replace corresponding `</main>` (line 369) → delete closing tag.

**Step 7: OfflineBooksPage.tsx**

Replace `<main className="flex-1">` (line 148) → `<div className="flex-1">`.
Replace corresponding `</main>` (line 280) → `</div>`.

**Step 8: Verify no remaining `<main` in pages**

Run: `grep -rn "<main" src/pages/`
Expected: 0 matches

**Step 9: Verify build + lint + test**

Run: `bun lint && bun build && bun run test -- --run`
Expected: All pass

**Step 10: Commit**

```bash
git add src/pages/
git commit -m "fix(a11y): remove duplicate main landmarks from page components"
```

---

### Post-Flight Verification

```bash
bun lint              # → exit 0
bun build             # → success
bun run test -- --run # → all pass
grep -rn "<main" src/pages/  # → 0 matches
grep -rn "skip-to-content" src/pages/  # → 0 matches (all moved to RootLayout)
grep -rn "skip-to-content" src/components/RootLayout.tsx  # → 1 match (the global one)
```
