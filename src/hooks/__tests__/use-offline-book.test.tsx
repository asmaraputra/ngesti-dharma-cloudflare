import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DigitalBook } from "@shared/types";
import { useOfflineBook } from "../use-offline-book";

const mocks = vi.hoisted(() => ({
	isBookCached: vi.fn(),
	subscribeOfflineBooks: vi.fn(),
}));

vi.mock("@/lib/offline-books", () => ({
	deleteBook: vi.fn(),
	isBookCached: mocks.isBookCached,
	requestPersistentStorage: vi.fn(),
	saveBook: vi.fn(),
	subscribeOfflineBooks: mocks.subscribeOfflineBooks,
}));
vi.mock("@/lib/fetch-book-pdf", () => ({
	fetchBookPdfBytes: vi.fn(),
}));

const book: DigitalBook = {
	id: "book",
	slug: "book",
	title: "Book",
	coverUrl: "/cover",
	pdfUrl: "/read",
	status: "published",
};

describe("useOfflineBook", () => {
	beforeEach(() => {
		mocks.isBookCached.mockReset().mockResolvedValue(false);
		mocks.subscribeOfflineBooks.mockReset().mockReturnValue(vi.fn());
	});

	it("skips cached-state lookup and subscription when synchronization is disabled", () => {
		renderHook(() => useOfflineBook(book, false));

		expect(mocks.isBookCached).not.toHaveBeenCalled();
		expect(mocks.subscribeOfflineBooks).not.toHaveBeenCalled();
	});
});
