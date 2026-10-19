import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DigitalBook } from "@shared/types";
import { SaveOfflineButton } from "../SaveOfflineButton";

const mocks = vi.hoisted(() => ({
	isCached: false,
	isCaching: false,
	save: vi.fn(),
	cancel: vi.fn(),
	success: vi.fn(),
}));
vi.mock("@/hooks/use-offline-book", () => ({
	useOfflineBook: () => ({
		isCached: mocks.isCached,
		isCaching: mocks.isCaching,
		progress: { mode: "percent", percent: 10, loaded: 10, total: 100 },
		error: null,
		save: mocks.save,
		cancel: mocks.cancel,
		remove: vi.fn(),
	}),
}));
vi.mock("@/hooks/use-online", () => ({ useOnline: () => true }));
vi.mock("@/lib/offline-books", () => ({
	formatBytes: (value: number) => `${value} B`,
	getStorageStats: async () => ({ count: 0, quota: 0, usage: 0, totalBytes: 0 }),
}));
vi.mock("@/components/ui/goey-toaster", () => ({ toast: { success: mocks.success, error: vi.fn() } }));

const book: DigitalBook = { id: "book", slug: "book", title: "Book", coverUrl: "/cover", pdfUrl: "/read", status: "published" };

describe("SaveOfflineButton notifications", () => {
	beforeEach(() => {
		mocks.isCached = false;
		mocks.isCaching = false;
		mocks.save.mockReset();
		mocks.success.mockReset();
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
	});
	afterEach(() => { vi.unstubAllGlobals(); });

	it("does not announce a cancelled refresh as successful just because an older copy is cached", () => {
		mocks.isCached = true;
		mocks.isCaching = true;
		const { rerender } = render(<SaveOfflineButton book={book} />);
		fireEvent.click(screen.getByRole("button", { name: "Batal menyimpan" }));
		mocks.isCaching = false;
		rerender(<SaveOfflineButton book={book} />);
		expect(mocks.success).not.toHaveBeenCalled();
	});

	it.each([true, false])("announces success only for a completed save (%s)", async (saved) => {
		mocks.save.mockResolvedValue(saved);
		render(<SaveOfflineButton book={book} />);
		fireEvent.click(screen.getByRole("button", { name: "Simpan offline" }));
		fireEvent.click(await screen.findByRole("button", { name: "Simpan ke HP" }));
		await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
		expect(mocks.success).toHaveBeenCalledTimes(saved ? 1 : 0);
	});

	it("opens immediately and allows saving when the size probe never responds", async () => {
		vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
		mocks.save.mockResolvedValue(true);
		render(<SaveOfflineButton book={book} />);
		fireEvent.click(screen.getByRole("button", { name: "Simpan offline" }));
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Simpan ke HP" }));
		await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(undefined));
	});

	it("aborts the size probe when its dialog is dismissed", () => {
		vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
		render(<SaveOfflineButton book={book} />);
		fireEvent.click(screen.getByRole("button", { name: "Simpan offline" }));
		const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
		fireEvent.click(screen.getByRole("button", { name: "Batal" }));
		expect(signal?.aborted).toBe(true);
	});

	it("times out an unresponsive estimate while leaving confirmation available", () => {
		vi.useFakeTimers();
		try {
			vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
			render(<SaveOfflineButton book={book} />);
			fireEvent.click(screen.getByRole("button", { name: "Simpan offline" }));
			const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
			expect(screen.getByRole("status")).toBeInTheDocument();
			act(() => vi.advanceTimersByTime(8_000));
			expect(signal?.aborted).toBe(true);
			expect(screen.queryByRole("status")).not.toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Simpan ke HP" })).toBeEnabled();
		} finally {
			vi.useRealTimers();
		}
	});
});
