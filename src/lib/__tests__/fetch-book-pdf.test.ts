import { describe, expect, it, vi } from "vitest";
import {
	BOOK_PDF_ENVELOPE,
	BOOK_PDF_FETCH_HEADERS,
} from "@shared/book-pdf";
import { fetchBookPdfBytes } from "../fetch-book-pdf";

// Uint8Array<ArrayBuffer>: happy-dom Response bodies share the DOM BlobPart
// constraint (no SharedArrayBuffer-backed views).
function makePdfBytes(content = "%PDF-1.4 test"): Uint8Array<ArrayBuffer> {
	return new TextEncoder().encode(content);
}

function makeEnvelopedBody(pdfBytes: Uint8Array): Uint8Array<ArrayBuffer> {
	const wrapped = new Uint8Array(BOOK_PDF_ENVELOPE.byteLength + pdfBytes.byteLength);
	wrapped.set(BOOK_PDF_ENVELOPE, 0);
	wrapped.set(pdfBytes, BOOK_PDF_ENVELOPE.byteLength);
	return wrapped;
}

describe("fetchBookPdfBytes", () => {
	it("strips the envelope and returns valid PDF bytes", async () => {
		const pdfBytes = makePdfBytes();
		const body = makeEnvelopedBody(pdfBytes);

		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				new Response(body, {
					status: 200,
					headers: { "Content-Type": "application/octet-stream" },
				}),
			),
		);

		const result = await fetchBookPdfBytes("/api/v1/books/sample/read");
		expect(new TextDecoder().decode(result.subarray(0, 5))).toBe("%PDF-");
		expect(fetch).toHaveBeenCalledWith(
			"/api/v1/books/sample/read",
			expect.objectContaining({
				method: "POST",
				headers: BOOK_PDF_FETCH_HEADERS,
			}),
		);
	});

	it("throws when the envelope is missing", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				new Response(makePdfBytes(), {
					status: 200,
					headers: { "Content-Type": "application/octet-stream" },
				}),
			),
		);

		await expect(
			fetchBookPdfBytes("/api/v1/books/sample/read"),
		).rejects.toThrow(/missing envelope/i);
	});

	it("uses a valid Content-Length for envelope-aware progress", async () => {
		const body = makeEnvelopedBody(makePdfBytes());
		const onProgress = vi.fn();
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				new Response(body, {
					status: 200,
					headers: { "Content-Length": String(body.byteLength) },
				}),
			),
		);

		await fetchBookPdfBytes("/api/v1/books/sample/read", { onProgress });

		expect(onProgress).toHaveBeenLastCalledWith(body.byteLength, body.byteLength);
	});

	it("rejects a response shorter than its Content-Length", async () => {
		const body = makeEnvelopedBody(makePdfBytes());
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				new Response(body, {
					status: 200,
					headers: { "Content-Length": String(body.byteLength + 1) },
				}),
			),
		);

		await expect(
			fetchBookPdfBytes("/api/v1/books/sample/read"),
		).rejects.toThrow(/shorter than Content-Length/i);
	});
});
