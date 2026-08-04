import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { OptimizedImage } from "@/components/OptimizedImage";
import type { ArticleSummary } from "@shared/types";

interface ArticleNavigationProps {
	previousArticle?: ArticleSummary | null;
	nextArticle?: ArticleSummary | null;
}

export function ArticleNavigation({
	previousArticle,
	nextArticle,
}: ArticleNavigationProps) {
	return (
		<div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 md:gap-6 my-8 sm:my-12 pt-6 sm:pt-8 border-t border-brand-accent/15">
			{previousArticle ? (
				<Link
					to={`/blog/${previousArticle.slug}`}
					className="group border border-brand-accent/15 rounded-lg overflow-hidden transition-[color,transform,border-color] hover:border-brand-saffron active:scale-[0.98] min-h-[64px]"
				>
					<div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
						<div className="shrink-0">
							<ArrowLeft className="h-5 w-5 text-brand-text-muted group-hover:text-brand-primary transition-colors" />
						</div>
						<div className="hidden sm:block shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded overflow-hidden">
							<OptimizedImage
								src={previousArticle.imageUrl}
								alt={previousArticle.title}
								className="w-full h-full"
								objectFit="cover"
								width={160}
								height={160}
							/>
						</div>
						<div className="flex-1 min-w-0">
							<p className="text-[11px] sm:text-xs text-brand-text-muted mb-0.5 sm:mb-1">
								Artikel Sebelumnya
							</p>
							<p className="font-semibold text-sm line-clamp-2 group-hover:text-brand-primary transition-colors">
								{previousArticle.title}
							</p>
						</div>
					</div>
				</Link>
			) : (
				<div className="hidden md:block" />
			)}
			{nextArticle ? (
				<Link
					to={`/blog/${nextArticle.slug}`}
					className="group border border-brand-accent/15 rounded-lg overflow-hidden transition-[color,transform,border-color] hover:border-brand-saffron active:scale-[0.98] min-h-[64px]"
				>
					<div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
						<div className="flex-1 min-w-0 text-right md:text-left">
							<p className="text-[11px] sm:text-xs text-brand-text-muted mb-0.5 sm:mb-1">
								Artikel Berikutnya
							</p>
							<p className="font-semibold text-sm line-clamp-2 group-hover:text-brand-primary transition-colors">
								{nextArticle.title}
							</p>
						</div>
						<div className="hidden sm:block shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded overflow-hidden">
							<OptimizedImage
								src={nextArticle.imageUrl}
								alt={nextArticle.title}
								className="w-full h-full"
								objectFit="cover"
								width={160}
								height={160}
							/>
						</div>
						<div className="shrink-0">
							<ArrowRight className="h-5 w-5 text-brand-text-muted group-hover:text-brand-primary transition-colors" />
						</div>
					</div>
				</Link>
			) : (
				<div className="hidden md:block" />
			)}
		</div>
	);
}
