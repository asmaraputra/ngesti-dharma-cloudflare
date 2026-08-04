import { Link } from "react-router-dom";
import { AlertCircle, BookOpen, Download } from "lucide-react";
import { Container } from "@/components/Container";
import { FadeInView } from "@/components/FadeInView";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { CARD_SRCSET_WIDTHS } from "@/lib/image-transform";
import { cn } from "@/lib/utils";
import type { DigitalBook } from "@shared/types";

/** Cascade offsets — fan of covers matching redesign reference */
const CASCADE = [
	{ rotate: "-14deg", x: "0%", y: "8%", z: 10, scale: 0.92 },
	{ rotate: "2deg", x: "22%", y: "0%", z: 30, scale: 1 },
	{ rotate: "12deg", x: "48%", y: "14%", z: 20, scale: 0.95 },
	{ rotate: "20deg", x: "56%", y: "4%", z: 15, scale: 0.9 },
] as const;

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
	const displayBooks = books.slice(0, 4);

	return (
		<section
			className="relative overflow-hidden bg-brand-surface-muted/70 py-16 md:py-24"
			aria-labelledby="books-heading"
		>
			{/* Soft wood-like grain hint — pure CSS, no asset */}
			<div
				className="pointer-events-none absolute inset-0 opacity-[0.35]"
				aria-hidden
				style={{
					backgroundImage:
						"repeating-linear-gradient(90deg, transparent, transparent 48px, rgba(120,0,0,0.025) 48px, rgba(120,0,0,0.025) 49px)",
				}}
			/>

			<Container className="relative">
				{isLoading ? (
					<div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-8">
						<div className="space-y-5">
							<Skeleton className="h-7 w-36 rounded-full" />
							<Skeleton className="h-12 w-4/5" />
							<Skeleton className="h-5 w-full max-w-md" />
							<Skeleton className="h-5 w-3/4 max-w-sm" />
							<div className="flex gap-3 pt-2">
								<Skeleton className="h-12 w-36 rounded-full" />
								<Skeleton className="h-12 w-36 rounded-full" />
							</div>
						</div>
						<div className="relative mx-auto h-72 w-full max-w-lg sm:h-80 lg:h-[26rem]">
							{Array.from({ length: 3 }, (_, i) => (
								<Skeleton
									key={i}
									className="absolute aspect-[2/3] w-[38%] rounded-md"
									style={{
										left: `${i * 22}%`,
										top: `${i * 6}%`,
										transform: `rotate(${(i - 1) * 8}deg)`,
									}}
								/>
							))}
						</div>
					</div>
				) : isError ? (
					<div
						className="rounded-lg border border-destructive/20 bg-destructive/5 px-6 py-12 text-center"
						data-nosnippet
						role="alert"
					>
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
					<div className="rounded-lg border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-12 text-center">
						<BookOpen className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
						<p className="text-brand-text-muted">
							Belum ada buku digital. Koleksi akan tampil di sini.
						</p>
						<Button asChild variant="outline" className="mt-5">
							<Link to="/buku">Lihat Pustaka</Link>
						</Button>
					</div>
				) : (
					<div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-6 xl:gap-10">
						{/* Copy + CTAs — left */}
						<FadeInView className="order-2 max-w-lg lg:order-1">
							<span className="mb-5 inline-flex items-center rounded-full border border-brand-accent/50 px-3.5 py-1 text-2xs font-semibold uppercase tracking-[0.18em] text-brand-accent">
								Pustaka Digital
							</span>
							<h2
								id="books-heading"
								className="mb-5 font-display text-4xl tracking-tight text-brand-text md:text-5xl lg:text-[3.25rem] lg:leading-[1.1]"
							>
								Buku &amp;{" "}
								<span className="underline decoration-brand-accent decoration-2 underline-offset-[0.18em]">
									Naskah Suci
								</span>
							</h2>
							<p className="mb-8 text-base leading-relaxed text-brand-text-muted md:text-lg">
								Baca naskah suci, lontar, dan buku spiritual pilihan secara
								daring. Akses lengkap pustaka warisan Pura Ngesti Dharma kapan
								saja.
							</p>
							<div className="flex flex-wrap items-center gap-3">
								<Button
									asChild
									size="lg"
									className="rounded-full bg-brand-primary px-6 text-white shadow-soft hover:bg-brand-primary-hover"
								>
									<Link to="/buku">
										<BookOpen className="h-4 w-4" />
										Buka Pustaka
									</Link>
								</Button>
								<Button
									asChild
									size="lg"
									variant="outline"
									className="rounded-full border-brand-primary/35 bg-transparent text-brand-primary hover:bg-brand-primary/5 hover:text-brand-primary"
								>
									<Link to="/buku/offline">
										<Download className="h-4 w-4" />
										Baca Offline
									</Link>
								</Button>
							</div>
						</FadeInView>

						{/* Cascading covers — right */}
						<FadeInView
							delayMs={100}
							className="order-1 lg:order-2"
						>
							<div
								className="relative mx-auto h-72 w-full max-w-md sm:h-80 sm:max-w-lg lg:mx-0 lg:h-[26rem] lg:max-w-none"
								aria-label="Pratinjau sampul pustaka"
							>
								{displayBooks.map((book, index) => {
									const pose = CASCADE[index] ?? CASCADE[CASCADE.length - 1];
									return (
										<Link
											key={book.slug}
											to={`/buku/${book.slug}`}
											className="group absolute aspect-[2/3] w-[42%] origin-bottom animate-cover-enter motion-reduce:animate-none motion-reduce:opacity-100 focus-visible:z-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2"
											style={{
												animationDelay: `${index * 120}ms`,
												left: pose.x,
												top: pose.y,
												zIndex: pose.z,
												transform: `rotate(${pose.rotate}) scale(${pose.scale})`,
											}}
											title={book.title}
										>
											<div
												className={cn(
													"relative h-full w-full overflow-hidden rounded-md border border-brand-text/5 bg-brand-surface",
													"shadow-[0_18px_40px_-12px_rgba(35,28,21,0.35)] ring-1 ring-black/5",
													"transition-[transform,box-shadow] duration-300 ease-smooth",
													"group-hover:z-40 group-hover:scale-105 group-hover:shadow-[0_24px_48px_-10px_rgba(35,28,21,0.4)]",
													"group-active:scale-95",
												)}
											>
												<OptimizedImage
													src={book.coverUrl}
													alt={book.title}
													className="absolute inset-0 h-full w-full"
													objectFit="cover"
													width={320}
													height={480}
													sizes="(max-width: 768px) 40vw, 18vw"
													quality={70}
													srcsetWidths={CARD_SRCSET_WIDTHS}
												/>
												<span
													className="pointer-events-none absolute inset-y-0 right-0 w-[3px] bg-gradient-to-l from-black/15 to-transparent"
													aria-hidden
												/>
											</div>
											<span className="sr-only">{book.title}</span>
										</Link>
									);
								})}
							</div>
						</FadeInView>
					</div>
				)}
			</Container>
		</section>
	);
}
