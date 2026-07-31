import { describe, expect, it } from "vitest";
import {
	buildBookAssetUrl,
	isValidBookStatus,
	toPublicBook,
} from "../book-utils";
import { isBookVisibleToPublic } from "@shared/visibility";
import type { BookRecord } from "../book-utils";

const baseBook: BookRecord = {
	id: "sample-book",
	slug: "sample-book",
	title: "Sample Book",
	coverKey: "books/covers/sample.webp",
	pdfKey: "books/pdf/sample.pdf",
	status: "published",
	pageCount: 12,
	created_at: "2026-04-25 10:00:00",
	updated_at: "2026-04-25 10:00:00",
};

describe("book-utils", () => {
	it("accepts only supported book statuses", () => {
		expect(isValidBookStatus("published")).toBe(true);
		expect(isValidBookStatus("private")).toBe(true);
		expect(isValidBookStatus("draft")).toBe(false);
		expect(isValidBookStatus("")).toBe(false);
	});

	it("keeps private books hidden from public requests", () => {
		expect(isBookVisibleToPublic(baseBook)).toBe(true);
		expect(isBookVisibleToPublic({ ...baseBook, status: "private" })).toBe(
			false,
		);
	});

	it("builds public asset URLs from the book slug and asset kind", () => {
		expect(buildBookAssetUrl(baseBook, "cover")).toBe(
			"/api/v1/books/sample-book/cover",
		);
		expect(buildBookAssetUrl(baseBook, "cover", "2026-04-25 10:00:00")).toBe(
			"/api/v1/books/sample-book/cover?v=2026-04-25%2010%3A00%3A00",
		);
		expect(buildBookAssetUrl(baseBook, "pdf")).toBe(
			"/api/v1/books/sample-book/read",
		);
	});

	it("maps book records to public DTOs", () => {
		const pub = toPublicBook(baseBook);
		expect(pub.slug).toBe("sample-book");
		expect(pub.pdfUrl).toBe("/api/v1/books/sample-book/read");
		expect(pub.coverUrl).toBe(
			"/api/v1/books/sample-book/cover?v=2026-04-25%2010%3A00%3A00",
		);
	});
});
