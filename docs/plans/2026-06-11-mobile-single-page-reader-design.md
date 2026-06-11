# Mobile Single-Page Reader — Design

**Status:** Approved
**Branch:** `feature/mobile-single-page-reader`
**Date:** 2026-06-11

## Problem

Users report the book reader is buggy and unstable on mobile, especially when
dragging/panning the view. Root causes found during code scan:

1. **Gesture conflict in `FlipbookZoomView` (Layar Penuh).** `useMouseEvents={false}`
   only disables mouse; react-pageflip touch events stay active. On mobile a single
   finger move fires BOTH the manual pan handler (pointer events on scroll container)
   AND react-pageflip swipe-to-flip. They fight → jitter/instability. (Primary symptom.)
2. **Dead `.book-flip` CSS.** `src/index.css` has `touch-action: pan-x pan-y !important`
   keyed on `.book-flip`, but no component uses that class anymore. A prior refactor
   removed the class but left the CSS. react-pageflip's inline `touch-action: none`
   is therefore never overridden — native browser pan is blocked.
3. **No pinch-to-zoom on mobile at all.** Inline zoom buttons are hidden `<sm`; pinch
   was never wired. Users who pinch get no response.
4. **Normal view on mobile:** finger drag is captured as react-pageflip corner-drag-flip
   → accidental flips + janky corner drag.

The "three-tier WebGL engine" described in AGENTS.md is **not wired in** — `WebGLFlipbook`,
`ImageFlipbook`, `PdfFlipbook` are all stubs ("Reader sedang dalam pengembangan"). The live
path is `BookReaderPage → CleanFlipbookReader → FlipbookNormalView + FlipbookZoomView`.

## Decision

Drop react-pageflip on mobile. Split the reader by viewport width:

- **`< 768px`** → new `MobilePageReader`: single page, custom pinch-zoom + drag-pan,
  page navigation via **buttons only** (no swipe → no gesture conflict).
- **`>= 768px`** → existing `FlipbookNormalView` (stable on mouse, untouched).

`CleanFlipbookReader` stays the orchestrator (PDF load + render pipeline unchanged; it
already produces `pageImages: Array<string|null>` blob URLs that are engine-agnostic).
On mobile the `FlipbookZoomView` overlay is not used — the single-page reader has its
own inline zoom.

## Zoom limits (from research)

Document readers cap at ~3× (photo viewers go 5×). Our pages render JPEG at
`RENDER_SCALE 1.8` capped 2000px, shown ~400px on phones → ~5× resolution headroom, so
3× stays sharp.

- `MIN_SCALE = 1` (fit; never smaller — a11y + layout)
- `MAX_SCALE = 3` (document standard, stays sharp)
- `DOUBLE_TAP_SCALE = 2.5` (≥200% per WCAG 1.4.4; double-tap again resets to 1×)

## Gesture model (custom pointer handlers)

One page container with `pointerdown/move/up/cancel`, tracking active pointers in a
`Map<pointerId,{x,y}>`:

- **1 finger** → pan (`translate`), active when `scale > 1`; clamped so the page can't
  leave the viewport.
- **2 fingers** → pinch-zoom: distance ratio drives `scale`, midpoint is focal point.
- **double-tap** → toggle 1× ↔ 2.5× at tap point.
- Applied via CSS `transform: translate(panX,panY) scale(scale)`, `transform-origin: center`.
- `setPointerCapture` on `pointerdown` (proven pattern in current `FlipbookZoomView` pan).
- `scale` clamped `[1,3]`; **zoom + pan reset on page change**.
- Container gets `touch-action: none` — we own all gestures (consistent cross-browser).

All gesture math (clamp scale, clamp pan offset, pinch distance/midpoint, focal-point
adjust) extracted to **pure functions** in a separate module for unit testing.

## Components touched

- **New:** `src/components/books/MobilePageReader.tsx` (presentational + gesture wiring)
- **New:** `src/components/books/mobile-gesture.ts` (pure gesture math)
- **New:** `src/components/books/__tests__/mobile-gesture.test.ts` (vitest unit tests)
- **Modify:** `src/components/books/CleanFlipbookReader.tsx` (viewport-based engine switch)
- **Modify:** `src/index.css` (remove dead `.book-flip` rules)

Out of scope: WebGL/Image/Pdf stubs untouched.

## Verification

- vitest unit tests for pure gesture functions (TDD: test first).
- `bun lint` + `bun build` must pass. **No dev server** (project rule).
- Manual touch testing on a real phone by the developer (cannot be automated here).
