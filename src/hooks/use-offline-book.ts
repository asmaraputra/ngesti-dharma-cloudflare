import { useCallback, useEffect, useRef, useState } from "react";
import {
	deleteBook,
	isBookCached,
	requestPersistentStorage,
	saveBook,
	subscribeOfflineBooks,
} from "@/lib/offline-books";
import { fetchBookPdfBytes } from "@/lib/fetch-book-pdf";
import type { DigitalBook } from "@shared/types";

export type CacheProgressMode = "idle" | "percent" | "indeterminate";

export interface CacheProgress {
	mode: CacheProgressMode;
	loaded: number;
	total: number;
	percent: number;
}

interface UseOfflineBookResult {
	isCached: boolean;
	isCaching: boolean;
	progress: CacheProgress;
	error: string | null;
	save: (estimatedSize?: number) => Promise<boolean>;
	remove: () => Promise<void>;
	cancel: () => void;
}

const IDLE_PROGRESS: CacheProgress = {
	mode: "idle",
	loaded: 0,
	total: 0,
	percent: 0,
};

export function useOfflineBook(
	book: DigitalBook | undefined | null,
	syncCachedState = true,
): UseOfflineBookResult {
	const [cached, setCached] = useState(false);
	const [caching, setCaching] = useState(false);
	const [progress, setProgress] = useState<CacheProgress>(IDLE_PROGRESS);
	const [error, setError] = useState<string | null>(null);
	const abortRef = useRef<AbortController | null>(null);
	const progressResetRef = useRef<number | null>(null);
	const activeSlugRef = useRef<string | undefined>(undefined);

	const slug = book?.slug;

	useEffect(() => {
		activeSlugRef.current = slug;
		setCaching(false);
		setCached(false);
		setError(null);
		setProgress(IDLE_PROGRESS);
		return () => {
			activeSlugRef.current = undefined;
			abortRef.current?.abort();
			abortRef.current = null;
			if (progressResetRef.current !== null) {
				clearTimeout(progressResetRef.current);
				progressResetRef.current = null;
			}
		};
	}, [slug]);

	// Sync cached state on mount + on broadcast
	useEffect(() => {
		if (!syncCachedState) return;
		if (!slug) {
			setCached(false);
			return;
		}
		let mounted = true;
		const refresh = () => {
			void isBookCached(slug).then((value) => {
				if (mounted) setCached(value);
			});
		};
		refresh();
		const unsubscribe = subscribeOfflineBooks((msg) => {
			if (msg.type === "cleared") {
				if (mounted) setCached(false);
				return;
			}
			if (msg.slug === slug) refresh();
		});
		return () => {
			mounted = false;
			unsubscribe();
		};
	}, [slug, syncCachedState]);

	const cancel = useCallback(() => {
		abortRef.current?.abort();
		setCaching(false);
		setProgress(IDLE_PROGRESS);
	}, []);

	const save = useCallback(
		async (estimatedSize?: number): Promise<boolean> => {
			// Keep ownership until cancellation settles, so another save cannot
			// orphan the controller of an in-flight operation.
			if (!book || activeSlugRef.current !== book.slug || abortRef.current) return false;
			if (progressResetRef.current !== null) {
				clearTimeout(progressResetRef.current);
				progressResetRef.current = null;
			}
			setError(null);
			setCaching(true);
			setProgress({
				mode: estimatedSize && estimatedSize > 0 ? "percent" : "indeterminate",
				loaded: 0,
				total: estimatedSize ?? 0,
				percent: 0,
			});

			const controller = new AbortController();
			abortRef.current = controller;

			try {
				await requestPersistentStorage();
				controller.signal.throwIfAborted();

				const total =
					estimatedSize && estimatedSize > 0 ? estimatedSize : 0;
				const mode: CacheProgressMode = total > 0 ? "percent" : "indeterminate";

				setProgress({ mode, loaded: 0, total, percent: 0 });

				let lastModified: string | null = null;
				const pdfBytes = await fetchBookPdfBytes(book.pdfUrl, {
					signal: controller.signal,
					onProgress: (loaded, contentLength) => {
						if (controller.signal.aborted || abortRef.current !== controller) return;
						const progressTotal =
							contentLength > 0 ? contentLength : total;
						const progressMode: CacheProgressMode =
							progressTotal > 0 ? "percent" : "indeterminate";
						setProgress({
							mode: progressMode,
							loaded,
							total: progressTotal,
							percent:
								progressMode === "percent" && progressTotal > 0
									? Math.min(99, Math.round((loaded / progressTotal) * 100))
									: 0,
						});
					},
					onLastModified: (value) => { lastModified = value; },
				});
				controller.signal.throwIfAborted();

				const blob = new Blob([pdfBytes], { type: "application/pdf" });
				const size = blob.size;

				// Fetch cover (best-effort, non-fatal)
				let coverBlob: Blob | undefined;
				let coverType: string | undefined;
				try {
					const coverResponse = await fetch(book.coverUrl, {
						credentials: "include",
						signal: controller.signal,
					});
					if (coverResponse.ok) {
						coverBlob = await coverResponse.blob();
						coverType =
							coverResponse.headers.get("Content-Type") ||
							coverBlob.type ||
							undefined;
					}
				} catch {
					// Ordinary cover failures fall back to the manage-page placeholder.
					controller.signal.throwIfAborted();
				}
				controller.signal.throwIfAborted();

				await saveBook({
					slug: book.slug,
					blob,
					size,
					updatedAt: lastModified || book.updated_at || new Date().toISOString(),
					cachedAt: Date.now(),
					lastReadAt: Date.now(),
					title: book.title,
					author: book.author,
					pageCount: book.pageCount,
					coverBlob,
					coverType,
				}, controller.signal);
				if (controller.signal.aborted || abortRef.current !== controller) return false;

				setProgress({
					mode: "percent",
					loaded: size,
					total: size,
					percent: 100,
				});
				setCached(true);
				return true;
			} catch (err) {
				if (controller.signal.aborted || abortRef.current !== controller) return false;
				if ((err as Error).name === "AbortError") {
					// User cancelled, no error message
				} else if ((err as Error).name === "QuotaExceededError") {
					setError(
						"Memori HP penuh. Hapus beberapa buku tersimpan lalu coba lagi.",
					);
				} else {
					setError((err as Error).message || "Gagal menyimpan buku");
				}
				return false;
			} finally {
				if (abortRef.current === controller) {
					abortRef.current = null;
					setCaching(false);
					progressResetRef.current = window.setTimeout(() => {
						progressResetRef.current = null;
						setProgress(IDLE_PROGRESS);
					}, 600);
				}
			}
		},
		[book],
	);

	const remove = useCallback(async () => {
		if (!slug) return;
		try {
			await deleteBook(slug);
			setCached(false);
		} catch (err) {
			setError((err as Error).message || "Gagal menghapus buku");
		}
	}, [slug]);

	return {
		isCached: cached,
		isCaching: caching,
		progress,
		error,
		save,
		remove,
		cancel,
	};
}
