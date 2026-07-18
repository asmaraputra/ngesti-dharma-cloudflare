import { Link } from "react-router-dom";
import { FadeInView } from "@/components/FadeInView";
import { AlertCircle, ArrowRight, BookOpen, FileText } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { CARD_SRCSET_WIDTHS } from "@/lib/image-transform";
import type { Article } from "@shared/types";

interface HomeArticlesSectionProps {
	articles: Article[];
	isLoading: boolean;
	isError?: boolean;
	onRetry?: () => void;
	limit?: number;
}

function ArticleCardSkeleton() {
	return (
		<div className="flex h-full flex-col">
			<Skeleton className="h-64 w-full rounded-lg" />
			<div className="flex-grow space-y-3 pt-5">
				<Skeleton className="h-8 w-3/4" />
				<Skeleton className="h-4 w-full" />
				<Skeleton className="h-4 w-full" />
				<Skeleton className="h-4 w-2/3" />
				<Skeleton className="h-6 w-1/3" />
			</div>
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
	return (
		<section
			className="bg-brand-surface-muted/55 py-16 md:py-24"
			aria-labelledby="articles-heading"
		>
			<Container>
				<FadeInView className="mb-12 text-center">
					<SectionHeading id="articles-heading" center>
						Artikel & Wawasan
					</SectionHeading>
					<p className="mx-auto max-w-2xl text-lg text-brand-text-muted">
						Kumpulan pemikiran, ajaran, dan refleksi untuk membimbing perjalanan
						spiritual Anda sehari-hari.
					</p>
				</FadeInView>

				<div
					className="grid gap-10 md:grid-cols-2 md:gap-x-10 md:gap-y-12"
					aria-busy={isLoading}
					aria-live="polite"
				>
					{isLoading ? (
						Array.from({ length: limit }, (_, index) => (
							<ArticleCardSkeleton key={index} />
						))
					) : isError ? (
						<div
							className="col-span-full px-6 py-12 text-center"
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
						<div className="col-span-full px-6 py-12 text-center">
							<FileText className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
							<p className="text-brand-text-muted">
								Belum ada artikel. Kunjungi blog untuk konten terbaru.
							</p>
							<Button asChild variant="outline" className="mt-5">
								<Link to="/blog">Lihat Blog</Link>
							</Button>
						</div>
					) : (
						articles.map((article, index) => (
							<FadeInView key={article.slug} delayMs={index * 100}>
								<article className="group flex h-full flex-col rounded-3xl glass-card overflow-hidden transition-all duration-300 hover:shadow-elegant hover:-translate-y-1">
									<div className="relative overflow-hidden aspect-[16/9]">
										<OptimizedImage
											src={article.imageUrl}
											alt={article.title}
											className="h-full w-full transition-transform duration-500 group-hover:scale-105"
											objectFit="cover"
											sizes="(max-width: 768px) 100vw, 50vw"
											width={768}
											height={432}
											quality={70}
											srcsetWidths={CARD_SRCSET_WIDTHS}
										/>
									</div>
									<div className="flex flex-grow flex-col p-6 lg:p-8">
										<h3 className="mb-3 text-2xl font-bold text-brand-text leading-tight">
											<Link to={`/blog/${article.slug}`} className="hover:text-apple-blue transition-colors">
												{article.title}
											</Link>
										</h3>
										<p className="flex-grow text-brand-text-muted leading-relaxed mb-6">
											{article.excerpt}
										</p>
										<Link 
											to={`/blog/${article.slug}`}
											className="inline-flex items-center text-sm font-bold text-apple-blue hover:underline"
										>
											Baca Selengkapnya
											<ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-1" />
										</Link>
									</div>
								</article>
							</FadeInView>
						))
					)}
				</div>

				<FadeInView className="mt-12 text-center">
					<Button
						asChild
						size="lg"
						variant="outline"
						className="min-w-[200px]"
					>
						<Link to="/blog">
							<BookOpen className="mr-2 h-5 w-5" /> Lihat Semua Artikel
						</Link>
					</Button>
				</FadeInView>
			</Container>
		</section>
	);
}
