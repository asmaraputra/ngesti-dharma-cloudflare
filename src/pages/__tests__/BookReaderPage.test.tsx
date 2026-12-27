import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CachedBook } from "@/lib/offline-books";
import type { DigitalBook } from "@shared/types";
import { BookReaderPage } from "../BookReaderPage";

const mocks = vi.hoisted(() => ({
	slug: "old-book",
	queryError: false,
	queryBook: null as DigitalBook | null,
	freshness: "fresh" as "fresh" | "stale",
	getBookBlob: vi.fn(),
	refreshOfflineCopy: vi.fn(),
	fetchBookPdfBytes: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
	readerRenders: [] as Array<{ pdfUrl: string; bytes: number[] }>,
}));

vi.mock("@/components/ui/goey-toaster", () => ({
	toast: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
	},
}));

vi.mock("react-router-dom", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router-dom")>()),
	useParams: () => ({ slug: mocks.slug }),
}));

vi.mock("@tanstack/react-query", () => ({
	useQuery: () => ({
		data: mocks.queryBook,
		isPending: false,
		isError: mocks.queryError,
	}),
}));

vi.mock("@/components/books/CleanFlipbookReader", () => ({
	CleanFlipbookReader: ({
		pdfUrl,
		pdfData,
	}: {
		pdfUrl: string;
		pdfData: Uint8Array;
	}) => {
		const bytes = Array.from(pdfData);
		mocks.readerRenders.push({ pdfUrl, bytes });
		return <div data-testid="reader-bytes">{bytes.join(",")}</div>;
	},
}));

vi.mock("@/components/books/SaveOfflineButton", () => ({
	SaveOfflineButton: () => null,
}));
vi.mock("@/components/books/OfflineFirstTimeHint", () => ({
	OfflineFirstTimeHint: () => null,
}));
vi.mock("@/components/SEO", () => ({ SEO: () => null }));
vi.mock("@/components/JsonLd", () => ({ JsonLd: () => null }));
vi.mock("@/hooks/use-online", () => ({ useOnline: () => true }));
vi.mock("@/hooks/use-offline-book-freshness", () => ({
	useOfflineBookFreshness: () => ({
		state: mocks.freshness,
		serverUpdatedAt: null,
		recheck: vi.fn(),
	}),
}));
vi.mock("@/hooks/use-offline-book", () => ({
	useOfflineBook: () => ({
		isCached: true,
		isCaching: false,
		progress: { mode: "idle", loaded: 0, total: 0, percent: 0 },
		error: null,
		save: mocks.refreshOfflineCopy,
		remove: vi.fn(),
		cancel: vi.fn(),
	}),
}));
vi.mock("@/lib/offline-books", () => ({
	getBookBlob: mocks.getBookBlob,
	touchLastRead: vi.fn(),
}));
vi.mock("@/lib/book-progress", () => ({
	getBookProgress: () => null,
	setBookProgress: vi.fn(),
}));
vi.mock("@/lib/fetch-book-pdf", () => ({
	fetchBookPdfBytes: mocks.fetchBookPdfBytes,
}));

function makeBook(slug: string): DigitalBook {
	return {
		id: slug,
		slug,
		title: `Book ${slug}`,
		coverUrl: `/api/v1/books/${slug}/cover`,
		pdfUrl: `/api/v1/books/${slug}/read`,
		status: "published",
	};
}

function makeCachedBook(slug: string, bytes: number[]): CachedBook {
	return {
		slug,
		blob: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
		size: bytes.length,
		updatedAt: "2026-07-16T00:00:00.000Z",
		cachedAt: 1,
		lastReadAt: 1,
		title: `Cached ${slug}`,
	};
}

function renderPage() {
	return render(
		<MemoryRouter>
			<BookReaderPage />
		</MemoryRouter>,
	);
}

describe("BookReaderPage", () => {
	beforeEach(() => {
		mocks.slug = "old-book";
		mocks.queryError = false;
		mocks.queryBook = makeBook("old-book");
		mocks.freshness = "fresh";
		mocks.getBookBlob.mockReset();
		mocks.refreshOfflineCopy.mockReset().mockResolvedValue(true);
		mocks.fetchBookPdfBytes.mockReset().mockImplementation(
			() => new Promise<Uint8Array>(() => undefined),
		);
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
		mocks.readerRenders.length = 0;
		window.scrollTo = vi.fn();
	});

	it("leaves the loading state after retrying a failed PDF download", async () => {
		mocks.getBookBlob.mockResolvedValue(null);
		mocks.fetchBookPdfBytes
			.mockRejectedValueOnce(new Error("HTTP 503"))
			.mockResolvedValueOnce(new Uint8Array([1, 2]));
		renderPage();

		fireEvent.click(await screen.findByRole("button", { name: "Coba Lagi" }));

		await waitFor(() => {
			expect(screen.queryByText("Memuat buku…")).not.toBeInTheDocument();
			expect(screen.queryByRole("button", { name: "Coba Lagi" })).not.toBeInTheDocument();
		});
	});

	it("opens a cached PDF when the metadata request fails", async () => {
		mocks.queryError = true;
		mocks.queryBook = null;
		mocks.getBookBlob.mockResolvedValue(makeCachedBook("old-book", [1, 2]));

		renderPage();

		expect(await screen.findByTestId("reader-bytes")).toHaveTextContent("1,2");
		expect(screen.queryByText("Buku tidak tersedia")).not.toBeInTheDocument();
	});

	it("loads the refreshed IndexedDB PDF into the active reader", async () => {
		mocks.freshness = "stale";
		mocks.getBookBlob
			.mockResolvedValueOnce(makeCachedBook("old-book", [1]))
			.mockResolvedValueOnce(makeCachedBook("old-book", [9]));

		renderPage();
		expect(await screen.findByTestId("reader-bytes")).toHaveTextContent("1");

		fireEvent.click(screen.getByRole("button", { name: "Perbarui" }));

		await waitFor(() => expect(mocks.refreshOfflineCopy).toHaveBeenCalledOnce());
		await waitFor(() =>
			expect(screen.getByTestId("reader-bytes")).toHaveTextContent("9"),
		);
	});

	it("never renders a previous slug PDF after the slug changes", async () => {
		mocks.getBookBlob.mockImplementation((slug: string) =>
			Promise.resolve(makeCachedBook(slug, slug === "old-book" ? [1] : [2])),
		);
		const view = renderPage();
		expect(await screen.findByTestId("reader-bytes")).toHaveTextContent("1");

		mocks.slug = "new-book";
		mocks.queryBook = makeBook("new-book");
		view.rerender(
			<MemoryRouter>
				<BookReaderPage />
			</MemoryRouter>,
		);

			expect(mocks.readerRenders).not.toContainEqual({
			pdfUrl: "/api/v1/books/new-book/read",
			bytes: [1],
		});
		await waitFor(() =>
			expect(screen.getByTestId("reader-bytes")).toHaveTextContent("2"),
		);
	});

	it("gives the back link an explicit accessible name and mobile touch target", async () => {
		mocks.getBookBlob.mockResolvedValue(null);
		renderPage();

		const backLink = screen.getByRole("link", { name: "Kembali ke katalog buku" });
		expect(backLink).toHaveAttribute("href", "/buku");
		expect(backLink).toHaveClass("min-h-11", "min-w-11", "sm:min-w-0", "sm:px-2.5");
		expect(backLink.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("copies the book link from the reader topbar", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText },
			configurable: true,
		});
		mocks.getBookBlob.mockResolvedValue(null);
		renderPage();

		fireEvent.click(screen.getByRole("button", { name: "Salin tautan buku" }));

		await waitFor(() => {
			expect(writeText).toHaveBeenCalledWith(window.location.href);
			expect(mocks.toastSuccess).toHaveBeenCalledWith("Tautan buku disalin.");
		});
	});
});
