import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PdfFlipbook } from '@/components/books/PdfFlipbook';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { DigitalBook } from '@shared/types';

export function BookReaderPage() {
  const { slug = '' } = useParams<{ slug: string }>();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [slug]);

  const { data: book, isPending, isError } = useQuery({
    queryKey: queryKeys.books.detail(slug),
    queryFn: () => api<DigitalBook>(`/api/v1/books/${slug}`),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (book?.title) {
      document.title = `${book.title} — Pura Ngesti Dharma`;
    }
  }, [book?.title]);

  const handleShare = async () => {
    if (!book) return;
    const url = `${window.location.origin}/buku/${book.slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: book.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link disalin ke clipboard');
      }
    } catch {
      // user cancelled
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-background text-brand-text">
      <SiteHeader />
      <main className="flex-1">
        <section className="w-full px-4 py-6 sm:px-6 lg:px-12 xl:px-20 2xl:px-32">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" asChild className="-ml-2">
              <Link to="/buku">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Kembali ke Buku
              </Link>
            </Button>
            {book && (
              <div className="flex items-center gap-2 text-sm text-brand-text-muted">
                <BookOpen className="h-4 w-4 text-brand-accent" />
                <span className="font-medium text-brand-text">{book.title}</span>
                {book.pageCount ? <span>· {book.pageCount} halaman</span> : null}
              </div>
            )}
          </div>

          {isPending ? (
            <Skeleton className="h-[640px] w-full rounded-2xl" />
          ) : isError || !book ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-10 text-center">
              <AlertCircle className="mx-auto mb-3 h-10 w-10 text-destructive" />
              <h2 className="font-display text-2xl font-semibold">Buku tidak tersedia</h2>
              <p className="mt-2 text-brand-text-muted">
                Buku yang Anda cari mungkin sudah dihapus atau belum dipublikasikan.
              </p>
              <Button asChild className="mt-4">
                <Link to="/buku">Lihat Buku Lainnya</Link>
              </Button>
            </div>
          ) : (
            <PdfFlipbook
              pdfUrl={book.pdfUrl}
              title={book.title}
              expectedPageCount={book.pageCount}
              onShare={handleShare}
            />
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export default BookReaderPage;
