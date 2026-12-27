import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { OptimizedImage } from "@/components/OptimizedImage";
import { CategoryBadge } from "@/components/blog/CategoryBadge";
import { CARD_SRCSET_WIDTHS } from "@/lib/image-transform";
import type { ArticleSummary } from "@shared/types";

interface ArticleCardProps {
	// Cards never render the HTML body, so the list payload type suffices.
	article: ArticleSummary;
	priority?: boolean;
}

const formatDate = (dateStr: string) =>
	new Date(dateStr).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});

/**
 * Kartu artikel standar untuk grid blog. Seluruh kartu bisa diklik;
 * badge kategori di dalam gambar tetap jadi link tersendiri.
 */
export function ArticleCard({ article, priority = false }: ArticleCardProps) {
	return (
		<article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-brand-border bg-brand-surface shadow-soft transition-[border-color,box-shadow,transform] duration-300 ease-smooth hover:border-brand-primary/40 hover:shadow-elegant active:scale-[0.98]">
			<div className="relative aspect-[4/3] overflow-hidden">
				<OptimizedImage
					src={article.imageUrl}
					alt=""
					priority={priority}
					width={1200}
					height={900}
					objectFit="cover"
					sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
					srcsetWidths={CARD_SRCSET_WIDTHS}
					className="h-full w-full transition-transform duration-700 ease-smooth group-hover:scale-105"
				/>
				<div
					className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
					aria-hidden="true"
				/>
				<CategoryBadge
					category={article.category}
					interactive
					className="absolute left-4 top-4 z-10"
				/>
			</div>

			<div className="flex flex-1 flex-col p-5 sm:p-6">
				<p className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-brand-text-muted">
					<CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
					{formatDate(article.date)}
					{article.author ? (
						<>
							<span aria-hidden="true" className="mx-1">·</span>
							{article.author}
						</>
					) : null}
				</p>

				<h3 className="mt-2.5 line-clamp-2 font-display text-lg font-semibold leading-snug transition-colors duration-300 group-hover:text-brand-primary sm:text-xl">
					{/* Stretched link: satu <a> membungkus judul, pseudo-element menutupi seluruh kartu */}
					<Link
						to={`/blog/${article.slug}`}
						className="after:absolute after:inset-0 after:content-['']"
					>
						{article.title}
					</Link>
				</h3>

				<p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-brand-text-muted">
					{article.excerpt}
				</p>

				<span className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 self-start text-xs font-semibold text-brand-primary">
					Baca Selengkapnya
					<ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
				</span>
			</div>
		</article>
	);
}
