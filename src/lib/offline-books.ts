import { openDB, type IDBPDatabase } from "idb";

export interface CachedBook {
	slug: string;
	blob: Blob;
	size: number;
	updatedAt: string;
	cachedAt: number;
	lastReadAt: number;
	title: string;
	author?: string;
	pageCount?: number;
	coverBlob?: Blob;
	coverType?: string;
}

export interface CachedBookMeta {
	slug: string;
	size: number;
	updatedAt: string;
	cachedAt: number;
	lastReadAt: number;
	title: string;
	author?: string;
	pageCount?: number;
	coverBlob?: Blob;
	coverType?: string;
}

export interface StorageStats {
	count: number;
	totalBytes: number;
	quota: number;
	usage: number;
}

const DB_NAME = "ngesti-dharma-offline";
const DB_VERSION = 1;
const STORE_BOOKS = "books";
const CHANNEL_NAME = "offline-books";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
	if (typeof indexedDB === "undefined") {
		return Promise.reject(new Error("IndexedDB is not available"));
	}
	if (!dbPromise) {
		dbPromise = openDB(DB_NAME, DB_VERSION, {
			upgrade(db) {
				if (!db.objectStoreNames.contains(STORE_BOOKS)) {
					const store = db.createObjectStore(STORE_BOOKS, { keyPath: "slug" });
					store.createIndex("lastReadAt", "lastReadAt");
				}
			},
		});
	}
	return dbPromise;
}

function broadcast(type: "saved" | "removed" | "cleared", slug?: string) {
	if (typeof BroadcastChannel === "undefined") return;
	try {
		const ch = new BroadcastChannel(CHANNEL_NAME);
		ch.postMessage({ type, slug });
		setTimeout(() => ch.close(), 0);
	} catch {
		// ignore
	}
}

export function subscribeOfflineBooks(
	handler: (msg: { type: string; slug?: string }) => void,
) {
	if (typeof BroadcastChannel === "undefined") return () => {};
	const ch = new BroadcastChannel(CHANNEL_NAME);
	const listener = (event: MessageEvent) => handler(event.data);
	ch.addEventListener("message", listener);
	return () => {
		ch.removeEventListener("message", listener);
		ch.close();
	};
}

function metaFromRecord(record: CachedBook): CachedBookMeta {
	// Drop the heavy `blob` field to keep cards light in the manage UI list
	const { blob: _blob, ...meta } = record;
	return meta;
}

export async function isBookCached(slug: string): Promise<boolean> {
	try {
		const db = await getDB();
		const key = await db.getKey(STORE_BOOKS, slug);
		return key !== undefined;
	} catch {
		return false;
	}
}

export async function getBookBlob(slug: string): Promise<CachedBook | null> {
	try {
		const db = await getDB();
		const record = (await db.get(STORE_BOOKS, slug)) as CachedBook | undefined;
		return record ?? null;
	} catch {
		return null;
	}
}

export async function listCachedBooks(): Promise<CachedBookMeta[]> {
	try {
		const db = await getDB();
		const records = (await db.getAll(STORE_BOOKS)) as CachedBook[];
		return records
			.map(metaFromRecord)
			.sort((a, b) => b.lastReadAt - a.lastReadAt);
	} catch {
		return [];
	}
}

export async function listCachedSlugs(): Promise<Set<string>> {
	try {
		const db = await getDB();
		const keys = await db.getAllKeys(STORE_BOOKS);
		return new Set(keys.map(String));
	} catch {
		return new Set();
	}
}

export async function saveBook(
	record: CachedBook,
	signal?: AbortSignal,
): Promise<void> {
	const db = await getDB();
	signal?.throwIfAborted();
	const tx = db.transaction(STORE_BOOKS, "readwrite");
	const abort = () => {
		try {
			tx.abort();
		} catch {
			// Cancellation cannot roll back a transaction that already committed.
		}
	};
	signal?.addEventListener("abort", abort, { once: true });
	try {
		await Promise.all([tx.store.put(record), tx.done]);
	} finally {
		signal?.removeEventListener("abort", abort);
	}
	broadcast("saved", record.slug);
}

export async function deleteBook(slug: string): Promise<void> {
	const db = await getDB();
	await db.delete(STORE_BOOKS, slug);
	broadcast("removed", slug);
}

export async function deleteAllBooks(): Promise<void> {
	const db = await getDB();
	await db.clear(STORE_BOOKS);
	broadcast("cleared");
}

/**
 * Delete the N least-recently-read books. Used to free up quota when the
 * user is hitting browser storage limits. Returns the slugs that were
 * actually removed (in eviction order) so the caller can show feedback.
 */
export async function deleteOldestBooks(count: number): Promise<string[]> {
	if (count <= 0) return [];
	const db = await getDB();
	const records = (await db.getAll(STORE_BOOKS)) as CachedBook[];
	const oldest = records
		.slice()
		.sort((a, b) => a.lastReadAt - b.lastReadAt)
		.slice(0, count);
	if (oldest.length === 0) return [];
	const tx = db.transaction(STORE_BOOKS, "readwrite");
	await Promise.all(oldest.map((record) => tx.store.delete(record.slug)));
	await tx.done;
	for (const record of oldest) {
		broadcast("removed", record.slug);
	}
	return oldest.map((record) => record.slug);
}

export async function touchLastRead(slug: string): Promise<void> {
	try {
		const db = await getDB();
		const tx = db.transaction(STORE_BOOKS, "readwrite");
		try {
			const record = (await tx.store.get(slug)) as CachedBook | undefined;
			if (record) {
				record.lastReadAt = Date.now();
				await tx.store.put(record);
			}
			await tx.done;
		} catch (err) {
			await tx.done.catch(() => {});
			throw err;
		}
	} catch {
		// ignore
	}
}

function awaitWithAbort<T>(
	pending: Promise<T>,
	signal?: AbortSignal,
): Promise<T> {
	if (!signal) return pending;
	// Keep ES2022 browser support; Promise.withResolvers requires ES2024.
	return new Promise<T>((resolve, reject) => {
		const abort = () => reject(signal.reason);
		if (signal.aborted) abort();
		else signal.addEventListener("abort", abort, { once: true });
		pending.then(
			(value) => {
				signal.removeEventListener("abort", abort);
				resolve(value);
			},
			(error) => {
				signal.removeEventListener("abort", abort);
				reject(error);
			},
		);
	});
}

export async function getStorageStats(signal?: AbortSignal): Promise<StorageStats> {
	signal?.throwIfAborted();
	let count = 0;
	let totalBytes = 0;
	try {
		const db = await awaitWithAbort(getDB(), signal);
		signal?.throwIfAborted();
		const tx = db.transaction(STORE_BOOKS, "readonly");
		const abort = () => {
			try {
				tx.abort();
			} catch {
				// The read transaction may already have completed.
			}
		};
		signal?.addEventListener("abort", abort, { once: true });
		try {
			const [records] = await Promise.all([
				tx.store.getAll() as Promise<CachedBook[]>,
				tx.done,
			]);
			signal?.throwIfAborted();
			count = records.length;
			totalBytes = records.reduce((sum, r) => sum + (r.size ?? 0), 0);
		} finally {
			signal?.removeEventListener("abort", abort);
		}
	} catch {
		signal?.throwIfAborted();
	}

	signal?.throwIfAborted();
	let quota = 0;
	let usage = 0;
	if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
		try {
			const est = await awaitWithAbort(navigator.storage.estimate(), signal);
			signal?.throwIfAborted();
			quota = est.quota ?? 0;
			usage = est.usage ?? 0;
		} catch {
			signal?.throwIfAborted();
		}
	}

	return { count, totalBytes, quota, usage };
}

export async function requestPersistentStorage(): Promise<boolean> {
	if (typeof navigator === "undefined" || !navigator.storage?.persist)
		return false;
	try {
		if (await navigator.storage.persisted()) return true;
		return await navigator.storage.persist();
	} catch {
		return false;
	}
}

export function formatBytes(bytes: number): string {
	if (!bytes || bytes <= 0) return "0 B";
	const units = ["B", "KB", "MB", "GB"];
	let n = bytes;
	let i = 0;
	while (n >= 1024 && i < units.length - 1) {
		n /= 1024;
		i += 1;
	}
	return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}
