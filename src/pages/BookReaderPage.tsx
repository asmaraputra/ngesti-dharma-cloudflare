import {
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { Link, useParams } from "react-router-dom";

import {
	ArrowLeft,
	BookOpen,
	AlertCircle,
	Check,
	Link2,
	Loader2,
	WifiOff,
} from "lucide-react";
import { toast } from "@/components/ui/goey-toaster";
import { Button } from "@/components/ui/button";
const CleanFlipbookReader = lazy(() =>
	import("@/components/books/CleanFlipbookReader").then((m) => ({
		default: m.CleanFlipbookReader,
	})),
);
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
import { useBookDetail } from "@/lib/queries/books";
import { getBookProgress, setBookProgress } from "@/lib/book-progress";
import {
	getBookBlob,
	touchLastRead,
	type CachedBook,
} from "@/lib/offline-books";
import { useOnline } from "@/hooks/use-online";
import { bookCoverPath, bookPdfPath } from "@shared/book-pdf";
import { fetchBookPdfBytes } from "@/lib/fetch-book-pdf";
import type { DigitalBook } from "@shared/types";

function cachedBookToDigitalBook(record: CachedBook): DigitalBook {
	return {
		id: record.slug,
		slug: record.slug,
		title: record.title,
		coverUrl: bookCoverPath(record.slug),
		pdfUrl: bookPdfPath(record.slug),
		status: "published",
		pageCount: record.pageCount,
		author: record.author,
		updated_at: record.updatedAt,
	};
}

interface LoadedPdf {
	slug: string;
	bytes: Uint8Array;
}

export function BookReaderPage() {
	const { slug = "" } = useParams<{ slug: string }>();
	const [loadedPdf, setLoadedPdf] = useState<LoadedPdf | null>(null);
	const [cachedBook, setCachedBook] = useState<DigitalBook | null>(null);
	const [offlineChecked, setOfflineChecked] = useState(false);
	const [pdfFetchError, setPdfFetchError] = useState(false);
	const [pdfFetchAttempt, setPdfFetchAttempt] = useState(0);
	const [linkCopied, setLinkCopied] = useState(false);
	const copyResetTimerRef = useRef<number | null>(null);
	const activeSlugRef = useRef(slug);
	activeSlugRef.current = slug;
	const pdfData = loadedPdf?.slug === slug ? loadedPdf.bytes : null;
	const currentCachedBook = cachedBook?.slug === slug ? cachedBook : null;
	const online = useOnline();

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
		setLinkCopied(false);
	}, [slug]);

	useEffect(() => {
		return () => {
			if (copyResetTimerRef.current !== null) {
				window.clearTimeout(copyResetTimerRef.current);
			}
		};
	}, []);

	const handleCopyBookLink = useCallback(async () => {
		if (!navigator.clipboard?.writeText) {
			toast.error("Browser tidak mendukung salin tautan otomatis.");
			return;
		}
		try {
			await navigator.clipboard.writeText(window.location.href);
			setLinkCopied(true);
			toast.success("Tautan buku disalin.");
			if (copyResetTimerRef.current !== null) {
				window.clearTimeout(copyResetTimerRef.current);
			}
			copyResetTimerRef.current = window.setTimeout(() => {
				setLinkCopied(false);
				copyResetTimerRef.current = null;
			}, 2000);
		} catch {
			toast.error("Gagal menyalin tautan buku.");
		}
	}, []);

	const {
		data: book,
		isPending,
		isError,
	} = useBookDetail(slug);

	useEffect(() => {
		if (!slug) return;
		let cancelled = false;
		setOfflineChecked(false);
		setLoadedPdf(null);
		setCachedBook(null);
		setPdfFetchError(false);
		(async () => {
			const cached = await getBookBlob(slug);
			if (cancelled) return;
			if (cached) {
				try {
					const buffer = await cached.blob.arrayBuffer();
					if (!cancelled) {
						setLoadedPdf({ slug, bytes: new Uint8Array(buffer) });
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

	// POST + octet-stream envelope keeps download managers (IDM, etc.) from
	// sniffing the PDF and hijacking the in-page fetch.
	useEffect(() => {
		// Wait for the IndexedDB check to settle first — otherwise we'd start a
		// full PDF POST even when the book is already cached offline (wasted
		// bandwidth, then aborted mid-download once the cached blob lands).
		if (!offlineChecked || !book?.pdfUrl || pdfData) return;
		let cancelled = false;
		let timedOut = false;
		const controller = new AbortController();
		const timeoutId = window.setTimeout(() => {
			timedOut = true;
			controller.abort();
		}, PDF_FETCH_TIMEOUT_MS);
		(async () => {
			try {
				const bytes = await fetchBookPdfBytes(book.pdfUrl, {
					signal: controller.signal,
				});
				if (cancelled) return;
				setLoadedPdf({ slug, bytes });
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
	}, [book?.pdfUrl, pdfData, slug, offlineChecked, pdfFetchAttempt]);

	const isOfflineNoCache = !online && offlineChecked && !pdfData;
	const activeBook = book ?? currentCachedBook;

	const initialPage = useMemo(() => {
		if (!slug) return 0;
		const saved = getBookProgress(slug);
		if (!saved || saved.total <= 0 || saved.page <= 0) return 0;
		// Clamp to the live pageCount: an admin may have replaced the PDF with
		// fewer pages, leaving saved.page past the last page → turnToPage no-op.
		const maxPage = (activeBook?.pageCount ?? saved.total) - 1;
		return Math.min(saved.page, maxPage);
	}, [slug, activeBook?.pageCount]);

	const handlePageChange = useCallback(
		(page: number, total: number) => {
			if (slug) setBookProgress(slug, page, total);
		},
		[slug],
	);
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
	const {
		save: refreshOfflineCopy,
		isCaching: isRefreshingOffline,
		error: offlineRefreshError,
	} = useOfflineBook(activeBook);
	const handleRefreshOfflineCopy = useCallback(async () => {
		if (!(await refreshOfflineCopy())) return;

		const refreshed = await getBookBlob(slug);
		if (!refreshed || activeSlugRef.current !== slug) return;

		const buffer = await refreshed.blob.arrayBuffer();
		if (activeSlugRef.current !== slug) return;

		setLoadedPdf({ slug, bytes: new Uint8Array(buffer) });
	}, [refreshOfflineCopy, slug]);
	const showStaleBanner =
		freshness.state === "stale" && Boolean(activeBook) && online;

	return (
		<div className="flex h-dvh flex-col overflow-hidden bg-brand-deep text-white">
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
			<div className="flex min-h-12 shrink-0 items-center gap-2 border-b border-white/10 bg-brand-deep/90 px-3 py-1 backdrop-blur-sm sm:px-4">
				<Button
					variant="ghost"
					size="sm"
					asChild
					className="min-h-11 min-w-11 gap-1 px-2 text-white/75 hover:bg-white/10 hover:text-white sm:min-w-0 sm:px-2.5"
				>
					<Link to="/buku" aria-label="Kembali ke katalog buku">
						<ArrowLeft aria-hidden="true" className="h-4 w-4" />
						<span className="hidden text-sm sm:inline">Kembali</span>
					</Link>
				</Button>
				{activeBook && (
					<>
						<div className="h-4 w-px shrink-0 bg-white/20" />
						<BookOpen className="h-4 w-4 shrink-0 text-brand-highlight" aria-hidden="true" />
						<div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm">
							<span className="truncate font-medium text-white">
								{activeBook.title}
							</span>
							{activeBook.pageCount && (
								<span className="hidden shrink-0 text-white/50 md:inline">
									· {activeBook.pageCount} hlm
								</span>
							)}
						</div>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={() => void handleCopyBookLink()}
							aria-label={linkCopied ? "Tautan buku tersalin" : "Salin tautan buku"}
							className="min-h-11 min-w-11 shrink-0 gap-1.5 px-2 text-white/80 hover:bg-white/10 hover:text-white sm:min-w-0 sm:px-3"
						>
							{linkCopied ? (
								<Check aria-hidden="true" className="h-4 w-4 text-brand-highlight" />
							) : (
								<Link2 aria-hidden="true" className="h-4 w-4" />
							)}
							<span className="hidden text-xs font-semibold sm:inline">
								{linkCopied ? "Tersalin" : "Salin tautan"}
							</span>
						</Button>
					</>
				)}
			</div>

			{/* Crawlable book summary — PDF body is not in HTML (reader-only). */}
			{activeBook && (
				<section className="sr-only" aria-label="Ringkasan buku">
					<h1>{activeBook.title}</h1>
					{activeBook.author && <p>Penulis: {activeBook.author}</p>}
					{activeBook.pageCount != null && (
						<p>Jumlah halaman: {activeBook.pageCount}</p>
					)}
					{activeBook.year != null && <p>Tahun: {activeBook.year}</p>}
					<p>
						{activeBook.description ??
							`Baca buku digital "${activeBook.title}" di perpustakaan Pura Ngesti Dharma, Sumberjo, Banyuwangi.`}
					</p>
					<p>
						Buku digital dari koleksi perpustakaan Pura Ngesti Dharma. Baca online
						di situs ini atau simpan untuk dibaca offline.
					</p>
				</section>
			)}

			<div className="min-h-0 flex-1 overflow-hidden">
				{(isPending && !currentCachedBook) ||
				!offlineChecked ||
				(offlineChecked &&
					!pdfData &&
					!isOfflineNoCache &&
					!isError &&
					activeBook &&
					!pdfFetchError) ? (
					<div className="flex h-full items-center justify-center">
						<div className="flex flex-col items-center gap-3 text-white/75">
							<Loader2 className="h-8 w-8 animate-spin text-brand-highlight" />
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
							<p className="mt-2 text-white/75">
								Sambungkan ke internet untuk membaca buku ini. Setelah online,
								Anda bisa menyimpannya supaya bisa dibaca tanpa sinyal.
							</p>
							<Button
								asChild
								variant="outline"
								className="mt-4 border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
							>
								<Link to="/buku/offline">Lihat Buku Tersimpan</Link>
							</Button>
						</div>
					</div>
				) : !activeBook ? (
					<div className="flex h-full items-center justify-center p-6">
						<div className="max-w-md rounded-2xl border border-red-400/20 bg-red-950/20 p-10 text-center">
							<AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
							<h2 className="font-display text-2xl font-semibold">
								Buku tidak tersedia
							</h2>
							<p className="mt-2 text-white/75">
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
							<p className="mt-2 text-white/75">
								Terjadi kesalahan saat mengunduh buku. Periksa koneksi internet
								Anda dan coba lagi.
							</p>
							<p className="mt-3 text-sm text-white/50">
								Ekstensi download manager (mis. IDM) mungkin memblokir pembukaan
								buku. Nonaktifkan ekstensi IDM untuk situs ini, atau tambahkan{" "}
								<span className="text-white/75">ngestidharma.web.id</span> ke
								daftar pengecualian IDM, lalu muat ulang halaman.
							</p>
							<Button
								className="mt-4"
								onClick={() => {
									setPdfFetchError(false);
									setLoadedPdf(null);
									setPdfFetchAttempt((attempt) => attempt + 1);
								}}
							>
								Coba Lagi
							</Button>
						</div>
					</div>
				) : pdfData ? (
					<div className="relative flex h-full flex-col">
						{offlineRefreshError && (
							<p role="alert" className="bg-red-950/30 px-4 py-2 text-sm text-red-200">
								{offlineRefreshError}
							</p>
						)}
						{showStaleBanner && (
							<StaleBookBanner
								isRefreshing={isRefreshingOffline}
								onRefresh={() => void handleRefreshOfflineCopy()}
							/>
						)}
						<div className="min-h-0 flex-1">
							<Suspense
								fallback={
									<div className="flex h-full min-h-[50vh] items-center justify-center">
										<Loader2 className="h-8 w-8 animate-spin text-white/70" />
									</div>
								}
							>
								<CleanFlipbookReader
									pdfUrl={activeBook.pdfUrl}
									pdfData={pdfData}
									title={activeBook.title}
									initialPage={initialPage}
									onPageChange={handlePageChange}
									extraToolbarSlot={readerToolbarSlot}
								/>
							</Suspense>
						</div>
						<OfflineFirstTimeHint />
					</div>
				) : null}
			</div>
		</div>
	);
}

export default BookReaderPage;
