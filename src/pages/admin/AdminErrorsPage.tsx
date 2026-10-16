import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Trash2 } from 'lucide-react';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { ErrorLogListResponse, ErrorLogSummary } from '@shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminSearch, adminSelectClassName } from '@/components/admin/AdminSearch';

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'medium' });
}

export function AdminErrorsPage() {
  const [page, setPage] = useState(1);
  const [severity, setSeverity] = useState('all');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listParams = { page, limit: 5, severity: severity === 'all' ? undefined : severity, search: search || undefined };
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: queryKeys.errorLogs.list(listParams),
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: '5' });
      if (severity !== 'all') params.set('severity', severity);
      if (search) params.set('search', search);
      return api<ErrorLogListResponse>(`/api/v1/errors?${params}`);
    },
    staleTime: 30_000,
  });
  const summaryQuery = useQuery({ queryKey: queryKeys.errorLogs.summary, queryFn: () => api<ErrorLogSummary>('/api/v1/errors/summary'), staleTime: 30_000 });
  const purgeMutation = useAdminMutation<{ deleted: number; olderThanDays: number }>({
    run: () => api('/api/v1/errors?olderThanDays=90', { method: 'DELETE' }),
    invalidates: [queryKeys.errorLogs.all],
    success: (result) => `${result.deleted} log lama dihapus.`,
    error: 'Gagal menghapus log lama.',
  });
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const summary = summaryQuery.data;
  const metrics = [
    { title: 'Total log', value: summary?.total, description: 'Seluruh log tersimpan' },
    { title: 'Error', value: summary?.errors, description: 'Memerlukan peninjauan' },
    { title: 'Warning', value: summary?.warnings, description: 'Log peringatan tersimpan' },
    { title: '24 jam terakhir', value: summary?.last24h, description: 'Semua tingkat severity' },
  ];

  return (
    <Container className="space-y-6 px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
      <AdminPageHeader title="Log Kesalahan" description="Pantau error klien dan server dari satu tempat." actions={<Button variant="outline" onClick={() => { void refetch(); void summaryQuery.refetch(); }} disabled={isFetching}><RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} aria-hidden />Muat ulang</Button>} />
      <section aria-label="Ringkasan log" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {metrics.map((metric) => <div key={metric.title} className="min-w-0 rounded-lg border border-brand-border bg-white p-4 sm:p-5"><p className="text-xs text-brand-text-muted">{metric.title}</p>{summaryQuery.isLoading ? <Skeleton className="my-3 h-9" /> : <p className="mt-3 text-3xl font-semibold tabular-nums">{metric.value?.toLocaleString('id-ID') ?? '–'}</p>}<p className="mt-2 text-xs text-brand-text-muted">{summaryQuery.isError ? 'Ringkasan belum tersedia' : metric.description}</p></div>)}
      </section>
      <section aria-label="Daftar log kesalahan" className="rounded-lg bg-white p-4 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <form className="flex min-w-0 flex-1 gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); setSelectedId(null); setSearch(searchInput.trim()); }}>
            <AdminSearch label="Cari log" placeholder="Cari pesan, URL, atau sumber" value={searchInput} onChange={setSearchInput} /><Button type="submit" variant="outline">Cari</Button>
          </form>
          <select aria-label="Severity log" className={adminSelectClassName} value={severity} onChange={(event) => { setSeverity(event.target.value); setSelectedId(null); setPage(1); }}><option value="all">Semua severity</option><option value="error">Error</option><option value="warning">Warning</option><option value="info">Info</option></select>
        </div>
        {isError ? <div role="alert" className="py-12 text-center"><p>Gagal memuat log kesalahan.</p><Button className="mt-4" variant="outline" onClick={() => void refetch()}>Coba Lagi</Button></div> : isLoading ? <div className="space-y-3">{[0, 1, 2, 3, 4].map((index) => <Skeleton key={index} className="h-16" />)}</div> : !items.length ? <p className="py-12 text-center text-sm text-brand-text-muted">Belum ada log yang sesuai.</p> : <>
          <Table className="table-fixed">
            <TableHeader className="hidden md:table-header-group"><TableRow><TableHead className="w-[16%]">Waktu</TableHead><TableHead className="w-[12%]">Severity</TableHead><TableHead>Pesan &amp; sumber</TableHead><TableHead className="w-[23%]">URL / path</TableHead><TableHead className="w-14 text-right">Detail</TableHead></TableRow></TableHeader>
            <TableBody className="block md:table-row-group">
              {items.map((log) => <TableRow key={log.id} className={`block space-y-3 p-4 md:table-row md:space-y-0 md:p-0 ${selected?.id === log.id ? 'bg-brand-soft' : ''}`}>
                <TableCell className="block p-0 text-xs text-brand-text-muted md:table-cell md:p-3">{formatTimestamp(log.timestamp)}</TableCell>
                <TableCell className="block p-0 md:table-cell md:p-3"><Badge variant="outline" className={log.severity === 'error' ? 'border-red-200 bg-red-50 text-red-800' : log.severity === 'warning' || log.severity === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'bg-brand-tint text-brand-primary'}>{log.severity}</Badge></TableCell>
                <TableCell className="block p-0 md:table-cell md:p-3"><p className="break-words text-sm font-medium">{log.message}</p><p className="mt-1 break-all text-xs text-brand-text-muted">{log.source || 'Sumber tidak tersedia'}</p></TableCell>
                <TableCell className="block break-all p-0 text-xs text-brand-text-muted md:table-cell md:p-3">{log.url || 'Path tidak tersedia'}</TableCell>
                <TableCell className="block p-0 md:table-cell md:p-2"><Button variant="ghost" size="sm" aria-label={`Detail log ${log.message}`} aria-expanded={selected?.id === log.id} aria-controls="selected-log-detail" onClick={() => setSelectedId(log.id)}><span className="md:sr-only">Lihat detail</span><ChevronDown className="h-4 w-4" aria-hidden /></Button></TableCell>
              </TableRow>)}
            </TableBody>
          </Table>
          {pagination && <div className="mt-5 flex flex-col gap-4 border-t border-brand-border pt-4 text-xs text-brand-text-muted sm:flex-row sm:items-center sm:justify-between"><p role="status">{(page - 1) * 5 + 1}–{Math.min(page * 5, pagination.total)} dari {pagination.total} log · 5 per halaman</p><div className="flex items-center justify-between gap-2"><Button variant="ghost" size="icon" aria-label="Halaman sebelumnya" disabled={page <= 1 || isFetching} onClick={() => setPage((value) => value - 1)}><ChevronLeft className="h-4 w-4" aria-hidden /></Button><p>Halaman {page} dari {pagination.totalPages}</p><Button variant="ghost" size="icon" aria-label="Halaman berikutnya" disabled={page >= pagination.totalPages || isFetching} onClick={() => setPage((value) => value + 1)}><ChevronRight className="h-4 w-4" aria-hidden /></Button></div></div>}
        </>}
      </section>
      {!isError && !isLoading && selected && <section id="selected-log-detail" aria-label="Detail log terpilih" className="min-w-0 space-y-3 rounded-lg bg-white p-5 sm:p-6"><h2 className="text-sm font-semibold">Detail log · {formatTimestamp(selected.timestamp)}</h2><p className="break-words text-sm font-medium text-destructive">{selected.message}</p><p className="break-all text-xs text-brand-text-muted">Sumber: {selected.source || 'Tidak tersedia'} · Path: {selected.url || 'Tidak tersedia'}</p>{selected.stack ? <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-brand-soft p-4 text-xs">{selected.stack}</pre> : <p className="text-xs text-brand-text-muted">Stack trace tidak tersedia.</p>}{selected.component_stack && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-brand-soft p-4 text-xs">{selected.component_stack}</pre>}{selected.user_agent && <p className="break-all text-xs text-brand-text-muted">Browser: {selected.user_agent}</p>}</section>}
      <aside className="flex flex-col gap-4 rounded-lg bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="flex gap-3 text-xs text-amber-900"><AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />Pembersihan hanya berlaku untuk log lebih dari 90 hari. Tinjau dan konfirmasi sebelum menghapus.</p><AlertDialog><AlertDialogTrigger asChild><Button variant="outline" className="shrink-0 bg-white text-destructive" disabled={purgeMutation.isPending}><Trash2 className="h-4 w-4" aria-hidden />Bersihkan log lama</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Hapus log lama?</AlertDialogTitle><AlertDialogDescription>Semua log lebih dari 90 hari akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={purgeMutation.isPending} onClick={() => purgeMutation.mutate()}>Hapus</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></aside>
    </Container>
  );
}

export default AdminErrorsPage;
