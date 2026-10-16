import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, ArrowRight, CalendarDays } from "lucide-react";
import { Container } from "@/components/Container";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import OrnamentalDivider from "@/components/OrnamentalDivider";
import { FadeInView } from "@/components/FadeInView";
import { ArticleCard } from "@/components/blog/ArticleCard";
import { CategoryBadge } from "@/components/blog/CategoryBadge";
import { SEO } from "@/components/SEO";
import { useArticleList } from "@/lib/queries/articles";
import type { ArticleSummary } from "@shared/types";
import { cn } from "@/lib/utils";

const BLOG_PAGE_SIZE = 12;

// Static categories based on the design request
const STATIC_CATEGORIES = [
	"Semua",
	"Kegiatan Umat",
	"Budaya & Sejarah",
	"Renungan",
	"Pembangunan",
];

const formatDate = (dateStr: string) =>
	new Date(dateStr).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});

export function BlogPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const [searchInput, setSearchInput] = useState(
		searchParams.get("search") || "",
	);
	const [debouncedSearch, setDebouncedSearch] = useState(
		searchParams.get("search") || "",
	);
	const [page, setPage] = useState(1);
	// ponytail: list responses omit `content`, so this mirrors ArticleSummary.
	// It used to be typed Article[], which is why the append effect needed a cast.
	const [articles, setArticles] = useState<ArticleSummary[]>([]);

	const selectedCategory = searchParams.get("category") || "Semua";
	const isFiltering = Boolean(debouncedSearch) || selectedCategory !== "Semua";

	// Scroll to top on mount
	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	// Debounce search to avoid frequent query-key changes
	useEffect(() => {
		const timeoutId = setTimeout(() => {
			setDebouncedSearch(searchInput);
		}, 300);

		return () => clearTimeout(timeoutId);
	}, [searchInput]);

	const activeCategory =
		selectedCategory !== "Semua" ? selectedCategory : undefined;
	const filterKey = `${debouncedSearch}::${activeCategory ?? ""}`;

	const {
		data: pageData,
		isPending,
		isFetching,
		isError,
		refetch,
	} = useArticleList(
		{
			search: debouncedSearch || undefined,
			category: activeCategory,
			page,
			limit: BLOG_PAGE_SIZE,
		},
		{ keepPrevious: true },
	);

	useEffect(() => {
		void filterKey;
		setPage(1);
		setArticles([]);
	}, [filterKey]);

	useEffect(() => {
		if (!pageData) return;

		setArticles((prev) => {
			if (page === 1) {
				return pageData.items || [];
			}

			const nextItems = pageData.items || [];
			const seen = new Set(prev.map((item) => item.slug));
			const uniqueNext = nextItems.filter((item) => !seen.has(item.slug));
			return [...prev, ...uniqueNext];
		});
	}, [pageData, page]);

	const handleCategoryClick = (category: string) => {
		window.scrollTo({ top: 0, behavior: "instant" });
		setPage(1);
		const newParams = new URLSearchParams(searchParams);
		if (category === "Semua") {
			newParams.delete("category");
		} else {
			newParams.set("category", category);
		}
		setSearchParams(newParams);
	};

	const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value;
		setSearchInput(value);
		setPage(1);
		const newParams = new URLSearchParams(searchParams);
		if (value) {
			newParams.set("search", value);
		} else {
			newParams.delete("search");
		}
		setSearchParams(newParams);
	};

	// Featured layout only when browsing unfiltered — search results read as a plain list.
	const { featuredArticle, gridArticles } = useMemo(() => {
		if (articles.length === 0)
			return { featuredArticle: null, gridArticles: [] };
		if (isFiltering) return { featuredArticle: null, gridArticles: articles };
		return {
			featuredArticle: articles[0],
			gridArticles: articles.slice(1),
		};
	}, [articles, isFiltering]);

	return (
		<div className="bg-brand-background min-h-[100dvh] font-sans text-brand-text">
			<SEO
				title="Blog & Artikel"
				description="Kumpulan artikel tentang ajaran Hindu, tradisi, ritual, dan kehidupan spiritual di Pura Ngesti Dharma Sumberjo, Banyuwangi. Baca wawasan terbaru."
				canonical="/blog"
			/>

			<div>
				{/* Hero Section */}
				<section className="relative bg-brand-deep text-brand-background overflow-hidden min-h-[280px] sm:min-h-[360px] md:min-h-[440px] flex items-center">
					{/* Background Image Layer */}
					<div className="absolute inset-0 z-0">
						<OptimizedImage
							src="https://img.ngesti-dharma.com/body/header_blog.webp"
							alt="Blog Header Background"
							priority
							width={1920}
							height={1080}
							className="w-full h-full"
							style={{
								objectPosition: "right 61%",
								width: "100%",
								height: "100%",
							}}
						/>
					</div>
					<div className="absolute inset-0 z-0 bg-gradient-to-r from-black/55 via-black/28 to-black/10" />
					<div className="absolute inset-0 z-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />

					<Container className="relative z-10 grid md:grid-cols-2 gap-6 sm:gap-8 items-center h-full">
						<div className="space-y-4 sm:space-y-5 max-w-lg py-8 sm:py-10 md:py-12">
							<div className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100">
								<OrnamentalDivider
									variant="simple"
									className="justify-start py-0 [&>span:first-child]:bg-white/40 [&>span:last-child]:bg-white/40 [&>span:nth-child(2)]:bg-white/60"
								/>
							</div>
							<h1 className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-display font-semibold tracking-tight text-white drop-shadow-sm" style={{ animationDelay: "100ms" }}>
								Warta & Pengetahuan
							</h1>
							<p className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 text-base sm:text-lg md:text-xl lg:text-2xl text-stone-200 font-light drop-shadow-sm leading-relaxed max-w-md" style={{ animationDelay: "200ms" }}>
								Kabar kegiatan umat, artikel budaya, dan filosofi dari Pura
								Ngesti Dharma.
							</p>
						</div>

						{/* Empty right column to show the image clearly */}
						<div className="hidden md:block"></div>
					</Container>
				</section>

				{/* Filter bar scrolls with content: sticky + translucent bg overlapped the cards */}
				<div className="border-b border-black/5 bg-brand-background">
					<Container className="flex flex-col items-stretch justify-between gap-3 py-3 sm:gap-4 lg:flex-row lg:items-center">
						<div
							className="flex w-full items-center gap-2 overflow-x-auto scrollbar-hide snap-x snap-mandatory scroll-smooth lg:order-1 lg:w-auto"
							role="group"
							aria-label="Filter kategori"
						>
							{STATIC_CATEGORIES.map((category) => (
								<button
									key={category}
									type="button"
									onClick={() => handleCategoryClick(category)}
									aria-pressed={selectedCategory === category}
									className={cn(
										"flex min-h-[40px] flex-shrink-0 snap-start items-center justify-center whitespace-nowrap rounded-full border px-4 text-xs font-semibold transition-[color,background-color,border-color,box-shadow] duration-300 ease-smooth active:scale-[0.96] sm:text-sm",
										selectedCategory === category
											? "border-brand-primary bg-brand-primary text-brand-background shadow-soft"
											: "border-black/10 bg-brand-surface text-brand-text-muted hover:border-brand-accent/50 hover:text-brand-text",
									)}
								>
									{category}
								</button>
							))}
						</div>

						<div className="relative w-full flex-shrink-0 lg:order-2 lg:w-72">
							<label htmlFor="blog-search" className="sr-only">
								Cari artikel
							</label>
							<Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-text-muted" aria-hidden="true" />
							<input
								id="blog-search"
								name="search"
								type="text"
								autoComplete="off"
								aria-label="Cari artikel"
								placeholder="Cari artikel…"
								value={searchInput}
								onChange={handleSearchChange}
								className="min-h-[44px] w-full rounded-full border border-black/10 bg-brand-surface py-2.5 pl-11 pr-4 text-sm shadow-inset-soft transition-[border-color,box-shadow] duration-200 ease-smooth placeholder:text-brand-text-muted/70 focus-visible:border-brand-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/25"
							/>
						</div>
					</Container>
				</div>

				<Container className="py-16 md:py-24">
					{/* Content Area */}
					<div className="space-y-12 sm:space-y-16">
						{isPending && page === 1 ? (
							<div className="space-y-8 sm:space-y-10">
								<Skeleton className="w-full h-[350px] sm:h-[420px] rounded-2xl" />
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
									{[1, 2, 3].map((i) => (
										<Skeleton
											key={i}
											className="h-[400px] rounded-2xl"
										/>
									))}
								</div>
							</div>
						) : isError ? (
							<div
								className="rounded-2xl border border-destructive/20 bg-destructive/5 px-6 py-14 text-center shadow-soft"
								data-nosnippet
								role="alert"
							>
								<p className="font-display text-2xl font-semibold">
									Gagal memuat artikel
								</p>
								<p className="mt-2 text-brand-text-muted">
									Terjadi kesalahan saat mengambil data. Periksa koneksi dan coba
									lagi.
								</p>
								<Button className="mt-5" onClick={() => void refetch()}>
									Coba Lagi
								</Button>
							</div>
						) : articles.length > 0 ? (
							<>
								{/* Featured Article — gambar full-bleed dengan panel konten glass */}
								{featuredArticle && (
									<FadeInView>
										<article className="group relative">
											<Link
												to={`/blog/${featuredArticle.slug}`}
												className="relative block overflow-hidden rounded-2xl shadow-soft transition-[transform,box-shadow] duration-500 ease-smooth hover:shadow-elegant active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2"
												aria-label={featuredArticle.title}
											>
												<div className="relative aspect-[4/3] sm:aspect-[16/9] md:aspect-[21/9]">
													<OptimizedImage
														src={featuredArticle.imageUrl}
														alt=""
														priority={true}
														width={1920}
														height={1080}
														objectFit="cover"
														className="absolute inset-0 h-full w-full transition-transform duration-700 ease-smooth group-hover:scale-[1.03]"
													/>
												</div>
												<div
													className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
													aria-hidden="true"
												/>

												{/* Panel konten di atas gambar */}
												<div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 md:p-10">
													<div className="max-w-2xl space-y-3 sm:space-y-4">
														<div className="flex flex-wrap items-center gap-3">
															<span className="rounded-full bg-brand-background px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-brand-primary shadow-soft">
																{featuredArticle.category || "UMUM"}
															</span>
															<span className="text-xs font-semibold uppercase tracking-[0.22em] text-white/70">
																Tulisan Terbaru
															</span>
														</div>
														<h2 className="font-display text-2xl font-semibold leading-tight tracking-tight text-white drop-shadow-sm sm:text-3xl md:text-4xl lg:text-5xl">
															{featuredArticle.title}
														</h2>
														<p className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-white/75 sm:text-sm">
															<CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
															{formatDate(featuredArticle.date)}
															{featuredArticle.author ? (
																<>
																	<span aria-hidden="true" className="mx-1">·</span>
																	{featuredArticle.author}
																</>
															) : null}
														</p>
														<p className="hidden line-clamp-2 max-w-xl text-sm leading-relaxed text-white/85 sm:block sm:text-base">
															{featuredArticle.excerpt}
														</p>
														<span className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 text-xs font-semibold text-white transition-[color,background-color,border-color] duration-300 ease-smooth group-hover:border-white group-hover:bg-white group-hover:text-brand-text sm:text-sm">
															Baca Selengkapnya
															<ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
														</span>
													</div>
												</div>
											</Link>
										</article>
									</FadeInView>
								)}

								{featuredArticle && gridArticles.length > 0 && (
									<OrnamentalDivider variant="simple" className="py-0" />
								)}

								{/* Grid Articles */}
								{gridArticles.length > 0 && (
									<div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2 lg:grid-cols-3">
										{gridArticles.map((article, index) => (
											<FadeInView key={article.slug} delayMs={(index % 3) * 100}>
												<ArticleCard
													article={article}
													priority={index < 3}
												/>
											</FadeInView>
										))}
									</div>
								)}

								{/* Load More Button */}
								{pageData?.pagination && page < pageData.pagination.pages ? (
									<div className="flex justify-center pb-4 pt-2 sm:pt-4">
										<Button
											type="button"
											variant="outline"
											size="lg"
											onClick={() => setPage((prev) => prev + 1)}
											disabled={isFetching}
											className="min-h-[44px] rounded-full border-brand-primary px-6 py-3 text-sm font-medium text-brand-primary duration-300 hover:bg-brand-primary hover:text-brand-background sm:px-8 sm:text-base"
										>
											{isFetching ? "Memuat…" : "Muat Lebih Banyak Artikel"}
										</Button>
									</div>
								) : null}
							</>
						) : (
							<div className="flex flex-col items-center py-16 text-center md:py-24">
								<svg
									viewBox="0 0 20 20"
									className="mb-6 h-10 w-10 text-brand-saffron/60"
									fill="currentColor"
									aria-hidden="true"
								>
									<ellipse cx="10" cy="5.5" rx="1.8" ry="3.5" />
									<ellipse cx="10" cy="14.5" rx="1.8" ry="3.5" />
									<ellipse cx="5.5" cy="10" rx="3.5" ry="1.8" />
									<ellipse cx="14.5" cy="10" rx="3.5" ry="1.8" />
									<ellipse cx="6.7" cy="6.7" rx="1.5" ry="3" transform="rotate(45 6.7 6.7)" />
									<ellipse cx="13.3" cy="6.7" rx="1.5" ry="3" transform="rotate(-45 13.3 6.7)" />
									<ellipse cx="6.7" cy="13.3" rx="1.5" ry="3" transform="rotate(-45 6.7 13.3)" />
									<ellipse cx="13.3" cy="13.3" rx="1.5" ry="3" transform="rotate(45 13.3 13.3)" />
									<circle cx="10" cy="10" r="2" />
								</svg>
								<p className="font-display text-xl font-semibold sm:text-2xl">
									Belum ada artikel yang ditemukan
								</p>
								<p className="mt-2 max-w-sm text-sm text-brand-text-muted sm:text-base">
									Coba kata kunci lain atau pilih kategori berbeda.
								</p>
								{isFiltering && (
									<Button
										variant="outline"
										className="mt-6 rounded-full border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-brand-background"
										onClick={() => {
											setSearchInput("");
											setSearchParams(new URLSearchParams());
										}}
									>
										Hapus Filter
									</Button>
								)}
							</div>
						)}
					</div>
				</Container>
			</div>
		</div>
	);
}
