import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CachedBook } from "../offline-books";
import { getStorageStats, saveBook, touchLastRead } from "../offline-books";

const mocks = vi.hoisted(() => ({ openDB: vi.fn() }));
vi.mock("idb", () => ({ openDB: mocks.openDB }));

function record(title: string): CachedBook {
	return { slug: "book", title, blob: new Blob([title]), size: title.length, updatedAt: title, cachedAt: 1, lastReadAt: 1 };
}

let persisted: CachedBook | undefined;
let concurrentWrite: (() => void) | undefined;
let beforeCommit: (() => void) | undefined;
let beforeRead: (() => void) | undefined;
const broadcasts: Array<{ type: string; slug?: string }> = [];

// The installed idb seam models the relevant transaction rule: conflicting writes
// queue behind a readwrite transaction, but can run between separate shortcuts.
const db = {
	async get() {
		const value = persisted && { ...persisted };
		concurrentWrite?.();
		concurrentWrite = undefined;
		return value;
	},
	async put(_store: string, value: CachedBook) { persisted = { ...value }; },
	async getAll() {
		beforeRead?.();
		return persisted ? [{ ...persisted }] : [];
	},
	transaction: vi.fn(() => {
		let staged: CachedBook | undefined;
		let aborted = false;
		let rejectDone: ((reason: Error) => void) | undefined;
		const tx = {
			store: {
				async get() { return persisted && { ...persisted }; },
				async getAll() {
					beforeRead?.();
					return persisted ? [{ ...persisted }] : [];
				},
				async put(value: CachedBook) { staged = { ...value }; },
			},
			abort() {
				aborted = true;
				rejectDone?.(new DOMException("Transaction aborted", "AbortError"));
			},
			get done() {
				return new Promise<void>((resolve, reject) => {
					rejectDone = reject;
					queueMicrotask(() => {
						beforeCommit?.();
						if (aborted) {
							reject(new DOMException("Transaction aborted", "AbortError"));
							return;
						}
						if (staged) persisted = staged;
						concurrentWrite?.();
						concurrentWrite = undefined;
						resolve();
					});
				});
			},
		};
		return tx;
	}),
};

describe("offline persistence transactions", () => {
	beforeEach(() => {
		persisted = record("old bytes");
		concurrentWrite = undefined;
		beforeCommit = undefined;
		beforeRead = undefined;
		broadcasts.length = 0;
		db.transaction.mockClear();
		mocks.openDB.mockResolvedValue(db);
		vi.stubGlobal("indexedDB", {});
		vi.stubGlobal("BroadcastChannel", class {
			postMessage(message: { type: string; slug?: string }) { broadcasts.push(message); }
			close() {}
		});
	});
	afterEach(() => { vi.unstubAllGlobals(); });

	it("does not restore old PDF bytes over a refresh queued while touching lastReadAt", async () => {
		concurrentWrite = () => { persisted = record("new bytes"); };
		await touchLastRead("book");
		expect(persisted?.title).toBe("new bytes");
		expect(await persisted?.blob.text()).toBe("new bytes");
		expect(db.transaction).toHaveBeenCalledWith("books", "readwrite");
	});

	it("does not resurrect a deletion queued while touching lastReadAt", async () => {
		concurrentWrite = () => { persisted = undefined; };
		await touchLastRead("book");
		expect(persisted).toBeUndefined();
		expect(broadcasts).toEqual([]);
	});

	it("updates reading time without replacing the cached payload", async () => {
		await touchLastRead("book");
		expect(persisted?.lastReadAt).toBeGreaterThan(1);
		expect(await persisted?.blob.text()).toBe("old bytes");
	});

	it("aborts only an uncommitted save transaction and preserves the pre-existing copy", async () => {
		const controller = new AbortController();
		beforeCommit = () => controller.abort();
		await expect(saveBook(record("replacement"), controller.signal)).rejects.toMatchObject({ name: "AbortError" });
		expect(await persisted?.blob.text()).toBe("old bytes");
		expect(broadcasts).toEqual([]);
	});

	it("does not persist or broadcast when save starts with an already-aborted signal", async () => {
		const controller = new AbortController();
		controller.abort();
		await expect(saveBook(record("replacement"), controller.signal)).rejects.toMatchObject({ name: "AbortError" });
		expect(await persisted?.blob.text()).toBe("old bytes");
		expect(broadcasts).toEqual([]);
	});

	it("broadcasts a completed save and does not roll it back on a later abort", async () => {
		const controller = new AbortController();
		await saveBook(record("replacement"), controller.signal);
		controller.abort();
		expect(await persisted?.blob.text()).toBe("replacement");
		expect(broadcasts).toEqual([{ type: "saved", slug: "book" }]);
	});

	it("stops a cancelled storage scan without changing cached PDF bytes", async () => {
		const controller = new AbortController();
		beforeRead = () => controller.abort();
		await expect(getStorageStats(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
		expect(await persisted?.blob.text()).toBe("old bytes");
		expect(broadcasts).toEqual([]);
	});

	it("settles cancellation without waiting for the browser quota estimate", async () => {
		let releaseEstimate!: (value: StorageEstimate) => void;
		let estimateStarted!: () => void;
		const started = new Promise<void>((resolve) => { estimateStarted = resolve; });
		const estimate = new Promise<StorageEstimate>((resolve) => { releaseEstimate = resolve; });
		vi.stubGlobal("navigator", { storage: { estimate: () => { estimateStarted(); return estimate; } } });
		const controller = new AbortController();
		let outcome = "pending";
		const pending = getStorageStats(controller.signal).then(
			() => { outcome = "resolved"; },
			(error: Error) => { outcome = error.name; },
		);
		try {
			await started;
			controller.abort();
			await vi.waitFor(() => expect(outcome).toBe("AbortError"));
		} finally {
			releaseEstimate({ quota: 1000, usage: 100 });
			await pending;
		}
	});

	it("returns cached size and quota when the caller does not request cancellation", async () => {
		vi.stubGlobal("navigator", { storage: { estimate: async () => ({ quota: 1000, usage: 100 }) } });
		await expect(getStorageStats()).resolves.toEqual({ count: 1, totalBytes: 9, quota: 1000, usage: 100 });
	});
});
