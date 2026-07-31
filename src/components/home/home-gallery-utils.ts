import { R2_BASE_URL } from "@/components/home/constants";
import type { GalleryImage } from "@shared/types";

const HOME_GALLERY_MASONRY_LENGTH = 7;

const FALLBACK_GALLERY_IMAGES: Array<Pick<GalleryImage, "src" | "alt">> = [
	{
		src: `${R2_BASE_URL}/body/hero-bgn/sunrise2-ngestidharma.avif`,
		alt: "Pura Ngesti Dharma",
	},
	{ src: `${R2_BASE_URL}/body/hero-image1.jpg`, alt: "Pura Ngesti Dharma" },
	{ src: `${R2_BASE_URL}/body/hero-image3.jpg`, alt: "Upacara di Pura" },
];

interface HomeMasonryTile {
	key: string;
	src: string;
	alt: string;
	title?: string;
}

function buildHomeMasonryTiles(images: GalleryImage[]): HomeMasonryTile[] {
	const sourceList: Array<Pick<GalleryImage, "id" | "src" | "alt" | "title">> =
		images.length > 0
			? images
			: FALLBACK_GALLERY_IMAGES.map((img, index) => ({
					id: `fallback-${index}`,
					src: img.src,
					alt: img.alt,
				}));

	return Array.from({ length: HOME_GALLERY_MASONRY_LENGTH }, (_, index) => {
		const img = sourceList[index % sourceList.length];
		return {
			key: `${img.id}-${index}`,
			src: img.src,
			alt: img.alt || "Foto galeri",
			title: (img as GalleryImage).title || "",
		};
	});
}

export function buildGalleryLightboxSlides(images: GalleryImage[]) {
	return buildHomeMasonryTiles(images).map((image) => ({
		src: image.src,
		alt: image.alt,
		title: image.title || "",
		description: image.alt,
	}));
}

export { buildHomeMasonryTiles };