import { describe, expect, it } from "vitest";
import {
	BOOK_PDF_ENVELOPE,
	bookCoverPath,
	bookPdfPath,
	parseBookTimestampMs,
	stripBookPdfEnvelope,
} from "../book-pdf";

describe("stripBookPdfEnvelope", () => {
	it("removes the envelope prefix and validates PDF magic bytes", () => {
		const pdf = new TextEncoder().encode("%PDF-1.4");
		const wrapped = new Uint8Array(BOOK_PDF_ENVELOPE.byteLength + pdf.byteLength);
		wrapped.set(BOOK_PDF_ENVELOPE, 0);
		wrapped.set(pdf, BOOK_PDF_ENVELOPE.byteLength);

		const result = stripBookPdfEnvelope(wrapped);
		expect(new TextDecoder().decode(result)).toBe("%PDF-1.4");
	});

	it("rejects payloads without a valid PDF header", () => {
		const payload = new TextEncoder().encode("not-a-pdf");
		const wrapped = new Uint8Array(BOOK_PDF_ENVELOPE.byteLength + payload.byteLength);
		wrapped.set(BOOK_PDF_ENVELOPE, 0);
		wrapped.set(payload, BOOK_PDF_ENVELOPE.byteLength);

		expect(() => stripBookPdfEnvelope(wrapped)).toThrow(/invalid pdf magic/i);
	});
});

describe("book path and timestamp helpers", () => {
	it("builds canonical cover and reader paths", () => {
		expect(bookCoverPath("kitab")).toBe("/api/v1/books/kitab/cover");
		expect(bookPdfPath("kitab")).toBe("/api/v1/books/kitab/read");
	});

	it("parses SQLite timestamps as UTC and rejects invalid values", () => {
		expect(parseBookTimestampMs("2026-04-28 10:00:00")).toBe(
			Date.parse("2026-04-28T10:00:00Z"),
		);
		expect(parseBookTimestampMs("Tue, 28 Apr 2026 10:00:00 GMT")).toBe(
			Date.parse("2026-04-28T10:00:00Z"),
		);
		expect(parseBookTimestampMs("")).toBeNull();
		expect(parseBookTimestampMs("not-a-date")).toBeNull();
	});
});