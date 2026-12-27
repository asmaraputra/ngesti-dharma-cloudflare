import { memo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { OptimizedImage } from "@/components/OptimizedImage";
import { Skeleton } from "@/components/ui/skeleton";
import SectionHeading from "@/components/SectionHeading";
import { useRelatedArticles } from "@/lib/queries/articles";
import { cn } from "@/lib/utils";

interface RelatedArticlesProps {
	slug: string;
	limit?: number;
}

const formatDate = (dateStr: string) => {
	const date = new Date(dateStr);
	return date.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
};

function RelatedArticles({ slug, limit = 4 }: RelatedArticlesProps) {
	const { data, isPending, isError } = useRelatedArticles(slug, limit);

	if (isError) return null;

	return (
		<section
			className="mt-14 lg:mt-16"
			aria-labelledby="related-articles-heading"
		>
			<SectionHeading
				id="related-articles-heading"
				className="text-2xl sm:text-3xl md:text-4xl"
			>
				Artikel Terkait
			</SectionHeading>

			{isPending ? (
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
					{Array.from({ length: limit }).map((_, i) => (
						<div key={i} className={cn("space-y-3", i >= 2 && "hidden lg:block")}>
							<Skeleton className="aspect-[4/3] w-full rounded-lg" />
							<Skeleton className="h-5 w-3/4" />
							<Skeleton className="h-4 w-1/2" />
						</div>
					))}
				</div>
			) : data && data.items.length > 0 ? (
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
					{data.items.map((article, index) => (
						<article
							key={article.slug}
							className={cn(
								"group flex flex-col overflow-hidden rounded-lg border border-brand-border bg-brand-surface shadow-soft transition-[border-color,box-shadow,transform] duration-300 ease-smooth hover:border-brand-primary/40 hover:shadow-elegant active:scale-[0.98]",
								index >= 2 && "hidden lg:flex",
							)}
						>
							<Link to={`/blog/${article.slug}`} className="block">
								<div className="relative aspect-[4/3] overflow-hidden bg-brand-surface-muted">
									<OptimizedImage
										src={article.imageUrl}
										alt={article.title}
										width={800}
										height={600}
										objectFit="cover"
										className="h-full w-full transition-transform duration-500 group-hover:scale-105"
									/>
								</div>
							</Link>

							<div className="flex flex-1 flex-col p-4">
								{article.category && (
									<span className="mb-2 inline-block w-fit rounded-full border border-brand-saffron/40 px-2 py-1 text-xs font-semibold text-brand-primary">
										{article.category}
									</span>
								)}

								<Link
									to={`/blog/${article.slug}`}
									className="mb-2 block flex-1"
								>
									<h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-brand-text transition-colors group-hover:text-brand-primary">
										{article.title}
									</h3>
								</Link>

								<div className="mb-3 text-[11px] font-medium tabular-nums text-brand-text-muted">
									{formatDate(article.date)}
								</div>

								<Link
									to={`/blog/${article.slug}`}
									className="mt-auto inline-flex items-center text-xs font-semibold text-brand-primary hover:underline min-h-[44px]"
									aria-label={`Baca selengkapnya: ${article.title}`}
								>
									Baca Selengkapnya
									<ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
								</Link>
							</div>
						</article>
					))}
				</div>
			) : (
				<p className="text-sm text-brand-text-muted">
					Belum ada artikel terkait lainnya.
				</p>
			)}
		</section>
	);
}

export default memo(RelatedArticles);
