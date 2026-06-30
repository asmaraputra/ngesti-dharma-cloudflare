import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, Camera, Images } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { fadeUp, entranceTransition } from "@/lib/motion";
import { buildHomeMasonryTiles } from "@/components/home/home-gallery-utils";
import type { GalleryImage } from "@shared/types";

const fadeInTransition = entranceTransition;
const fadeInProps = fadeUp;

const STITCH_CARD_SHADOW =
	"shadow-[0_10px_30px_-10px_rgba(120,0,0,0.08)]";

const HOME_GALLERY_MASONRY = [
	"md:col-start-1 md:col-span-4 md:row-start-1 md:row-span-3",
	"md:col-start-5 md:col-span-6 md:row-start-1 md:row-span-4",
	"md:col-start-11 md:col-span-2 md:row-start-1 md:row-span-2",
	"md:col-start-11 md:col-span-2 md:row-start-3 md:row-span-4",
	"md:col-start-1 md:col-span-4 md:row-start-4 md:row-span-3",
	"md:col-start-5 md:col-span-3 md:row-start-5 md:row-span-2",
	"md:col-start-8 md:col-span-3 md:row-start-5 md:row-span-2",
] as const;

interface HomeGallerySectionProps {
	images: GalleryImage[];
	isLoading: boolean;
	isError?: boolean;
	onRetry?: () => void;
	onImageClick: (index: number) => void;
}

export function HomeGallerySection({
	images,
	isLoading,
	isError = false,
	onRetry,
	onImageClick,
}: HomeGallerySectionProps) {
	const masonryTiles = useMemo(() => buildHomeMasonryTiles(images), [images]);

	return (
		<section
			className="bg-brand-background py-16 md:py-24"
			aria-labelledby="gallery-heading"
		>
			<Container>
				<motion.div
					{...fadeInProps}
					transition={fadeInTransition}
					className="mb-10 text-center"
				>
					<SectionHeading id="gallery-heading" center decorated={false}>
						Galeri Kegiatan
					</SectionHeading>
					<p className="mx-auto mt-4 max-w-2xl text-lg text-brand-text-muted">
						Momen-momen berharga dari berbagai upacara dan kegiatan di pura kami.
					</p>
				</motion.div>

				<div aria-busy={isLoading} aria-live="polite">
					{isError ? (
						<div className="rounded-lg border border-destructive/20 bg-destructive/5 px-6 py-12 text-center">
							<AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
							<p className="text-brand-text-muted">
								Gagal memuat galeri. Periksa koneksi dan coba lagi.
							</p>
							{onRetry && (
								<Button className="mt-5" onClick={onRetry}>
									Coba Lagi
								</Button>
							)}
						</div>
					) : !isLoading && images.length === 0 ? (
						<div className="rounded-lg border border-dashed border-brand-accent/25 bg-brand-surface px-6 py-12 text-center">
							<Images className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
							<p className="text-brand-text-muted">
								Belum ada foto galeri. Momen kegiatan pura akan tampil di sini.
							</p>
							<Button asChild variant="outline" className="mt-5">
								<Link to="/gallery">Lihat Galeri</Link>
							</Button>
						</div>
					) : isLoading ? (
						<div className="grid grid-cols-2 gap-3 md:grid-flow-dense md:grid-cols-12 md:gap-4 md:[grid-auto-rows:90px]">
							{HOME_GALLERY_MASONRY.map((layout, index) => (
								<div
									key={layout}
									className={`relative aspect-[16/10] overflow-hidden rounded-lg border border-brand-surface-muted bg-brand-surface md:aspect-auto ${STITCH_CARD_SHADOW} ${index >= 6 ? "hidden md:block" : ""} ${layout}`}
									aria-hidden="true"
								>
									<Skeleton className="absolute inset-0" />
									<span className="sr-only">Loading foto galeri {index + 1}</span>
								</div>
							))}
						</div>
					) : (
						<div className="grid grid-cols-2 gap-3 md:grid-flow-dense md:grid-cols-12 md:gap-4 md:[grid-auto-rows:90px]">
							{masonryTiles.map((image, index) => (
								<button
									key={image.key}
									type="button"
									onClick={() => onImageClick(index)}
									aria-label={image.alt || `Lihat foto galeri ${index + 1}`}
									className={`group relative aspect-[16/10] overflow-hidden rounded-lg border border-brand-surface-muted bg-brand-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 md:aspect-auto ${STITCH_CARD_SHADOW} ${index >= 6 ? "hidden md:block" : ""} ${HOME_GALLERY_MASONRY[index]}`}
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
					className="mt-12 text-center"
				>
					<Button
						asChild
						size="lg"
						className="bg-brand-accent text-brand-text transition-colors duration-300 hover:bg-brand-accent-hover"
					>
						<Link to="/gallery">
							<Camera className="mr-2 h-5 w-5" /> Jelajahi Galeri
						</Link>
					</Button>
				</motion.div>
			</Container>
		</section>
	);
}