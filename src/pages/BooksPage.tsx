import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, BookOpen, Check, CloudOff, FolderDown, Search, X } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { OptimizedImage } from '@/components/OptimizedImage';
import SectionHeading from '@/components/SectionHeading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OfflineIndicator } from '@/components/books/OfflineIndicator';
import { useCachedBookSlugs } from '@/hooks/use-cached-book-slugs';
import { useOnline } from '@/hooks/use-online';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { getBookProgress, getProgressPercent } from '@/lib/book-progress';
import { cn } from '@/lib/utils';
import type { BookListResponse } from '@shared/types';

const ALL_CATEGORIES = '__all__';

export function BooksPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORIES);
  const cachedSlugs = useCachedBookSlugs();
  const online = useOnline();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.books.list({ page: 1, limit: 24 }),
    queryFn: () => api<BookListResponse>('/api/v1/books?limit=24'),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  // Compute reading progress per book once when the list changes.
  // Reads localStorage so it must run on the client only (acceptable here
  // since this is a client-rendered page).
  const booksWithProgress = useMemo(() => {
    const items = data?.items ?? [];
    return items.map((book) => ({
      book,
      progress: getProgressPercent(getBookProgress(book.slug)),
    }));
  }, [data?.items]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const { book } of booksWithProgress) {
      if (book.category) set.add(book.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [booksWithProgress]);

  const filteredBooks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return booksWithProgress.filter(({ book }) => {
      if (activeCategory !== ALL_CATEGORIES && book.category !== activeCategory) {
        return false;
      }
      if (query.length === 0) return true;
      const haystack = [book.title, book.author ?? '', book.description ?? '']
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [booksWithProgress, searchQuery, activeCategory]);

  const hasActiveFilter = searchQuery.trim().length > 0 || activeCategory !== ALL_CATEGORIES;

  return (
    <div className="min-h-screen bg-brand-background text-brand-text">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-[#241f1b] py-14 text-white sm:py-20">
          <div className="absolute inset-0 opacity-35">
            <img
              src="https://img.ngesti-dharma.com/body/header_blog.webp"
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-black/10" />
          <div className="relative z-10 w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="max-w-2xl"
            >
              <div className="mb-4 inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm backdrop-blur">
                <BookOpen className="mr-2 h-4 w-4 text-brand-accent" />
                Buku Digital
              </div>
              <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl md:text-6xl">
                Perpustakaan Pura Ngesti Dharma
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-stone-200 sm:text-lg">
                Baca dokumen dan buku pilihan dalam format flipbook yang nyaman untuk desktop dan mobile.
              </p>
            </motion.div>
          </div>
        </section>

        <section className="w-full px-4 py-10 sm:px-6 sm:py-12 lg:px-16 xl:px-32 2xl:px-48">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-brand-accent">Library</p>
              <SectionHeading>Koleksi Buku</SectionHeading>
              <p className="max-w-2xl text-brand-text-muted">
                Pilih buku untuk membuka reader publik dan membagikan linknya.
              </p>
            </div>
            {cachedSlugs.size > 0 && (
              <Button asChild variant="outline" className="shrink-0">
                <Link to="/buku/offline">
                  <FolderDown className="mr-2 h-4 w-4" />
                  Tersimpan Offline ({cachedSlugs.size})
                </Link>
              </Button>
            )}
          </div>

          {!isPending && booksWithProgress.length > 0 && (
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Cari berdasarkan judul, penulis, atau deskripsi..."
                  className="pl-9"
                  aria-label="Cari buku"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    aria-label="Bersihkan pencarian"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {categories.length > 0 && (
                <Select value={activeCategory} onValueChange={setActiveCategory}>
                  <SelectTrigger className="w-full sm:w-56" aria-label="Filter kategori">
                    <SelectValue placeholder="Semua kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_CATEGORIES}>Semua kategori</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {isPending ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <Skeleton key={index} className="aspect-[3/4] rounded-xl" />
              ))}
            </div>
          ) : filteredBooks.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredBooks.map(({ book, progress }, index) => {
                const isCached = cachedSlugs.has(book.slug);
                const dimmed = !online && !isCached;
                return (
                <motion.article
                  key={book.slug}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: index * 0.04 }}
                  className={cn(
                    'group relative overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-soft transition-transform hover:-translate-y-1',
                    dimmed && 'opacity-60',
                  )}
                >
                  <Link to={`/buku/${book.slug}`} className="block">
                    <div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
                      <OptimizedImage
                        src={book.coverUrl}
                        alt={book.title}
                        className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                        objectFit="cover"
                        priority={index < 4}
                      />
                      <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
                        {isCached && <OfflineIndicator />}
                        {dimmed && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-900/80 px-2 py-0.5 text-xs font-medium text-white shadow backdrop-blur">
                            <CloudOff className="h-3 w-3" /> Butuh internet
                          </span>
                        )}
                      </div>
                      {progress >= 100 && (
                        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white shadow">
                          <Check className="h-3 w-3" /> Selesai
                        </span>
                      )}
                      {progress > 0 && progress < 100 && (
                        <span className="absolute right-2 top-2 inline-flex items-center rounded-full bg-stone-900/80 px-2 py-0.5 text-xs font-medium text-white shadow backdrop-blur">
                          {progress}% dibaca
                        </span>
                      )}
                    </div>
                    <div className="space-y-2 p-4">
                      <h2 className="font-display text-xl font-semibold leading-snug">{book.title}</h2>
                      {book.author && (
                        <p className="text-sm text-brand-text-muted">oleh {book.author}</p>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-1 text-sm text-brand-text-muted">
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {book.category && (
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                              {book.category}
                            </span>
                          )}
                          <span className="text-xs">
                            {book.pageCount ? `${book.pageCount} hlm` : 'Flipbook'}
                            {book.year ? ` · ${book.year}` : ''}
                          </span>
                        </span>
                        <span className="inline-flex items-center text-brand-accent">
                          {progress > 0 && progress < 100 ? 'Lanjutkan' : 'Baca'}
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                  {progress > 0 && progress < 100 && (
                    <div
                      className="absolute inset-x-0 bottom-0 h-1 bg-stone-200"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-brand-accent"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  )}
                </motion.article>
                );
              })}
            </div>
          ) : hasActiveFilter ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center shadow-soft">
              <Search className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
              <h2 className="font-display text-2xl font-semibold">Tidak ada hasil</h2>
              <p className="mt-2 text-brand-text-muted">
                Coba kata kunci lain atau ubah kategori filter.
              </p>
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory(ALL_CATEGORIES);
                }}
              >
                Reset Filter
              </Button>
            </div>
          ) : isError ? (
            <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-6 py-14 text-center shadow-soft">
              <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
              <h2 className="font-display text-2xl font-semibold">Gagal memuat koleksi buku</h2>
              <p className="mt-2 text-brand-text-muted">Terjadi kesalahan saat mengambil data. Periksa koneksi internet dan coba lagi.</p>
              <Button className="mt-5" onClick={() => void refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center shadow-soft">
              <BookOpen className="mx-auto mb-4 h-10 w-10 text-brand-accent" />
              <h2 className="font-display text-2xl font-semibold">Belum ada buku publik</h2>
              <p className="mt-2 text-brand-text-muted">Buku yang sudah dipublikasikan akan tampil di sini.</p>
              <Button asChild className="mt-5">
                <Link to="/blog">Kembali ke Blog</Link>
              </Button>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
