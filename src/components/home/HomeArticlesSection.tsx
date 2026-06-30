import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, BookOpen, FileText } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { fadeUp, entranceTransition } from "@/lib/motion";
import type { Article } from "@shared/types";

const fadeInTransition = entranceTransition;
const fadeInProps = fadeUp;

const STITCH_CARD_SHADOW =
	"shadow-[0_10px_30px_-10px_rgba(120,0,0,0.08)]";

interface HomeArticlesSectionProps {
	articles: Article[];
	isLoading: boolean;
	isError?: boolean;
	onRetry?: () => void;
	limit?: number;
}

function ArticleCardSkeleton() {
	return (
		<Card className="flex h-full flex-col overflow-hidden">
			<Skeleton className="h-64 w-full" />
			<CardContent className="flex-grow p-6">
				<Skeleton className="mb-4 h-8 w-3/4" />
				<Skeleton className="mb-2 h-4 w-full" />
				<Skeleton className="mb-2 h-4 w-full" />
				<Skeleton className="h-4 w-2/3" />
			</CardContent>
			<CardFooter className="p-6 pt-0">
				<Skeleton className="h-6 w-1/3" />
			</CardFooter>
		</Card>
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
				<motion.div
					{...fadeInProps}
					transition={fadeInTransition}
					className="mb-12 text-center"
				>
					<SectionHeading id="articles-heading" center>
						Artikel & Wawasan
					</SectionHeading>
					<p className="mx-auto max-w-2xl text-lg text-brand-text-muted">
						Kumpulan pemikiran, ajaran, dan refleksi untuk membimbing perjalanan
						spiritual Anda sehari-hari.
					</p>
				</motion.div>

				<div
					className="grid gap-8 md:grid-cols-2"
					aria-busy={isLoading}
					aria-live="polite"
				>
					{isLoading ? (
						Array.from({ length: limit }, (_, index) => (
							<ArticleCardSkeleton key={index} />
						))
					) : isError ? (
						<div className="col-span-full rounded-lg border border-destructive/20 bg-destructive/5 px-6 py-12 text-center">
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
						<div className="col-span-full rounded-lg border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-12 text-center">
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
							<motion.div
								key={article.slug}
								{...fadeInProps}
								transition={{ ...fadeInTransition, delay: index * 0.1 }}
							>
								<Card
									className={`group flex h-full flex-col overflow-hidden rounded-lg border border-brand-surface-muted bg-brand-surface transition-[transform,box-shadow] duration-300 hover:-translate-y-1 ${STITCH_CARD_SHADOW}`}
								>
									<CardHeader className="p-0">
										<OptimizedImage
											src={article.imageUrl}
											alt={article.title}
											className="h-64 w-full"
											objectFit="cover"
											sizes="(max-width: 768px) 100vw, 50vw"
											width={1200}
											height={720}
										/>
									</CardHeader>
									<CardContent className="flex-grow p-6">
										<CardTitle className="mb-2 font-display text-2xl transition-colors group-hover:text-brand-accent">
											<Link to={`/blog/${article.slug}`}>{article.title}</Link>
										</CardTitle>
										<p className="text-brand-text-muted">{article.excerpt}</p>
									</CardContent>
									<CardFooter className="p-6 pt-0">
										<Button
											asChild
											variant="link"
											className="p-0 text-brand-accent hover:text-brand-accent-hover"
										>
											<Link to={`/blog/${article.slug}`}>
												Baca Selengkapnya{" "}
												<ArrowRight className="ml-2 h-4 w-4" />
											</Link>
										</Button>
									</CardFooter>
								</Card>
							</motion.div>
						))
					)}
				</div>

				<motion.div
					{...fadeInProps}
					transition={fadeInTransition}
					className="mt-12 text-center"
				>
					<Button
						asChild
						size="lg"
						variant="outline"
						className="border-brand-accent text-brand-accent transition-colors duration-300 hover:bg-brand-accent hover:text-brand-text"
					>
						<Link to="/blog">
							<BookOpen className="mr-2 h-5 w-5" /> Lihat Semua Artikel
						</Link>
					</Button>
				</motion.div>
			</Container>
		</section>
	);
}