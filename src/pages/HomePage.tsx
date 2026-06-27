import {
	lazy,
	Suspense,
	useState,
	useEffect,
	useMemo,
	useCallback,
} from "react";
import { Link } from "react-router-dom";
import { LazyGoogleMap } from "@/components/LazyGoogleMap";
import { motion } from "framer-motion";
import { fadeUp, entranceTransition, staggerContainer, staggerItem } from "@/lib/motion";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Camera, MapPin, Check, Library } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import OrnamentalDivider from "@/components/OrnamentalDivider";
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
import { SEO } from "@/components/SEO";
import { JsonLd } from "@/components/JsonLd";
import { organizationSchema } from "@/lib/structured-data";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { UpcomingEventsSection } from "@/components/home/UpcomingEventsSection";

import type { Article, ArticleListResponse, GalleryImage, BookListResponse } from "@shared/types";

const HomeLightbox = lazy(() => import("@/components/home/HomeLightbox"));
const R2_BASE_URL = "https://img.ngesti-dharma.com";
const GOOGLE_MAPS_URL = "https://maps.app.goo.gl/1EJ7Ut9sCFP8bN2YA";
const GOOGLE_MAPS_EMBED_URL =
	"https://www.google.com/maps?q=Pura%20Ngesti%20Dharma%20Dusun%20Sumberjo%20Desa%20Jambewangi%20Sempu%20Banyuwangi&output=embed";
const heroImage = `${R2_BASE_URL}/body/Sunrise-NgestiDharma.webp`;
const HOME_ARTICLES_LIMIT = 4;
const HOME_BOOKS_LIMIT = 4;
// Aliases for local usage — consumed from shared motion lib.
const fadeInTransition = entranceTransition;
const fadeInProps = fadeUp;

const HOME_GALLERY_MASONRY = [
	// Left top
	"md:col-start-1 md:col-span-4 md:row-start-1 md:row-span-3",
	// Center hero
	"md:col-start-5 md:col-span-6 md:row-start-1 md:row-span-4",
	// Right top
	"md:col-start-11 md:col-span-2 md:row-start-1 md:row-span-2",
	// Right tall
	"md:col-start-11 md:col-span-2 md:row-start-3 md:row-span-4",
	// Left bottom
	"md:col-start-1 md:col-span-4 md:row-start-4 md:row-span-3",
	// Bottom center left
	"md:col-start-5 md:col-span-3 md:row-start-5 md:row-span-2",
	// Bottom center right
	"md:col-start-8 md:col-span-3 md:row-start-5 md:row-span-2",
] as const;

const FALLBACK_GALLERY_IMAGES: Array<Pick<GalleryImage, "src" | "alt">> = [
	{
		src: `${R2_BASE_URL}/body/sunrise2-ngestidharma.webp`,
		alt: "Pura Ngesti Dharma",
	},
	{ src: `${R2_BASE_URL}/body/hero-image1.jpg`, alt: "Pura Ngesti Dharma" },
	{ src: `${R2_BASE_URL}/body/hero-image3.jpg`, alt: "Upacara di Pura" },
];

type HomeMasonryTile = {
	key: string;
	src: string;
	alt: string;
	title?: string;
};

function buildHomeMasonryTiles(images: GalleryImage[]): HomeMasonryTile[] {
	const sourceList: Array<Pick<GalleryImage, "id" | "src" | "alt" | "title">> =
		images.length > 0
			? images
			: FALLBACK_GALLERY_IMAGES.map((img, index) => ({
					id: `fallback-${index}`,
					src: img.src,
					alt: img.alt,
				}));

	return Array.from({ length: HOME_GALLERY_MASONRY.length }, (_, index) => {
		const img = sourceList[index % sourceList.length];
		return {
			key: `${img.id}-${index}`,
			src: img.src,
			alt: img.alt || "Foto galeri",
			title: (img as GalleryImage).title || '',
		};
	});
}
const ArticleCardSkeleton = () => (
	<Card className="overflow-hidden h-full flex flex-col">
		<Skeleton className="w-full h-64" />
		<CardContent className="p-6 flex-grow">
			<Skeleton className="h-8 w-3/4 mb-4" />
			<Skeleton className="h-4 w-full mb-2" />
			<Skeleton className="h-4 w-full mb-2" />
			<Skeleton className="h-4 w-2/3" />
		</CardContent>
		<CardFooter className="p-6 pt-0">
			<Skeleton className="h-6 w-1/3" />
		</CardFooter>
	</Card>
);
export function HomePage() {
	const [lightboxIndex, setLightboxIndex] = useState(-1);
	// Fire content queries as soon as the component mounts. The original 500 ms
	// delay-after-load strategy was intended to defer non-critical API fetches
	// until after the hero paint, but it pushed gallery/article images to 2.6 s+
	// which degraded Speed Index. The hero is painted by the server-injected meta
	// + Vite preload tag, so API data is no longer on the critical path. (PERF-M14)
	const contentQueriesEnabled = true;

	const { data: articlesResponse, isPending: isArticlesLoading } = useQuery({
		queryKey: queryKeys.articles.list({ limit: HOME_ARTICLES_LIMIT }),
		queryFn: () =>
			api<ArticleListResponse>(`/api/v1/articles?limit=${HOME_ARTICLES_LIMIT}`),
		staleTime: 5 * 60 * 1000,
		enabled: contentQueriesEnabled,
	});

	const { data: galleryPreview = [], isPending: isGalleryLoading } = useQuery({
		queryKey: queryKeys.gallery.list({ limit: 8, random: true }),
		queryFn: () => api<GalleryImage[]>("/api/v1/gallery?random=1&limit=8"),
		staleTime: 10 * 60 * 1000,
		refetchOnWindowFocus: false, // random results should not reshuffle when user returns to tab (PERF-M3)
		enabled: contentQueriesEnabled,
	});

	const { data: booksResponse, isPending: isBooksLoading } = useQuery({
		queryKey: queryKeys.books.list({ page: 1, limit: 4 }),
		queryFn: () => api<BookListResponse>("/api/v1/books?limit=4"),
		staleTime: 5 * 60 * 1000,
		enabled: contentQueriesEnabled,
	});

	const articles = articlesResponse?.items ?? [];
	const homeBooks = booksResponse?.items ?? [];

	const masonryTiles = useMemo(
		() => buildHomeMasonryTiles(galleryPreview),
		[galleryPreview],
	);

	// Scroll to top on mount (fix navigation scroll position)
	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	// Lightbox slides
	const lightboxSlides = useMemo(
		() => masonryTiles.map((image) => ({ src: image.src, alt: image.alt, title: image.title || '', description: image.alt })),
		[masonryTiles],
	);

	const handleImageClick = useCallback((index: number) => {
		setLightboxIndex(index);
	}, []);

	return (
		<div className="bg-brand-background font-sans">
			<SEO
				titleAbsolute="Pura Ngesti Dharma - Tempat Suci Spiritual"
				canonical="/"
			/>
			<JsonLd data={organizationSchema()} />
			<section
				id="hero"
				className="relative h-[56vh] sm:h-[68vh] md:h-[82vh] min-h-[420px] sm:min-h-[520px] md:min-h-[620px] flex items-start justify-start text-left text-white overflow-hidden"
				aria-label="Hero section"
			>
				{/* Vignette ringan: cukup untuk teks terbaca di kiri atas, foto terbuka di kanan & bawah */}
				<div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-transparent z-10" />
				<div className="absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-transparent z-10" />
				<div className="absolute inset-0">
					<OptimizedImage
						src={heroImage}
						alt="Pemandangan matahari terbit di Pura Ngesti Dharma Sumberjo, Banyuwangi"
						priority={true}
						className="absolute inset-0 w-full h-full"
						objectFit="cover"
						sizes="100vw"
						width={1920}
						height={1080}
					/>
				</div>

				{/* Panel kecil di pojok kiri atas — frosted glass tipis + saffron accent */}
				<Container className="relative z-20 pt-6 sm:pt-8 md:pt-10">
					{/* Panel compact — lebar dibatasi konten heading, bukan deskripsi */}
					<div className="max-w-[360px] sm:max-w-[400px] rounded-lg border-l-4 border-l-brand-saffron border border-white/15 bg-black/35 backdrop-blur-sm px-3 py-3 sm:px-5 sm:py-4 shadow-floating">
						<h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold leading-[1.08] tracking-tight drop-shadow-sm">
							<span className="block">Harmoni Spiritual di</span>
							<span className="block">Jantung Banyuwangi.</span>
						</h1>
						<p className="mt-2 sm:mt-2.5 text-[11px] sm:text-sm text-white/85 drop-shadow-sm leading-snug">
							Tempat suci umat Hindu di Sumberjo, Banyuwangi.<br />
							Temukan kedamaian, pelajari tradisi, dan jadilah<br />
							bagian dari komunitas kami.
						</p>

						<div className="mt-3 flex flex-wrap items-center gap-2">
							<Button
								asChild
								size="sm"
								className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors rounded-full px-4 h-7 text-[11px] sm:text-xs shadow-floating"
							>
								<Link to="/about">Jadwal Sembahyang</Link>
							</Button>
							<Button
								asChild
								size="sm"
								variant="outline"
								className="rounded-full border-white/50 bg-white/10 text-white hover:bg-white/20 hover:text-white px-4 h-7 text-[11px] sm:text-xs"
							>
								<a
									href={GOOGLE_MAPS_URL}
									target="_blank"
									rel="noopener noreferrer"
								>
									Lokasi Kami
								</a>
							</Button>
						</div>
					</div>
				</Container>

			</section>
			{/* About Section */}
				<section className="py-16 md:py-24" aria-label="Tentang Pura Kami">
					<Container className="grid md:grid-cols-2 gap-10 md:gap-12 items-center">
						<motion.div {...fadeInProps} transition={fadeInTransition}>
							<OptimizedImage
								src={`${R2_BASE_URL}/body/hero-image3.jpg`}
								alt="Upacara di Pura"
								className="rounded-2xl shadow-elegant w-full h-auto aspect-[4/3]"
								objectFit="cover"
								sizes="(max-width: 768px) 100vw, 50vw"
								width={1200}
								height={900}
							/>
						</motion.div>
						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="rounded-xl border border-brand-accent/15 bg-brand-surface p-6 sm:p-8 shadow-soft"
						>
							<SectionHeading>Tentang Pura Kami</SectionHeading>
							<p className="text-lg text-brand-text-muted mb-4 leading-relaxed">
								Pura Ngesti Dharma adalah tempat suci yang didedikasikan untuk
								pemujaan Ida Sang Hyang Widhi Wasa dalam berbagai
								manifestasi-Nya. Didirikan dengan semangat gotong royong, pura
								ini menjadi pusat kegiatan spiritual, budaya, dan sosial bagi
								masyarakat sekitar.
							</p>
							<p className="text-lg text-brand-text-muted mb-8 leading-relaxed">
								Kami berkomitmen untuk melestarikan ajaran Dharma dan tradisi
								Hindu, sambil membuka diri terhadap dunia untuk berbagi
								nilai-nilai universal tentang kedamaian dan keharmonisan.
							</p>
							<Button
								asChild
								size="lg"
								className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors duration-300 rounded-full px-7"
							>
								<Link to="/about">
									Pelajari Lebih Lanjut <ArrowRight className="ml-2 h-5 w-5" />
								</Link>
							</Button>
						</motion.div>
					</Container>
				</section>

				<UpcomingEventsSection />

				{/* Articles Preview */}
				<section
					className="py-16 md:py-24 bg-brand-surface-muted/55"
					aria-labelledby="articles-heading"
				>
					<Container>
						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="mb-12 text-center md:text-left"
						>
							<SectionHeading id="articles-heading">
								Artikel & Wawasan
							</SectionHeading>
							<p className="text-lg text-brand-text-muted max-w-2xl md:mx-0 mx-auto">
								Jelajahi tulisan-tulisan tentang filosofi, upacara, dan
								kehidupan spiritual di Pura Ngesti Dharma.
							</p>
						</motion.div>
						<div
							className="grid md:grid-cols-2 gap-8"
							aria-busy={isArticlesLoading}
							aria-live="polite"
						>
							{!contentQueriesEnabled || isArticlesLoading ? (
								<>
									{Array.from({ length: HOME_ARTICLES_LIMIT }, (_, index) => (
										<ArticleCardSkeleton key={index} />
									))}
								</>
							) : (
								articles.map((article, index) => (
									<motion.div
										key={article.slug}
										{...fadeInProps}
										transition={{ ...fadeInTransition, delay: index * 0.1 }}
									>
										<Card className="overflow-hidden h-full flex flex-col group transition-[transform,box-shadow] duration-300 hover:shadow-elegant hover:-translate-y-1 border border-brand-accent/15 bg-brand-surface rounded-none sm:rounded-xl">
											<CardHeader className="p-0">
												<OptimizedImage
													src={article.imageUrl}
													alt={article.title}
													className="w-full h-64"
													objectFit="cover"
													sizes="(max-width: 768px) 100vw, 50vw"
													width={1200}
													height={720}
												/>
											</CardHeader>
											<CardContent className="p-6 flex-grow">
												<CardTitle className="text-2xl font-display mb-2 group-hover:text-brand-accent transition-colors">
													<Link to={`/blog/${article.slug}`}>
														{article.title}
													</Link>
												</CardTitle>
												<p className="text-brand-text-muted">
													{article.excerpt}
												</p>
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
							className="text-center mt-12"
						>
							<Button
								asChild
								size="lg"
								variant="outline"
								className="border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-brand-text transition-colors duration-300"
							>
								<Link to="/blog">
									<BookOpen className="mr-2 h-5 w-5" /> Lihat Semua Artikel
								</Link>
							</Button>
						</motion.div>
					</Container>
				</section>
				{/* Books Preview */}
				<section
					className="py-16 md:py-24 bg-brand-background"
					aria-labelledby="books-heading"
				>
					<Container>
						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="text-center mb-12"
						>
							<SectionHeading id="books-heading" center>
								Pustaka Digital
							</SectionHeading>
							<p className="text-lg text-brand-text-muted max-w-2xl mx-auto">
								Koleksi buku dan kitab suci untuk dibaca secara daring maupun luring.
							</p>
						</motion.div>
						<div
							className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6"
							aria-busy={isBooksLoading}
							aria-live="polite"
						>
							{!contentQueriesEnabled || isBooksLoading ? (
								<>
									{Array.from({ length: 4 }, (_, index) => (
										<Skeleton key={index} className="aspect-[3/4] rounded-xl" />
									))}
								</>
							) : (
								homeBooks.map((book, index) => (
									<motion.div
										key={book.slug}
										{...fadeInProps}
										transition={{ ...fadeInTransition, delay: index * 0.08 }}
									>
										<Link
											to={`/buku/${book.slug}`}
											className="group block overflow-hidden rounded-xl border border-brand-accent/15 bg-brand-surface shadow-soft transition-transform hover:-translate-y-1"
										>
											<div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
												<OptimizedImage
													src={book.coverUrl}
													alt={book.title}
													className="h-full w-full transition-transform duration-500 group-hover:scale-105"
													objectFit="cover"
													priority={index < 2}
												/>
											</div>
											<div className="p-3 md:p-4">
												<h3 className="font-display text-sm md:text-base font-bold text-brand-text line-clamp-2 leading-tight">
													{book.title}
												</h3>
												{book.author && (
													<p className="text-xs text-brand-text-muted mt-1 line-clamp-1">
														{book.author}
													</p>
												)}
											</div>
										</Link>
									</motion.div>
								))
							)}
						</div>
						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="text-center mt-12"
						>
							<Button
								asChild
								size="lg"
								variant="outline"
								className="border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-brand-text transition-colors duration-300"
							>
								<Link to="/buku">
									<BookOpen className="mr-2 h-5 w-5" /> Jelajahi Pustaka
								</Link>
							</Button>
						</motion.div>
					</Container>
				</section>
				{/* Gallery Preview - Masonry */}
				<section
					className="py-16 md:py-24 bg-brand-surface-muted/55"
					aria-labelledby="gallery-heading"
				>
					<Container>
						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="text-center mb-10"
						>
							<SectionHeading id="gallery-heading" center>
								Galeri Kegiatan
							</SectionHeading>
							<p className="mt-4 text-lg text-brand-text-muted max-w-2xl mx-auto">
								Momen-momen berharga dari berbagai upacara dan kegiatan di pura
								kami.
							</p>
						</motion.div>

						<div aria-busy={isGalleryLoading} aria-live="polite">
							{!contentQueriesEnabled || isGalleryLoading ? (
								<div className="grid grid-cols-2 md:grid-cols-12 gap-3 md:gap-4 md:[grid-auto-rows:90px] md:grid-flow-dense">
									{HOME_GALLERY_MASONRY.map((layout, index) => (
										<div
											key={layout}
											className={`relative overflow-hidden rounded-xl border border-brand-accent/15 bg-brand-surface shadow-soft aspect-[16/10] md:aspect-auto ${index >= 6 ? "hidden md:block" : ""} ${layout}`}
											aria-hidden="true"
										>
											<Skeleton className="absolute inset-0" />
											<span className="sr-only">
												Loading foto galeri {index + 1}
											</span>
										</div>
									))}
								</div>
							) : (
								<div className="grid grid-cols-2 md:grid-cols-12 gap-3 md:gap-4 md:[grid-auto-rows:90px] md:grid-flow-dense">
									{masonryTiles.map((image, index) => (
										<button
											key={image.key}
											type="button"
											onClick={() => handleImageClick(index)}
											aria-label={image.alt || `Lihat foto galeri ${index + 1}`}
											className={`group relative overflow-hidden rounded-xl border border-brand-accent/15 bg-brand-surface shadow-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 aspect-[16/10] md:aspect-auto ${index >= 6 ? "hidden md:block" : ""} ${HOME_GALLERY_MASONRY[index]}`}
										>
											<OptimizedImage
												src={image.src}
												alt={image.alt}
												className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
												objectFit="cover"
												width={1200}
												height={750}
												sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
											/>
											<div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
										</button>
									))}
								</div>
							)}
						</div>

						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="text-center mt-12"
						>
							<Button
								asChild
								size="lg"
								className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors duration-300"
							>
								<Link to="/gallery">
									<Camera className="mr-2 h-5 w-5" /> Jelajahi Galeri
								</Link>
							</Button>
						</motion.div>
					</Container>
				</section>

				{/* Location Section */}
				<section
					className="py-16 md:py-24 bg-brand-surface-muted/55"
					aria-labelledby="location-heading"
				>
					<Container>
						<motion.div
							{...fadeInProps}
							transition={fadeInTransition}
							className="text-center mb-12"
						>
							<SectionHeading id="location-heading" center>
								Lokasi & Informasi
							</SectionHeading>
							<p className="text-lg text-brand-text-muted max-w-2xl mx-auto">
								Temukan pura kami dan ketahui informasi penting sebelum
								berkunjung.
							</p>
						</motion.div>

						<div className="grid lg:grid-cols-2 gap-10 items-start lg:items-stretch">
							<motion.div
								{...fadeInProps}
								transition={fadeInTransition}
								className="h-full"
							>
								<div className="rounded-xl overflow-hidden border border-brand-accent/15 shadow-elegant bg-brand-surface h-full">
					<div className="relative aspect-[16/10] w-full lg:aspect-auto lg:h-full lg:min-h-[420px]">
						{/* LazyGoogleMap defers loading the 433 KB of Google Maps scripts until
						    the user clicks "Tampilkan Peta". This prevents Maps from inflating
						    Speed Index by continuing to load map tiles up to 4 s after navigation.
						    The iframe is kept here inside the same container; only the src is
						    swapped in on user interaction. (PERF-M13) */}
						<LazyGoogleMap
							src={GOOGLE_MAPS_EMBED_URL}
							title="Peta Lokasi Pura Ngesti Dharma"
						/>
					</div>
								</div>
							</motion.div>

							<motion.div
								{...fadeInProps}
								transition={{ ...fadeInTransition, delay: 0.1 }}
								className="h-full"
							>
								<div className="bg-brand-surface rounded-xl border border-brand-accent/15 shadow-elegant p-6 md:p-8 h-full flex flex-col">
									<div className="space-y-8">
										<div>
											<h3 className="text-2xl font-display text-brand-text mb-3">
												Alamat
											</h3>
											<div className="flex gap-3 text-brand-text-muted">
												<MapPin className="h-5 w-5 text-brand-accent mt-1 flex-shrink-0" />
												<p>
													Pura Ngesti Dharma, Dusun Sumberjo, Desa Jambewangi,
													Kec. Sempu, Kab. Banyuwangi
												</p>
											</div>
										</div>

										<div>
											<h3 className="text-2xl font-display text-brand-text mb-4">
												Etika Berkunjung
											</h3>
											<div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-brand-text-muted">
												{[
													"Berpakaian sopan",
													"Menjaga kesucian",
													"Menjaga kebersihan",
													"Menghormati upacara",
												].map((item) => (
													<div key={item} className="flex items-center gap-3">
														<span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-accent/15">
															<Check className="h-4 w-4 text-brand-accent" />
														</span>
														<span>{item}</span>
													</div>
												))}
											</div>
										</div>
									</div>

									<div className="mt-auto pt-8">
										<Button
											asChild
											size="lg"
											className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors rounded-full px-7"
										>
											<a
												href={GOOGLE_MAPS_URL}
												target="_blank"
												rel="noopener noreferrer"
											>
												Buka Rute di Google Maps
											</a>
										</Button>
									</div>
								</div>
							</motion.div>
						</div>
					</Container>
				</section>
			{/* Lightbox */}
			<Suspense fallback={null}>
				<HomeLightbox
					open={lightboxIndex >= 0}
					index={lightboxIndex}
					slides={lightboxSlides}
					onClose={() => setLightboxIndex(-1)}
				/>
			</Suspense>

		</div>
	);
}
