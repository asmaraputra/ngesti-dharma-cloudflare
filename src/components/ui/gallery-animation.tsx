import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { OptimizedImage } from "@/components/OptimizedImage";
import { CARD_SRCSET_WIDTHS } from "@/lib/image-transform";
import { cn } from "@/lib/utils";
import type { GalleryImage } from "@shared/types";

interface ExpandableGalleryProps {
	images: GalleryImage[];
	onImageClick: (index: number) => void;
	className?: string;
}

export function ExpandableGallery({
	images,
	onImageClick,
	className,
}: ExpandableGalleryProps) {
	const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
	const reduceMotion = useReducedMotion();

	return (
		<div className={cn("flex h-96 w-full gap-2", className)}>
			{images.map((image, index) => {
				const isExpanded = hoveredIndex === index;
				const flexGrow = reduceMotion
					? 1
					: hoveredIndex === null
						? 1
						: isExpanded
							? 2
							: 0.5;

				return (
					<motion.button
						key={image.id}
						type="button"
						data-expanded={isExpanded}
						aria-label={`Buka foto: ${image.alt || `Momen ${index + 1}`}`}
						className="group relative min-w-0 cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2"
						style={{ flexBasis: 0 }}
						initial={false}
						animate={{ flexGrow }}
						transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeInOut" }}
						onMouseEnter={() => setHoveredIndex(index)}
						onMouseLeave={() => setHoveredIndex(null)}
						onFocus={() => setHoveredIndex(index)}
						onBlur={() => setHoveredIndex(null)}
						onClick={() => onImageClick(index)}
					>
						<OptimizedImage
							src={image.src}
							alt={image.alt || `Foto galeri ${index + 1}`}
							className="absolute inset-0 h-full w-full"
							width={960}
							height={640}
							quality={78}
							sizes="(max-width: 1280px) 30vw, 22vw"
							srcsetWidths={CARD_SRCSET_WIDTHS}
						/>
						<motion.span
							aria-hidden="true"
							className="absolute inset-0 bg-brand-deep"
							initial={false}
							animate={{ opacity: isExpanded ? 0.08 : 0.3 }}
							transition={{ duration: reduceMotion ? 0 : 0.3 }}
						/>
						<span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-deep/90 via-brand-deep/35 to-transparent px-4 pb-4 pt-16 text-left text-sm font-semibold text-brand-background opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
							{image.title || image.alt}
						</span>
					</motion.button>
				);
			})}
		</div>
	);
}
