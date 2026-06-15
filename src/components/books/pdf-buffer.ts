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
