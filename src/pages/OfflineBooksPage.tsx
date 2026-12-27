import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, CloudOff, Trash2 } from "lucide-react";
import { toast } from '@/components/ui/goey-toaster';
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StorageUsageBar } from "@/components/books/StorageUsageBar";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
	deleteAllBooks,
	deleteBook,
	deleteOldestBooks,
	formatBytes,
	getStorageStats,
	listCachedBooks,
	subscribeOfflineBooks,
	type CachedBookMeta,
	type StorageStats,
} from "@/lib/offline-books";

export function OfflineBooksPage() {
	const [books, setBooks] = useState<CachedBookMeta[]>([]);
	const [stats, setStats] = useState<StorageStats | null>(null);
	const [loading, setLoading] = useState(true);
	const [confirmClear, setConfirmClear] = useState(false);
	const [confirmEvictOldest, setConfirmEvictOldest] = useState(false);
	const [pendingDelete, setPendingDelete] = useState<CachedBookMeta | null>(
		null,
	);
	const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	const refresh = async () => {
		setLoading(true);
		const [items, currentStats] = await Promise.all([
			listCachedBooks(),
			getStorageStats(),
		]);
		setBooks(items);
		setStats(currentStats);
		setLoading(false);
	};

	useEffect(() => {
		void refresh();
		const unsubscribe = subscribeOfflineBooks(() => {
			void refresh();
		});
		return unsubscribe;
	}, []);

	// Generate cover blob URLs for cached books.
	//
	// Naively rebuilding the dict on every `books` change leaked URLs and
	// briefly invalidated <img> src for unchanged covers (URL.revokeObjectURL
	// followed by URL.createObjectURL with a NEW string). We now diff against
	// the previous map: keep URLs for slugs that survive, create URLs only
	// for new slugs, revoke ONLY the slugs that disappeared.
	useEffect(() => {
		setCoverUrls((prev) => {
			const next: Record<string, string> = {};
			const seen = new Set<string>();
			for (const book of books) {
				seen.add(book.slug);
				if (prev[book.slug]) {
					next[book.slug] = prev[book.slug];
				} else if (book.coverBlob) {
					next[book.slug] = URL.createObjectURL(book.coverBlob);
				}
			}
			// Revoke URLs whose slug is no longer in the list.
			for (const [slug, url] of Object.entries(prev)) {
				if (!seen.has(slug)) URL.revokeObjectURL(url);
			}
			return next;
		});
	}, [books]);

	// Revoke remaining URLs on unmount.
	useEffect(() => {
		return () => {
			setCoverUrls((urls) => {
				Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
				return {};
			});
		};
	}, []);

	const handleDelete = async (slug: string) => {
		await deleteBook(slug);
		setPendingDelete(null);
		toast.success("Buku dihapus dari HP");
	};

	const handleClearAll = async () => {
		await deleteAllBooks();
		setConfirmClear(false);
		toast.success("Semua buku offline dihapus");
	};

	const handleEvictOldest = async () => {
		const evictCount = Math.max(1, Math.ceil(books.length / 3));
		const removed = await deleteOldestBooks(evictCount);
		setConfirmEvictOldest(false);
		if (removed.length > 0) {
			toast.success(`${removed.length} buku terlama dihapus dari HP`);
		}
	};

	const evictCandidateCount = useMemo(
		() => Math.max(1, Math.ceil(books.length / 3)),
		[books.length],
	);
	const nearQuota =
		stats !== null && stats.quota > 0 && stats.usage / stats.quota > 0.9;

	return (
			<div className="flex min-h-[100dvh] flex-col bg-brand-background text-brand-text">
				<SEO
					title="Buku Tersimpan Offline"
					description="Daftar buku digital Pura Ngesti Dharma yang sudah Anda simpan untuk dibaca tanpa koneksi internet."
					canonical="/buku/offline"
					noindex
				/>
				<div className="flex-1 py-8 sm:py-12 md:py-16">
				<Container>
					<Button variant="ghost" asChild className="-ml-2 mb-4">
						<Link to="/buku">
							<ArrowLeft className="mr-2 h-4 w-4" />
							Kembali ke Daftar Buku
						</Link>
					</Button>

					<div className="mb-8">
						<SectionHeading>Buku Tersimpan Offline</SectionHeading>
						<p className="max-w-2xl text-brand-text-muted">
							Buku-buku ini tersimpan di HP Anda dan bisa dibuka tanpa koneksi
							internet.
						</p>
						{stats && stats.count > 0 && (
							<div className="mt-5 max-w-2xl rounded-lg border border-brand-border bg-brand-surface p-4 shadow-soft">
								<StorageUsageBar stats={stats} />
								{books.length >= 3 && (
									<div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-border pt-3">
										<span className="text-xs text-brand-text-muted">
											Butuh ruang? Hapus buku terlama dulu.
										</span>
										<Button
											variant="outline"
											size="sm"
											onClick={() => setConfirmEvictOldest(true)}
											className={
												nearQuota
													? "border-red-200 text-red-700 hover:bg-red-50"
													: undefined
											}
										>
											<Trash2 className="mr-2 h-3.5 w-3.5" />
											Hapus {evictCandidateCount} terlama
										</Button>
									</div>
								)}
							</div>
						)}
					</div>

					{loading ? (
						<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{Array.from({ length: 3 }).map((_, index) => (
								<li key={index} className="flex gap-3 rounded-lg border border-brand-border bg-brand-surface p-3 shadow-soft">
									<Skeleton className="aspect-[3/4] w-20 shrink-0 rounded-md" />
									<div className="flex flex-1 flex-col gap-2 py-1">
										<Skeleton className="h-5 w-4/5" />
										<Skeleton className="h-3 w-1/2" />
										<Skeleton className="mt-auto h-3 w-1/3" />
									</div>
								</li>
							))}
						</ul>
					) : books.length === 0 ? (
						<div className="rounded-lg border border-dashed border-brand-border bg-brand-surface px-6 py-14 text-center shadow-soft">
							<CloudOff className="mx-auto mb-4 h-10 w-10 text-brand-primary" />
							<h2 className="font-display text-2xl font-semibold">
								Belum ada buku tersimpan
							</h2>
							<p className="mt-2 text-brand-text-muted">
								Buka buku, lalu tap tombol{" "}
								<span className="font-semibold">Simpan offline</span> di pojok
								atas reader untuk menyimpannya supaya bisa dibaca tanpa
								internet.
							</p>
							<Button asChild className="mt-5">
								<Link to="/buku">
									<BookOpen className="mr-2 h-4 w-4" />
									Pilih Buku
								</Link>
							</Button>
						</div>
					) : (
						<>
							<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
								{books.map((book) => (
									<li
										key={book.slug}
										className="group flex gap-3 overflow-hidden rounded-lg border border-brand-border bg-brand-surface p-3 shadow-soft transition-[border-color,box-shadow] duration-200 ease-smooth hover:border-brand-primary/40 hover:shadow-elegant"
									>
										<Link
											to={`/buku/${book.slug}`}
											className="flex flex-1 gap-3 min-w-0"
											aria-label={`Baca ${book.title}`}
										>
											<div className="aspect-[3/4] w-14 sm:w-20 shrink-0 overflow-hidden rounded-md bg-brand-surface-muted">
												{coverUrls[book.slug] ? (
													<img
														src={coverUrls[book.slug]}
														alt={book.title}
														className="h-full w-full object-cover"
													/>
												) : (
													<div className="flex h-full w-full items-center justify-center">
														<BookOpen className="h-6 w-6 text-brand-text-muted" />
													</div>
												)}
											</div>
											<div className="flex min-w-0 flex-1 flex-col">
												<h3 className="line-clamp-2 font-display text-base font-semibold leading-snug">
													{book.title}
												</h3>
												{book.author && (
													<p className="mt-0.5 text-xs text-brand-text-muted">
														oleh {book.author}
													</p>
												)}
												<div className="mt-auto pt-2 text-xs text-brand-text-muted">
													{formatBytes(book.size)}
													{book.pageCount ? ` · ${book.pageCount} hlm` : ""}
												</div>
											</div>
										</Link>
										<button
											type="button"
											onClick={() => setPendingDelete(book)}
											className="inline-flex min-h-11 min-w-11 shrink-0 self-start items-center justify-center rounded-lg text-brand-text-muted transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
											aria-label={`Hapus ${book.title} dari HP`}
										>
											<Trash2 className="h-4 w-4" aria-hidden="true" />
										</button>
									</li>
								))}
							</ul>

							<div className="mt-8 flex justify-center">
								<Button
									variant="outline"
									className="text-red-600 hover:bg-red-50 hover:text-red-700"
									onClick={() => setConfirmClear(true)}
								>
									<Trash2 className="mr-2 h-4 w-4" />
									Hapus Semua Buku Offline
								</Button>
							</div>
						</>
					)}
				</Container>
				</div>

			<AlertDialog
				open={pendingDelete !== null}
				onOpenChange={(open) => !open && setPendingDelete(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Hapus dari HP?</AlertDialogTitle>
						<AlertDialogDescription>
							Buku <span className="font-semibold">{pendingDelete?.title}</span>{" "}
							akan dihapus dari penyimpanan offline. Anda tetap bisa membacanya
							secara online.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Batal</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => pendingDelete && handleDelete(pendingDelete.slug)}
							className="bg-red-600 hover:bg-red-700"
						>
							Hapus
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Hapus semua buku offline?</AlertDialogTitle>
						<AlertDialogDescription>
							Semua {books.length} buku yang tersimpan di HP akan dihapus.
							Tindakan ini tidak bisa dibatalkan, tapi Anda tetap bisa menyimpan
							ulang ketika online.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Batal</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleClearAll}
							className="bg-red-600 hover:bg-red-700"
						>
							Hapus Semua
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog
				open={confirmEvictOldest}
				onOpenChange={setConfirmEvictOldest}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							Hapus {evictCandidateCount} buku terlama?
						</AlertDialogTitle>
						<AlertDialogDescription>
							Buku berikut paling lama tidak dibaca dan akan dihapus dari HP
							Anda. Anda tetap bisa menyimpan ulang ketika online.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<ul className="max-h-48 overflow-y-auto rounded-lg border border-brand-accent/15 bg-brand-surface-muted px-3 py-2 text-sm">
						{books
							.toSorted((a, b) => a.lastReadAt - b.lastReadAt)
							.slice(0, evictCandidateCount)
							.map((book) => (
								<li
									key={book.slug}
									className="flex items-center justify-between gap-2 py-1"
								>
									<span className="truncate text-brand-text">{book.title}</span>
									<span className="shrink-0 text-xs text-brand-text-muted">
										{formatBytes(book.size)}
									</span>
								</li>
							))}
					</ul>
					<AlertDialogFooter>
						<AlertDialogCancel>Batal</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleEvictOldest}
							className="bg-red-600 hover:bg-red-700"
						>
							Hapus Terlama
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

export default OfflineBooksPage;
