# Performance Batch 1 — PDF Buffer Stability Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix PERF-C1 (Critical) — clone PDF buffer before passing to pdf.js to prevent ArrayBuffer detach on re-render.

**Architecture:** Extract pure helper `cloneForPdfJs()` → unit test → integrate into `CleanFlipbookReader.tsx`.

**Tech Stack:** TypeScript (pure function), Vitest (unit tests), structuredClone (detach simulation)

---

### Task 1: Create `pdf-buffer.ts` Helper

**Files:**
- Create: `src/components/books/pdf-buffer.ts`

**Step 1: Write the helper**

```ts
/**
 * Clone PDF binary data before passing to pdf.js getDocument().
 *
 * pdf.js transfers TypedArray buffers to its worker via postMessage,
 * which detaches the underlying ArrayBuffer (byteLength → 0).
 * Passing the same reference twice (StrictMode double-mount, effect
 * re-run, or React state re-use) causes "Cannot use detached ArrayBuffer".
 *
 * This helper always returns a fresh Uint8Array backed by a NEW
 * ArrayBuffer, safe for pdf.js to consume and detach.
 *
 * @see https://github.com/mozilla/pdf.js/pull/15920
 * @see AGENTS.md → Known Gotchas → "PDF ArrayBuffer detach"
 */
export function cloneForPdfJs(
  input: Uint8Array | ArrayBuffer | undefined,
): Uint8Array | undefined {
  if (!input) return undefined;

  if (input instanceof Uint8Array) {
    // .slice() creates a new ArrayBuffer with copied bytes.
    // Safe even for sub-views (byteOffset > 0) — spec guarantees
    // the result is a full-buffer Uint8Array starting at offset 0.
    return input.slice();
  }

  // ArrayBuffer path: slice the buffer first (deep copy), then wrap.
  // new Uint8Array(ab) alone is just a VIEW on the same buffer —
  // if pdf.js detaches it, the original ArrayBuffer is also gone.
  return new Uint8Array(input.slice(0));
}
```

**Step 2: Verify no lint errors**

Run: `bun lint`
Expected: Exit 0 (new file, no issues)

---

### Task 2: Create Unit Tests for `pdf-buffer.ts`

**Files:**
- Create: `src/components/books/__tests__/pdf-buffer.test.ts`

**Step 1: Write tests**

```ts
import { describe, expect, it } from 'vitest';
import { cloneForPdfJs } from '../pdf-buffer';

describe('cloneForPdfJs', () => {
  it('returns undefined for undefined input', () => {
    expect(cloneForPdfJs(undefined)).toBeUndefined();
  });

  it('clones Uint8Array with a new underlying ArrayBuffer', () => {
    const original = new Uint8Array([1, 2, 3, 4, 5]);
    const cloned = cloneForPdfJs(original)!;

    expect(cloned).toBeInstanceOf(Uint8Array);
    expect(Array.from(cloned)).toEqual([1, 2, 3, 4, 5]);
    expect(cloned.buffer).not.toBe(original.buffer);
  });

  it('clones ArrayBuffer into a new Uint8Array with separate buffer', () => {
    const ab = new ArrayBuffer(4);
    new Uint8Array(ab).set([10, 20, 30, 40]);

    const cloned = cloneForPdfJs(ab)!;

    expect(cloned).toBeInstanceOf(Uint8Array);
    expect(Array.from(cloned)).toEqual([10, 20, 30, 40]);
    expect(cloned.buffer).not.toBe(ab);
  });

  it('handles Uint8Array sub-view (byteOffset > 0) correctly', () => {
    const backing = new ArrayBuffer(10);
    new Uint8Array(backing).set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Create a sub-view: bytes 3..6
    const subView = new Uint8Array(backing, 3, 4);

    const cloned = cloneForPdfJs(subView)!;

    expect(cloned.byteOffset).toBe(0);
    expect(cloned.byteLength).toBe(4);
    expect(Array.from(cloned)).toEqual([3, 4, 5, 6]);
    expect(cloned.buffer).not.toBe(backing);
    expect(cloned.buffer.byteLength).toBe(4); // tight buffer, not 10
  });

  it('original Uint8Array survives after clone is transferred (detached)', () => {
    const original = new Uint8Array([99, 88, 77]);
    const cloned = cloneForPdfJs(original)!;

    // Simulate pdf.js worker transfer — detaches cloned buffer
    structuredClone(cloned.buffer, { transfer: [cloned.buffer] });

    // Clone is now detached
    expect(cloned.byteLength).toBe(0);
    // Original is intact
    expect(original.byteLength).toBe(3);
    expect(Array.from(original)).toEqual([99, 88, 77]);
  });

  it('original ArrayBuffer survives after clone is transferred (detached)', () => {
    const ab = new ArrayBuffer(3);
    new Uint8Array(ab).set([11, 22, 33]);

    const cloned = cloneForPdfJs(ab)!;

    // Simulate pdf.js worker transfer
    structuredClone(cloned.buffer, { transfer: [cloned.buffer] });

    // Clone is detached
    expect(cloned.byteLength).toBe(0);
    // Original ArrayBuffer is intact
    expect(ab.byteLength).toBe(3);
    expect(Array.from(new Uint8Array(ab))).toEqual([11, 22, 33]);
  });
});
```

**Step 2: Run tests**

Run: `bun run test -- --run src/components/books/__tests__/pdf-buffer.test.ts`
Expected: 6 tests pass

---

### Task 3: Integrate Helper into CleanFlipbookReader

**Files:**
- Modify: `src/components/books/CleanFlipbookReader.tsx`

**Step 1: Add import at top of file (after existing imports)**

Find (near top, after other local imports):
```ts
import { FlipbookNormalView } from "./FlipbookNormalView";
```

Add after:
```ts
import { cloneForPdfJs } from './pdf-buffer';
```

**Step 2: Replace buffer preparation logic**

Find (lines 376-381):
```ts
				const sourceData: Uint8Array | undefined =
					pdfData instanceof Uint8Array
						? pdfData
						: pdfData
							? new Uint8Array(pdfData)
							: undefined;
```

Replace with:
```ts
				const sourceData = cloneForPdfJs(pdfData);
```

**Step 3: Verify build**

Run: `bun build`
Expected: Success (no type errors — helper signature matches usage)

**Step 4: Run full test suite**

Run: `bun run test -- --run`
Expected: All tests pass (including new pdf-buffer tests)

**Step 5: Lint check**

Run: `bun lint`
Expected: Exit 0

**Step 6: Bundle size check**

Run: `bun run perf:check`
Expected: No regression (helper is ~15 lines, negligible impact)

---

### Task 4: Commit & Verify

**Step 1: Stage files**

```bash
git add src/components/books/pdf-buffer.ts
git add src/components/books/__tests__/pdf-buffer.test.ts
git add src/components/books/CleanFlipbookReader.tsx
```

**Step 2: Commit**

```bash
git commit -m "fix(perf): clone PDF buffer before passing to pdf.js getDocument

pdf.js transfers TypedArray buffers to its worker via postMessage,
detaching the underlying ArrayBuffer. Without cloning, re-running
the effect (StrictMode, dependency change) with the same pdfData
reference causes \"Cannot use detached ArrayBuffer\".

Extract cloneForPdfJs() helper with unit tests following the
mobile-gesture.ts pattern. Both Uint8Array and ArrayBuffer inputs
are now defensively cloned.

Fixes: PERF-C1"
```

**Step 3: Final verification**

Run: `bun lint && bun build && bun run test -- --run`
Expected: All three pass cleanly

---

### Post-Flight Checklist

- [ ] `bun lint` → exit 0
- [ ] `bun build` → success
- [ ] `bun run test -- --run` → all pass
- [ ] `bun run perf:check` → no budget violation
- [ ] No files modified outside agreed scope (pdf-buffer.ts, test, CleanFlipbookReader.tsx)
- [ ] No `any` types introduced
- [ ] File < 600 lines
- [ ] No commented-out code
- [ ] Commit message follows convention
