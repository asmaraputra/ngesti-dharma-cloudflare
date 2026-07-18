import {
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Container } from "@/components/Container";
import { OptimizedImage } from "@/components/OptimizedImage";
import SectionHeading from "@/components/SectionHeading";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { ExpandableGallery } from "@/components/ui/gallery-animation";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import {
	CARD_SRCSET_WIDTHS,
	getTransformUrl,
	isTransformableUrl,
	isTransformEnabled,
} from "@/lib/image-transform";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import type { GalleryImage, PaginationInfo } from "@shared/types";

const ZoomLightbox = lazy(() => import("@/components/media/ZoomLightbox"));

interface GalleryListResponse {
	items: GalleryImage[];
	pagination: PaginationInfo;
}

type PaginationItem = number | "start-ellipsis" | "end-ellipsis";
type LightboxSource = "top" | "collection";

const PAGE_SIZE = 10;
const TOP_MOMENTS_LIMIT = 5;
const GALLERY_TILE_LAYOUTS = [
	"col-span-2 aspect-[16/10] md:col-span-7 md:row-span-3 md:aspect-auto",
	"aspect-[4/5] md:col-span-5 md:row-span-2 md:aspect-auto",
	"aspect-[4/5] md:col-span-5 md:row-span-2 md:aspect-auto",
	"col-span-2 aspect-[16/10] md:col-span-4 md:row-span-2 md:aspect-auto",
	"aspect-[4/5] md:col-span-4 md:row-span-2 md:aspect-auto",
	"aspect-[4/5] md:col-span-4 md:row-span-2 md:aspect-auto",
	"col-span-2 aspect-[16/10] md:col-span-5 md:row-span-2 md:aspect-auto",
	"aspect-[4/5] md:col-span-3 md:row-span-2 md:aspect-auto",
	"aspect-[4/5] md:col-span-4 md:row-span-2 md:aspect-auto",
	"col-span-2 aspect-[16/10] md:col-span-12 md:row-span-2 md:aspect-auto",
] as const;

function getPaginationItems(page: number, totalPages: number): PaginationItem[] {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, index) => index + 1);
	}

	if (page <= 4) {
		return [1, 2, 3, 4, 5, "end-ellipsis", totalPages];
	}

	if (page >= totalPages - 3) {
		return [
			1,
			"start-ellipsis",
			totalPages - 4,
			totalPages - 3,
			totalPages - 2,
			totalPages - 1,
			totalPages,
		];
	}

	return [
		1,
		"start-ellipsis",
		page - 1,
		page,
		page + 1,
		"end-ellipsis",
		totalPages,
	];
}

function buildLightboxSlides(images: GalleryImage[]) {
	return images.map((image) => {
		const shouldTransform = isTransformEnabled() && isTransformableUrl(image.src);

		return {
			src: shouldTransform
				? getTransformUrl(image.src, { width: 1920, quality: 85, format: "auto" })
				: image.src,
			alt: image.alt || "Foto galeri",
			title: image.title || "",
			description: image.alt || "",
			width: 1920,
			height: 1440,
		};
	});
}

function GallerySkeleton() {
	return (
		<div
			className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-12 md:auto-rows-[9rem]"
			aria-label="Memuat foto galeri"
		>
			{GALLERY_TILE_LAYOUTS.map((layout, index) => (
				<Skeleton key={`${index}-${layout}`} className={cn("w-full rounded-md", layout)}>
					<span className="sr-only">Memuat foto {index + 1}</span>
				</Skeleton>
			))}
		</div>
	);
}

function TopMomentsSkeleton() {
	return (
		<div className="flex h-96 gap-2" aria-label="Memuat momen pilihan">
			{Array.from({ length: TOP_MOMENTS_LIMIT }, (_, index) => (
				<Skeleton key={index} className="min-w-0 flex-1 rounded-md" />
			))}
		</div>
	);
}

export function GalleryPage() {
	const [lightboxIndex, setLightboxIndex] = useState(-1);
	const [lightboxSource, setLightboxSource] =
		useState<LightboxSource>("collection");
	const [page, setPage] = useState(1);
	const [isGalleryExpanded, setGalleryExpanded] = useState(false);
	const collectionRef = useRef<HTMLElement>(null);

	const {
		data,
		isPending,
		isFetching,
		isError,
		refetch,
	} = useQuery({
		queryKey: queryKeys.gallery.list({ page, limit: PAGE_SIZE }),
		queryFn: () =>
			api<GalleryListResponse>(
				`/api/v1/gallery?limit=${PAGE_SIZE}&page=${page}`,
			),
		staleTime: 10 * 60 * 1000,
		placeholderData: keepPreviousData,
	});

	const {
		data: topMomentsData,
		isPending: isTopMomentsPending,
		isError: isTopMomentsError,
		refetch: refetchTopMoments,
	} = useQuery({
		queryKey: queryKeys.gallery.list({ random: true, limit: TOP_MOMENTS_LIMIT }),
		queryFn: () =>
			api<GalleryImage[]>(
				`/api/v1/gallery?random=1&limit=${TOP_MOMENTS_LIMIT}`,
			),
		staleTime: 5 * 60 * 1000,
	});

	const images = useMemo(() => data?.items ?? [], [data?.items]);
	const topMoments = useMemo(() => topMomentsData ?? [], [topMomentsData]);
	const pagination = data?.pagination;
	const paginationItems = useMemo(
		() => getPaginationItems(page, pagination?.pages ?? 0),
		[page, pagination?.pages],
	);
	const collectionSlides = useMemo(() => buildLightboxSlides(images), [images]);
	const topMomentSlides = useMemo(
		() => buildLightboxSlides(topMoments),
		[topMoments],
	);
	const lightboxSlides =
		lightboxSource === "top" ? topMomentSlides : collectionSlides;

	useEffect(() => {
		if (!isGalleryExpanded) return;
		collectionRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
	}, [isGalleryExpanded]);

	const openLightbox = useCallback(
		({ source, index }: { source: LightboxSource; index: number }) => {
			setLightboxSource(source);
			setLightboxIndex(index);
		},
		[],
	);

	const goToPage = (nextPage: number) => {
		if (nextPage === page || nextPage < 1 || nextPage > (pagination?.pages ?? 0)) {
			return;
		}

		setPage(nextPage);
		collectionRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
	};

	return (
		<div className="min-h-screen bg-brand-background font-sans text-brand-text">
			<SEO
				title="Galeri Foto"
				description="Koleksi foto upacara, arsitektur, dan keindahan Pura Ngesti Dharma Sumberjo, Banyuwangi — dokumentasi visual kegiatan dan tempat suci."
				canonical="/gallery"
			/>

			<div className="py-16 md:py-24">
				<Container>
					<header className="mb-9 grid items-end gap-6 md:mb-12 md:grid-cols-[minmax(0,1.3fr)_minmax(12rem,0.7fr)] md:gap-12">
						<div>
							<p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent-hover">
								Dokumentasi visual pura
							</p>
							<SectionHeading
								as="h1"
								decorated={false}
								className="max-w-3xl text-4xl leading-[0.98] sm:text-5xl md:text-6xl lg:text-7xl"
							>
								Jejak yang dirawat,
								<br />
								momen yang tinggal.
							</SectionHeading>
							<p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-text-muted sm:text-lg">
								Arsip kehidupan, upacara, dan ruang sakral Pura Ngesti Dharma.
							</p>
						</div>

						{pagination && pagination.total > 0 ? (
							<div className="flex items-end gap-3 border-l-2 border-brand-accent pl-4 md:justify-self-end">
								<strong className="font-display text-4xl font-semibold leading-none text-brand-primary md:text-5xl">
									{pagination.total.toLocaleString("id-ID")}
								</strong>
								<span className="pb-1 text-sm leading-tight text-brand-text-muted">
									foto dalam
									<br />
									koleksi
								</span>
							</div>
						) : null}
					</header>

					<div className="mb-12 hidden md:block">
						{isTopMomentsPending ? (
							<TopMomentsSkeleton />
						) : isTopMomentsError ? (
							<div className="border-y border-brand-accent/20 py-10 text-center" role="alert">
								<p className="text-brand-text-muted">Momen pilihan belum dapat dimuat.</p>
								<Button
									type="button"
									variant="ghost"
									className="mt-3"
									aria-label="Coba Lagi Memuat Momen Pilihan"
									onClick={() => void refetchTopMoments()}
								>
									Coba Lagi
								</Button>
							</div>
						) : topMoments.length > 0 ? (
							<ExpandableGallery
								images={topMoments}
								onImageClick={(index) => openLightbox({ source: "top", index })}
							/>
						) : null}

						<div className="flex justify-center pt-7">
							<button
								type="button"
								className="min-h-touch border-b border-brand-accent px-1 text-sm font-semibold text-brand-primary transition-colors hover:border-brand-primary hover:text-brand-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-4"
								onClick={() => setGalleryExpanded(true)}
							>
								Lihat Semua Momen <span aria-hidden="true">›</span>
							</button>
						</div>
					</div>

					<section
						ref={collectionRef}
						aria-label="Semua momen"
						aria-busy={isFetching}
						className={cn(
							"scroll-mt-28 border-t border-brand-accent/20 pt-8 md:pt-10",
							!isGalleryExpanded && "md:hidden",
						)}
					>
						<div className="mb-6 flex items-end justify-between gap-4">
							<div>
								<h2 className="font-display text-2xl font-semibold sm:text-3xl">
									Semua momen
								</h2>
								{pagination && pagination.total > 0 ? (
									<p className="mt-1 text-sm text-brand-text-muted">
										{(page - 1) * PAGE_SIZE + 1}–
										{Math.min(page * PAGE_SIZE, pagination.total)} dari{" "}
										{pagination.total.toLocaleString("id-ID")} foto
									</p>
								) : null}
							</div>
						</div>

						{isPending ? (
							<GallerySkeleton />
						) : isError ? (
							<div className="border-y border-destructive/20 bg-destructive/5 px-4 py-12 text-center" data-nosnippet role="alert">
								<p className="font-display text-xl font-semibold">Gagal memuat foto</p>
								<p className="mt-2 text-brand-text-muted">
									Terjadi kesalahan saat mengambil galeri. Coba lagi.
								</p>
								<Button
									className="mt-5"
									aria-label="Coba Lagi Memuat Galeri"
									onClick={() => void refetch()}
								>
									Coba Lagi
								</Button>
							</div>
						) : images.length === 0 ? (
							<p className="border-y border-brand-accent/15 py-12 text-center text-brand-text-muted">
								Belum ada foto di galeri
							</p>
						) : (
							<div
								className={cn(
									"grid grid-cols-2 gap-2 transition-opacity duration-300 sm:gap-3 md:grid-cols-12 md:auto-rows-[9rem]",
									isFetching && "opacity-55",
								)}
							>
								{images.map((image, index) => (
									<button
										key={image.id}
										type="button"
										aria-label={`Buka foto: ${image.alt || `Momen ${index + 1}`}`}
										className={cn(
											"group relative overflow-hidden rounded-md bg-brand-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2",
											GALLERY_TILE_LAYOUTS[index],
										)}
										onClick={() => openLightbox({ source: "collection", index })}
									>
										<OptimizedImage
											src={image.src}
											alt={image.alt || `Foto galeri ${index + 1}`}
											className="absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.025]"
											width={960}
											height={640}
											quality={78}
											sizes="(max-width: 767px) 100vw, (max-width: 1280px) 50vw, 33vw"
											srcsetWidths={CARD_SRCSET_WIDTHS}
										/>
										<span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-deep/90 via-brand-deep/35 to-transparent px-3 pb-3 pt-12 text-left text-xs font-semibold text-brand-background opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 md:text-sm">
											{image.title || image.alt}
										</span>
									</button>
								))}
							</div>
						)}

						{pagination && pagination.pages > 1 ? (
							<nav
								className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
								aria-label="Pagination galeri"
							>
								<Button
									type="button"
									variant="outline"
									size="icon"
									aria-label="Halaman sebelumnya"
									disabled={page === 1 || isFetching}
									onClick={() => goToPage(page - 1)}
								>
									<ChevronLeft className="h-4 w-4" aria-hidden="true" />
								</Button>

								{paginationItems.map((item) =>
									typeof item === "number" ? (
										<Button
											key={item}
											type="button"
											variant={item === page ? "default" : "outline"}
											size="icon"
											aria-label={`Halaman ${item}`}
											aria-current={item === page ? "page" : undefined}
											disabled={isFetching}
											onClick={() => goToPage(item)}
										>
											{item}
										</Button>
									) : (
										<span
											key={item}
											className="grid min-h-touch min-w-8 place-items-center text-brand-text-muted"
											aria-hidden="true"
										>
											…
										</span>
									),
								)}

								<Button
									type="button"
									variant="outline"
									size="icon"
									aria-label="Halaman berikutnya"
									disabled={page === pagination.pages || isFetching}
									onClick={() => goToPage(page + 1)}
								>
									<ChevronRight className="h-4 w-4" aria-hidden="true" />
								</Button>
							</nav>
						) : null}
					</section>
				</Container>
			</div>

			{lightboxIndex >= 0 ? (
				<Suspense fallback={null}>
					<ZoomLightbox
						open={lightboxIndex >= 0}
						index={lightboxIndex}
						close={() => setLightboxIndex(-1)}
						slides={lightboxSlides}
						zoom={{ maxZoomPixelRatio: 4, scrollToZoom: true }}
						carousel={{ finite: false }}
						controller={{ closeOnBackdropClick: true }}
						styles={{ container: { backgroundColor: "rgba(20, 14, 10, 0.94)" } }}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
