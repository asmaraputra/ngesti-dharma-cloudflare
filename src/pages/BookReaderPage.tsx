import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, AlertCircle, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PdfFlipbook } from '@/components/books/PdfFlipbook';
import { SaveOfflineButton } from '@/components/books/SaveOfflineButton';
import { OfflineFirstTimeHint } from '@/components/books/OfflineFirstTimeHint';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { getBookProgress, setBookProgress } from '@/lib/book-progress';
import { getBookBlob, touchLastRead } from '@/lib/offline-books';
import { useOnline } from '@/hooks/use-online';
import type { DigitalBook } from '@shared/types';

export function BookReaderPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null);
  const [offlineChecked, setOfflineChecked] = useState(false);
  const online = useOnline();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [slug]);

  const { data: book, isPending, isError } = useQuery({
    queryKey: queryKeys.books.detail(slug),
    queryFn: () => api<DigitalBook>(`/api/v1/books/${slug}`),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
  });

  // Try to load PDF binary from IndexedDB offline cache
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setOfflineChecked(false);
    setPdfData(null);
    (async () => {
      const cached = await getBookBlob(slug);
      if (cancelled) return;
      if (cached) {
        try {
          const buffer = await cached.blob.arrayBuffer();
          if (!cancelled) {
            // Wrap in Uint8Array — pdf.js may transfer the underlying buffer
            // to its web worker, which detaches it. Storing a typed array
            // gives pdf.js a fresh view on each PdfFlipbook mount/effect run.
            setPdfData(new Uint8Array(buffer));
            void touchLastRead(slug);
          }
        } catch (err) {
          console.warn('[Offline] failed to read cached PDF', err);
        }
      }
      if (!cancelled) setOfflineChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const isOfflineNoCache = !online && offlineChecked && !pdfData;

  // Compute initial page once per slug:
  // 1. ?page=N from URL (1-indexed) takes priority
  // 2. Otherwise resume from localStorage progress
  // 3. Otherwise start from cover
  const initialPage = useMemo(() => {
    if (!slug) return 0;
    const fromUrl = Number.parseInt(searchParams.get('page') ?? '', 10);
    if (Number.isFinite(fromUrl) && fromUrl > 0) {
      return fromUrl - 1;
    }
    const saved = getBookProgress(slug);
    if (saved && saved.total > 0 && saved.page > 0) {
      return saved.page;
    }
    return 0;
    // Intentionally omit searchParams to avoid re-init on URL updates we make
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const handlePageChange = useCallback(
    (page: number, total: number) => {
      setCurrentPage(page);
      setTotalPages(total);
      if (slug) {
        setBookProgress(slug, page, total);
      }
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('page', String(page + 1));
          return next;
        },
        { replace: true }
      );
    },
    [slug, setSearchParams]
  );

  const progressPercent =
    totalPages > 0 ? Math.round(((currentPage + 1) / totalPages) * 100) : 0;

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
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-brand-text-muted">
                <BookOpen className="h-4 w-4 text-brand-accent" />
                <span className="font-medium text-brand-text">{book.title}</span>
                {book.author && <span>· oleh {book.author}</span>}
                {book.year ? <span>· {book.year}</span> : null}
                {book.pageCount ? <span>· {book.pageCount} halaman</span> : null}
                {book.category && (
                  <span className="ml-1 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                    {book.category}
                  </span>
                )}
              </div>
            )}
          </div>

          {book?.description && (
            <p className="mb-3 max-w-3xl text-sm leading-relaxed text-brand-text-muted">
              {book.description}
            </p>
          )}

          {book && totalPages > 0 && (
            <div
              className="mb-3"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
              aria-label="Kemajuan baca"
            >
              <div className="mb-1 flex items-center justify-between text-xs text-brand-text-muted">
                <span>
                  Halaman {currentPage + 1} dari {totalPages}
                </span>
                <span>{progressPercent}% dibaca</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-brand-accent transition-[width] duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {isPending || !offlineChecked ? (
            <Skeleton className="h-[640px] w-full rounded-2xl" />
          ) : isError || !book ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-10 text-center">
              <AlertCircle className="mx-auto mb-3 h-10 w-10 text-destructive" />
              <h2 className="font-display text-2xl font-semibold">Buku tidak tersedia</h2>
              <p className="mt-2 text-brand-text-muted">
                {isOfflineNoCache
                  ? 'Anda sedang offline dan buku ini belum disimpan di HP.'
                  : 'Buku yang Anda cari mungkin sudah dihapus atau belum dipublikasikan.'}
              </p>
              <Button asChild className="mt-4">
                <Link to="/buku">Lihat Buku Lainnya</Link>
              </Button>
            </div>
          ) : isOfflineNoCache ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-10 text-center">
              <WifiOff className="mx-auto mb-3 h-10 w-10 text-amber-600" />
              <h2 className="font-display text-2xl font-semibold">Buku belum tersedia offline</h2>
              <p className="mt-2 text-brand-text-muted">
                Sambungkan ke internet untuk membaca buku ini. Setelah online, Anda bisa
                menyimpannya supaya bisa dibaca tanpa sinyal.
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link to="/buku/offline">Lihat Buku Tersimpan</Link>
              </Button>
            </div>
          ) : (
            <div className="relative">
              <PdfFlipbook
                pdfUrl={book.pdfUrl}
                pdfData={pdfData ?? undefined}
                title={book.title}
                expectedPageCount={book.pageCount}
                onShare={handleShare}
                initialPage={initialPage}
                onPageChange={handlePageChange}
                extraToolbarSlot={<SaveOfflineButton book={book} variant="reader" />}
              />
              <OfflineFirstTimeHint />
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export default BookReaderPage;
