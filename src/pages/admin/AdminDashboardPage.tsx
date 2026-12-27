import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Edit, Trash2, FileEdit, ArrowUpRight, AlertTriangle, ArrowRight, AlertCircle } from 'lucide-react';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useAdminArticleList } from '@/lib/queries/articles';
import type { ArticleSummary } from '@shared/types';
import { isArticleVisibleToPublic } from '@shared/visibility';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';

import { AdminSearch, adminSelectClassName } from '@/components/admin/AdminSearch';
import { AdminActionMenu } from '@/components/admin/AdminActionMenu';

function formatArticleDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function AdminDashboardPage() {
  const { data, isLoading, isError, refetch } = useAdminArticleList();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [searchParams, setSearchParams] = useSearchParams();
  const reviewUncategorized = searchParams.get('review') === 'category';
  const [status, setStatus] = useState('all');
  const articles: ArticleSummary[] = data ?? [];

  const publishedCount = articles.filter(isArticleVisibleToPublic).length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;
  const uncategorizedCount = articles.filter((article) => !article.category?.trim()).length;
  const filteredArticles = articles.filter((article) =>
    (status === 'all' || (status === 'published' ? isArticleVisibleToPublic(article) : article.status === 'draft')) &&
    (!reviewUncategorized || !article.category?.trim()) &&
    `${article.title} ${article.author ?? ''}`.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID'))
  ).sort((a, b) => (sort === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));

  const deleteMutation = useAdminMutation<unknown, string>({
    run: (slug) => api(`/api/v1/articles/${slug}`, { method: 'DELETE' }),
    invalidates: [queryKeys.articles.all, queryKeys.analytics.overview],
    success: 'Artikel berhasil dihapus.',
    error: 'Gagal menghapus artikel.',
  });

  return (
    <Container className="px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
      <AdminPageHeader
        title="Dasbor"
        description="Ruang kerja untuk merawat cerita dan pengetahuan umat."
        actions={<Button variant="outline" asChild><Link to="/">Lihat website<ArrowUpRight className="ml-2 h-4 w-4" aria-hidden /></Link></Button>}
      />
      <div className="mb-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_318px] lg:gap-6">
        <section className="space-y-4 rounded-lg bg-brand-deep p-5 text-white sm:p-7" aria-labelledby="editorial-title">
          <p className="text-xs font-semibold tracking-[0.12em] text-brand-inverse-muted">RUANG EDITORIAL</p>
          <h2 id="editorial-title" className="text-2xl font-bold leading-tight sm:text-[32px]">Rawat cerita.<br />Bagikan pengetahuan.</h2>
          <p className="text-sm text-brand-inverse-muted">Tuliskan renungan, tradisi, dan kabar kebersamaan pura.</p>
          <Button asChild className="bg-white text-brand-primary hover:bg-brand-tint"><Link to="/admin/new-article">Buat Artikel<Plus className="ml-2 h-4 w-4" aria-hidden /></Link></Button>
        </section>
        <section className="flex items-center gap-4 rounded-lg bg-brand-tint p-5 lg:block lg:p-7" aria-label="Ringkasan artikel">
          <p className="hidden text-xs font-semibold tracking-wider text-brand-primary lg:block">ARTIKEL ANDA</p>
          {isLoading ? <Skeleton className="mt-4 h-24" /> : isError ? <p className="mt-4 text-sm text-brand-text-muted">Ringkasan belum tersedia.</p> : <>
            <div className="flex items-center gap-4 text-brand-primary lg:mt-3"><p className="text-4xl font-semibold tabular-nums lg:text-6xl">{publishedCount.toLocaleString('id-ID')}</p><p className="text-sm font-medium">artikel<br />sudah terbit</p></div>
            <p className="ml-auto flex items-center gap-2 text-sm font-semibold text-brand-text lg:ml-0 lg:mt-4 lg:border-t lg:border-brand-border lg:pt-4"><FileEdit className="h-5 w-5 text-brand-primary" aria-hidden />{draftCount.toLocaleString('id-ID')} draf</p>
            <p className="mt-3 hidden text-xs text-brand-text-muted lg:block">{articles.length.toLocaleString('id-ID')} artikel dalam koleksi. Kelola tulisan terbit dan draf di bawah ini.</p>
          </>}
        </section>
      </div>
      {!isLoading && !isError && uncategorizedCount > 0 && <aside className="mb-6 flex flex-col gap-4 rounded-lg bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div className="flex gap-3"><AlertTriangle className="h-5 w-5 shrink-0 text-amber-800" aria-hidden /><div><h2 className="text-sm font-semibold text-amber-900">Satu hal untuk dirapikan</h2><p className="mt-1 text-xs text-amber-900">{uncategorizedCount} artikel belum memiliki kategori. Rapikan agar lebih mudah ditemukan.</p></div></div><Button variant="ghost" className="shrink-0 justify-between text-amber-900" onClick={() => { setSearch(''); setStatus('all'); setSearchParams({ review: 'category' }); document.getElementById('artikel')?.scrollIntoView({ block: 'start' }); }}>Tinjau kategori<ArrowRight className="h-4 w-4" aria-hidden /></Button></aside>}
      <div>
        <Card id="artikel" className="scroll-mt-24 rounded-none border-0 shadow-none">
          <CardHeader className="gap-4 p-0 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div><CardTitle>Artikel</CardTitle><CardDescription className="mt-2">Kelola tulisan yang dibagikan kepada umat.</CardDescription></div>
            <div className="w-full sm:max-w-xs"><AdminSearch label="Cari artikel" placeholder="Cari judul atau penulis" value={search} onChange={setSearch} /></div>
          </CardHeader>
          <CardContent className="p-0">
            {reviewUncategorized && <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-brand-tint px-4 py-2 text-xs text-brand-primary"><p>Meninjau artikel tanpa kategori</p><Button variant="ghost" size="sm" onClick={() => setSearchParams({})}>Hapus filter</Button></div> }
            <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div className="flex flex-wrap gap-2" role="group" aria-label="Filter status artikel">
              {[{ value: 'all', label: 'Semua', count: articles.length }, { value: 'published', label: 'Terbit', count: publishedCount }, { value: 'draft', label: 'Draf', count: draftCount }].map((filter) => <Button key={filter.value} variant={status === filter.value ? 'default' : 'outline'} size="sm" aria-pressed={status === filter.value} onClick={() => setStatus(filter.value)}>{filter.label} {isLoading || isError ? '' : filter.count}</Button>)}
            </div><select aria-label="Urutkan artikel" value={sort} onChange={(event) => setSort(event.target.value)} className={adminSelectClassName}><option value="newest">Terbaru</option><option value="oldest">Terlama</option></select></div>
            {isError ? <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 p-4 text-sm"><AlertCircle className="h-5 w-5 text-destructive" aria-hidden /><p>Gagal memuat artikel.</p><Button variant="outline" onClick={() => void refetch()}>Coba Lagi</Button></div> : <>
            <div className="[&>div]:overflow-visible">
              <Table className="table-fixed" role="table">
                <TableCaption className="sr-only">Daftar artikel Pura Ngesti Dharma</TableCaption>
                <TableHeader className="hidden md:table-header-group" role="rowgroup">
                  <TableRow role="row">
                    <TableHead scope="col" role="columnheader" className="px-2">Judul artikel</TableHead>
                    <TableHead scope="col" role="columnheader" className="hidden px-2 md:table-cell md:w-[88px]">Status</TableHead>
                    <TableHead scope="col" role="columnheader" className="hidden px-2 md:table-cell md:w-[116px]">Penulis</TableHead>
                    <TableHead scope="col" role="columnheader" className="hidden px-2 md:table-cell md:w-[112px]">Tanggal</TableHead>
                    <TableHead scope="col" role="columnheader" className="px-2 text-right md:w-[148px]">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="block md:table-row-group" role="rowgroup">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i} role="row" className="block py-5 md:table-row md:py-0">
                        <TableCell role="cell" className="block p-0 md:table-cell md:px-2 md:py-3">
                          <Skeleton className="h-4 w-3/4 max-w-48" />
                          <Skeleton className="mt-3 h-5 w-16 md:hidden" />
                          <Skeleton className="mt-3 h-3 w-32 md:hidden" />
                        </TableCell>
                        <TableCell role="cell" className="hidden md:table-cell md:px-2 md:py-3"><Skeleton className="h-4 w-14" /></TableCell>
                        <TableCell role="cell" className="hidden md:table-cell md:px-2 md:py-3"><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell role="cell" className="hidden md:table-cell md:px-2 md:py-3"><Skeleton className="h-4 w-20" /></TableCell>
                        <TableCell role="cell" className="mt-3 block p-0 md:mt-0 md:table-cell md:px-2 md:py-3 md:text-right"><Skeleton className="h-11 w-full md:ml-auto md:w-28" /></TableCell>
                      </TableRow>
                    ))
                  ) : filteredArticles.length > 0 ? (
                    filteredArticles.map((article) => {
                      const isPublished = isArticleVisibleToPublic(article);
                      const statusLabel = isPublished ? 'Terbit' : 'Draf';
                      const statusBadgeClass = isPublished ? 'bg-brand-tint text-brand-primary' : 'bg-brand-soft text-brand-text-muted';
                      const authorName = article.author?.trim() ?? '';
                      const formattedDate = formatArticleDate(article.date);
                      return (
                      <TableRow key={article.slug} role="row" className="block py-5 md:table-row md:py-0">
                        <TableCell role="cell" className="block min-w-0 break-words p-0 font-medium md:table-cell md:px-2 md:py-3">
                          <div className="flex flex-col items-start gap-3 md:block">
                            {article.title}
                            <Badge variant="secondary" className={`${statusBadgeClass} text-xs md:hidden`}>{statusLabel}</Badge>
                            <p className="text-xs font-normal tabular-nums text-brand-text-muted md:hidden">{authorName ? `${authorName} · ${formattedDate}` : formattedDate}</p>
                          </div>
                        </TableCell>
                        <TableCell role="cell" className="hidden md:table-cell md:px-2 md:py-3"><Badge variant="secondary" className={statusBadgeClass}>{statusLabel}</Badge></TableCell>
                        <TableCell role="cell" className="hidden min-w-0 break-words md:table-cell md:px-2 md:py-3">{authorName || '-'}</TableCell>
                        <TableCell role="cell" className="hidden whitespace-nowrap tabular-nums md:table-cell md:px-2 md:py-3">{formattedDate}</TableCell>
                        <TableCell role="cell" className="mt-3 flex items-center justify-between gap-2 p-0 md:mt-0 md:table-cell md:whitespace-nowrap md:px-2 md:py-3 md:text-right">
                          <div className="flex w-full items-center justify-between gap-1 md:justify-end">
                          <Button type="button" variant="ghost" size="sm" asChild className="min-h-11">
                            <Link to={`/admin/edit-article/${article.slug}`} aria-label={`Edit artikel ${article.title}`}>
                              <Edit className="h-4 w-4" aria-hidden="true" /><span className="md:hidden">Edit artikel</span><span className="hidden md:inline">Edit</span>
                            </Link>
                          </Button>
                          <AdminActionMenu label={`Aksi artikel ${article.title}`}><AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Hapus artikel ${article.title}`}
                                className="min-h-11 w-full justify-start text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />Hapus artikel
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Hapus artikel?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Tindakan ini tidak dapat dibatalkan. Artikel akan dihapus secara permanen.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Batal</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteMutation.mutate(article.slug)}
                                  className="bg-destructive hover:bg-destructive/90"
                                  disabled={deleteMutation.isPending}
                                >
                                  Hapus
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog></AdminActionMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                      );
                    })
                  ) : (
                    <TableRow role="row" className="block md:table-row"><TableCell role="cell" colSpan={5} className="flex h-24 w-full items-center justify-center p-4 text-center md:table-cell">{articles.length ? 'Tidak ada artikel yang sesuai.' : 'Tidak ada artikel.'}</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex flex-col gap-2 text-xs text-brand-text-muted sm:flex-row sm:justify-between"><p role="status">{isLoading ? 'Memuat artikel…' : `Menampilkan ${filteredArticles.length} dari ${articles.length} artikel`}</p><p>Diurutkan berdasarkan tanggal publikasi</p></div>
            </>}
          </CardContent>
        </Card>
      </div>
    </Container>
  );
}
