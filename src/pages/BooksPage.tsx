import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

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
	const [searchParams, setSearchParams] = useSearchParams();
	const searchQuery = searchParams.get("search") ?? "";
	const activeCategory = searchParams.get("category") || ALL_CATEGORIES;
	const [visibleCount, setVisibleCount] = useState(BOOK_BATCH_SIZE);
	const cachedSlugs = useCachedBookSlugs();
	const online = useOnline();

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	useEffect(() => {
		setVisibleCount(BOOK_BATCH_SIZE);
	}, [searchQuery, activeCategory]);

	const handleSearchChange = (value: string) => {
		const next = new URLSearchParams(searchParams);
		if (value) {
			next.set("search", value);
		} else {
			next.delete("search");
		}
		setSearchParams(next, { replace: true });
	};

	const handleCategoryChange = (value: string) => {
		const next = new URLSearchParams(searchParams);
		if (value === ALL_CATEGORIES) {
			next.delete("category");
		} else {
			next.set("category", value);
		}
		setSearchParams(next);
	};

	const handleResetFilters = () => {
		const next = new URLSearchParams(searchParams);
		next.delete("search");
		next.delete("category");
		setSearchParams(next);
	};

	const { data, isPending, isError, refetch } = usePublicBookCollection();

	// Compute reading progress per book once when the list changes.
	// Reads localStorage so it must run on the client only (acceptable here
	// since this is a client-rendered page).
	const booksWithProgress = useMemo(() => {
		const items = data ?? [];
		return items.map((book) => {
			const saved = getBookProgress(book.slug);
			return {
				book,
				saved,
				progress: getProgressPercent(saved),
			};
		});
	}, [data]);

	const inProgressBooks = useMemo(
		() =>
			booksWithProgress
				.filter(({ progress, saved }) => saved !== null && progress > 0 && progress < 100)
				.sort((a, b) => (b.saved?.updatedAt ?? 0) - (a.saved?.updatedAt ?? 0))
				.slice(0, 3),
		[booksWithProgress],
	);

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
				<section className="border-b border-brand-border bg-brand-deep text-white">
					<Container className="py-12 sm:py-16 md:py-20">
						<div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
							<div className="max-w-2xl">
								<span
									className="mb-4 block h-1 w-12 rounded-full bg-brand-highlight"
									aria-hidden="true"
								/>
								<h1 className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
									Perpustakaan Pura Ngesti Dharma
								</h1>
								<p className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-4 max-w-xl text-base leading-relaxed text-brand-inverse-muted sm:text-lg" style={{ animationDelay: "100ms" }}>
									Baca naskah suci, mantra, dan buku Dharma pilihan dalam format digital yang nyaman di desktop maupun ponsel.
								</p>
							</div>
							{!isPending && booksWithProgress.length > 0 && (
								<div className="flex items-end gap-3 border-l-2 border-brand-highlight pl-4">
									<strong className="font-display text-4xl font-bold leading-none tabular-nums text-white sm:text-5xl">
										{booksWithProgress.length.toLocaleString("id-ID")}
									</strong>
									<span className="pb-0.5 text-xs leading-snug text-brand-inverse-muted sm:text-sm">
										judul dalam
										<br />
										pustaka
									</span>
								</div>
							)}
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

					{!isPending && !hasActiveFilter && inProgressBooks.length > 0 && (
						<section
							aria-labelledby="continue-reading-heading"
							className="mb-10 rounded-lg border border-brand-border bg-brand-tint p-5 sm:p-6"
						>
							<div className="mb-4 flex items-center justify-between gap-2">
								<h2
									id="continue-reading-heading"
									className="font-display text-lg font-bold text-brand-text sm:text-xl"
								>
									Lanjutkan Membaca
								</h2>
								<span className="text-xs font-medium tabular-nums text-brand-text-muted">
									{inProgressBooks.length} sedang dibaca
								</span>
							</div>
							<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
								{inProgressBooks.map(({ book, saved, progress }) => (
									<Link
										key={book.slug}
										to={`/buku/${book.slug}`}
										className="group flex items-center gap-3.5 rounded-lg border border-brand-border bg-brand-surface p-3 shadow-soft transition-[border-color,box-shadow,transform] duration-200 ease-smooth hover:border-brand-primary/50 hover:shadow-elegant active:scale-[0.98]"
									>
										<div className="aspect-[3/4] w-12 shrink-0 overflow-hidden rounded bg-brand-surface-muted">
											<OptimizedImage
												src={book.coverUrl}
												alt=""
												width={96}
												height={128}
												sizes="48px"
												className="h-full w-full"
												objectFit="cover"
											/>
										</div>
										<div className="min-w-0 flex-1">
											<p className="line-clamp-1 font-display text-sm font-semibold text-brand-text transition-colors group-hover:text-brand-primary">
												{book.title}
											</p>
											<p className="mt-0.5 text-xs tabular-nums text-brand-text-muted">
												{saved
													? `Hal. ${saved.page + 1} / ${saved.total} · ${progress}%`
													: `${progress}% dibaca`}
											</p>
											<div
												className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-surface-muted"
												aria-hidden="true"
											>
												<div
													className="h-full rounded-full bg-brand-primary transition-[width] duration-300 ease-smooth"
													style={{ width: `${progress}%` }}
												/>
											</div>
										</div>
										<ArrowRight
											className="h-4 w-4 shrink-0 text-brand-primary transition-transform duration-200 group-hover:translate-x-0.5"
											aria-hidden="true"
										/>
									</Link>
								))}
							</div>
						</section>
					)}

					{!isPending && booksWithProgress.length > 0 && (
						<div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
							<div className="relative flex-1">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-text-muted" />
								<Input
									type="search"
									value={searchQuery}
									onChange={(event) => handleSearchChange(event.target.value)}
									placeholder="Cari berdasarkan judul, penulis, atau deskripsi..."
									className="pl-9"
									aria-label="Cari buku"
								/>
								{searchQuery && (
									<button
										type="button"
										onClick={() => handleSearchChange("")}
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
									onValueChange={handleCategoryChange}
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
								<Skeleton key={index} className="aspect-[3/4] rounded-lg" />
							))}
						</div>
					) : isError ? (
						<div
							className="rounded-lg border border-destructive/20 bg-destructive/5 px-6 py-14 text-center shadow-soft"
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
									"group relative flex flex-col overflow-hidden rounded-lg border border-brand-border bg-brand-surface shadow-soft transition-[border-color,box-shadow,transform] duration-300 ease-smooth hover:border-brand-primary/40 hover:shadow-elegant active:scale-[0.98]",
									dimmed && "opacity-60",
								)}
							>
								<div className="order-2 space-y-2 p-4">
									<h2 className="font-display text-xl font-semibold leading-snug">
										<Link
											to={`/buku/${book.slug}`}
											className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-accent"
										>
											{book.title}
										</Link>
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
											<ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
										</span>
									</div>
								</div>
								<div className="relative order-1 aspect-[3/4] overflow-hidden bg-brand-surface-muted">
									<OptimizedImage
										src={book.coverUrl}
										alt={book.title}
										width={480}
										height={640}
										sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
										className="h-full w-full transition-transform duration-500 ease-smooth group-hover:scale-105"
										objectFit="cover"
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
										<SaveOfflineButton
											book={book}
											variant="compact"
											hideWhenCached
											className="absolute right-2 bottom-2 z-10 shadow-md"
										/>
									)}
								</div>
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
						<div className="rounded-lg border border-dashed border-brand-border bg-brand-surface px-6 py-14 text-center shadow-soft">
							<Search className="mx-auto mb-4 h-10 w-10 text-brand-primary" />
							<h2 className="font-display text-2xl font-semibold">
								Tidak ada hasil
							</h2>
							<p className="mt-2 text-brand-text-muted">
								Coba kata kunci lain atau ubah kategori filter.
							</p>
							<Button
								variant="outline"
								className="mt-5"
								onClick={handleResetFilters}
							>
								Hapus Filter
							</Button>
						</div>
					) : (
						<div className="rounded-lg border border-dashed border-brand-border bg-brand-surface px-6 py-14 text-center shadow-soft">
							<BookOpen className="mx-auto mb-4 h-10 w-10 text-brand-primary" />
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
