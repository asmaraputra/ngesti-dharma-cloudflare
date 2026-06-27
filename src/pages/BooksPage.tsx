import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { fadeUp, entranceTransition } from "@/lib/motion";
import { useQuery } from "@tanstack/react-query";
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
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { getBookProgress, getProgressPercent } from "@/lib/book-progress";
import { cn } from "@/lib/utils";
import type { BookListResponse } from "@shared/types";

const ALL_CATEGORIES = "__all__";

export function BooksPage() {
	const [searchQuery, setSearchQuery] = useState("");
	const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORIES);
	const cachedSlugs = useCachedBookSlugs();
	const online = useOnline();

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	// Use the worker's max page size so client-side search/filter cover the
	// entire library in a single request. The pura library is bounded; if it
	// grows past this number, promote search to a debounced server-side query
	// (the worker already supports ?search=... on articles — same pattern).
	const { data, isPending, isError, refetch } = useQuery({
		queryKey: queryKeys.books.list({ page: 1, limit: 50 }),
		queryFn: () => api<BookListResponse>("/api/v1/books?limit=50"),
		staleTime: 5 * 60 * 1000,
		retry: false,
		refetchOnWindowFocus: false,
	});

	// Compute reading progress per book once when the list changes.
	// Reads localStorage so it must run on the client only (acceptable here
	// since this is a client-rendered page).
	const booksWithProgress = useMemo(() => {
		const items = data?.items ?? [];
		return items.map((book) => ({
			book,
			progress: getProgressPercent(getBookProgress(book.slug)),
		}));
	}, [data?.items]);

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
		<div className="min-h-screen bg-brand-background text-brand-text">
			<SEO
				title="Perpustakaan Buku Dharma"
				description="Koleksi buku digital ajaran Hindu yang dapat dibaca online maupun tersedia untuk akses offline di Pura Ngesti Dharma."
				canonical="/buku"
			/>
			<div>
				<section className="relative overflow-hidden bg-brand-deep text-brand-background min-h-[280px] sm:min-h-[360px] md:min-h-[400px] flex items-center">
					<div className="absolute inset-0 z-0">
						<OptimizedImage
							src="https://img.ngesti-dharma.com/body/header_blog.webp"
							alt=""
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
						<motion.div
							{...fadeUp}
							transition={entranceTransition}
							className="max-w-2xl py-8 sm:py-10 md:py-12"
						>
							<h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-white drop-shadow-sm sm:text-5xl md:text-6xl">
								Perpustakaan Pura Ngesti Dharma
							</h1>
							<p className="mt-4 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
								Baca dokumen dan buku pilihan dalam format digital yang nyaman
								di desktop maupun ponsel.
							</p>
						</motion.div>
					</Container>
				</section>

				<Container className="py-10 sm:py-12 md:py-16">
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
									onChange={(event) => setSearchQuery(event.target.value)}
									placeholder="Cari berdasarkan judul, penulis, atau deskripsi..."
									className="pl-9"
									aria-label="Cari buku"
								/>
								{searchQuery && (
									<button
										type="button"
										onClick={() => setSearchQuery("")}
										className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-brand-text-muted hover:bg-brand-surface-muted hover:text-brand-text"
										aria-label="Bersihkan pencarian"
									>
										<X className="h-4 w-4" />
									</button>
								)}
							</div>
							{categories.length > 0 && (
								<Select
									value={activeCategory}
									onValueChange={setActiveCategory}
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
					) : filteredBooks.length > 0 ? (
						<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
							{filteredBooks.map(({ book, progress }, index) => {
								const isCached = cachedSlugs.has(book.slug);
								const dimmed = !online && !isCached;
								return (
							<motion.article
								key={book.slug}
								{...fadeUp}
								transition={entranceTransition}
								className={cn(
									"group relative overflow-hidden rounded-xl border border-brand-accent/15 bg-brand-surface shadow-soft transition-transform hover:-translate-y-1",
									dimmed && "opacity-60",
								)}
									>
										<Link to={`/buku/${book.slug}`} className="block">
											<div className="relative aspect-[3/4] overflow-hidden bg-brand-surface-muted">
												<OptimizedImage
													src={book.coverUrl}
													alt={book.title}
													className="h-full w-full transition-transform duration-500 group-hover:scale-105"
													objectFit="cover"
													priority={index < 4}
												/>
												<div className="absolute left-2 top-2 flex flex-col items-start gap-1">
													{isCached && <OfflineIndicator />}
													{dimmed && (
														<span className="inline-flex items-center gap-1 rounded-full bg-brand-deep/80 px-2 py-0.5 text-xs font-medium text-white shadow backdrop-blur">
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
													<span className="absolute right-2 top-2 inline-flex items-center rounded-full bg-brand-deep/80 px-2 py-0.5 text-xs font-medium text-white shadow backdrop-blur">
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
														<span className="text-xs">
															{book.pageCount
																? `${book.pageCount} hlm`
																: "Flipbook"}
															{book.year ? ` · ${book.year}` : ""}
														</span>
													</span>
													<span className="inline-flex items-center text-brand-accent">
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
													className="h-full bg-brand-accent"
													style={{ width: `${progress}%` }}
												/>
											</div>
										)}
									</motion.article>
								);
							})}
						</div>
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
								}}
							>
								Hapus Filter
							</Button>
						</div>
					) : isError ? (
						<div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-6 py-14 text-center shadow-soft">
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
					) : (
						<div className="rounded-2xl border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-14 text-center shadow-soft">
							<BookOpen className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
							<h2 className="font-display text-2xl font-semibold">
								Belum ada buku publik
							</h2>
							<p className="mt-2 text-brand-text-muted">
								Buku yang sudah dipublikasikan akan tampil di sini.
							</p>
							<Button asChild className="mt-5">
								<Link to="/blog">Kembali ke Blog</Link>
							</Button>
						</div>
					)}
				</Container>
			</div>
		</div>
	);
}
