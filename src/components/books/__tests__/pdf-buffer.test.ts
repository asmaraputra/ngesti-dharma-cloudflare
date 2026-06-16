import { describe, expect, it } from "vitest";
import { cloneForPdfJs } from "../pdf-buffer";

describe("cloneForPdfJs", () => {
	it("returns undefined for undefined input", () => {
		expect(cloneForPdfJs(undefined)).toBeUndefined();
	});

	it("clones Uint8Array with a new underlying ArrayBuffer", () => {
		const original = new Uint8Array([1, 2, 3, 4, 5]);
		const cloned = cloneForPdfJs(original)!;

		expect(cloned).toBeInstanceOf(Uint8Array);
		expect(Array.from(cloned)).toEqual([1, 2, 3, 4, 5]);
		expect(cloned.buffer).not.toBe(original.buffer);
	});

	it("clones ArrayBuffer into a new Uint8Array with separate buffer", () => {
		const ab = new ArrayBuffer(4);
		new Uint8Array(ab).set([10, 20, 30, 40]);

		const cloned = cloneForPdfJs(ab)!;

		expect(cloned).toBeInstanceOf(Uint8Array);
		expect(Array.from(cloned)).toEqual([10, 20, 30, 40]);
		expect(cloned.buffer).not.toBe(ab);
	});

	it("handles Uint8Array sub-view (byteOffset > 0) correctly", () => {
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

	it("original Uint8Array survives after clone is transferred (detached)", () => {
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

	it("original ArrayBuffer survives after clone is transferred (detached)", () => {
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
