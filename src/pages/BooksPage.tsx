import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
	AlertCircle,
	ArrowRight,
	BookOpen,
	Check,
	CloudOff,
	FolderDown,
	Search,
	X,
} from "lucide-react";
import { Container } from "@/components/Container";
import { OptimizedImage } from "@/components/OptimizedImage";
import SectionHeading from "@/components/SectionHeading";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { OfflineIndicator } from "@/components/books/OfflineIndicator";
import { SaveOfflineButton } from "@/components/books/SaveOfflineButton";
import { useCachedBookSlugs } from "@/hooks/use-cached-book-slugs";
import { useOnline } from "@/hooks/use-online";
import { usePublicBookCollection } from "@/lib/queries/books";
import { getBookProgress, getProgressPercent } from "@/lib/book-progress";
import { cn } from "@/lib/utils";

const ALL_CATEGORIES = "__all__";
const BOOK_BATCH_SIZE = 50;

export function BooksPage() {
	const [searchQuery, setSearchQuery] = useState("");
	const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORIES);
	const [visibleCount, setVisibleCount] = useState(BOOK_BATCH_SIZE);
	const cachedSlugs = useCachedBookSlugs();
	const online = useOnline();

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	const { data, isPending, isError, refetch } = usePublicBookCollection();

	// Compute reading progress per book once when the list changes.
	// Reads localStorage so it must run on the client only (acceptable here
	// since this is a client-rendered page).
	const booksWithProgress = useMemo(() => {
		const items = data ?? [];
		return items.map((book) => ({
			book,
			progress: getProgressPercent(getBookProgress(book.slug)),
		}));
	}, [data]);

	const categories = useMemo(() => {
		const set = new Set<string>();
		for (const { book } of booksWithProgress) {
			if (book.category) set.add(book.category);
		}
		return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
	}, [booksWithProgress]);

	const filteredBooks = useMemo(() => {
		const query = searchQuery.trim().toLowerCase();
		return booksWithProgress.filter(({ book }) => {
			if (
				activeCategory !== ALL_CATEGORIES &&
				book.category !== activeCategory
			) {
				return false;
			}
			if (query.length === 0) return true;
			const haystack = [book.title, book.author ?? "", book.description ?? ""]
				.join(" ")
				.toLowerCase();
			return haystack.includes(query);
		});
	}, [booksWithProgress, searchQuery, activeCategory]);

	const hasActiveFilter =
		searchQuery.trim().length > 0 || activeCategory !== ALL_CATEGORIES;

	return (
		<div className="min-h-[100dvh] bg-brand-background text-brand-text">
			<SEO
				title="Perpustakaan Buku Dharma"
				description="Koleksi buku digital ajaran Hindu: baca online atau simpan offline. Mantra, doa, dan pustaka Dharma dari Pura Ngesti Dharma Banyuwangi."
				canonical="/buku"
			/>
			<div>
				<section className="relative overflow-hidden bg-brand-deep text-brand-background min-h-[280px] sm:min-h-[360px] md:min-h-[400px] flex items-center">
					<div className="absolute inset-0 z-0">
						<OptimizedImage
							src="https://img.ngestidharma.web.id/body/header_blog.webp"
							alt=""
							priority
							width={1920}
							height={1080}
							className="h-full w-full"
							style={{
								objectPosition: "right 61%",
								width: "100%",
								height: "100%",
							}}
						/>
					</div>
					<div className="absolute inset-0 z-0 bg-gradient-to-r from-black/55 via-black/28 to-black/10" />
					<div className="absolute inset-0 z-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
					<Container className="relative z-10">
						<div
							className="max-w-2xl py-8 sm:py-10 md:py-12"
						>
							<h1 className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 font-display text-4xl font-semibold leading-tight tracking-tight text-white drop-shadow-sm sm:text-5xl md:text-6xl">
								Perpustakaan Pura Ngesti Dharma
							</h1>
							<p className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-4 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg" style={{ animationDelay: "100ms" }}>
								Baca dokumen dan buku pilihan dalam format digital yang nyaman
								di desktop maupun ponsel.
							</p>
						</div>
					</Container>
				</section>

				<Container className="py-16 md:py-24">
					<div className="mb-8 flex flex-wrap items-end justify-between gap-4">
						<div>
							<SectionHeading>Koleksi Buku</SectionHeading>
							<p className="max-w-2xl text-brand-text-muted">
								Pilih buku untuk membuka reader publik dan membagikan linknya.
							</p>
						</div>
						{cachedSlugs.size > 0 && (
							<Button asChild variant="outline" className="shrink-0">
								<Link to="/buku/offline">
									<FolderDown className="mr-2 h-4 w-4" />
									Tersimpan Offline ({cachedSlugs.size})
								</Link>
							</Button>
						)}
					</div>

					{!isPending && booksWithProgress.length > 0 && (
						<div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
							<div className="relative flex-1">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-text-muted" />
								<Input
									type="search"
									value={searchQuery}
									onChange={(event) => { setSearchQuery(event.target.value); setVisibleCount(BOOK_BATCH_SIZE); }}
									placeholder="Cari berdasarkan judul, penulis, atau deskripsi..."
									className="pl-9"
									aria-label="Cari buku"
								/>
								{searchQuery && (
									<button
										type="button"
										onClick={() => { setSearchQuery(""); setVisibleCount(BOOK_BATCH_SIZE); }}
										className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-2.5 text-brand-text-muted transition-colors hover:bg-brand-surface-muted hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2"
										aria-label="Bersihkan pencarian"
									>
										<X className="h-4 w-4" />
									</button>
								)}
							</div>
							{categories.length > 0 && (
								<Select
									value={activeCategory}
									onValueChange={(value) => { setActiveCategory(value); setVisibleCount(BOOK_BATCH_SIZE); }}
								>
									<SelectTrigger
										className="w-full sm:w-56"
										aria-label="Filter kategori"
									>
										<SelectValue placeholder="Semua kategori" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value={ALL_CATEGORIES}>
											Semua kategori
										</SelectItem>
										{categories.map((category) => (
											<SelectItem key={category} value={category}>
												{category}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							)}
						</div>
					)}

					{isPending ? (
						<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
							{Array.from({ length: 8 }).map((_, index) => (
								<Skeleton key={index} className="aspect-[3/4] rounded-xl" />
							))}
						</div>
					) : isError ? (
						<div
							className="rounded-2xl border border-destructive/20 bg-destructive/5 px-6 py-14 text-center shadow-soft"
							data-nosnippet
							role="alert"
						>
							<AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
							<h2 className="font-display text-2xl font-semibold">
								Gagal memuat koleksi buku
							</h2>
							<p className="mt-2 text-brand-text-muted">
								Terjadi kesalahan saat mengambil data. Periksa koneksi internet
								dan coba lagi.
							</p>
							<Button className="mt-5" onClick={() => void refetch()}>
								Coba Lagi
							</Button>
						</div>
					) : filteredBooks.length > 0 ? (
						<>
						<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
							{filteredBooks.slice(0, visibleCount).map(({ book, progress }, index) => {
								const isCached = cachedSlugs.has(book.slug);
								const dimmed = !online && !isCached;
								return (
							<article
								key={book.slug}
								className={cn(
									"group relative overflow-hidden rounded-xl border border-brand-accent/15 bg-brand-surface shadow-soft transition-[transform,box-shadow] duration-300 ease-smooth hover:-translate-y-1 hover:shadow-elegant active:scale-[0.98]",
									dimmed && "opacity-60",
								)}
									>
										<Link to={`/buku/${book.slug}`} className="block">
											<div className="relative aspect-[3/4] overflow-hidden bg-brand-surface-muted">
												<OptimizedImage
													src={book.coverUrl}
													alt={book.title}
													className="h-full w-full transition-transform duration-500 ease-smooth group-hover:scale-105"
													objectFit="cover"
													priority={index < 4}
												/>
												<div className="absolute left-2 top-2 flex flex-col items-start gap-1">
													{isCached && <OfflineIndicator />}
													{dimmed && (
														<span className="inline-flex items-center gap-1 rounded-full bg-brand-deep/90 px-2 py-0.5 text-xs font-medium text-white shadow">
															<CloudOff className="h-3 w-3" /> Butuh internet
														</span>
													)}
												</div>
												{progress >= 100 && (
													<span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white shadow">
														<Check className="h-3 w-3" /> Selesai
													</span>
												)}
												{progress > 0 && progress < 100 && (
													<span className="absolute right-2 top-2 inline-flex items-center rounded-full bg-brand-deep/90 px-2 py-0.5 text-xs font-medium tabular-nums text-white shadow">
														{progress}% dibaca
													</span>
												)}
												{online && !isCached && (
													<div
														className="absolute right-2 bottom-2"
														onClick={(e) => {
															e.preventDefault();
															e.stopPropagation();
														}}
													>
														<SaveOfflineButton
															book={book}
															variant="compact"
															hideWhenCached
															className="shadow-md"
														/>
													</div>
												)}
											</div>
											<div className="space-y-2 p-4">
												<h2 className="font-display text-xl font-semibold leading-snug">
													{book.title}
												</h2>
												{book.author && (
													<p className="text-sm text-brand-text-muted">
														oleh {book.author}
													</p>
												)}
												<div className="flex items-center justify-between gap-2 pt-1 text-sm text-brand-text-muted">
													<span className="inline-flex flex-wrap items-center gap-1">
														{book.category && (
															<span className="rounded-full bg-brand-surface-muted px-2 py-0.5 text-xs font-medium text-brand-text">
																{book.category}
															</span>
														)}
														<span className="text-xs tabular-nums">
															{book.pageCount
																? `${book.pageCount} hlm`
																: "Flipbook"}
															{book.year ? ` · ${book.year}` : ""}
														</span>
													</span>
													<span className="inline-flex items-center text-brand-primary">
														{progress > 0 && progress < 100
															? "Lanjutkan"
															: "Baca"}
														<ArrowRight className="ml-1 h-4 w-4" />
													</span>
												</div>
											</div>
										</Link>
										{progress > 0 && progress < 100 && (
											<div
												className="absolute inset-x-0 bottom-0 h-1 bg-brand-surface-muted"
												aria-hidden="true"
											>
												<div
													className="h-full bg-brand-accent transition-[width] duration-500 ease-smooth"
													style={{ width: `${progress}%` }}
												/>
											</div>
										)}
									</article>
								);
							})}
						</div>
						<div className="mt-8 flex flex-col items-center gap-4">
							<p role="status" className="text-sm tabular-nums text-brand-text-muted">Menampilkan {Math.min(visibleCount, filteredBooks.length)} dari {filteredBooks.length} buku</p>
							{visibleCount < filteredBooks.length && <Button variant="outline" onClick={() => setVisibleCount((count) => count + BOOK_BATCH_SIZE)}>Muat lebih banyak buku</Button>}
						</div>
						</>
					) : hasActiveFilter ? (
						<div className="rounded-2xl border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-14 text-center shadow-soft">
							<Search className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
							<h2 className="font-display text-2xl font-semibold">
								Tidak ada hasil
							</h2>
							<p className="mt-2 text-brand-text-muted">
								Coba kata kunci lain atau ubah kategori filter.
							</p>
							<Button
								variant="outline"
								className="mt-5"
								onClick={() => {
									setSearchQuery("");
									setActiveCategory(ALL_CATEGORIES);
									setVisibleCount(BOOK_BATCH_SIZE);
								}}
							>
								Hapus Filter
							</Button>
						</div>
					) : (
						<div className="rounded-2xl border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-14 text-center shadow-soft">
							<BookOpen className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
							<h2 className="font-display text-2xl font-semibold">
								Belum ada buku publik
							</h2>
							<p className="mt-2 text-brand-text-muted">
								Buku yang sudah dipublikasikan akan tampil di sini.
							</p>
							<Button asChild className="mt-5" variant="outline">
								<Link to="/">Ke Beranda</Link>
							</Button>
						</div>
					)}
				</Container>
			</div>
		</div>
	);
}
