import { memo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { OptimizedImage } from '@/components/OptimizedImage';
import { Skeleton } from '@/components/ui/skeleton';
import SectionHeading from '@/components/SectionHeading';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { Article } from '@shared/types';

interface RelatedArticlesProps {
  slug: string;
  limit?: number;
}

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

function RelatedArticles({ slug, limit = 4 }: RelatedArticlesProps) {
  const { data, isPending, isError } = useQuery({
    queryKey: queryKeys.articles.related(slug, limit),
    queryFn: () =>
      api<{ items: Article[] }>(`/api/v1/articles/${slug}/related?limit=${limit}`),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(slug),
  });

  if (isError) return null;

  return (
    <section className="mt-16" aria-labelledby="related-articles-heading">
      <SectionHeading id="related-articles-heading" className="text-3xl md:text-4xl">
        Artikel Terkait
      </SectionHeading>

      {isPending ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: limit }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-[4/3] w-full rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : data && data.items.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {data.items.map((article) => (
            <article
              key={article.slug}
              className="group flex flex-col overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-soft transition-transform hover:-translate-y-1"
            >
              <Link to={`/blog/${article.slug}`} className="block">
                <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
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
                  <span className="mb-2 inline-block w-fit rounded bg-brand-surface-muted/70 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-text-muted">
                    {article.category}
                  </span>
                )}

                <Link to={`/blog/${article.slug}`} className="mb-2 block flex-1">
                  <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-brand-text transition-colors group-hover:text-brand-accent">
                    {article.title}
                  </h3>
                </Link>

                <div className="mb-3 text-[11px] font-medium text-brand-text-muted/75">
                  {formatDate(article.date)}
                </div>

                <Link
                  to={`/blog/${article.slug}`}
                  className="mt-auto inline-flex items-center text-xs font-bold text-brand-accent hover:underline"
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
        <p className="text-sm text-brand-text-muted">Belum ada artikel terkait lainnya.</p>
      )}
    </section>
  );
}

export default memo(RelatedArticles);
