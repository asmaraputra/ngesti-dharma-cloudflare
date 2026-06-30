import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, BookOpen } from "lucide-react";
import { Container } from "@/components/Container";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { fadeUp, entranceTransition } from "@/lib/motion";
import type { DigitalBook } from "@shared/types";

const fadeInTransition = entranceTransition;
const fadeInProps = fadeUp;

const STITCH_CARD_SHADOW =
	"shadow-[0_10px_30px_-10px_rgba(120,0,0,0.08)]";

interface HomeBooksSectionProps {
	books: DigitalBook[];
	isLoading: boolean;
	isError?: boolean;
	onRetry?: () => void;
}

export function HomeBooksSection({
	books,
	isLoading,
	isError = false,
	onRetry,
}: HomeBooksSectionProps) {
	return (
		<section
			className="bg-brand-surface-muted/55 py-16 md:py-24"
			aria-labelledby="books-heading"
		>
			<Container>
				<motion.div
					{...fadeInProps}
					transition={fadeInTransition}
					className="mb-12 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end"
				>
					<div className="max-w-2xl">
						<h2
							id="books-heading"
							className="mb-4 font-display text-4xl tracking-tight text-brand-primary md:text-5xl"
						>
							Pustaka Digital
						</h2>
						<p className="text-lg text-brand-text-muted">
							Koleksi literatur suci dan buku panduan spiritual yang dapat diakses
							secara digital.
						</p>
					</div>
					<Link
						to="/buku"
						className="hidden items-center gap-1 border-b border-brand-accent pb-1 text-sm font-semibold uppercase tracking-widest text-brand-primary transition-colors duration-300 hover:text-brand-accent md:inline-flex"
					>
						Lihat Semua Koleksi
						<ArrowRight className="h-4 w-4" />
					</Link>
				</motion.div>

				<div
					className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6"
					aria-busy={isLoading}
					aria-live="polite"
				>
					{isLoading ? (
						Array.from({ length: 4 }, (_, index) => (
							<Skeleton key={index} className="aspect-[2/3] rounded-lg" />
						))
					) : isError ? (
						<div className="col-span-full rounded-lg border border-destructive/20 bg-destructive/5 px-6 py-12 text-center">
							<AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
							<p className="text-brand-text-muted">
								Gagal memuat buku. Periksa koneksi dan coba lagi.
							</p>
							{onRetry && (
								<Button className="mt-5" onClick={onRetry}>
									Coba Lagi
								</Button>
							)}
						</div>
					) : books.length === 0 ? (
						<div className="col-span-full rounded-lg border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-12 text-center">
							<BookOpen className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
							<p className="text-brand-text-muted">
								Belum ada buku digital. Koleksi akan tampil di sini.
							</p>
							<Button asChild variant="outline" className="mt-5">
								<Link to="/buku">Lihat Pustaka</Link>
							</Button>
						</div>
					) : (
						books.map((book, index) => (
							<motion.div
								key={book.slug}
								{...fadeInProps}
								transition={{ ...fadeInTransition, delay: index * 0.08 }}
							>
								<Link
									to={`/buku/${book.slug}`}
									className="group block cursor-pointer"
								>
									<div
										className={`relative mb-4 aspect-[2/3] overflow-hidden rounded-lg border border-brand-surface-muted ${STITCH_CARD_SHADOW}`}
									>
										<OptimizedImage
											src={book.coverUrl}
											alt={book.title}
											className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105"
											objectFit="cover"
											width={400}
											height={600}
											sizes="(max-width: 768px) 45vw, 25vw"
											quality={75}
											priority={false}
										/>
										<div className="absolute inset-0 bg-black/10 transition-colors duration-300 group-hover:bg-transparent" />
									</div>
									<h3 className="mb-1 line-clamp-2 font-display text-base font-semibold text-brand-primary md:text-lg">
										{book.title}
									</h3>
									{book.author && (
										<p className="line-clamp-1 text-sm text-brand-text-muted">
											{book.author}
										</p>
									)}
								</Link>
							</motion.div>
						))
					)}
				</div>

				<div className="mt-8 text-center md:hidden">
					<Link
						to="/buku"
						className="inline-flex items-center gap-1 border-b border-brand-accent pb-1 text-sm font-semibold uppercase tracking-widest text-brand-primary"
					>
						Lihat Semua Koleksi
						<ArrowRight className="h-4 w-4" />
					</Link>
				</div>
			</Container>
		</section>
	);
}