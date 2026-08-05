import { Link } from "react-router-dom";
import { FadeInView } from "@/components/FadeInView";
import { AlertCircle, ArrowRight, FileText } from "lucide-react";
import { Container } from "@/components/Container";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { CARD_SRCSET_WIDTHS } from "@/lib/image-transform";
import type { ArticleSummary } from "@shared/types";

interface HomeArticlesSectionProps {
	articles: ArticleSummary[];
	isLoading: boolean;
	isError?: boolean;
	onRetry?: () => void;
	limit?: number;
}

const formatDate = (dateStr: string) =>
	new Date(dateStr).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});

function FeaturedSkeleton() {
	return (
		<div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl sm:aspect-[4/5] lg:aspect-auto lg:min-h-[34rem]">
			<Skeleton className="h-full w-full rounded-2xl" />
		</div>
	);
}

function ListSkeleton() {
	return (
		<div className="space-y-6">
			{Array.from({ length: 3 }, (_, i) => (
				<div key={i} className="flex gap-4 border-b border-brand-surface-muted pb-6 last:border-0">
					<Skeleton className="h-16 w-16 shrink-0 rounded-lg sm:h-20 sm:w-20" />
					<div className="flex-1 space-y-2 pt-1">
						<Skeleton className="h-5 w-full" />
						<Skeleton className="h-5 w-3/4" />
						<Skeleton className="h-4 w-1/2" />
					</div>
				</div>
			))}
		</div>
	);
}

export function HomeArticlesSection({
	articles,
	isLoading,
	isError = false,
	onRetry,
	limit = 4,
}: HomeArticlesSectionProps) {
	const featured = articles[0];
	const list = articles.slice(1, limit);

	return (
		<section
			className="bg-brand-background py-16 md:py-24"
			aria-labelledby="articles-heading"
		>
			<Container>
				{isLoading ? (
					<div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14 xl:gap-16">
						<FeaturedSkeleton />
						<div>
							<Skeleton className="mb-3 h-3 w-40" />
							<Skeleton className="mb-4 h-12 w-3/4" />
							<Skeleton className="mb-10 h-5 w-full max-w-md" />
							<ListSkeleton />
						</div>
					</div>
				) : isError ? (
					<div
						className="px-6 py-12 text-center"
						data-nosnippet
						role="alert"
					>
						<AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
						<p className="text-brand-text-muted">
							Gagal memuat artikel. Periksa koneksi dan coba lagi.
						</p>
						{onRetry && (
							<Button className="mt-5" onClick={onRetry}>
								Coba Lagi
							</Button>
						)}
					</div>
				) : articles.length === 0 ? (
					<div className="px-6 py-12 text-center">
						<FileText className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
						<p className="text-brand-text-muted">
							Belum ada artikel. Kunjungi blog untuk konten terbaru.
						</p>
						<Button asChild variant="outline" className="mt-5">
							<Link to="/blog">Lihat Blog</Link>
						</Button>
					</div>
				) : (
					<div
						className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14 xl:gap-16"
						aria-busy={false}
						aria-live="polite"
					>
						{/* Featured — left panel */}
						<FadeInView>
							{featured && (
								<Link
									to={`/blog/${featured.slug}`}
									className="group relative block overflow-hidden rounded-2xl shadow-[0_20px_50px_-20px_rgba(35,28,21,0.28)] transition-[transform] duration-300 active:scale-[0.98]"
								>
									<div className="relative aspect-[3/4] sm:aspect-[4/5] lg:aspect-auto lg:min-h-[34rem]">
										<OptimizedImage
											src={featured.imageUrl}
											alt={featured.title}
											className="absolute inset-0 h-full w-full transition-transform duration-700 ease-smooth group-hover:scale-[1.03]"
											objectFit="cover"
											sizes="(max-width: 1024px) 100vw, 50vw"
											width={800}
											height={1000}
											quality={75}
											srcsetWidths={CARD_SRCSET_WIDTHS}
											priority
										/>
										<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
										<span className="absolute left-4 top-4 rounded-md bg-brand-primary px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-white sm:left-5 sm:top-5">
											Featured
										</span>
										<div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
											<h3 className="font-display text-2xl font-semibold leading-snug tracking-tight text-[#F5E6C8] sm:text-3xl lg:text-[2rem]">
												{featured.title}
											</h3>
										</div>
									</div>
								</Link>
							)}
						</FadeInView>

						{/* List — right panel */}
						<FadeInView delayMs={80} className="flex flex-col lg:pt-2">
							<p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-brand-primary">
								Artikel &amp; Wawasan
								<span
									className="mt-1.5 block h-px w-16 bg-[radial-gradient(circle,_currentColor_1px,_transparent_1.5px)] bg-[length:6px_1px] bg-repeat-x opacity-70"
									aria-hidden
								/>
							</p>
							<h2
								id="articles-heading"
								className="mb-3 font-display text-4xl tracking-tight text-brand-text md:text-5xl"
							>
								Renungan &amp; Wawasan
							</h2>
							<p className="mb-8 max-w-md text-base text-brand-text-muted md:mb-10 md:text-lg">
								Renungan harian, cerita spiritual, dan wawasan kehidupan dari
								Pura Ngesti Dharma.
							</p>

							<ul className="divide-y divide-brand-surface-muted/80">
								{list.map((article) => (
									<li key={article.slug}>
										<Link
											to={`/blog/${article.slug}`}
											className="group flex gap-4 py-5 first:pt-0 last:pb-0 sm:gap-5"
										>
											<div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg sm:h-20 sm:w-20">
												<OptimizedImage
													src={article.imageUrl}
													alt=""
													className="absolute inset-0 h-full w-full transition-transform duration-500 ease-smooth group-hover:scale-105"
													objectFit="cover"
													width={160}
													height={160}
													sizes="80px"
													quality={65}
													srcsetWidths={[80, 160]}
												/>
											</div>
											<div className="min-w-0 flex-1">
												<h3 className="mb-1.5 font-display text-lg font-semibold leading-snug text-brand-text transition-colors group-hover:text-brand-primary sm:text-xl">
													{article.title}
												</h3>
												<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
													<time
														dateTime={article.date}
														className="tabular-nums text-brand-text-muted"
													>
														{formatDate(article.date)}
													</time>
													<span className="inline-flex items-center gap-1 font-medium text-brand-primary transition-colors group-hover:text-brand-primary-hover">
														Baca
														<ArrowRight className="h-3.5 w-3.5" />
													</span>
												</div>
											</div>
											<span
												className="mt-2 hidden h-2 w-2 shrink-0 rounded-full bg-brand-primary/80 sm:block"
												aria-hidden
											/>
										</Link>
									</li>
								))}
							</ul>

							<div className="mt-8 border-t border-brand-surface-muted/80 pt-6 sm:mt-10">
								<Link
									to="/blog"
									className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-primary underline decoration-brand-primary/40 underline-offset-4 transition-colors hover:text-brand-primary-hover hover:decoration-brand-primary"
								>
									Lihat semua artikel
									<ArrowRight className="h-4 w-4" />
								</Link>
							</div>
						</FadeInView>
					</div>
				)}
			</Container>
		</section>
	);
}
