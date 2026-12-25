import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOK_PDF_FETCH_HEADERS } from "@shared/book-pdf";
import { useOfflineBookFreshness } from "../use-offline-book-freshness";

const mocks = vi.hoisted(() => ({
	getBookBlob: vi.fn(),
	subscribeOfflineBooks: vi.fn(),
	online: true,
}));
vi.mock("@/lib/offline-books", () => ({
	getBookBlob: mocks.getBookBlob,
	subscribeOfflineBooks: mocks.subscribeOfflineBooks,
}));
vi.mock("@/hooks/use-online", () => ({ useOnline: () => mocks.online }));

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((res) => { resolve = res; });
	return { promise, resolve };
}

function response(lastModified = "Tue, 28 Apr 2026 10:00:00 GMT") {
	return new Response(null, { headers: { "Last-Modified": lastModified } });
}

describe("useOfflineBookFreshness", () => {
	beforeEach(() => {
		mocks.online = true;
		mocks.getBookBlob.mockReset().mockResolvedValue({ updatedAt: "2026-04-28T10:00:00Z" });
		mocks.subscribeOfflineBooks.mockReset().mockReturnValue(vi.fn());
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it.each([
		["2026-04-28 10:00:00", "fresh"],
		["2026-04-28T10:00:00Z", "fresh"],
		["2026-04-28T17:00:00+07:00", "fresh"],
		["Tue, 28 Apr 2026 10:00:00 GMT", "fresh"],
		["2026-04-28 09:59:54", "stale"],
	])("compares %s as UTC or its explicit zone (%s)", async (updatedAt, expected) => {
		const nativeParse = Date.parse;
		// A timezone-less SQLite timestamp is parsed seven hours earlier in Jakarta.
		vi.spyOn(Date, "parse").mockImplementation((value) => {
			const parsed = nativeParse(value);
			return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
				? nativeParse(`${value.replace(" ", "T")}Z`) - 7 * 60 * 60 * 1000
				: parsed;
		});
		mocks.getBookBlob.mockResolvedValue({ updatedAt });
		const { result } = renderHook(() => useOfflineBookFreshness("book"));
		await waitFor(() => expect(result.current.state).toBe(expected));
		expect(result.current.serverUpdatedAt).toBe(expected === "stale" ? "Tue, 28 Apr 2026 10:00:00 GMT" : null);
	});

	it("does not launch HEAD after going offline while IndexedDB lookup is pending", async () => {
		const lookup = deferred<{ updatedAt: string }>();
		mocks.getBookBlob.mockReturnValue(lookup.promise);
		const { result, rerender } = renderHook(() => useOfflineBookFreshness("book"));
		mocks.online = false;
		rerender();
		await act(async () => { lookup.resolve({ updatedAt: "old" }); });
		expect(fetch).not.toHaveBeenCalled();
		expect(result.current.state).toBe("unknown");
	});

	it("does not write stale state after going offline with HEAD in flight", async () => {
		const head = deferred<Response>();
		vi.mocked(fetch).mockReturnValue(head.promise);
		mocks.getBookBlob.mockResolvedValue({ updatedAt: "2020-01-01T00:00:00Z" });
		const { result, rerender } = renderHook(() => useOfflineBookFreshness("book"));
		await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
		mocks.online = false;
		rerender();
		await act(async () => { head.resolve(response()); });
		expect(result.current.state).toBe("unknown");
		expect(result.current.serverUpdatedAt).toBeNull();
	});

	it("does not publish an in-flight result after its slug is removed", async () => {
		const head = deferred<Response>();
		vi.mocked(fetch).mockReturnValue(head.promise);
		mocks.getBookBlob.mockResolvedValue({ updatedAt: "2020-01-01T00:00:00Z" });
		const { result, rerender } = renderHook(
			({ slug }: { slug: string | undefined }) => useOfflineBookFreshness(slug),
			{ initialProps: { slug: "book" as string | undefined } },
		);
		await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
		rerender({ slug: undefined });
		await act(async () => { head.resolve(response()); });
		expect(result.current.state).toBe("unknown");
		expect(result.current.serverUpdatedAt).toBeNull();
	});

	it("does not restart a cleaned-up check through a previously captured recheck callback", async () => {
		mocks.getBookBlob.mockResolvedValue(null);
		const { result, unmount } = renderHook(() => useOfflineBookFreshness("book"));
		await waitFor(() => expect(result.current.state).toBe("unknown"));
		const recheck = result.current.recheck;
		unmount();
		mocks.getBookBlob.mockClear();
		await act(async () => { recheck(); });
		expect(mocks.getBookBlob).not.toHaveBeenCalled();
		expect(fetch).not.toHaveBeenCalled();
	});

	it.each(["slug change", "unmount"])("does not launch an obsolete request after %s", async (change) => {
		const lookup = deferred<{ updatedAt: string }>();
		mocks.getBookBlob.mockReturnValueOnce(lookup.promise).mockResolvedValue(null);
		const { rerender, unmount } = renderHook(({ slug }) => useOfflineBookFreshness(slug), { initialProps: { slug: "old" } });
		if (change === "unmount") unmount();
		else rerender({ slug: "new" });
		await act(async () => { lookup.resolve({ updatedAt: "old" }); });
		expect(fetch).not.toHaveBeenCalled();
	});

	it("does not check offline from either a broadcast or manual recheck", async () => {
		mocks.online = false;
		let notify: ((message: { type: string; slug?: string }) => void) | undefined;
		mocks.subscribeOfflineBooks.mockImplementation((callback) => { notify = callback; return vi.fn(); });
		const { result } = renderHook(() => useOfflineBookFreshness("book"));
		await act(async () => {
			notify?.({ type: "saved", slug: "book" });
			result.current.recheck();
		});
		expect(mocks.getBookBlob).not.toHaveBeenCalled();
		expect(fetch).not.toHaveBeenCalled();
		expect(result.current.state).toBe("unknown");
	});

	it("probes /read with same-origin credentials and shared reader headers", async () => {
		const { result } = renderHook(() => useOfflineBookFreshness("sample-slug"));
		await waitFor(() => expect(result.current.state).toBe("fresh"));
		expect(fetch).toHaveBeenCalledWith(
			"/api/v1/books/sample-slug/read",
			expect.objectContaining({
				method: "HEAD",
				credentials: "same-origin",
				cache: "no-store",
				headers: BOOK_PDF_FETCH_HEADERS,
			}),
		);
	});
});
