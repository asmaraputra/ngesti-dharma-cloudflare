# Rules — Pura Ngesti Dharma

Aturan mengikat untuk semua agent dan manusia yang mengerjakan repo ini.
Detail konteks → `ARCHITECTURE.md`, `SCHEMA.md`, `DESIGN.md`, `CONTEXT.md`.

---

## 1. Dokumentasi

### NO DOCUMENTATION FILES — NEVER

**Do NOT create:**
- `*_SUMMARY.md`, `*_DOCS.md`, `IMPLEMENTATION_NOTES.md`
- New files in `docs/` (updating existing is fine)
- Long-form guides, tutorials, separate explanation files

**Instead:**
- Explain changes briefly in chat (1–4 sentences)
- Show file diffs for review
- Put explanations in commit messages
- Update `README.md` ONLY for new features or setup changes

### Approved root-level reference docs

Five root files are the single source of truth. Keep them in sync; do not rename, move, or split them.

| File | Purpose | When to update |
|------|---------|----------------|
| `ARCHITECTURE.md` | Stack, folder structure, data flow, auth, reader, PWA, security, deployment | New module, route group, binding, auth flow, state store |
| `SCHEMA.md` | D1 tables, R2 layout, migration history | Every new migration or R2 key-prefix change |
| `DESIGN.md` | Brand tokens, IA, patterns, motion, SEO, dial readings, design issues | Token change, new route/nav label, pattern, motion, SEO structure |
| `CONTEXT.md` | Domain glossary + architecture vocabulary | New domain term, visibility rule, or naming decision |
| `CHANGELOG.md` | Versioned changelog (Keep a Changelog) | Every shipped change under `[Unreleased]` |
| `RULES.md` | Binding rules for agents and contributors | New convention, workflow change, recurring gotcha |
| `AGENTS.md` | Quick commands + pointer to rule sources | New command or pointer target |

---

## 2. Dev Server

**Never execute:**

```
bun dev
bun run dev
npm run dev
vite
```

Manual testing only by the developer.

**Allowed verification commands:** `bun lint`, `bun build`, `bun run test`

---

## 3. No Em Dash (`—`)

**Do not use Unicode em dash `—` (U+2014).** It reads as AI-generated prose.

Applies to: public and admin UI copy, SEO meta, toasts, dialogs, API error strings, new comments, commit messages, and new docs.

Prefer: `.` / `,` / `:` / parentheses. Ranges may use en dash `–` (`1–3`, `2026–2027`). Lone empty-cell placeholder `—` is OK (not inside a sentence).

When you touch a user-facing string that already has `—`, replace it. Do not mass-rewrite historical docs unless asked. Detail: `DESIGN.md` § Copy Voice; global: `~/.grok/rules/no-em-dash.md`.

---

## 4. Verify Before Merging

Every change requires **objective proof** before committing:

```bash
bun lint              # must exit 0, no errors
bun build             # must succeed (frontend + worker)
bun run test -- --run # all tests pass
```

- Diff must be confined to agreed paths. No surprise file changes.
- UI changes: manual QA on device or DevTools (dev server is forbidden).
- Logic changes: failing test first, then fix makes it pass.

---

## 5. Pre-Code Checklist

Before writing any code:

- [ ] Verify Tailwind v3 syntax (NOT v4)
- [ ] Check current imports in the file you are about to modify
- [ ] Run `bun lint` and `bun build` before committing

---

## 6. Git Workflow

```bash
git checkout main
git pull
git checkout -b feature/<slug>   # or fix/<slug>
```

1. Run `bun lint` before every commit.
2. Force pushes only on feature branches: `git push --force-with-lease`.
3. Atomic commits with prefixes: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`.

---

## 7. TypeScript & Code Style

- Strict mode required.
- Use `interface` over `type` for public APIs.
- PascalCase for components/types, camelCase for variables.
- Max 600 lines per file; split into modules if larger.
- Max 2–3 function parameters; use object destructuring for more.
- No `any` types.
- No commented-out code (use git history).

---

## 8. State Management

| State type | Tool |
|------------|------|
| Server data | TanStack Query |
| Client-only (UI toggles, admin session) | Zustand |
| Form state | React Hook Form |
| Reading progress | localStorage |
| Offline books | IndexedDB |

**Never duplicate server state in Zustand.**

---

## 9. Hono API Routes

- Keep handlers inline in route files. Do not separate into controllers (breaks type inference).
- Use `app.route()` for modular routing.
- Use `D1BindValue[]` type for dynamic SQL bind values (not `any[]`).
- Always return proper HTTP status codes with error responses.

---

## 10. Error Handling

- Wrap async operations in try-catch.
- Log with context prefix: `[ARTICLE SAVE ERROR]`.
- Return user-friendly messages; never expose internal errors.

---

## 11. Comments

- Comment the "why", never the "what".
- Delete commented-out code (use git history).

---

## 12. UI Consistency

- Section titles: `SectionHeading` (`src/components/SectionHeading.tsx`).
- Decorative transitions: `OrnamentalDivider` (`src/components/OrnamentalDivider.tsx`).
- Responsive padding: `<Container>` (`src/components/Container.tsx`). Never re-type `px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48` per section.
- Body text on light backgrounds: `text-brand-text` / `text-brand-text-muted` (not raw `gray-*` or `stone-*`).
- Admin pages: `AdminLayout` owns white/`brand-soft` workspace surfaces. Use `<Container>` with the compact admin gutters (20px mobile, 24px tablet, 32px desktop) and responsive vertical spacing from `DESIGN.md`. Copy stays in Indonesian.

---

## 13. Security Patterns (Worker)

Established during the v0.8.1 security audit. Deviating re-introduces audited bug classes.

### Auth on mutating routes
All `POST/PUT/PATCH/DELETE` under `/api/v1/*` must use `requireAuthCompat` from `worker/middleware/auth.ts`. Enforces session validation + CSRF Origin/Referer check.

### Rate-limit IP key
Use **only** `c.req.header('CF-Connecting-IP')`. Never fall back to `X-Forwarded-For`.

```ts
const ip = c.req.header('CF-Connecting-IP') || 'unknown';
```

Pick `failMode`: `'closed'` for auth/security paths, `'open'` for non-security flows.

### URL validation
`isValidUrl(url, host?)`: always pass `c.req.header('Host')`. Hostname matching is exact equality on `URL.hostname`, never `String.includes()`.

### File uploads
Validate **magic bytes** via `verifyImageMagicBytes(file, allowedTypes)` from `worker/core-utils.ts`. Not just `file.type` (browser-supplied, trivially spoofable). Accepts: JPEG/PNG/GIF/WebP/AVIF/PDF. Rejects: HEIC/HEIF.

### CORS allow-origin
Return `undefined` (not `null`) when denying. Returning `null` emits `Access-Control-Allow-Origin: null`, which sandboxed iframes can match.

### Cookie Secure flag
Check localhost via `new URL(c.req.url).hostname === 'localhost'`. Never `Host?.includes('localhost')` (substring match).

### SQL parameterization
All D1 queries use `prepare(...).bind(...)`. Never template-literal interpolation.

### HTML sanitization
Worker `sanitizeHtml()` is regex-based (tripwire only). Real defense is **DOMPurify on the frontend** at render time.

### Inline CSP hashes
If you change `index.html` inline scripts, recompute the hash:

```bash
node -e "const h=require('crypto').createHash('sha256').update(require('fs').readFileSync('index.html','utf8').match(/<script>([^]+?)<\/script>/)[1]).digest('base64');console.log('sha256-'+h)"
```

Then update the constant in `worker/index.ts` (`SPA_CSP`).

---

## 14. Security & Git

- **Never commit**: `wrangler.jsonc`, `.dev.vars`, `.env.local`, `dist/`, `.eslintcache`.
- **Never prefix secrets with `VITE_`**. Vite bundles `VITE_*` into browser JS.

---

## 15. Environment Variables

- Development secrets: `.dev.vars` (gitignored)
- Frontend config: `.env.local` (gitignored)
- Production: Cloudflare dashboard → Workers → Environment Variables
