import { memo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { OptimizedImage } from '@/components/OptimizedImage';
import { Skeleton } from '@/components/ui/skeleton';
import SectionHeading from '@/components/SectionHeading';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { DigitalBook } from '@shared/types';

interface RelatedBooksProps {
  slug: string;
  limit?: number;
}

function RelatedBooks({ slug, limit = 4 }: RelatedBooksProps) {
  const { data, isPending, isError } = useQuery({
    queryKey: queryKeys.books.related(slug, limit),
    queryFn: () =>
      api<{ items: DigitalBook[] }>(`/api/v1/books/${slug}/related?limit=${limit}`),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(slug),
  });

  if (isError) return null;

  return (
    <section className="mt-12" aria-labelledby="related-books-heading">
      <SectionHeading id="related-books-heading" className="text-2xl md:text-3xl">
        Buku Lainnya
      </SectionHeading>

      {isPending ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: limit }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="aspect-[3/4] w-full rounded-lg" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : data && data.items.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {data.items.map((book) => (
            <article
              key={book.slug}
              className="group flex flex-col overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-soft transition-transform hover:-translate-y-1"
            >
              <Link to={`/buku/${book.slug}`} className="flex flex-1 flex-col">
                <div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
                  <OptimizedImage
                    src={book.coverUrl}
                    alt={book.title}
                    width={400}
                    height={533}
                    objectFit="cover"
                    className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <h3 className="line-clamp-2 font-display text-sm font-semibold leading-snug text-brand-text transition-colors group-hover:text-brand-accent">
                    {book.title}
                  </h3>
                  {book.author && (
                    <p className="mt-1 line-clamp-1 text-xs text-brand-text-muted">
                      {book.author}
                    </p>
                  )}
                  <span className="mt-auto inline-flex items-center pt-2 text-xs font-bold text-brand-accent">
                    Baca
                    <ArrowRight className="ml-1 h-3 w-3 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p className="text-sm text-brand-text-muted">Belum ada buku lain yang tersedia.</p>
      )}
    </section>
  );
}

export default memo(RelatedBooks);
