import { lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PlusCircle, Edit, Trash2, BookText, Image, Home, Library, BarChart3, Bug, HardDrive } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAdminStore } from '@/stores/admin-store';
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

const AdminArticlesChart = lazy(() => import('@/components/admin/AdminArticlesChart'));

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const logout = useAdminStore((state) => state.logout);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.articles.all,
    queryFn: () => api<ArticleListResponse>('/api/v1/articles?include_drafts=true'),
    select: (d) => d.items ?? [],
  });
  const articles: Article[] = data ?? [];

  const deleteMutation = useMutation({
    mutationFn: (slug: string) => api(`/api/v1/articles/${slug}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Artikel berhasil dihapus.');
      void queryClient.invalidateQueries({ queryKey: queryKeys.articles.all });
    },
    onError: () => toast.error('Gagal menghapus artikel.'),
  });

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-brand-background">
      <Container className="py-4 sm:py-6 lg:py-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-display font-bold">Dasbor Admin</h1>
          <div className="flex gap-2">
            <Button type="button" asChild variant="outline">
              <Link to="/">
                <Home className="mr-2 h-4 w-4" />
                Beranda
              </Link>
            </Button>
            <Button type="button" onClick={handleLogout} variant="outline">Keluar</Button>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <Card>
            <CardHeader>
              <CardTitle>Analitik</CardTitle>
              <CardDescription>Ringkasan status artikel saat ini.</CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense fallback={<div className="h-72 w-full animate-pulse rounded-lg bg-brand-surface-muted" />}>
                <AdminArticlesChart articles={articles} />
              </Suspense>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <CardTitle>Manajemen Konten</CardTitle>
                  <CardDescription>Kelola artikel blog, galeri foto, buku digital, dan analitik.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4">
              <Link to="/admin/dashboard#artikel" className="block">
                <div className="p-5 border rounded-lg hover:bg-brand-surface-muted transition-colors h-full">
                  <BookText className="w-7 h-7 text-brand-accent mb-2" />
                  <h3 className="font-semibold">Manajemen Artikel</h3>
                  <p className="text-sm text-muted-foreground">Buat, edit, dan hapus artikel blog.</p>
                </div>
              </Link>
              <Link to="/admin/gallery" className="block">
                <div className="p-5 border rounded-lg hover:bg-brand-surface-muted transition-colors h-full">
                  <Image className="w-7 h-7 text-brand-accent mb-2" />
                  <h3 className="font-semibold">Manajemen Galeri</h3>
                  <p className="text-sm text-muted-foreground">Unggah, edit, dan hapus foto galeri.</p>
                </div>
              </Link>
              <Link to="/admin/books" className="block">
                <div className="p-5 border rounded-lg hover:bg-brand-surface-muted transition-colors h-full">
                  <Library className="w-7 h-7 text-brand-accent mb-2" />
                  <h3 className="font-semibold">Manajemen Buku Digital</h3>
                  <p className="text-sm text-muted-foreground">Unggah PDF dan kelola tautan flipbook publik.</p>
                </div>
              </Link>
              <Link to="/admin/analytics" className="block">
                <div className="p-5 border rounded-lg hover:bg-brand-surface-muted transition-colors h-full">
                  <BarChart3 className="w-7 h-7 text-brand-accent mb-2" />
                  <h3 className="font-semibold">Dasbor Analitik</h3>
                  <p className="text-sm text-muted-foreground">Lihat statistik konten, kategori, dan tren pengunjung.</p>
                </div>
              </Link>
              <Link to="/admin/errors" className="block">
                <div className="p-5 border rounded-lg hover:bg-brand-surface-muted transition-colors h-full">
                  <Bug className="w-7 h-7 text-brand-accent mb-2" />
                  <h3 className="font-semibold">Log Kesalahan</h3>
                  <p className="text-sm text-muted-foreground">Pantau error klien dan server yang tersimpan di database.</p>
                </div>
              </Link>
              <Link to="/admin/storage" className="block">
                <div className="p-5 border rounded-lg hover:bg-brand-surface-muted transition-colors h-full">
                  <HardDrive className="w-7 h-7 text-brand-accent mb-2" />
                  <h3 className="font-semibold">Penyimpanan R2</h3>
                  <p className="text-sm text-muted-foreground">Browse & hapus file di bucket tanpa dashboard Cloudflare.</p>
                </div>
              </Link>
            </CardContent>
          </Card>

          <Card id="artikel" className="lg:col-span-2 scroll-mt-6">
            <CardHeader>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <CardTitle>Artikel</CardTitle>
                  <CardDescription>Kelola artikel blog Anda di sini.</CardDescription>
                </div>
                <Button asChild>
                  <Link to="/admin/new-article">
                    <PlusCircle className="mr-2 h-4 w-4" /> Buat Baru
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="border rounded-lg">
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
                              <Link to={`/admin/edit-article/${article.slug}`}><Edit className="h-4 w-4" /></Link>
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                  <Trash2 className="h-4 w-4" />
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
    </div>
  );
}
