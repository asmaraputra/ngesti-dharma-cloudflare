import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BookOpen, FileText, Image } from 'lucide-react';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { AnalyticsOverview } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';

export function AdminAnalyticsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.analytics.overview,
    queryFn: () => api<AnalyticsOverview>('/api/v1/analytics/overview'),
    staleTime: 60_000,
  });
  const articles = data?.articles;
  const books = data?.books;
  const collectionTotal = (articles?.total ?? 0) + (books?.total ?? 0) + (data?.gallery.total ?? 0);
  const publicationTotal = (articles?.total ?? 0) + (books?.total ?? 0);
  const published = (articles?.published ?? 0) + (books?.published ?? 0);
  const publicationRate = publicationTotal ? Math.round(published / publicationTotal * 100) : 0;
  const categoryTotal = articles?.byCategory.reduce((sum, category) => sum + category.count, 0) ?? 0;
  const uncategorized = articles?.byCategory.find((category) => category.name === 'Tanpa kategori')?.count ?? (categoryTotal === articles?.total ? 0 : null);
  const activity = (data?.trend ?? []).reduce((sum, point) => ({ articles: sum.articles + point.articles, books: sum.books + point.books, gallery: sum.gallery + point.gallery }), { articles: 0, books: 0, gallery: 0 });
  const activityTotal = activity.articles + activity.books + activity.gallery;
  const composition = [
    { label: 'Artikel', count: articles?.total ?? 0, detail: `${articles?.published ?? 0} terbit · ${articles?.draft ?? 0} draf`, icon: FileText, color: 'bg-brand-primary' },
    { label: 'Buku digital', count: books?.total ?? 0, detail: `${books?.published ?? 0} publik · ${books?.totalPages ?? 0} halaman`, icon: BookOpen, color: 'bg-[#D7B66E]' },
    { label: 'Foto galeri', count: data?.gallery.total ?? 0, detail: 'Dokumentasi dalam koleksi', icon: Image, color: 'bg-brand-highlight' },
  ];

  return (
    <Container className="space-y-7 px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
      <AdminPageHeader title="Analitik" description="Jangkauan website, kondisi koleksi, dan langkah berikutnya." actions={<Button variant="outline" asChild><Link to="/">Lihat website<ArrowUpRight className="h-4 w-4" aria-hidden /></Link></Button>} />
      {isLoading ? <div className="space-y-7" aria-label="Memuat analitik"><Skeleton className="h-64" /><Skeleton className="h-36" /><Skeleton className="h-72" /></div> : isError || !data ? (
        <div role="alert" className="rounded-lg border border-brand-border p-12 text-center"><p>Gagal memuat data analitik.</p><Button onClick={() => void refetch()} className="mt-4">Coba Lagi</Button></div>
      ) : <>
        <section aria-label="Jangkauan website" className="grid gap-6 rounded-lg bg-brand-deep p-6 text-white sm:p-8 lg:grid-cols-[2fr_1fr] lg:gap-10">
          <div><p className="text-xs font-semibold tracking-wider text-brand-inverse-muted">JANGKAUAN WEBSITE</p><p className="mt-3 text-6xl font-semibold leading-none tabular-nums sm:text-7xl">{data.visitors.total.toLocaleString('id-ID')}</p><h2 className="mt-3 text-lg font-medium">Pengunjung tercatat</h2><p className="mt-2 text-xs text-brand-inverse-muted">Total kumulatif, bukan jumlah pengunjung dalam 30 hari terakhir.</p></div>
          <div className="border-t border-white/20 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"><p className="text-xs font-semibold tracking-wider text-brand-highlight">HARI INI</p><p className="mt-4 text-4xl font-semibold tabular-nums">{data.visitors.today.toLocaleString('id-ID')}</p><p className="mt-3 text-sm text-brand-inverse-muted">{data.visitors.today ? 'Kunjungan yang tercatat hari ini.' : 'Belum ada kunjungan yang tercatat hari ini.'}</p></div>
        </section>
        <section aria-label="Komposisi koleksi" className="border-b border-brand-border pb-6">
          <h2 className="mb-5 text-xs font-semibold tracking-wider text-brand-text-muted">KOMPOSISI KOLEKSI · {collectionTotal} ITEM</h2>
          <div className="grid grid-cols-3 gap-3 sm:gap-6">{composition.map(({ label, count, detail, icon: Icon }) => <div key={label} className="min-w-0 border-brand-border px-1 sm:border-r sm:last:border-0"><p className="flex flex-wrap items-center gap-2 text-xs text-brand-text-muted"><Icon className="h-4 w-4 text-brand-primary" aria-hidden />{label}</p><p className="mt-3 text-3xl font-semibold tabular-nums sm:text-4xl">{count.toLocaleString('id-ID')}</p><p className="mt-2 text-xs text-brand-text-muted">{detail}</p></div>)}</div>
          <div className="mt-6 flex h-2 gap-1 overflow-hidden rounded-sm" aria-hidden>{composition.map(({ label, count, color }) => <span key={label} className={color} style={{ width: `${collectionTotal ? count / collectionTotal * 100 : 0}%` }} />)}</div>
        </section>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="min-w-0 rounded-lg bg-brand-soft p-6 sm:p-7" aria-labelledby="catalog-quality-title">
            <p className="text-xs font-semibold tracking-wider text-brand-text-muted">KUALITAS KATALOG</p>
            <h2 id="catalog-quality-title" className="mt-4 text-xl font-bold">{uncategorized === null ? 'Periksa kategori koleksi.' : uncategorized ? 'Kategori perlu dirapikan.' : articles?.total ? 'Kategori sudah tertata.' : 'Mulai merawat koleksi.'}</h2>
            <div className="mt-6 flex h-14 gap-2" aria-hidden>{(articles?.byCategory ?? []).map((category) => <div key={category.name} className="flex gap-2" style={{ flexGrow: category.count, flexBasis: 0 }}>{Array.from({ length: Math.min(category.count, 30) }, (_, index) => <span key={index} className={`flex-1 ${category.name === 'Tanpa kategori' ? 'bg-[#D7B66E]' : 'bg-brand-primary'}`} />)}</div>)}</div>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-brand-text-muted">{articles?.byCategory.map((category) => <li key={category.name} className="flex items-center gap-2"><span className={`h-2 w-2 ${category.name === 'Tanpa kategori' ? 'bg-[#D7B66E]' : 'bg-brand-primary'}`} aria-hidden />{category.name} · {category.count}</li>)}</ul>
            <div className="mt-6 flex flex-col gap-3 border-t border-brand-border pt-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-brand-text-muted">{uncategorized === null ? 'Kategori teratas ditampilkan. Tinjau artikel untuk memeriksa kategori lainnya.' : `${uncategorized} dari ${articles?.total ?? 0} artikel belum memiliki kategori.`}</p><Button variant="ghost" size="sm" asChild><Link to="/admin/dashboard?review=category#artikel">Tinjau artikel<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button></div>
          </section>
          <section className="rounded-lg bg-brand-tint p-6 sm:p-7" aria-labelledby="publication-title">
            <p className="text-xs font-semibold tracking-wider text-brand-primary">PUBLIKASI</p><p className="mt-5 text-5xl font-semibold tabular-nums text-brand-primary">{publicationRate}%</p><h2 id="publication-title" className="mt-4 text-lg font-bold">{publicationTotal === 0 ? 'Belum ada publikasi.' : publicationRate === 100 ? 'Siap dibaca publik.' : 'Masih ada yang bisa dibagikan.'}</h2>
            <p className="mt-3 text-sm text-brand-text-muted">{articles?.published ?? 0} artikel dan {books?.published ?? 0} buku telah dipublikasikan.</p><div className="mt-6 grid grid-cols-2 gap-4 border-t border-brand-border pt-4 text-xs text-brand-primary"><p>{articles?.total ?? 0} artikel<br />{articles?.draft ?? 0} draf</p><p>{books?.total ?? 0} buku<br />{books?.private ?? 0} privat</p></div>
          </section>
        </div>
        <section aria-label="Aktivitas 30 hari terakhir" className="flex flex-col gap-4 border-y border-brand-border py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-5"><div className="shrink-0"><p className="text-4xl font-semibold tabular-nums">{activityTotal}</p><p className="text-xs text-brand-text-muted">konten baru</p></div><div><h2 className="text-sm font-semibold">{activityTotal ? 'Pengetahuan terus bertambah.' : 'Belum ada penambahan konten.'}</h2><p className="mt-2 text-xs text-brand-text-muted">{activity.articles} artikel · {activity.books} buku · {activity.gallery} foto galeri</p></div></div><p className="text-xs text-brand-primary">30 hari terakhir</p>
        </section>
        <div className="grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="recent-articles-title"><h2 id="recent-articles-title" className="text-lg font-bold">Artikel terbaru</h2><ul className="mt-3 divide-y divide-brand-border">{articles?.recent.map((article) => <li key={article.slug} className="py-4"><Link to={`/admin/edit-article/${article.slug}`} className="block text-sm font-medium hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">{article.title}</Link><p className="mt-1 text-xs text-brand-text-muted">{article.date} · {article.status === 'draft' ? 'Draf' : 'Terbit'}</p></li>)}</ul>{!articles?.recent.length && <p className="py-6 text-sm text-brand-text-muted">Belum ada artikel.</p>}<Button variant="ghost" asChild><Link to="/admin/dashboard">Kelola semua artikel<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button></section>
          <section aria-labelledby="recent-books-title"><h2 id="recent-books-title" className="text-lg font-bold">Buku terbaru</h2><ul className="mt-3 divide-y divide-brand-border">{books?.recent.map((book) => <li key={book.slug} className="py-4"><Link to="/admin/books" className="block text-sm font-medium hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">{book.title}</Link><p className="mt-1 text-xs text-brand-text-muted">{book.category || 'Tanpa kategori'} · {book.status === 'published' ? 'Publik' : 'Privat'}</p></li>)}</ul>{!books?.recent.length && <p className="py-6 text-sm text-brand-text-muted">Belum ada buku.</p>}<Button variant="ghost" asChild><Link to="/admin/books">Kelola semua buku<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button></section>
        </div>
      </>}
    </Container>
  );
}

export default AdminAnalyticsPage;
