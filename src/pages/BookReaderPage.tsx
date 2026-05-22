import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	BookOpen,
	AlertCircle,
	Loader2,
	WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CleanFlipbookReader } from "@/components/books/CleanFlipbookReader";
import { SaveOfflineButton } from "@/components/books/SaveOfflineButton";
import { OfflineFirstTimeHint } from "@/components/books/OfflineFirstTimeHint";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { getBookProgress, setBookProgress } from "@/lib/book-progress";
import {
	getBookBlob,
	touchLastRead,
	type CachedBook,
} from "@/lib/offline-books";
import { useOnline } from "@/hooks/use-online";
import type { DigitalBook } from "@shared/types";

function cachedBookToDigitalBook(record: CachedBook): DigitalBook {
	return {
		id: record.slug,
		slug: record.slug,
		title: record.title,
		coverUrl: `/api/v1/books/${record.slug}/cover`,
		pdfUrl: `/api/v1/books/${record.slug}/read`,
		status: "published",
		pageCount: record.pageCount,
		author: record.author,
		updated_at: record.updatedAt,
	};
}

export function BookReaderPage() {
	const { slug = "" } = useParams<{ slug: string }>();
	const [pdfData, setPdfData] = useState<Uint8Array | null>(null);
	const [cachedBook, setCachedBook] = useState<DigitalBook | null>(null);
	const [offlineChecked, setOfflineChecked] = useState(false);
	const [pdfFetchError, setPdfFetchError] = useState(false);
	const online = useOnline();

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, [slug]);

	const {
		data: book,
		isPending,
		isError,
	} = useQuery({
		queryKey: queryKeys.books.detail(slug),
		queryFn: () => api<DigitalBook>(`/api/v1/books/${slug}`),
		enabled: Boolean(slug),
		staleTime: 5 * 60 * 1000,
		retry: false,
		refetchOnWindowFocus: false,
	});

	useEffect(() => {
		if (!slug) return;
		let cancelled = false;
		setOfflineChecked(false);
		setPdfData(null);
		setCachedBook(null);
		setPdfFetchError(false);
		(async () => {
			const cached = await getBookBlob(slug);
			if (cancelled) return;
			if (cached) {
				try {
					const buffer = await cached.blob.arrayBuffer();
					if (!cancelled) {
						setPdfData(new Uint8Array(buffer));
						setCachedBook(cachedBookToDigitalBook(cached));
						void touchLastRead(slug);
					}
				} catch (err) {
					console.warn("[Offline] failed to read cached PDF", err);
				}
			}
			if (!cancelled) setOfflineChecked(true);
		})();
		return () => {
			cancelled = true;
		};
	}, [slug]);

	// Fetch PDF programmatically so download managers (IDM, etc.) cannot
	// intercept the request. Browser navigation to application/pdf URLs is
	// what triggers download managers — a fetch() call is invisible to them.
	useEffect(() => {
		if (!book?.pdfUrl || pdfData) return;
		let cancelled = false;
		(async () => {
			try {
				const res = await fetch(book.pdfUrl, {
					headers: {
						"X-Requested-With": "XMLHttpRequest",
						Accept: "application/octet-stream",
					},
					credentials: "same-origin",
					cache: "no-store",
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const contentLength = res.headers.get("Content-Length");
				const contentType = res.headers.get("Content-Type");
				const buffer = await res.arrayBuffer();
				if (cancelled) return;
				if (buffer.byteLength === 0) {
					throw new Error(
						`Empty PDF response (Content-Length: ${contentLength}, Content-Type: ${contentType})`,
					);
				}
				// Validate PDF magic bytes: %PDF-
				const head = new Uint8Array(buffer, 0, Math.min(8, buffer.byteLength));
				const magic = String.fromCharCode(...head.subarray(0, 5));
				if (!magic.startsWith("%PDF-")) {
					throw new Error(
						`Invalid PDF (got bytes: ${Array.from(head).join(",")}, expected %PDF-)`,
					);
				}
				setPdfData(new Uint8Array(buffer));
			} catch (err) {
				console.warn("[BookReader] failed to fetch PDF", err);
				if (!cancelled) setPdfFetchError(true);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [book?.pdfUrl, pdfData]);

	const isOfflineNoCache = !online && offlineChecked && !pdfData;
	const activeBook = book ?? cachedBook;

	const [searchParams, setSearchParams] = useSearchParams();

	const initialPage = useMemo(() => {
		if (!slug) return 0;
		const fromUrl = Number.parseInt(searchParams.get("page") ?? "", 10);
		if (Number.isFinite(fromUrl) && fromUrl > 0) return fromUrl - 1;
		const saved = getBookProgress(slug);
		if (saved && saved.total > 0 && saved.page > 0) return saved.page;
		return 0;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [slug]);

	const handlePageChange = useCallback(
		(page: number, total: number) => {
			if (slug) setBookProgress(slug, page, total);
			setSearchParams(
				(prev) => {
					const next = new URLSearchParams(prev);
					next.set("page", String(page + 1));
					return next;
				},
				{ replace: true },
			);
		},
		[slug, setSearchParams],
	);

	useEffect(() => {
		if (activeBook?.title) {
			document.title = `${activeBook.title} — Pura Ngesti Dharma`;
		}
	}, [activeBook?.title]);

	// Memoize the toolbar slot so that `setSearchParams` re-renders on every
	// flip do not churn CleanFlipbookReader / FlipbookNormalView memo checks.
	const readerToolbarSlot = useMemo(
		() =>
			activeBook ? (
				<SaveOfflineButton book={activeBook} variant="reader" />
			) : null,
		[activeBook],
	);

	return (
		<div className="flex h-dvh flex-col overflow-hidden bg-stone-950 text-white">
			<div className="flex h-11 shrink-0 items-center gap-2 border-b border-white/10 bg-stone-950/90 px-3 backdrop-blur-sm sm:px-4">
				<Button
					variant="ghost"
					size="sm"
					asChild
					className="h-8 gap-1 px-2 text-stone-300 hover:bg-white/10 hover:text-white"
				>
					<Link to="/buku">
						<ArrowLeft className="h-4 w-4" />
						<span className="hidden text-sm sm:inline">Kembali</span>
					</Link>
				</Button>
				{activeBook && (
					<>
						<div className="h-4 w-px shrink-0 bg-white/20" />
						<BookOpen className="h-4 w-4 shrink-0 text-brand-accent" />
						<div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm">
							<span className="truncate font-medium text-stone-100">
								{activeBook.title}
							</span>
							{activeBook.pageCount && (
								<span className="hidden shrink-0 text-stone-400 sm:inline">
									· {activeBook.pageCount} hlm
								</span>
							)}
						</div>
						<SaveOfflineButton book={activeBook} variant="reader" />
					</>
				)}
			</div>

			<div className="min-h-0 flex-1 overflow-hidden">
				{(isPending && !cachedBook) ||
				!offlineChecked ||
				(offlineChecked &&
					!pdfData &&
					!isOfflineNoCache &&
					!isError &&
					activeBook &&
					!pdfFetchError) ? (
					<div className="flex h-full items-center justify-center">
						<div className="flex flex-col items-center gap-3 text-stone-300">
							<Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
							<span className="text-sm">Memuat buku…</span>
						</div>
					</div>
				) : isOfflineNoCache ? (
					<div className="flex h-full items-center justify-center p-6">
						<div className="max-w-md rounded-2xl border border-amber-400/20 bg-amber-950/20 p-10 text-center">
							<WifiOff className="mx-auto mb-3 h-10 w-10 text-amber-400" />
							<h2 className="font-display text-2xl font-semibold">
								Buku belum tersedia offline
							</h2>
							<p className="mt-2 text-stone-300">
								Sambungkan ke internet untuk membaca buku ini. Setelah online,
								Anda bisa menyimpannya supaya bisa dibaca tanpa sinyal.
							</p>
							<Button
								asChild
								variant="outline"
								className="mt-4 border-white/20 text-white hover:bg-white/10"
							>
								<Link to="/buku/offline">Lihat Buku Tersimpan</Link>
							</Button>
						</div>
					</div>
				) : isError || !activeBook ? (
					<div className="flex h-full items-center justify-center p-6">
						<div className="max-w-md rounded-2xl border border-red-400/20 bg-red-950/20 p-10 text-center">
							<AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
							<h2 className="font-display text-2xl font-semibold">
								Buku tidak tersedia
							</h2>
							<p className="mt-2 text-stone-300">
								Buku yang Anda cari mungkin sudah dihapus atau belum
								dipublikasikan.
							</p>
							<Button asChild className="mt-4">
								<Link to="/buku">Lihat Buku Lainnya</Link>
							</Button>
						</div>
					</div>
				) : pdfFetchError ? (
					<div className="flex h-full items-center justify-center p-6">
						<div className="max-w-md rounded-2xl border border-red-400/20 bg-red-950/20 p-10 text-center">
							<AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
							<h2 className="font-display text-2xl font-semibold">
								Gagal memuat buku
							</h2>
							<p className="mt-2 text-stone-300">
								Terjadi kesalahan saat mengunduh buku. Periksa koneksi internet
								Anda dan coba lagi.
							</p>
							<Button
								className="mt-4"
								onClick={() => {
									setPdfFetchError(false);
									setPdfData(null);
								}}
							>
								Coba Lagi
							</Button>
						</div>
					</div>
				) : (
					<div className="relative h-full">
						<CleanFlipbookReader
							pdfUrl={activeBook.pdfUrl}
							pdfData={pdfData ?? undefined}
							title={activeBook.title}
							initialPage={initialPage}
							onPageChange={handlePageChange}
							extraToolbarSlot={readerToolbarSlot}
						/>
						<OfflineFirstTimeHint />
					</div>
				)}
			</div>
		</div>
	);
}

export default BookReaderPage;
