import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, ArrowRight } from "lucide-react";
import { Container } from "@/components/Container";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { SEO } from "@/components/SEO";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import type { Article, ArticleListResponse } from "@shared/types";
import { cn } from "@/lib/utils";

// Static categories based on the design request
const STATIC_CATEGORIES = [
	"Semua",
	"Kegiatan Umat",
	"Budaya & Sejarah",
	"Renungan",
	"Pembangunan",
];


const formatDate = (dateStr: string) => {
	const date = new Date(dateStr);
	return date.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
};

export function BlogPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const [searchInput, setSearchInput] = useState(
		searchParams.get("search") || "",
	);
	const [debouncedSearch, setDebouncedSearch] = useState(
		searchParams.get("search") || "",
	);
	const [page, setPage] = useState(1);
	const [articles, setArticles] = useState<Article[]>([]);

	const selectedCategory = searchParams.get("category") || "Semua";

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
	} = useQuery({
		queryKey: queryKeys.articles.list({
			search: debouncedSearch || undefined,
			category: activeCategory,
			page,
			limit: 12,
		}),
		queryFn: async () => {
			const params = new URLSearchParams();
			params.set("page", String(page));
			params.set("limit", "12");
			if (debouncedSearch) params.set("search", debouncedSearch);
			if (activeCategory) params.set("category", activeCategory);

			return api<ArticleListResponse>(`/api/v1/articles?${params.toString()}`);
		},
		staleTime: 2 * 60 * 1000,
		placeholderData: keepPreviousData,
	});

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

	// Split articles into featured and grid
	const { featuredArticle, gridArticles } = useMemo(() => {
		if (articles.length === 0)
			return { featuredArticle: null, gridArticles: [] };
		return {
			featuredArticle: articles[0],
			gridArticles: articles.slice(1),
		};
	}, [articles]);

	return (
		<div className="bg-brand-background min-h-screen font-sans text-brand-text">
			<SEO
				title="Blog & Artikel"
				description="Kumpulan artikel tentang ajaran Hindu, tradisi, ritual, dan kehidupan spiritual di Pura Ngesti Dharma Sumberjo, Banyuwangi. Baca wawasan terbaru."
				canonical="/blog"
			/>

			<div>
				{/* Hero Section */}
				<section className="relative bg-[#2C2420] text-brand-background overflow-hidden min-h-[280px] sm:min-h-[360px] md:min-h-[440px] flex items-center">
					{/* Background Image Layer */}
					<div className="absolute inset-0 z-0">
						<OptimizedImage
							src="https://img.ngesti-dharma.com/body/header_blog.webp"
							alt="Blog Header Background"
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
						<div
							className="space-y-3 sm:space-y-4 max-w-lg py-8 sm:py-10 md:py-12"
						>
							<h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight text-white drop-shadow-sm">
								Warta & Pengetahuan
							</h1>
							<p className="text-base sm:text-lg md:text-xl lg:text-2xl text-stone-200 font-light drop-shadow-sm leading-relaxed max-w-md">
								Kabar kegiatan umat, artikel budaya, dan filosofi dari Pura
								Ngesti Dharma.
							</p>
						</div>

						{/* Empty right column to show the image clearly */}
						<div className="hidden md:block"></div>
					</Container>
				</section>

				<Container className="py-8 sm:py-10 md:py-12">
					{/* Search & Filter */}
					<div className="mb-8 flex flex-col items-stretch justify-between gap-4 border-b border-brand-accent/15 pb-6 sm:mb-10 sm:gap-5 md:mb-12 lg:flex-row lg:items-center">
						<div className="relative w-full flex-shrink-0 lg:w-80">
							<label htmlFor="blog-search" className="sr-only">
								Cari artikel
							</label>
							<div className="relative">
								<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-text-muted sm:left-4 sm:h-5 sm:w-5" />
								<input
									id="blog-search"
									name="search"
									type="text"
									autoComplete="off"
									aria-label="Cari artikel"
									placeholder="Cari artikel…"
									value={searchInput}
									onChange={handleSearchChange}
									className="min-h-[44px] w-full border-0 border-b border-brand-accent/25 bg-transparent py-2.5 pl-10 pr-3 text-sm transition-colors focus:border-brand-primary focus:outline-none focus:ring-0 sm:pl-12 sm:pr-4"
								/>
							</div>
						</div>

						<div
							className="flex w-full items-center gap-1 overflow-x-auto px-1 pb-1 scrollbar-hide snap-x snap-mandatory scroll-smooth lg:pb-0"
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
										"flex min-h-[44px] flex-shrink-0 snap-start items-center justify-center whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-colors sm:px-4 sm:text-sm",
										selectedCategory === category
											? "border-brand-primary text-brand-primary"
											: "border-transparent text-brand-text-muted hover:text-brand-text",
									)}
								>
									{category}
								</button>
							))}
						</div>
					</div>

					{/* Content Area */}
					<div
						className="space-y-10 sm:space-y-12"
					>
						{isPending && page === 1 ? (
							<div className="space-y-6 sm:space-y-8">
								<Skeleton className="w-full h-[350px] sm:h-[400px] rounded-2xl sm:rounded-3xl" />
								<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
									{[1, 2, 3].map((i) => (
										<Skeleton
											key={i}
											className="h-[400px] rounded-2xl sm:rounded-3xl"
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
								{/* Featured Article */}
								{featuredArticle && (
									<article className="border-l-2 border-brand-saffron pl-4 sm:pl-6">
										<div className="grid items-center gap-4 sm:gap-6 md:grid-cols-12 md:gap-10 lg:gap-12">
											<div className="relative aspect-video h-full overflow-hidden rounded-lg md:col-span-7 md:aspect-[16/9]">
												<Link to={`/blog/${featuredArticle.slug}`}>
													<OptimizedImage
														src={featuredArticle.imageUrl}
														alt={featuredArticle.title}
														priority={true}
														width={1600}
														height={900}
														objectFit="cover"
														className="h-full w-full transition-transform duration-700 hover:scale-105"
													/>
												</Link>
											</div>
											<div className="space-y-3 sm:space-y-4 md:col-span-5">
												<p className="text-[10px] font-semibold uppercase tracking-widest text-brand-primary sm:text-xs">
													{featuredArticle.category || "UMUM"}
												</p>
												<Link to={`/blog/${featuredArticle.slug}`}>
													<h2 className="font-display text-2xl font-bold leading-tight transition-colors hover:text-brand-primary sm:text-3xl md:text-4xl">
														{featuredArticle.title}
													</h2>
												</Link>
												<p className="text-xs font-medium text-brand-text-muted sm:text-sm">
													{formatDate(featuredArticle.date)}
												</p>
												<p className="line-clamp-3 text-sm leading-relaxed text-brand-text-muted sm:text-base">
													{featuredArticle.excerpt}
												</p>
												<Link
													to={`/blog/${featuredArticle.slug}`}
													className="group mt-2 inline-flex min-h-[44px] items-center text-xs font-bold text-brand-primary hover:underline sm:text-sm"
												>
													Baca Selengkapnya
													<ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
												</Link>
											</div>
										</div>
									</article>
								)}

								{/* Grid Articles */}
								{gridArticles.length > 0 && (
									<div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-x-8 md:gap-y-10 lg:grid-cols-3">
										{gridArticles.map((article, index) => (
											<article
												key={article.slug}
												className="group flex flex-col border-l-2 border-brand-saffron pl-4 sm:pl-5"
											>
												<div className="aspect-[4/3] overflow-hidden rounded-lg">
													<Link to={`/blog/${article.slug}`}>
														<OptimizedImage
															src={article.imageUrl}
															alt={article.title}
															priority={index < 3}
															width={1200}
															height={900}
															objectFit="cover"
															className="h-full w-full transition-transform duration-700 group-hover:scale-105"
														/>
													</Link>
												</div>

												<div className="flex flex-1 flex-col pt-4">
													<p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-brand-primary">
														{article.category || "UMUM"}
													</p>

													<Link
														to={`/blog/${article.slug}`}
														className="mb-2 flex min-h-[44px] flex-1 items-start"
													>
														<h3 className="line-clamp-2 font-display text-lg font-bold leading-snug transition-colors group-hover:text-brand-primary sm:text-xl">
															{article.title}
														</h3>
													</Link>

													<p className="mb-2 text-[10px] font-medium text-brand-text-muted sm:mb-3 sm:text-xs">
														{formatDate(article.date)}
													</p>

													<p className="mb-3 line-clamp-3 text-xs leading-relaxed text-brand-text-muted sm:mb-4 sm:text-sm">
														{article.excerpt}
													</p>

													<Link
														to={`/blog/${article.slug}`}
														className="mt-auto inline-flex min-h-[44px] items-center text-xs font-bold text-brand-primary hover:underline"
													>
														Baca Selengkapnya
														<ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
													</Link>
												</div>
											</article>
										))}
									</div>
								)}

								{/* Load More Button */}
								{pageData?.pagination && page < pageData.pagination.pages ? (
									<div className="flex justify-center pb-4 pt-6 sm:pt-8">
										<Button
											type="button"
											variant="outline"
											size="lg"
											onClick={() => setPage((prev) => prev + 1)}
											disabled={isFetching}
											className="min-h-[44px] border-brand-primary px-6 py-3 text-sm font-medium text-brand-primary transition-colors hover:bg-brand-accent hover:text-brand-text sm:px-8 sm:text-base"
										>
											{isFetching ? "Memuat…" : "Muat Lebih Banyak Artikel"}
										</Button>
									</div>
								) : null}
							</>
						) : (
							<div className="text-center py-12 sm:py-16 md:py-20">
								<p className="text-base sm:text-lg md:text-xl text-brand-text-muted font-serif italic">
									Belum ada artikel yang ditemukan.
								</p>
							</div>
						)}
						</div>
					</Container>
				</div>

			</div>
	);
}
