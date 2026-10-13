import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DigitalBook } from "@shared/types";
import type { CachedBook } from "@/lib/offline-books";
import { useOfflineBook } from "../use-offline-book";

const mocks = vi.hoisted(() => ({
	isBookCached: vi.fn(),
	subscribeOfflineBooks: vi.fn(),
	requestPersistentStorage: vi.fn(),
	saveBook: vi.fn(),
	fetchBookPdfBytes: vi.fn(),
}));

vi.mock("@/lib/offline-books", () => ({
	deleteBook: vi.fn(),
	isBookCached: mocks.isBookCached,
	requestPersistentStorage: mocks.requestPersistentStorage,
	saveBook: mocks.saveBook,
	subscribeOfflineBooks: mocks.subscribeOfflineBooks,
}));
vi.mock("@/lib/fetch-book-pdf", () => ({
	fetchBookPdfBytes: mocks.fetchBookPdfBytes,
}));

const book: DigitalBook = {
	id: "book",
	slug: "book",
	title: "Book",
	coverUrl: "/cover",
	pdfUrl: "/read",
	status: "published",
	updated_at: "2026-04-28 10:00:00",
};

interface DownloadOptions {
	signal: AbortSignal;
	onProgress: (loaded: number, total: number) => void;
	onLastModified?: (value: string | null) => void;
}

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason: Error) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

const stored = new Map<string, CachedBook>();

async function startSave(save: () => Promise<unknown>) {
	let pending!: Promise<unknown>;
	await act(async () => { pending = save(); });
	return { pending };
}

describe("useOfflineBook", () => {
	beforeEach(() => {
		stored.clear();
		mocks.isBookCached.mockReset().mockResolvedValue(false);
		mocks.subscribeOfflineBooks.mockReset().mockReturnValue(vi.fn());
		mocks.requestPersistentStorage.mockReset().mockResolvedValue(true);
		mocks.saveBook.mockReset().mockImplementation(async (record: CachedBook) => {
			stored.set(record.slug, record);
		});
		mocks.fetchBookPdfBytes.mockReset().mockResolvedValue(new Uint8Array([1, 2, 3]));
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("skips cached-state lookup and subscription when synchronization is disabled", () => {
		renderHook(() => useOfflineBook(book, false));
		expect(mocks.isBookCached).not.toHaveBeenCalled();
		expect(mocks.subscribeOfflineBooks).not.toHaveBeenCalled();
	});

	it("does not overwrite an existing offline copy when cancelled during the cover fetch", async () => {
		const old = { slug: book.slug, title: "Old", blob: new Blob(["old"]), updatedAt: "old", size: 3, cachedAt: 1, lastReadAt: 1 };
		stored.set(book.slug, old);
		const cover = deferred<Response>();
		vi.mocked(fetch).mockReturnValue(cover.promise);
		const { result } = renderHook(() => useOfflineBook(book, false));
		const { pending } = await startSave(result.current.save);
		act(() => result.current.cancel());
		let success: unknown;
		await act(async () => {
			cover.reject(new DOMException("Cancelled", "AbortError"));
			success = await pending;
		});
		expect(success).toBe(false);
		expect(stored.get(book.slug)).toBe(old);
		expect(result.current.isCached).toBe(false);
		expect(result.current.progress.percent).not.toBe(100);
		expect(result.current.error).toBeNull();
	});

	it("does not download or persist after cancellation while persistent storage is pending", async () => {
		const storage = deferred<boolean>();
		mocks.requestPersistentStorage.mockReturnValue(storage.promise);
		const { result } = renderHook(() => useOfflineBook(book, false));
		const { pending } = await startSave(result.current.save);
		act(() => result.current.cancel());
		let success: unknown;
		await act(async () => {
			storage.resolve(true);
			success = await pending;
		});
		expect(success).toBe(false);
		expect(mocks.fetchBookPdfBytes).not.toHaveBeenCalled();
		expect(stored.size).toBe(0);
		expect(result.current.isCached).toBe(false);
	});

	it("keeps the cancellation owner until it settles and keeps a restarted save cancellable", async () => {
		const first = deferred<Uint8Array>();
		const second = deferred<Uint8Array>();
		const signals: AbortSignal[] = [];
		mocks.fetchBookPdfBytes.mockImplementation((_url: string, options: DownloadOptions) => {
			signals.push(options.signal);
			return signals.length === 1 ? first.promise : second.promise;
		});
		const { result } = renderHook(() => useOfflineBook(book, false));
		const { pending } = await startSave(result.current.save);
		act(() => result.current.cancel());
		const attempted = await startSave(result.current.save);
		let blocked: unknown;
		await act(async () => {
			first.reject(new DOMException("Cancelled", "AbortError"));
			if (signals.length > 1) second.reject(new DOMException("Cancelled", "AbortError"));
			await pending;
			blocked = await attempted.pending;
		});
		expect(blocked).toBe(false);
		expect(signals).toHaveLength(1);
		const restart = deferred<Uint8Array>();
		mocks.fetchBookPdfBytes.mockImplementation((_url: string, options: DownloadOptions) => {
			signals.push(options.signal);
			return restart.promise;
		});
		const restarted = await startSave(result.current.save);
		act(() => result.current.cancel());
		expect(signals[1].aborted).toBe(true);
		await act(async () => {
			restart.reject(new DOMException("Cancelled", "AbortError"));
			await restarted.pending;
		});
		expect(stored.size).toBe(0);
	});

	it("does not let the old completion timer reset a newer save's progress", async () => {
		vi.useFakeTimers();
		const { result } = renderHook(() => useOfflineBook(book, false));
		await act(async () => { await result.current.save(); });
		const download = deferred<Uint8Array>();
		mocks.fetchBookPdfBytes.mockImplementation((_url: string, options: DownloadOptions) => {
			options.onProgress(20, 100);
			return download.promise;
		});
		const { pending } = await startSave(result.current.save);
		act(() => { vi.advanceTimersByTime(600); });
		expect(result.current.isCaching).toBe(true);
		expect(result.current.progress).toMatchObject({ loaded: 20, percent: 20 });
		act(() => result.current.cancel());
		await act(async () => {
			download.reject(new DOMException("Cancelled", "AbortError"));
			await pending;
		});
	});

	it.each(["unmount", "slug change"])("aborts a save on %s even with cached-state synchronization disabled", async (change) => {
		const download = deferred<Uint8Array>();
		let signal!: AbortSignal;
		mocks.fetchBookPdfBytes.mockImplementation((_url: string, options: DownloadOptions) => {
			signal = options.signal;
			return download.promise;
		});
		const { result, rerender, unmount } = renderHook(({ currentBook }) => useOfflineBook(currentBook, false), { initialProps: { currentBook: book } });
		const { pending } = await startSave(result.current.save);
		if (change === "unmount") unmount();
		else rerender({ currentBook: { ...book, slug: "other" } });
		expect(signal.aborted).toBe(true);
		await act(async () => {
			download.resolve(new Uint8Array([4]));
			await pending;
		});
		expect(stored.size).toBe(0);
	});

	it.each(["Tue, 28 Apr 2026 11:00:00 GMT", null])("persists the downloaded response revision with metadata fallback (%s)", async (lastModified) => {
		mocks.fetchBookPdfBytes.mockImplementation(async (_url: string, options: DownloadOptions) => {
			options.onLastModified?.(lastModified);
			return new Uint8Array([4]);
		});
		const { result } = renderHook(() => useOfflineBook(book, false));
		let success: unknown;
		await act(async () => { success = await result.current.save(); });
		expect(success).toBe(true);
		expect(stored.get(book.slug)?.updatedAt).toBe(lastModified ?? "2026-04-28 10:00:00");
		expect(result.current.isCached).toBe(true);
	});

	it("returns false for a failed save and exposes the failure", async () => {
		mocks.saveBook.mockRejectedValue(new Error("Storage unavailable"));
		const { result } = renderHook(() => useOfflineBook(book, false));
		let success: unknown;
		await act(async () => { success = await result.current.save(); });
		expect(success).toBe(false);
		expect(result.current.isCached).toBe(false);
		expect(result.current.error).toBe("Storage unavailable");
	});
});
