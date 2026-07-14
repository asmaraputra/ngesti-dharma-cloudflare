import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Trash2,
} from 'lucide-react';

import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { ErrorLog, ErrorLogListResponse, ErrorLogSummary } from '@shared/types';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/goey-toaster';
import { Container } from '@/components/Container';

const SEVERITY_OPTIONS = [
  { value: 'all', label: 'Semua severity' },
  { value: 'error', label: 'Error' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
] as const;

function severityVariant(severity: string): 'destructive' | 'secondary' | 'outline' {
  if (severity === 'error') return 'destructive';
  if (severity === 'warning') return 'secondary';
  return 'outline';
}

function formatTimestamp(value: string): string {
  try {
    return new Date(value).toLocaleString('id-ID', {
      dateStyle: 'short',
      timeStyle: 'medium',
    });
  } catch {
    return value;
  }
}

function SummaryCard({
  title,
  value,
  description,
}: {
  title: string;
  value: number;
  description?: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-sm font-medium text-brand-text-muted">{title}</p>
        <p className="mt-1 text-2xl font-bold text-brand-text">
          {value.toLocaleString('id-ID')}
        </p>
        {description ? (
          <p className="mt-1 text-xs text-brand-text-muted">{description}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ErrorDetailRow({ log }: { log: ErrorLog }) {
  const [expanded, setExpanded] = useState(false);
  const hasDetails = Boolean(log.stack || log.component_stack);

  return (
    <>
      <TableRow>
        <TableCell className="whitespace-nowrap text-xs text-brand-text-muted">
          {formatTimestamp(log.timestamp)}
        </TableCell>
        <TableCell>
          <Badge variant={severityVariant(log.severity)}>{log.severity}</Badge>
        </TableCell>
        <TableCell className="max-w-[280px]">
          <p className="truncate font-medium text-brand-text" title={log.message}>
            {log.message}
          </p>
          {log.source ? (
            <p className="truncate text-xs text-brand-text-muted">{log.source}</p>
          ) : null}
        </TableCell>
        <TableCell className="max-w-[200px]">
          <p className="truncate text-xs text-brand-text-muted" title={log.url ?? undefined}>
            {log.url ?? '-'}
          </p>
        </TableCell>
        <TableCell className="text-right">
          {hasDetails ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          ) : null}
        </TableCell>
      </TableRow>
      {expanded && hasDetails ? (
        <TableRow>
          <TableCell colSpan={5} className="bg-brand-surface-muted">
            <div className="space-y-3 p-2 text-xs">
              {log.stack ? (
                <div>
                  <p className="mb-1 font-semibold text-brand-text">Stack trace</p>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-stone-900 p-3 text-stone-100">
                    {log.stack}
                  </pre>
                </div>
              ) : null}
              {log.component_stack ? (
                <div>
                  <p className="mb-1 font-semibold text-brand-text">Component stack</p>
                  <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-md bg-brand-surface-muted p-3 text-brand-text">
                    {log.component_stack}
                  </pre>
                </div>
              ) : null}
              {log.user_agent ? (
                <p className="text-brand-text-muted">
                  <span className="font-semibold">User agent:</span> {log.user_agent}
                </p>
              ) : null}
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
}

export function AdminErrorsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [severity, setSeverity] = useState('all');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const listParams = {
    page,
    limit: 20,
    severity: severity === 'all' ? undefined : severity,
    search: search || undefined,
  };

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: queryKeys.errorLogs.list(listParams),
    queryFn: () => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (severity !== 'all') params.set('severity', severity);
      if (search) params.set('search', search);
      return api<ErrorLogListResponse>(`/api/v1/errors?${params.toString()}`);
    },
    staleTime: 30_000,
  });

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: queryKeys.errorLogs.summary,
    queryFn: () => api<ErrorLogSummary>('/api/v1/errors/summary'),
    staleTime: 30_000,
  });

  const purgeMutation = useMutation({
    mutationFn: () =>
      api<{ deleted: number; olderThanDays: number }>(
        '/api/v1/errors?olderThanDays=90',
        { method: 'DELETE' },
      ),
    onSuccess: (result) => {
      toast.success(`${result.deleted} log lama dihapus.`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.errorLogs.all });
    },
    onError: () => toast.error('Gagal menghapus log lama.'),
  });

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="min-h-screen bg-brand-background">
      <Container className="py-4 sm:py-6 lg:py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold">Log Kesalahan</h1>
            <p className="text-sm text-brand-text-muted">
              Pantau error klien dan server yang tersimpan di D1.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
              Muat Ulang
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/dashboard">
                <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Dashboard
              </Link>
            </Button>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryLoading ? (
            Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-lg" />
            ))
          ) : (
            <>
              <SummaryCard title="Total log" value={summary?.total ?? 0} />
              <SummaryCard title="Error" value={summary?.errors ?? 0} />
              <SummaryCard title="Warning" value={summary?.warnings ?? 0} />
              <SummaryCard
                title="24 jam terakhir"
                value={summary?.last24h ?? 0}
                description="Semua severity"
              />
            </>
          )}
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bug className="h-5 w-5 text-brand-accent" />
                  Daftar Error
                </CardTitle>
                <CardDescription>
                  Data dari ErrorBoundary, window.onerror, dan server global handler.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <form onSubmit={handleSearch} className="flex gap-2">
                  <Input
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Cari pesan, URL, source..."
                    className="w-56"
                  />
                  <Button type="submit" variant="secondary">
                    Cari
                  </Button>
                </form>
                <Select
                  value={severity}
                  onValueChange={(value) => {
                    setSeverity(value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="outline">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Bersihkan &gt;90 hari
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Hapus log lama?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Semua error log lebih dari 90 hari akan dihapus permanen dari D1.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction onClick={() => purgeMutation.mutate()}>
                        Hapus
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isError ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <AlertTriangle className="h-8 w-8 text-amber-600" />
                <p className="text-brand-text">Gagal memuat error logs.</p>
                <Button onClick={() => refetch()}>Coba lagi</Button>
              </div>
            ) : isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 w-full" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-12 text-center text-brand-text-muted">
                Belum ada error log tersimpan.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Waktu</TableHead>
                        <TableHead>Severity</TableHead>
                        <TableHead>Pesan</TableHead>
                        <TableHead>URL / Path</TableHead>
                        <TableHead className="text-right">Detail</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((log) => (
                        <ErrorDetailRow key={log.id} log={log} />
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {pagination && pagination.totalPages > 1 ? (
                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-sm text-brand-text-muted">
                      Halaman {pagination.page} dari {pagination.totalPages} ({pagination.total}{' '}
                      total)
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page >= pagination.totalPages}
                        onClick={() => setPage((prev) => prev + 1)}
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </Container>
    </div>
  );
}

export default AdminErrorsPage;