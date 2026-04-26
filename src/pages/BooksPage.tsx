import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, BookOpen } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { OptimizedImage } from '@/components/OptimizedImage';
import SectionHeading from '@/components/SectionHeading';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { BookListResponse } from '@shared/types';

export function BooksPage() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.books.list({ page: 1, limit: 24 }),
    queryFn: () => api<BookListResponse>('/api/v1/books?limit=24'),
    staleTime: 5 * 60 * 1000,
  });

  const books = data?.items ?? [];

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
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-brand-accent">Library</p>
            <SectionHeading>Koleksi Buku</SectionHeading>
            <p className="max-w-2xl text-brand-text-muted">
              Pilih buku untuk membuka reader publik dan membagikan linknya.
            </p>
          </div>

          {isPending ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <Skeleton key={index} className="aspect-[3/4] rounded-xl" />
              ))}
            </div>
          ) : books.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {books.map((book, index) => (
                <motion.article
                  key={book.slug}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: index * 0.04 }}
                  className="group overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-soft transition-transform hover:-translate-y-1"
                >
                  <Link to={`/buku/${book.slug}`} className="block">
                    <div className="aspect-[3/4] overflow-hidden bg-stone-100">
                      <OptimizedImage
                        src={book.coverUrl}
                        alt={book.title}
                        className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                        objectFit="cover"
                        priority={index < 4}
                      />
                    </div>
                    <div className="space-y-3 p-4">
                      <h2 className="font-display text-xl font-semibold leading-snug">{book.title}</h2>
                      <div className="flex items-center justify-between text-sm text-brand-text-muted">
                        <span>{book.pageCount ? `${book.pageCount} halaman` : 'Flipbook'}</span>
                        <span className="inline-flex items-center text-brand-accent">
                          Baca
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.article>
              ))}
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
