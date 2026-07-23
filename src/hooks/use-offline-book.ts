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
	save: (estimatedSize?: number) => Promise<void>;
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

	const slug = book?.slug;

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
		abortRef.current = null;
		setCaching(false);
		setProgress(IDLE_PROGRESS);
	}, []);

	const save = useCallback(
		async (estimatedSize?: number) => {
			// Guard against double-click / double-tab: an in-flight save already
			// holds abortRef — a second run would orphan the first controller and
			// let a 40MB download run on with no way to cancel it.
			if (!book || abortRef.current) return;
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

				const total =
					estimatedSize && estimatedSize > 0 ? estimatedSize : 0;
				const mode: CacheProgressMode = total > 0 ? "percent" : "indeterminate";

				setProgress({ mode, loaded: 0, total, percent: 0 });

				const pdfBytes = await fetchBookPdfBytes(book.pdfUrl, {
					signal: controller.signal,
					onProgress: (loaded, contentLength) => {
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
				});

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
					// Ignore cover failures — manage page will fall back to placeholder
				}

				await saveBook({
					slug: book.slug,
					blob,
					size,
					updatedAt: book.updated_at || new Date().toISOString(),
					cachedAt: Date.now(),
					lastReadAt: Date.now(),
					title: book.title,
					author: book.author,
					pageCount: book.pageCount,
					coverBlob,
					coverType,
				});

				setProgress({
					mode: "percent",
					loaded: size,
					total: size,
					percent: 100,
				});
				setCached(true);
			} catch (err) {
				if ((err as Error).name === "AbortError") {
					// User cancelled, no error message
				} else if ((err as Error).name === "QuotaExceededError") {
					setError(
						"Memori HP penuh. Hapus beberapa buku tersimpan lalu coba lagi.",
					);
				} else {
					setError((err as Error).message || "Gagal menyimpan buku");
				}
			} finally {
				abortRef.current = null;
				setCaching(false);
				setTimeout(() => setProgress(IDLE_PROGRESS), 600);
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
