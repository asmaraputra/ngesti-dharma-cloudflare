import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Edit, Trash2, FileText, Send, FileEdit } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { Article, ArticleListResponse } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/goey-toaster';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';

const AdminArticlesChart = lazy(() => import('@/components/admin/AdminArticlesChart'));

export function AdminDashboardPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.articles.all,
    queryFn: () => api<ArticleListResponse>('/api/v1/articles?include_drafts=true'),
    select: (d) => d.items ?? [],
  });
  const articles: Article[] = data ?? [];

  const publishedCount = articles.filter((a) => (a.status || 'published') === 'published').length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;

  const deleteMutation = useMutation({
    mutationFn: (slug: string) => api(`/api/v1/articles/${slug}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Artikel berhasil dihapus.');
      void queryClient.invalidateQueries({ queryKey: queryKeys.articles.all });
    },
    onError: () => toast.error('Gagal menghapus artikel.'),
  });

  return (
    <Container className="py-6">
      <AdminPageHeader
        title="Dasbor"
        description="Ringkasan konten dan pengelolaan artikel."
        actions={
          <Button asChild>
            <Link to="/admin/new-article">
              <PlusCircle className="mr-2 h-4 w-4" /> Buat Artikel
            </Link>
          </Button>
        }
      />

      {/* Stat ringkas */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)
        ) : (
          <>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <div className="rounded-lg bg-brand-surface-muted p-2.5 text-brand-accent">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-brand-text">{articles.length.toLocaleString('id-ID')}</p>
                  <p className="text-xs text-brand-text-muted">Total Artikel</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <div className="rounded-lg bg-brand-surface-muted p-2.5 text-brand-accent">
                  <Send className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-brand-text">{publishedCount.toLocaleString('id-ID')}</p>
                  <p className="text-xs text-brand-text-muted">Dipublikasikan</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <div className="rounded-lg bg-brand-surface-muted p-2.5 text-brand-accent">
                  <FileEdit className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-brand-text">{draftCount.toLocaleString('id-ID')}</p>
                  <p className="text-xs text-brand-text-muted">Draf</p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
        <Card>
          <CardHeader>
            <CardTitle>Status Artikel</CardTitle>
            <CardDescription>Perbandingan artikel terbit dan draf.</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<div className="h-72 w-full animate-pulse rounded-lg bg-brand-surface-muted" />}>
              <AdminArticlesChart articles={articles} />
            </Suspense>
          </CardContent>
        </Card>

        <Card id="artikel" className="lg:col-span-2 scroll-mt-6">
          <CardHeader>
            <CardTitle>Artikel</CardTitle>
            <CardDescription>Kelola artikel blog Anda di sini.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Judul</TableHead>
                    <TableHead className="hidden md:table-cell">Penulis</TableHead>
                    <TableHead className="hidden sm:table-cell">Tanggal</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                        <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell className="hidden sm:table-cell"><Skeleton className="h-4 w-20" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : articles.length > 0 ? (
                    articles.map((article) => (
                      <TableRow key={article.slug}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {article.title}
                            {article.status === 'draft' && (
                              <Badge variant="secondary" className="text-xs">Draf</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{article.author}</TableCell>
                        <TableCell className="hidden sm:table-cell">{article.date}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button type="button" variant="ghost" size="icon" asChild>
                            <Link to={`/admin/edit-article/${article.slug}`} aria-label={`Edit artikel ${article.title}`}>
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Hapus artikel ${article.title}`}
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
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
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow><TableCell colSpan={4} className="text-center h-24">Tidak ada artikel.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </Container>
  );
}
