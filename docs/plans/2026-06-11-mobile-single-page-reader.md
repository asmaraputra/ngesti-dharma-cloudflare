# Mobile Single-Page Reader Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the unstable react-pageflip touch experience on phones with a single-page reader that has custom pinch-zoom + drag-pan and button-only page navigation.

**Architecture:** `CleanFlipbookReader` stays the PDF orchestrator; it switches engines by viewport width (`< 768px` → new `MobilePageReader`, else existing `FlipbookNormalView`). Gesture math lives in a pure, unit-tested module.

**Tech Stack:** React 18, TypeScript strict, Vitest (happy-dom), Tailwind v3, pointer events.

---

## Constants (shared)

```ts
const MIN_SCALE = 1;
const MAX_SCALE = 3;
const DOUBLE_TAP_SCALE = 2.5;
const MOBILE_BREAKPOINT = 768; // px; below = single-page reader
```

---

### Task 1: Pure gesture math module (TDD)

**Files:**
- Create: `src/components/books/mobile-gesture.ts`
- Test: `src/components/books/__tests__/mobile-gesture.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import {
	clampScale,
	pinchDistance,
	midpoint,
	clampPan,
	nextDoubleTapScale,
	adjustPanForScale,
	MIN_SCALE,
	MAX_SCALE,
	DOUBLE_TAP_SCALE,
} from "../mobile-gesture";

describe("clampScale", () => {
	it("clamps below min to MIN_SCALE", () => {
		expect(clampScale(0.3)).toBe(MIN_SCALE);
	});
	it("clamps above max to MAX_SCALE", () => {
		expect(clampScale(9)).toBe(MAX_SCALE);
	});
	it("passes through an in-range value", () => {
		expect(clampScale(2)).toBe(2);
	});
});

describe("pinchDistance", () => {
	it("computes euclidean distance", () => {
		expect(pinchDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
	});
});

describe("midpoint", () => {
	it("averages two points", () => {
		expect(midpoint({ x: 0, y: 0 }, { x: 4, y: 10 })).toEqual({ x: 2, y: 5 });
	});
});

describe("clampPan", () => {
	it("returns zero pan at scale 1 (no overflow)", () => {
		const out = clampPan(
			{ x: 50, y: 50 },
			1,
			{ width: 400, height: 600 },
			{ width: 400, height: 600 },
		);
		expect(out).toEqual({ x: 0, y: 0 });
	});
	it("clamps pan to half the overflow when scaled", () => {
		// content 400*2=800 wide, viewport 400 → overflow 400 → max pan 200
		const out = clampPan(
			{ x: 999, y: -999 },
			2,
			{ width: 400, height: 600 },
			{ width: 400, height: 600 },
		);
		expect(out).toEqual({ x: 200, y: 300 });
	});
});

describe("nextDoubleTapScale", () => {
	it("zooms in from 1x to DOUBLE_TAP_SCALE", () => {
		expect(nextDoubleTapScale(1)).toBe(DOUBLE_TAP_SCALE);
	});
	it("resets to 1x when already zoomed", () => {
		expect(nextDoubleTapScale(2.5)).toBe(1);
		expect(nextDoubleTapScale(1.2)).toBe(1);
	});
});

describe("adjustPanForScale", () => {
	it("keeps pan at zero when focal point is the center", () => {
		const out = adjustPanForScale({ x: 0, y: 0 }, { x: 0, y: 0 }, 1, 2);
		expect(out).toEqual({ x: 0, y: 0 });
	});
	it("shifts pan so the focal point stays put", () => {
		// fx=100, pan=0, old=1, new=2 → newPan = 100 - (100-0)*2 = -100
		const out = adjustPanForScale({ x: 0, y: 0 }, { x: 100, y: 50 }, 1, 2);
		expect(out).toEqual({ x: -100, y: -50 });
	});
});
```

**Step 2: Run to verify it fails**

Run: `bun run test -- --run src/components/books/__tests__/mobile-gesture.test.ts`
Expected: FAIL — module not found / exports undefined.

**Step 3: Implement**

```ts
export interface Point {
	x: number;
	y: number;
}
export interface Size {
	width: number;
	height: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 3;
export const DOUBLE_TAP_SCALE = 2.5;

export function clampScale(scale: number): number {
	if (Number.isNaN(scale)) return MIN_SCALE;
	return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function pinchDistance(a: Point, b: Point): number {
	return Math.hypot(b.x - a.x, b.y - a.y);
}

export function midpoint(a: Point, b: Point): Point {
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Clamp the pan offset (in CSS pixels, applied as translate before scale) so
 * the scaled content never reveals empty space past its edges. transform-origin
 * is center, so max offset on each axis is half the overflow.
 */
export function clampPan(
	pan: Point,
	scale: number,
	viewport: Size,
	content: Size,
): Point {
	const maxX = Math.max(0, (content.width * scale - viewport.width) / 2);
	const maxY = Math.max(0, (content.height * scale - viewport.height) / 2);
	return {
		x: Math.min(maxX, Math.max(-maxX, pan.x)),
		y: Math.min(maxY, Math.max(-maxY, pan.y)),
	};
}

export function nextDoubleTapScale(current: number): number {
	return current > MIN_SCALE ? MIN_SCALE : DOUBLE_TAP_SCALE;
}

/**
 * Keep the content point under `focal` (relative to the element center)
 * stationary as scale changes from oldScale to newScale.
 * newPan = focal - (focal - pan) * (newScale / oldScale)
 */
export function adjustPanForScale(
	pan: Point,
	focal: Point,
	oldScale: number,
	newScale: number,
): Point {
	const ratio = newScale / oldScale;
	return {
		x: focal.x - (focal.x - pan.x) * ratio,
		y: focal.y - (focal.y - pan.y) * ratio,
	};
}
```

**Step 4: Run to verify pass**

Run: `bun run test -- --run src/components/books/__tests__/mobile-gesture.test.ts`
Expected: PASS (all cases).

**Step 5: Commit**

```bash
git add src/components/books/mobile-gesture.ts src/components/books/__tests__/mobile-gesture.test.ts
git commit -m "feat(books): pure gesture math for mobile reader"
```

---

### Task 2: MobilePageReader component

**Files:**
- Create: `src/components/books/MobilePageReader.tsx`

**Behavior:**
- Renders one `<img>` from `pageImages[currentPage]` (spinner if `null`, matching `FlipPage`).
- Container `touch-action: none`; pointer handlers track a `Map<pointerId,Point>`.
  - 1 active pointer + `scale > 1` → pan (delta added to pan, then `clampPan`).
  - 2 active pointers → pinch: `newScale = clampScale(startScale * dist/startDist)`,
    focal = `midpoint` relative to container center, `adjustPanForScale` then `clampPan`.
  - double-tap (two taps < 300ms, < 24px apart) → `setScale(nextDoubleTapScale(scale))`,
    reset pan to `{0,0}` on the way back to 1×.
- Transform on inner wrapper: `translate(panX,panY) scale(scale)`, `transform-origin: center`, no transition during active gesture (add a short ease only on double-tap / button reset).
- `useEffect` resets `scale=1, pan={0,0}` whenever `currentPage` changes.
- Bottom toolbar (reuse styling from `FlipbookNormalView`): Prev/Next buttons (disabled at bounds), page label, progress scrubber (copy scrubber block + handlers), zoom Out/In/Reset buttons VISIBLE on mobile, `extraToolbarSlot`.
- Page navigation **only** via Prev/Next + scrubber. No swipe.

**Props:**

```ts
interface MobilePageReaderProps {
	pageImages: Array<string | null>;
	numPages: number;
	currentPage: number;
	onFlipPrev: () => void;
	onFlipNext: () => void;
	onJumpToPage: (page: number) => void;
	extraToolbarSlot?: ReactNode;
}
```

**Step 1:** Implement the component per the behavior above. Use `MIN_SCALE/MAX_SCALE`
and the pure helpers from `mobile-gesture.ts`. Measure container + content size via
`ref.getBoundingClientRect()` inside the pointer handlers (read at gesture start, store
in a ref) so `clampPan` gets real dimensions.

**Step 2: Type-check**

Run: `bun run lint`
Expected: no errors in `MobilePageReader.tsx`.

**Step 3: Commit**

```bash
git add src/components/books/MobilePageReader.tsx
git commit -m "feat(books): MobilePageReader with pinch-zoom + pan"
```

---

### Task 3: Wire engine switch into CleanFlipbookReader

**Files:**
- Modify: `src/components/books/CleanFlipbookReader.tsx`

**Step 1:** Add a viewport-width check. `containerSize.width` is already tracked via the
ResizeObserver, so derive:

```ts
const isMobileViewport = containerSize.width > 0 && containerSize.width < MOBILE_BREAKPOINT;
```

**Step 2:** In the render, where `FlipbookNormalView` is mounted (the `firstPageReady && layoutReady` block), branch:

```tsx
{firstPageReady && layoutReady && (
	isMobileViewport ? (
		<MobilePageReader
			pageImages={pageImages}
			numPages={numPages}
			currentPage={currentPage}
			onFlipPrev={flipPrev}
			onFlipNext={flipNext}
			onJumpToPage={jumpToPage}
			extraToolbarSlot={extraToolbarSlot}
		/>
	) : (
		<FlipbookNormalView ... />  // unchanged
	)
)}
```

Note: `flipPrev/flipNext/jumpToPage` call `flipBookRef.current?.pageFlip()`, which only
exists when `FlipbookNormalView` is mounted. For mobile, replace those callbacks with
direct `setCurrentPage` based navigation. Add mobile-safe handlers:

```ts
const goPrev = useCallback(
	() => setCurrentPage((p) => { const n = Math.max(0, p - 1); onPageChange?.(n, numPages); return n; }),
	[numPages, onPageChange],
);
const goNext = useCallback(
	() => setCurrentPage((p) => { const n = Math.min(numPages - 1, p + 1); onPageChange?.(n, numPages); return n; }),
	[numPages, onPageChange],
);
const goTo = useCallback(
	(page: number) => setCurrentPage(() => { const n = Math.max(0, Math.min(numPages - 1, page)); onPageChange?.(n, numPages); return n; }),
	[numPages, onPageChange],
);
```

Pass `goPrev/goNext/goTo` to `MobilePageReader` (not the pageFlip-based ones).

**Step 3:** Hide the zoom overlay path on mobile — `isZoomed` is only reachable via the
desktop "Layar Penuh" button, so no change needed, but confirm `MobilePageReader` does
not render the Maximize button.

**Step 4: Verify**

Run: `bun run lint && bun run build`
Expected: lint clean, build succeeds.

**Step 5: Commit**

```bash
git add src/components/books/CleanFlipbookReader.tsx
git commit -m "feat(books): switch to MobilePageReader under 768px"
```

---

### Task 4: Remove dead `.book-flip` CSS

**Files:**
- Modify: `src/index.css` (remove the `.book-flip` / `.book-page` `touch-action` block + its comment, lines ~216-230)

**Step 1:** Delete the dead block (no component uses `.book-flip`).

**Step 2: Verify**

Run: `bun run build`
Expected: succeeds; `grep -rn "book-flip" src/` returns nothing.

**Step 3: Commit**

```bash
git add src/index.css
git commit -m "chore(books): remove dead .book-flip touch-action CSS"
```

---

### Task 5: Final verification

**Step 1:** Run full suite + build.

```bash
bun run test -- --run
bun run lint
bun run build
```
Expected: tests pass, lint clean, build succeeds.

**Step 2:** Manual checklist for the developer (cannot automate touch here):
- [ ] On a phone (or DevTools device mode < 768px): open a book.
- [ ] Pinch zooms smoothly, caps at 3×, focal point stays under fingers.
- [ ] One-finger drag pans only when zoomed; page can't be dragged off-screen.
- [ ] Double-tap toggles 2.5× ↔ 1×.
- [ ] Prev/Next + scrubber change pages; zoom/pan reset on page change.
- [ ] No accidental page flips while panning/zooming.
- [ ] Desktop (≥768px) still shows the flipbook, unchanged.

---

## Remember
- DRY, YAGNI, TDD, frequent commits.
- No dev server (project rule). Only `bun build` / `bun lint` / `bun test`.
- No `any` types; files < 600 lines; functions ≤ 2-3 params (use object props).
