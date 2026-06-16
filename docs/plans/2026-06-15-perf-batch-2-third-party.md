# Perf Batch 2 — Third-Party Lazy-Load Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 3 High Perf findings (PERF-H1, PERF-H3, PERF-H4) without adding any new library or touching build config / worker / migrations.

**Architecture:** Memoize Disqus config + IntersectionObserver-gate its mount inside `CommentSection` (H4 + H1, TDD). Split `react-google-recaptcha` behind `React.lazy` + form-interaction gate in `AdminLoginPage` (H3, TDD). `ArticlePage` already lazy-imports `CommentSection` — verified, no edit needed. All changes are isolated React component edits.

**Tech Stack:** React 18 (`React.lazy`, `Suspense`, `useMemo`, `useEffect`, `useRef`, `useState`), IntersectionObserver (overridden per-test in the test file; global mock in `src/__tests__/setup.ts:15`), react-google-recaptcha v3 (default-exported → `React.lazy`-compatible), Vitest + @testing-library/react.

**TDD strategy:** Red → minimal implementation → green for each testable finding. H4 (identity stability), H1 (mount gating), and H3 (lazy reCAPTCHA) are all testable via component render tests following the existing `src/pages/__tests__/BooksPage.test.tsx` pattern.

**Reference:** Design doc `docs/plans/2026-06-15-perf-batch-2-third-party-design.md`.

---

### Task 1: PERF-H4 — Memoize Disqus config to prevent iframe re-init

**Files:**
- Modify: `src/components/blog/CommentSection.tsx`
- Create: `src/components/blog/__tests__/CommentSection.test.tsx`

**Why:** `disqusConfig` is a fresh object literal every render (`CommentSection.tsx:12-18`). Disqus re-initializes its iframe when the `config` prop identity changes, even if the values are identical. `useMemo` stabilizes identity across re-renders as long as `slug`, `title`, `url` are stable.

**Step 1: Write the failing test**

Create `src/components/blog/__tests__/CommentSection.test.tsx`:

```tsx
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CommentSection } from '../CommentSection';

// DiscussionEmbed is heavy + network-bound; mock it so we can assert call identity.
vi.mock('disqus-react', () => ({
  DiscussionEmbed: vi.fn((props: { shortname: string; config: unknown }) => (
    <div data-testid="disqus">
      {props.shortname}:{JSON.stringify(props.config)}
    </div>
  )),
}));

describe('CommentSection', () => {
  it('keeps the Disqus config object identity stable across re-renders', async () => {
    const { DiscussionEmbed } = await import('disqus-react');
    const mock = vi.mocked(DiscussionEmbed);

    const props = { slug: 'post-1', title: 'Post 1', url: 'https://x.test/blog/post-1' };
    const { rerender } = render(<CommentSection {...props} />);

    const firstConfig = mock.mock.calls[0][0].config;
    expect(firstConfig).toMatchObject({
      identifier: 'post-1',
      title: 'Post 1',
      url: 'https://x.test/blog/post-1',
    });

    // Re-render with identical props → config identity must be stable.
    rerender(<CommentSection {...props} />);
    const secondConfig = mock.mock.calls.at(-1)![0].config;

    expect(secondConfig).toBe(firstConfig);
  });
});
```

> Note: `await import('disqus-react')` resolves the `vi.mock` factory — the `it` callback must be `async`.

**Step 2: Run test to verify it fails**

Run: `bun run test -- --run src/components/blog/__tests__/CommentSection.test.tsx`
Expected: FAIL — the current `disqusConfig` is a fresh object every render, so `secondConfig !== firstConfig`. The `toBe` assertion fails.
(The test may render `<DiscussionEmbed>` immediately and pass the *presence* — what fails is the *identity* assertion.)

**Step 3: Write minimal implementation**

Edit `src/components/blog/CommentSection.tsx`. Add the `useMemo` import and wrap the config:

```tsx
import { useMemo } from 'react';
import { DiscussionEmbed } from 'disqus-react';

interface CommentSectionProps {
  slug: string;
  title: string;
  url?: string;
}

const DISQUS_SHORTNAME = import.meta.env.VITE_DISQUS_SHORTNAME || 'ngesti-dharma';

export function CommentSection({ slug, title, url }: CommentSectionProps) {
  const disqusConfig = useMemo(
    () => ({
      url: url || `https://ngesti-dharma.com/blog/${slug}`,
      identifier: slug,
      title: title,
      language: 'id',
      colorScheme: 'light', // Force light theme to fix input visibility
    }),
    [slug, title, url],
  );

  return (
    <section className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
      <h3 className="text-2xl font-display font-bold mb-6 text-gray-900 dark:text-gray-100">
        Komentar
      </h3>
      {/* Disqus container - background inherited from parent */}
      <div
        className="rounded-lg p-4 disqus-container"
        style={{ colorScheme: 'light' }}
      >
        <DiscussionEmbed shortname={DISQUS_SHORTNAME} config={disqusConfig} />
      </div>
    </section>
  );
}
```

**Step 4: Run test to verify it passes**

Run: `bun run test -- --run src/components/blog/__tests__/CommentSection.test.tsx`
Expected: PASS — `disqusConfig` identity is stable across identical re-renders.

**Step 5: Commit**

```bash
git add src/components/blog/CommentSection.tsx src/components/blog/__tests__/CommentSection.test.tsx
git commit -m "fix(perf): memoize Disqus config to prevent iframe re-init"
```

---

### Task 2: PERF-H1 — Defer Disqus mount via IntersectionObserver

**Files:**
- Modify: `src/components/blog/CommentSection.tsx`
- Modify: `src/components/blog/__tests__/CommentSection.test.tsx`

**Why:** `ArticlePage.tsx:28-32` already code-splits `CommentSection` via `React.lazy`, but `<DiscussionEmbed>` still mounts as soon as `CommentSection` renders — pulling Disqus' ~100KB third-party script on every article view before the user reaches the comment section. Mounting only when the section nears the viewport defers the Disqus request. (Code-splitting itself is already done; this task adds the in-component mount gate.)

**Step 1: Write the failing tests (add to existing file)**

Add a controllable `IntersectionObserver` override + new tests. Update the imports and append tests inside the `describe` block:

```tsx
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommentSection } from '../CommentSection';

vi.mock('disqus-react', () => ({
  DiscussionEmbed: vi.fn((props: { shortname: string; config: unknown }) => (
    <div data-testid="disqus">
      {props.shortname}:{JSON.stringify(props.config)}
    </div>
  )),
}));

// Controllable IntersectionObserver so tests can flip "in view" on demand.
let triggerIntersect: (isIntersecting: boolean) => void = () => {};
beforeEach(() => {
  triggerIntersect = () => {};
  // @ts-expect-error — partial mock overriding the global from setup.ts
  global.IntersectionObserver = class {
    cb: (entries: { isIntersecting: boolean }[]) => void;
    constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
      this.cb = cb;
    }
    observe() {
      triggerIntersect = (isIntersecting: boolean) =>
        this.cb([{ isIntersecting }]);
    }
    unobserve() {}
    disconnect() {}
  };
});

describe('CommentSection', () => {
  // ... existing H4 identity test stays here ...

  it('does not mount Disqus until the section nears the viewport', () => {
    render(<CommentSection slug="post-1" title="Post 1" />);

    expect(screen.getByText('Komentar')).toBeInTheDocument();
    expect(screen.queryByTestId('disqus')).not.toBeInTheDocument();
  });

  it('mounts Disqus after the sentinel enters the viewport (one-shot)', async () => {
    render(<CommentSection slug="post-1" title="Post 1" />);

    expect(screen.queryByTestId('disqus')).not.toBeInTheDocument();

    triggerIntersect(true);

    expect(await screen.findByTestId('disqus')).toBeInTheDocument();
  });
});
```

**Step 2: Run tests to verify the new ones fail**

Run: `bun run test -- --run src/components/blog/__tests__/CommentSection.test.tsx`
Expected: FAIL — "does not mount Disqus until the section nears the viewport" fails because `<DiscussionEmbed>` currently renders immediately.

**Step 3: Write minimal implementation**

Edit `src/components/blog/CommentSection.tsx` — add the IntersectionObserver gate around the DiscussionEmbed:

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { DiscussionEmbed } from 'disqus-react';

interface CommentSectionProps {
  slug: string;
  title: string;
  url?: string;
}

const DISQUS_SHORTNAME = import.meta.env.VITE_DISQUS_SHORTNAME || 'ngesti-dharma';

export function CommentSection({ slug, title, url }: CommentSectionProps) {
  // PERF-H1: defer Disqus (and its ~100KB third-party script) until the comment
  // section is about to enter the viewport. One-shot: once observed, disconnect.
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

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

  const disqusConfig = useMemo(
    () => ({
      url: url || `https://ngesti-dharma.com/blog/${slug}`,
      identifier: slug,
      title: title,
      language: 'id',
      colorScheme: 'light', // Force light theme to fix input visibility
    }),
    [slug, title, url],
  );

  return (
    <section className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
      <h3 className="text-2xl font-display font-bold mb-6 text-gray-900 dark:text-gray-100">
        Komentar
      </h3>
      {/* sentinel + container: ref attached so the observer can watch it */}
      <div
        ref={sentinelRef}
        className="rounded-lg p-4 disqus-container"
        style={{ colorScheme: 'light' }}
      >
        {inView && (
          <DiscussionEmbed shortname={DISQUS_SHORTNAME} config={disqusConfig} />
        )}
      </div>
    </section>
  );
}
```

**Step 4: Run tests to verify they pass**

Run: `bun run test -- --run src/components/blog/__tests__/CommentSection.test.tsx`
Expected: PASS — all CommentSection tests (H4 identity + H1 gating) pass.

**Step 5: Commit**

```bash
git add src/components/blog/CommentSection.tsx src/components/blog/__tests__/CommentSection.test.tsx
git commit -m "perf(blog): lazy-mount Disqus via IntersectionObserver"
```

**Manual QA (developer, dev server forbidden for agent):** On `/blog/:slug`, open DevTools Network → Disqus scripts should load only after scrolling toward the comment section, not on initial page load.

---

### Task 3: PERF-H3 — Lazy-load reCAPTCHA on form interaction

**Files:**
- Modify: `src/pages/admin/AdminLoginPage.tsx`
- Create: `src/pages/admin/__tests__/AdminLoginPage.test.tsx`

**Why:** `import ReCAPTCHA from 'react-google-recaptcha'` (static, line 10) pulls reCAPTCHA's ~70KB script into the login chunk on page load, before the user interacts. `React.lazy` + a `formActive` gate (set on focus **and** typing, to cover autofill) moves it off the critical path. `react-google-recaptcha` v3 has a default export → `React.lazy(() => import(...))` works directly.

**Step 1: Write the failing tests**

Create `src/pages/admin/__tests__/AdminLoginPage.test.tsx`:

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminLoginPage } from '../AdminLoginPage';

// react-google-recaptcha renders an identifiable container when mounted.
// Mocking it keeps tests fast and lets us assert presence/absence.
vi.mock('react-google-recaptcha', () => ({
  default: (props: { sitekey: string }) => (
    <div data-testid="recaptcha" data-sitekey={props.sitekey} />
  ),
}));

function renderPage(siteKey = 'test-site-key') {
  vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', siteKey);
  return render(
    <MemoryRouter>
      <AdminLoginPage />
    </MemoryRouter>,
  );
}

describe('AdminLoginPage', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it('does not mount reCAPTCHA until the password field is focused/edited', () => {
    renderPage();
    expect(screen.queryByTestId('recaptcha')).not.toBeInTheDocument();
  });

  it('mounts reCAPTCHA after the user types in the password field', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'x' },
    });
    expect(screen.getByTestId('recaptcha')).toBeInTheDocument();
  });

  it('shows the configuration error when the site key is missing', () => {
    renderPage('');
    expect(
      screen.getByText('CAPTCHA Configuration Error'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('recaptcha')).not.toBeInTheDocument();
  });
});
```

**Step 2: Run tests to verify the first two fail**

Run: `bun run test -- --run src/pages/admin/__tests__/AdminLoginPage.test.tsx`
Expected: FAIL — "does not mount reCAPTCHA until the password field is focused/edited" fails because the static import renders `<ReCAPTCHA>` immediately.

**Step 3: Write minimal implementation**

Edit `src/pages/admin/AdminLoginPage.tsx`. Switch reCAPTCHA to a lazy import, add a `formActive` state, and gate the render on interaction:

```tsx
import { useState, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';
import type { ReCAPTCHA } from 'react-google-recaptcha';

const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));
```

Add `formActive` state next to the other `useState` calls:

```tsx
  const [formActive, setFormActive] = useState(false);
```

Update the password `<Input>` to activate the form on focus **and** change (covers autofill, which sometimes skips `onFocus`):

```tsx
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onFocus={() => setFormActive(true)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFormActive(true);
                }}
                placeholder="Enter your password"
                required
              />
```

Replace the `<ReCAPTCHA>` JSX block — `!siteKey` error branch first, then lazy + gated + Suspense-wrapped:

```tsx
              {!siteKey ? (
                <div className="text-center p-4 bg-red-50 border border-red-200 rounded text-red-700">
                  <p className="font-semibold">CAPTCHA Configuration Error</p>
                  <p className="text-sm">Site key not found. Check .env.local file.</p>
                </div>
              ) : formActive ? (
                <Suspense
                  fallback={
                    <div
                      className="flex items-center justify-center"
                      style={{ height: '78px' }}
                      aria-label="Memuat reCAPTCHA"
                    />
                  }
                >
                  <ReCAPTCHAComponent
                    ref={recaptchaRef}
                    sitekey={siteKey}
                    onChange={(token) => setRecaptchaToken(token)}
                  />
                </Suspense>
              ) : null}
```

**Step 4: Run tests to verify they pass**

Run: `bun run test -- --run src/pages/admin/__tests__/AdminLoginPage.test.tsx`
Expected: PASS — reCAPTCHA is absent initially, appears after typing, and the missing-site-key error still shows.

**Step 5: Verify lint + build**

Run: `bun lint`
Expected: Exit 0.

Run: `bun run build`
Expected: Build succeeds. `react-google-recaptcha` now forms its own chunk (off the login/main bundle).

**Step 6: Commit**

```bash
git add src/pages/admin/AdminLoginPage.tsx src/pages/admin/__tests__/AdminLoginPage.test.tsx
git commit -m "perf(admin): lazy-load reCAPTCHA on form interaction"
```

**Manual QA (developer):** On `/admin/login`, open DevTools Network → the reCAPTCHA chunk should NOT load on initial navigation; it loads only after focusing or typing in the password field. Confirm the submit button stays disabled until a reCAPTCHA token is obtained.

---

### Post-flight verification

After Task 3, run the full suite required by `AGENTS.md` (Verify Before Merging):

**Step 1: Lint**
Run: `bun lint` → Exit 0.

**Step 2: Build (frontend + worker)**
Run: `bun run build` → Succeeds. `react-google-recaptcha` is now its own chunk.

**Step 3: Full test suite**
Run: `bun run test -- --run` → all pass, including new CommentSection + AdminLoginPage tests.

**Step 4: Bundle size check**
Run: `bun run perf:check` → within budgets in `package.json` `performanceBudgets`.

**Step 5: Diff hygiene**
Run: `git diff main --stat` → only:
- `src/components/blog/CommentSection.tsx` (H1, H4)
- `src/components/blog/__tests__/CommentSection.test.tsx` (new)
- `src/pages/admin/AdminLoginPage.tsx` (H3)
- `src/pages/admin/__tests__/AdminLoginPage.test.tsx` (new)
- `docs/plans/2026-06-15-perf-batch-2-third-party-design.md` (this batch, committed in FASE 2)
- `docs/plans/2026-06-15-perf-batch-2-third-party.md` (this plan)

No changes to `worker/`, `vite.config.ts`, `migrations/`, or `package.json`. No changes to `ArticlePage.tsx`.

**Step 6: Do NOT push**
Per instructions: do not push without explicit user instruction. Leave the branch local for review.
