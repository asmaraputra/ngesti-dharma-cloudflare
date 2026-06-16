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
import { StaleBookBanner } from "@/components/books/StaleBookBanner";

// Hard cap on the PDF fetch. Without this, a stalled connection leaves the
// reader in an indefinite "Memuat buku…" state with no recovery path.
const PDF_FETCH_TIMEOUT_MS = 60_000;
import { OfflineFirstTimeHint } from "@/components/books/OfflineFirstTimeHint";
import { useOfflineBook } from "@/hooks/use-offline-book";
import { SEO } from "@/components/SEO";
import { JsonLd } from "@/components/JsonLd";
import { bookSchema, breadcrumbSchema } from "@/lib/structured-data";
import { useOfflineBookFreshness } from "@/hooks/use-offline-book-freshness";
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
		let timedOut = false;
		const controller = new AbortController();
		const timeoutId = window.setTimeout(() => {
			timedOut = true;
			controller.abort();
		}, PDF_FETCH_TIMEOUT_MS);
		(async () => {
			try {
				const res = await fetch(book.pdfUrl, {
					headers: {
						"X-Requested-With": "XMLHttpRequest",
						Accept: "application/octet-stream",
					},
					credentials: "same-origin",
					cache: "no-store",
					signal: controller.signal,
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
				// Cleanup-triggered aborts (component unmount, dependency change,
				// React StrictMode double-mount) are normal flow — not failures.
				// Only surface aborts that came from our own timeout, or genuine
				// errors that fired before cleanup.
				if (cancelled && !timedOut) return;
				if (timedOut) {
					console.warn("[BookReader] PDF fetch timed out");
				} else {
					console.warn("[BookReader] failed to fetch PDF", err);
				}
				if (!cancelled) setPdfFetchError(true);
			}
		})();
		return () => {
			cancelled = true;
			window.clearTimeout(timeoutId);
			controller.abort();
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

	// Memoize the toolbar slot so that `setSearchParams` re-renders on every
	// flip do not churn CleanFlipbookReader / FlipbookNormalView memo checks.
	const readerToolbarSlot = useMemo(
		() =>
			activeBook ? (
				<SaveOfflineButton book={activeBook} variant="reader" />
			) : null,
		[activeBook],
	);

	// Offline freshness check: when the user opens a cached book while online,
	// quietly compare the cached Last-Modified against the server. If a newer
	// version exists, surface a non-intrusive "Perbarui" banner above the reader.
	const freshness = useOfflineBookFreshness(slug);
	const { save: refreshOfflineCopy, isCaching: isRefreshingOffline } =
		useOfflineBook(activeBook);
	const showStaleBanner =
		freshness.state === "stale" && Boolean(activeBook) && online;

	return (
		<div className="flex h-dvh flex-col overflow-hidden bg-stone-950 text-white">
			{activeBook && (
				<>
					<SEO
						title={activeBook.title}
						description={
							activeBook.description ??
							`Baca buku digital "${activeBook.title}" di perpustakaan Pura Ngesti Dharma.`
						}
						canonical={`/buku/${activeBook.slug}`}
						ogImage={activeBook.coverUrl}
						ogImageAlt={`Sampul buku ${activeBook.title}`}
						ogType="book"
					/>
					<JsonLd
						data={[
							bookSchema({
								title: activeBook.title,
								slug: activeBook.slug,
								coverUrl: activeBook.coverUrl,
								author: activeBook.author,
								description: activeBook.description,
								pageCount: activeBook.pageCount,
								year: activeBook.year,
							}),
							breadcrumbSchema([
								{ name: "Beranda", path: "/" },
								{ name: "Buku", path: "/buku" },
								{ name: activeBook.title, path: `/buku/${activeBook.slug}` },
							]),
						]}
					/>
				</>
			)}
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
						<h1 className="sr-only">{activeBook.title}</h1>
						<div className="h-4 w-px shrink-0 bg-white/20" />
						<BookOpen className="h-4 w-4 shrink-0 text-brand-accent" />
						<div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm">
							<span className="truncate font-medium text-stone-100">
								{activeBook.title}
							</span>
							{activeBook.pageCount && (
								<span className="hidden shrink-0 text-stone-400 md:inline">
									· {activeBook.pageCount} hlm
								</span>
							)}
						</div>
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
					<div className="relative flex h-full flex-col">
						{showStaleBanner && (
							<StaleBookBanner
								isRefreshing={isRefreshingOffline}
								onRefresh={() => void refreshOfflineCopy()}
							/>
						)}
						<div className="min-h-0 flex-1">
							<CleanFlipbookReader
								pdfUrl={activeBook.pdfUrl}
								pdfData={pdfData ?? undefined}
								title={activeBook.title}
								initialPage={initialPage}
								onPageChange={handlePageChange}
								extraToolbarSlot={readerToolbarSlot}
							/>
						</div>
						<OfflineFirstTimeHint />
					</div>
				)}
			</div>
		</div>
	);
}

export default BookReaderPage;
