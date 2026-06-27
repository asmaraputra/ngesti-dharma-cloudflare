import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  TrendingUp,
  Users,
} from 'lucide-react';

import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { AnalyticsOverview } from '@shared/types';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Container } from '@/components/Container';

const CategoryBarChart = lazy(() =>
  import('@/components/admin/AnalyticsCharts').then((mod) => ({ default: mod.CategoryBarChart }))
);
const StatusPieChart = lazy(() =>
  import('@/components/admin/AnalyticsCharts').then((mod) => ({ default: mod.StatusPieChart }))
);
const TrendLineChart = lazy(() =>
  import('@/components/admin/AnalyticsCharts').then((mod) => ({ default: mod.TrendLineChart }))
);

interface StatCardProps {
  title: string;
  value: number | string;
  description?: string;
  icon: React.ReactNode;
  accent?: string;
}

function StatCard({ title, value, description, icon, accent = 'text-brand-accent' }: StatCardProps) {
  return (
    <Card>
      <CardContent className="flex items-start gap-4 p-5">
        <div className={`rounded-lg bg-brand-surface-muted p-3 ${accent}`}>{icon}</div>
        <div className="flex-1">
          <p className="text-sm font-medium text-brand-text-muted">{title}</p>
          <p className="mt-1 text-2xl font-bold text-brand-text">
            {typeof value === 'number' ? value.toLocaleString('id-ID') : value}
          </p>
          {description ? <p className="mt-1 text-xs text-brand-text-muted">{description}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function ChartFallback() {
  return <Skeleton className="h-72 w-full rounded-lg" />;
}

export function AdminAnalyticsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.analytics.overview,
    queryFn: () => api<AnalyticsOverview>('/api/v1/analytics/overview'),
    staleTime: 60_000,
  });

  return (
    <div className="min-h-screen bg-brand-background">
      <Container className="py-4 sm:py-6 lg:py-8">
        <div className="flex flex-col gap-3 mb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold">Dasbor Analitik</h1>
            <p className="text-sm text-brand-text-muted">Ringkasan konten dan aktivitas pengunjung Pura Ngesti Dharma.</p>
          </div>
          <Button asChild variant="outline">
            <Link to="/admin/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Dashboard
            </Link>
          </Button>
        </div>

        {isError ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="text-brand-text">Gagal memuat data analytics.</p>
              <Button onClick={() => refetch()}>Coba lagi</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {/* Stat Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)
              ) : (
                <>
                  <StatCard
                    title="Total Artikel"
                    value={data?.articles.total ?? 0}
                    description={`${data?.articles.published ?? 0} published \u00B7 ${data?.articles.draft ?? 0} draft`}
                    icon={<FileText className="h-5 w-5" />}
                  />
                  <StatCard
                    title="Total Buku"
                    value={data?.books.total ?? 0}
                    description={`${data?.books.published ?? 0} publik \u00B7 ${data?.books.private ?? 0} privat \u00B7 ${(data?.books.totalPages ?? 0).toLocaleString('id-ID')} halaman`}
                    icon={<BookOpen className="h-5 w-5" />}
                    accent="text-cyan-700"
                  />
                  <StatCard
                    title="Foto Galeri"
                    value={data?.gallery.total ?? 0}
                    description="Total gambar di galeri"
                    icon={<ImageIcon className="h-5 w-5" />}
                    accent="text-purple-700"
                  />
                  <StatCard
                    title="Pengunjung"
                    value={data?.visitors.total ?? 0}
                    description={`Hari ini: ${(data?.visitors.today ?? 0).toLocaleString('id-ID')}`}
                    icon={<Users className="h-5 w-5" />}
                    accent="text-emerald-700"
                  />
                </>
              )}
            </div>

            {/* Trend Chart */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-brand-accent" />
                  <CardTitle>Tren Konten 30 Hari Terakhir</CardTitle>
                </div>
                <CardDescription>Jumlah artikel, buku, dan foto galeri yang ditambahkan per hari.</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading || !data ? (
                  <ChartFallback />
                ) : (
                  <Suspense fallback={<ChartFallback />}>
                    <TrendLineChart data={data.trend} />
                  </Suspense>
                )}
              </CardContent>
            </Card>

            {/* Pie Charts: Article & Book Status */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-brand-accent" />
                    <CardTitle>Status Artikel</CardTitle>
                  </div>
                  <CardDescription>Distribusi artikel published vs draft.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading || !data ? (
                    <ChartFallback />
                  ) : (
                    <Suspense fallback={<ChartFallback />}>
                      <StatusPieChart
                        data={[
                          { name: 'Dipublikasikan', value: data.articles.published },
                          { name: 'Draf', value: data.articles.draft },
                        ]}
                      />
                    </Suspense>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-cyan-700" />
                    <CardTitle>Status Buku</CardTitle>
                  </div>
                  <CardDescription>Distribusi buku publik vs privat.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading || !data ? (
                    <ChartFallback />
                  ) : (
                    <Suspense fallback={<ChartFallback />}>
                      <StatusPieChart
                        data={[
                          { name: 'Publik', value: data.books.published },
                          { name: 'Privat', value: data.books.private },
                        ]}
                      />
                    </Suspense>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Bar Charts: Categories */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Top Kategori Artikel</CardTitle>
                  <CardDescription>10 kategori artikel teratas berdasarkan jumlah.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading || !data ? (
                    <ChartFallback />
                  ) : (
                    <Suspense fallback={<ChartFallback />}>
                      <CategoryBarChart data={data.articles.byCategory} />
                    </Suspense>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top Kategori Buku</CardTitle>
                  <CardDescription>10 kategori buku teratas berdasarkan jumlah.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading || !data ? (
                    <ChartFallback />
                  ) : (
                    <Suspense fallback={<ChartFallback />}>
                      <CategoryBarChart data={data.books.byCategory} />
                    </Suspense>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Lists */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Artikel Terbaru</CardTitle>
                  <CardDescription>5 artikel terakhir berdasarkan tanggal.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : data && data.articles.recent.length > 0 ? (
                    <ul className="divide-y divide-brand-accent/15">
                      {data.articles.recent.map((article) => (
                        <li key={article.slug} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <Link
                              to={`/admin/edit-article/${article.slug}`}
                              className="block truncate font-medium text-brand-text hover:text-brand-accent"
                            >
                              {article.title}
                            </Link>
                            <p className="text-xs text-brand-text-muted">
                              {article.date}
                              {article.category ? ` \u00B7 ${article.category}` : ''}
                            </p>
                          </div>
                          {article.status === 'draft' ? (
                            <Badge variant="secondary" className="shrink-0">Draf</Badge>
                          ) : (
                            <Badge className="shrink-0 bg-emerald-600 hover:bg-emerald-700">Dipublikasikan</Badge>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-8 text-center text-sm text-brand-text-muted">Belum ada artikel.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Buku Terbaru</CardTitle>
                  <CardDescription>5 buku digital terakhir yang ditambahkan.</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : data && data.books.recent.length > 0 ? (
                    <ul className="divide-y divide-brand-accent/15">
                      {data.books.recent.map((book) => (
                        <li key={book.slug} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <Link
                              to={`/buku/${book.slug}`}
                              className="block truncate font-medium text-brand-text hover:text-brand-accent"
                            >
                              {book.title}
                            </Link>
                            <p className="text-xs text-brand-text-muted">
                              {book.author ? `oleh ${book.author}` : 'Tanpa penulis'}
                              {book.year ? ` \u00B7 ${book.year}` : ''}
                              {book.category ? ` \u00B7 ${book.category}` : ''}
                            </p>
                          </div>
                          {book.status === 'private' ? (
                            <Badge variant="secondary" className="shrink-0">
                              <Eye className="mr-1 h-3 w-3" /> Privat
                            </Badge>
                          ) : (
                            <Badge className="shrink-0 bg-cyan-700 hover:bg-cyan-800">Publik</Badge>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-8 text-center text-sm text-brand-text-muted">Belum ada buku.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}

export default AdminAnalyticsPage;
