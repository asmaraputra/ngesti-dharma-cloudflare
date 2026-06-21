# Audit Spec: Offline Book Implementation

**Project**: Ngesti Dharma Cloudflare  
**Date**: 2026-06-21  
**Approach**: Hybrid (Layer-by-Layer + Cross-cutting Concerns)  
**Priority Focus**: Critical & High severity  
**Output**: Written report with actionable recommendations

---

## 1. Scope

### 1.1 In-Scope Layers

| Layer | Files | Responsibility |
|-------|-------|----------------|
| Storage | `src/lib/offline-books.ts` | IndexedDB CRUD, BroadcastChannel sync, storage stats |
| Hooks | `src/hooks/use-offline-book.ts` | Save/remove/cancel with progress tracking |
| Hooks | `src/hooks/use-offline-book-freshness.ts` | Stale detection via HEAD + Last-Modified |
| Hooks | `src/hooks/use-cached-book-slugs.ts` | Cached slug set tracking |
| Hooks | `src/hooks/use-online.ts` | Online/offline status |
| UI | `src/components/books/SaveOfflineButton.tsx` | Save/remove dialog + progress UI |
| UI | `src/components/books/OfflineIndicator.tsx` | Offline badge |
| UI | `src/components/books/StaleBookBanner.tsx` | Stale book refresh banner |
| UI | `src/components/books/OfflineFirstTimeHint.tsx` | First-time user hint |
| UI | `src/components/books/StorageUsageBar.tsx` | Quota usage bar |
| Pages | `src/pages/BookReaderPage.tsx` | Offline-first reader loading |
| Pages | `src/pages/OfflineBooksPage.tsx` | Offline books management |
| Pages | `src/pages/BooksPage.tsx` | Book list with offline badges |
| Service Worker | `src/sw.ts` | App shell precache + runtime caching |
| PWA Config | `vite.config.ts` (VitePWA section) | SW build config |
| PWA Config | `public/manifest.webmanifest` | PWA manifest |
| PWA Config | `src/lib/pwa-register.ts` | SW registration |
| Worker Backend | `worker/routes/books.ts` | PDF serving, Last-Modified, HEAD support |

### 1.2 Out-of-Scope

- Admin panel (not part of user-facing offline flow)
- Authentication system internals (only its interaction with offline flow)
- Non-book content (images, articles, etc.)
- PDF rendering logic itself (`react-pageflip`, `pdfjs-dist`) — only its integration with offline blobs

---

## 2. Methodology

### Phase 1: Code Review (Per Layer)

Each layer analyzed for:

- **Logic bugs** and edge cases
- **Error handling** completeness (try/catch coverage, fallback behavior)
- **Type safety** (TypeScript strict mode compliance)
- **Resource cleanup** (blob URLs, event listeners, AbortController, BroadcastChannel)
- **API contract consistency** between frontend and backend (e.g., `Last-Modified` header format, `Content-Length` availability)

### Phase 2: Cross-cutting Concerns

Dedicated analysis of issues that span multiple layers:

1. **Race Conditions**: concurrent saves, tab sync timing, freshness check races, SW update vs active session
2. **Memory Leaks**: blob URLs, event listeners, AbortController cleanup, BroadcastChannel cleanup
3. **Error Recovery**: IndexedDB failure, quota exceeded, network drop mid-download, SW registration failure, corrupted blob
4. **Browser Compatibility**: IndexedDB limits, BroadcastChannel support, `navigator.storage` API, `persist()` behavior, SW support
5. **Quota Management**: eviction strategy correctness, large file handling, storage estimation accuracy, persistent storage effectiveness
6. **State Consistency**: cross-tab sync correctness, `isCached` accuracy, freshness state correctness, UI badge accuracy

### Phase 3: Functional Testing (Production Build + Manual)

- Build production (`bun run build`)
- Run preview server (`bun run preview` or `wrangler dev`)
- Test with Chrome/Edge DevTools:
  - Application → IndexedDB (inspect stored books)
  - Application → Service Workers (inspect SW status)
  - Application → Cache Storage (inspect cached assets)
  - Network → Offline toggle
- Run 15 test scenarios (detailed in section 4)

### Phase 4: Findings Report

Produce written report with:
- Findings categorized by severity (Critical, High, Medium, Low)
- Each finding includes: description, affected file(s), reproduction steps, recommended fix
- Verification checklist for user to confirm fixes

---

## 3. Areas to Investigate

### 3.1 Storage Layer (`src/lib/offline-books.ts`)

| # | Concern | Question |
|---|---------|----------|
| S1 | Quota error handling | Does `saveBook` catch `QuotaExceededError`? What happens to partial state? |
| S2 | Blob validation | Is the blob validated before saving? Can a corrupted/empty blob be saved? |
| S3 | `deleteOldestBooks` transaction safety | What if `count` > stored books? Does the transaction roll back on error? |
| S4 | `getStorageStats` fallback | What if `navigator.storage.estimate()` is unavailable (older browsers)? |
| S5 | DB migration strategy | Version 1 currently. What happens on schema change? Is there an `onupgradeneeded` handler? |
| S6 | BroadcastChannel error handling | What if `BroadcastChannel` constructor fails (older browsers)? Is there a fallback? |
| S7 | `subscribeOfflineBooks` cleanup | Does the returned unsubscribe function properly close the channel? |
| S8 | `saveBook` overwrites | Does saving an already-cached book correctly replace the old blob? Is the old blob GC'd? |
| S9 | `touchLastRead` race | Can concurrent `touchLastRead` calls from multiple tabs cause write conflicts? |
| S10 | `listCachedBooks` ordering | Is the ordering deterministic? Does it handle empty store? |

### 3.2 Hooks

#### `src/hooks/use-offline-book.ts`

| # | Concern | Question |
|---|---------|----------|
| H1 | Abort cleanup | On `cancel()`, is the `AbortController` properly aborted? Is `isCaching` reset? Is partial download cleaned up? |
| H2 | Abort → IndexedDB | If aborted mid-stream, is any partial data saved to IndexedDB? (Should not be) |
| H3 | Two instances in BookReaderPage | The hook is instantiated twice (save button + refresh). Do they share `isCached` state? Can they conflict if both call `save()`? |
| H4 | `isCached` sync on mount | Race between initial `isBookCached` check and BroadcastChannel events? |
| H5 | `save()` error recovery | If `saveBook` to IndexedDB fails after download, is the error surfaced? Is the blob leaked? |
| H6 | Cover fetch failure | If cover fetch fails, does `save()` still succeed with just the PDF? (Should be best-effort) |
| H7 | Content-Length missing | If server doesn't return `Content-Length`, does progress switch to `indeterminate` mode? |
| H8 | `updatedAt` source priority | `Last-Modified` header → `book.updated_at` → `new Date().toISOString()`. Is the fallback correct? Can it cause false stale detection? |
| H9 | BroadcastChannel cleanup | Is the channel closed on unmount? Is the listener removed? |
| H10 | `save()` re-entrancy | Can `save()` be called while already caching? Is it guarded? |

#### `src/hooks/use-offline-book-freshness.ts`

| # | Concern | Question |
|---|---------|----------|
| F1 | Race: mount vs BroadcastChannel | Can a BroadcastChannel event trigger a re-check while the mount check is in-flight? |
| F2 | `checkTokenRef` effectiveness | Does the token-based cancellation actually prevent stale responses? |
| F3 | HEAD request error | If HEAD returns 401/403/404/500, what state is shown? Does it falsely report fresh/stale? |
| F4 | `Last-Modified` format mismatch | Server sends `toUTCString()` (e.g., "Sat, 21 Jun 2026 08:00:00 GMT"). Save hook stores this as `updatedAt`. Freshness hook parses both with `parseDate()` and compares with 5s drift tolerance, falls back to string equality. Is `parseDate()` robust? Can format differences cause false stale/fresh? |
| F5 | Offline transition | If user goes offline while checking, does the check abort gracefully? |
| F6 | Unnecessary re-checks | Does it re-check too often? Is there a debounce/throttle? |
| F7 | `recheck` function | Can `recheck` be called while a check is in-flight? Is it idempotent? |

#### `src/hooks/use-cached-book-slugs.ts`

| # | Concern | Question |
|---|---------|----------|
| C1 | Stale Set | If a book is deleted from another tab, does the Set update? |
| C2 | BroadcastChannel cleanup | Is the listener removed on unmount? |
| C3 | Initial load race | Race between initial `listCachedSlugs` and BroadcastChannel events? |

#### `src/hooks/use-online.ts`

| # | Concern | Question |
|---|---------|----------|
| O1 | Initial state | Is `navigator.onLine` reliable? (It can be false-positive in some browsers) |
| O2 | Event listener cleanup | Are listeners removed on unmount? |

### 3.3 UI Components

#### `src/components/books/SaveOfflineButton.tsx`

| # | Concern | Question |
|---|---------|----------|
| U1 | 0-byte Content-Length | If HEAD returns `Content-Length: 0`, does the confirmation dialog show 0 bytes? |
| U2 | HEAD request failure | If the HEAD probe fails, does the save button still work? Does it fall back to no estimate? |
| U3 | Progress UI edge cases | What happens at 0%? 100%? Does percent display correctly? |
| U4 | Dialog state on unmount | If user navigates away while dialog is open, is state cleaned up? |
| U5 | `hideWhenCached` | Does the button correctly hide after save completes? |
| U6 | Remove during read | If user removes a book while reading it, does the reader handle the transition? |
| U7 | Storage warning accuracy | Is the >90% quota check using the right value from `getStorageStats`? |

#### `src/components/books/StaleBookBanner.tsx`

| # | Concern | Question |
|---|---------|----------|
| U8 | Dismiss persistence | Dismiss is session-only. If user navigates away and back, does banner reappear? Is this intended? |
| U9 | Refresh action | Does "Perbarui" trigger `refreshOfflineCopy` correctly? Does it show progress? |

#### `src/components/books/OfflineFirstTimeHint.tsx`

| # | Concern | Question |
|---|---------|----------|
| U10 | localStorage disabled | If `localStorage` is unavailable (private browsing), does the hint break? |
| U11 | Timer cleanup | Are the 1.2s delay and 12s auto-dismiss timers cleaned up on unmount? |

#### `src/components/books/StorageUsageBar.tsx`

| # | Concern | Question |
|---|---------|----------|
| U12 | Quota unavailable | Falls back to text. Is the fallback clear? |
| U13 | Stats refresh | Does it re-fetch stats after save/delete? Or is it stale? |

### 3.4 Pages

#### `src/pages/BookReaderPage.tsx`

| # | Concern | Question |
|---|---------|----------|
| P1 | IndexedDB read failure | If IndexedDB read fails (corrupted DB, permission revoked), does it fall back to network? |
| P2 | Corrupted blob | If cached blob exists but is corrupted (not valid PDF), does the magic byte check catch it? What's the fallback? |
| P3 | Magic byte check | `%PDF-` check — is it case-sensitive? Does it handle PDFs with BOM or leading whitespace? |
| P4 | `touchLastRead` on cached read | Is it called? Is it fire-and-forget? Does it block rendering? |
| P5 | Two `useOfflineBook` instances | Confirmed: one for save button, one for refresh. Investigate if they share state correctly. |
| P6 | Refresh flow | After `refreshOfflineCopy` completes, does the reader reload the PDF from the new blob? |
| P7 | Offline + not cached message | Is the message clear? Does the link to `/buku` work offline (SPA navigation)? |
| P8 | Blob URL lifecycle | Is the blob URL created for the PDF revoked after use? Or does it leak? |
| P9 | Network fetch timeout | 60s timeout — is this appropriate? Does it work with SW's NetworkFirst 4s timeout? |
| P10 | `cachedBookToDigitalBook` | Does it correctly map all required fields? Are optional fields handled? |

#### `src/pages/OfflineBooksPage.tsx`

| # | Concern | Question |
|---|---------|----------|
| P11 | Blob URL leak on unmount | Cover blob URLs are diffed on update, but are they ALL revoked on unmount? |
| P12 | Blob URL leak on page refresh | If user refreshes the page, are old blob URLs leaked? (They should be auto-cleaned by browser on page unload, but verify) |
| P13 | Delete during cover display | If user deletes a book while its cover blob URL is displayed, is the URL revoked? |
| P14 | Eviction count calculation | "80% quota threshold or 5 books minimum" — is this logic correct? Does it handle edge cases (0 books, 1 book)? |
| P15 | Empty state | When no books are cached, is the empty state clear and helpful? |
| P16 | Delete all confirmation | Is the confirmation dialog clear? Does it revoke all blob URLs? |
| P17 | Storage stats refresh | After deleting books, does the storage usage bar update? |

#### `src/pages/BooksPage.tsx`

| # | Concern | Question |
|---|---------|----------|
| P18 | Badge real-time update | When a book is saved from another tab, does the offline badge appear? |
| P19 | Badge real-time update (delete) | When a book is deleted from OfflineBooksPage, does the badge disappear? |
| P20 | Offline badge accuracy | When offline, does it correctly show "Butuh internet" for non-cached books? |
| P21 | `SaveOfflineButton` on book card | Does `hideWhenCached` work correctly? Does it hide after save completes? |

### 3.5 Service Worker (`src/sw.ts`)

| # | Concern | Question |
|---|---------|----------|
| W1 | Precache manifest completeness | Are all critical JS/CSS/HTML chunks included? What if a chunk > 4MB? |
| W2 | `StaleWhileRevalidate` for metadata | Can stale metadata cause incorrect offline badges? (e.g., book deleted on server but still in cache) |
| W3 | `NetworkFirst` 4s timeout | If timeout fires but network is slow (not offline), does user see offline page incorrectly? |
| W4 | `skipWaiting()` + `clientsClaim()` | Does immediate SW activation break active reading sessions? Are blob URLs invalidated? |
| W5 | SW update vs active download | If SW updates while user is downloading a book for offline, does the download break? |
| W6 | `isPublicGetRequest()` guard | Does it correctly filter out auth/admin requests? Any bypass risk? |
| W7 | Cache versioning | Cache names have `-v1` suffix. Is there a migration/cleanup strategy for old caches? |
| W8 | SPA navigation cache | Does cached HTML work correctly for deep links like `/buku/:slug`? |
| W9 | Range request handling | SW doesn't handle Range requests for PDFs. Does this break PDF streaming from cache? (Note: PDFs are in IndexedDB, not SW cache, so this may be a non-issue) |
| W10 | Error handling in fetch handler | If the fetch handler throws, does it fall back to `NetworkOnly`? |

### 3.6 PWA Configuration

| # | Concern | Question |
|---|---------|----------|
| W11 | `devOptions.enabled: false` | SW disabled in dev. Is this documented? How does team test SW changes? |
| W12 | `injectRegister: false` | Manual registration via `pwa-register.ts`. Is the registration robust? |
| W13 | `registerType: 'autoUpdate'` | Does autoUpdate cause issues? Users get refreshed on next navigation — is this disruptive? |
| W14 | Manifest icons | Are 192px + 512px icons sufficient? Does maskable icon render correctly? |
| W15 | `pwa-register.ts` periodic check | 1 hour interval — is this appropriate? Does it cause unnecessary network requests? |
| W16 | SW registration guard | Checks `'serviceWorker' in navigator`. Does it handle `window` undefined in SSR? |

### 3.7 Worker Backend (`worker/routes/books.ts`)

| # | Concern | Question |
|---|---------|----------|
| B1 | `Last-Modified` format | Code uses `new Date(book.updated_at ?? book.created_at).toUTCString()` with NaN check. Is this a valid HTTP date? Does it match what `useOfflineBookFreshness` expects for comparison? |
| B2 | HEAD vs GET headers | Does HEAD return the same `Last-Modified` and `Content-Length` as GET? |
| B3 | Range request support for HEAD | Does HEAD correctly handle Range requests? (Should not return body) |
| B4 | `Content-Disposition: inline` | Does this conflict with `application/octet-stream` for fetch requests? |
| B5 | `Cache-Control` for published | `public, max-age=3600` — does this cause SW to cache the PDF? (SW should not cache PDFs per `isPublicGetRequest`) |
| B6 | Auth for published books | Unauthenticated users can access published books. Does the offline save work without auth? |
| B7 | Large PDF serving | Does R2 streaming work correctly for large PDFs? Does `Content-Length` reflect the full size? |
| B8 | Error responses | What happens when book not found (404)? When R2 object missing? Do error responses have correct status codes? |

---

## 4. Functional Testing Scenarios

| # | Scenario | Steps | Expected Result |
|---|----------|-------|-----------------|
| T1 | Core offline flow | Save book → close tab → reopen → go offline → open reader | Book loads from IndexedDB, no network needed |
| T2 | Offline-first loading | Save book → go offline → open reader directly | Book loads from cache, `touchLastRead` updated |
| T3 | Cross-tab sync (save) | Open 2 tabs → save book in tab A → check tab B | Tab B shows offline badge without refresh |
| T4 | Cross-tab sync (delete) | Open 2 tabs → delete book in tab A → check tab B | Tab B removes offline badge without refresh |
| T5 | Freshness detection | Save book → update book on server → reopen reader while online | StaleBookBanner appears with "Perbarui" button |
| T6 | Refresh stale copy | From T5 → click "Perbarui" | Book re-downloads, banner disappears, new content shown |
| T7 | Quota management | Save 30+ books → check StorageUsageBar | Warning shown at >90% quota or >=30 books |
| T8 | Cancel mid-download | Start save → click cancel during progress | Download aborts, `isCaching` resets, no partial data in IndexedDB |
| T9 | Delete → reader fallback | Save book → delete from OfflineBooksPage → open reader while online | Reader falls back to network fetch |
| T10 | Offline + not cached | Go offline → open non-cached book | Shows "Buku belum tersedia offline" message with link |
| T11 | SW update | With active reading session → trigger SW update | Reading session continues, no disruption |
| T12 | DevTools clear all | Clear IndexedDB + Cache Storage from DevTools → reload | App recovers gracefully, no crashes, shows online content |
| T13 | Network drop mid-download | Start save → disconnect network during download | Error surfaced to user, `isCaching` resets, no partial data |
| T14 | Large PDF (40MB+) | Save large PDF → verify progress → go offline → read | Progress shows correctly, book loads offline |
| T15 | Multi-tab simultaneous save | Open 2 tabs → save same book in both tabs simultaneously | No corruption, one save wins, both tabs show cached |

---

## 5. Report Structure

The final audit report will be structured as:

```
1. Executive Summary
   - Overall verdict: Is the implementation correct and working?
   - Key findings count by severity (Critical / High / Medium / Low)
   - Architecture assessment

2. Code Review Findings (per layer)
   2.1 Storage Layer (S1-S10)
   2.2 Hooks (H1-H10, F1-F7, C1-C3, O1-O2)
   2.3 UI Components (U1-U13)
   2.4 Pages (P1-P21)
   2.5 Service Worker (W1-W10)
   2.6 PWA Configuration (W11-W16)
   2.7 Worker Backend (B1-B8)

3. Cross-cutting Concerns
   3.1 Race Conditions
   3.2 Memory Leaks
   3.3 Error Recovery
   3.4 Browser Compatibility
   3.5 Quota Management
   3.6 State Consistency

4. Functional Testing Results
   - Per-scenario (T1-T15) with pass/fail and evidence

5. Recommendations
   5.1 Critical Fixes (must fix before release)
   5.2 High Priority Fixes (should fix soon)
   5.3 Medium/Low Notes (nice to have)

6. Verification Checklist
   - For user to confirm fixes work
```

Each finding will include:
- **ID**: (e.g., S1, H3, P8)
- **Severity**: Critical / High / Medium / Low
- **Title**: Short description
- **Description**: What's wrong
- **Affected file(s)**: Specific file paths and line numbers
- **Reproduction**: How to trigger the issue
- **Impact**: What happens if unfixed
- **Recommended fix**: Specific code-level fix

---

## 6. Execution Plan

| Step | Action | Deliverable |
|------|--------|-------------|
| 1 | Re-read all source files for line-level analysis | Annotated findings |
| 2 | Run `bun run build` to verify production build works | Build output |
| 3 | Run `bun run preview` and execute T1-T15 | Test results with screenshots |
| 4 | Compile findings into report | `docs/superpowers/specs/offline-books-audit-report.md` |
| 5 | Present report to user | Summary + discussion |
