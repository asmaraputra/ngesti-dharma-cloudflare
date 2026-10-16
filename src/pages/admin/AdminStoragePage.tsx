import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Folder,
  AlertTriangle,
  ArrowRight,
  LockKeyhole,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { useAdminMutation } from "@/lib/admin-mutation";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { Container } from "@/components/Container";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from 'react-router-dom';
import { AdminSearch, adminSelectClassName } from '@/components/admin/AdminSearch';
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface StorageObject {
  key: string;
  url: string;
  size: number;
  uploaded: string | Date;
  /** used = referenced from D1 / hero folder; orphan = safe-to-review delete */
  usage?: "used" | "orphan";
}

interface StorageListResponse {
  prefix: string;
  objects: StorageObject[];
  prefixes: string[];
  truncated: boolean;
  cursor: string | null;
}

const PRESET_PREFIXES = [
  { value: "", label: "Root (semua folder)" },
  { value: "books/covers/", label: "books/covers" },
  { value: "books/pdfs/", label: "books/pdfs" },
  { value: "books/pages/", label: "books/pages" },
  { value: "body/hero-bgn/", label: "body/hero-bgn" },
  { value: "uploads/", label: "uploads" },
] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUploaded(value: string | Date): string {
  try {
    return new Date(value).toLocaleString("id-ID", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return String(value);
  }
}

function isImageKey(key: string): boolean {
  return /\.(jpe?g|png|gif|webp|avif)$/i.test(key);
}

function parentPrefix(prefix: string): string {
  if (!prefix) return "";
  const trimmed = prefix.replace(/\/$/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx === -1 ? "" : `${trimmed.slice(0, idx)}/`;
}

export function AdminStoragePage() {
  const [search, setSearch] = useState("");
  const [prefix, setPrefix] = useState("");
  const [cursorStack, setCursorStack] = useState<(string | null)[]>([null]);
  const [preview, setPreview] = useState<StorageObject | null>(null);

  const pageCursor = cursorStack[cursorStack.length - 1] ?? null;

  const listQuery = useQuery({
    queryKey: queryKeys.storage.list({ prefix, cursor: pageCursor }),
    queryFn: () => {
      const params = new URLSearchParams();
      if (prefix) params.set("prefix", prefix);
      if (pageCursor) params.set("cursor", pageCursor);
      params.set("limit", "50");
      return api<StorageListResponse>(`/api/v1/upload/objects?${params}`);
    },
  });

  const data = listQuery.data;
  const objects = data?.objects ?? [];
  const folders = data?.prefixes ?? [];

  const breadcrumb = useMemo(() => {
    if (!prefix) return [{ label: "root", value: "" }];
    const parts = prefix.replace(/\/$/, "").split("/");
    const crumbs = [{ label: "root", value: "" }];
    let acc = "";
    for (const part of parts) {
      acc += `${part}/`;
      crumbs.push({ label: part, value: acc });
    }
    return crumbs;
  }, [prefix]);

  const deleteMutation = useAdminMutation<{ key: string; deleted: boolean }, string>({
    run: (key) =>
      api<{ key: string; deleted: boolean }>(
        `/api/v1/upload/image/${key.split("/").map(encodeURIComponent).join("/")}`,
        { method: "DELETE" },
      ),
    invalidates: [queryKeys.storage.all],
    success: (_data, key) => `Dihapus: ${key}`,
    error: "Gagal menghapus",
  });

  const navigatePrefix = (next: string) => {
    setPrefix(next);
    setSearch("");
    setCursorStack([null]);
  };

  const loadMore = () => {
    if (!data?.cursor) return;
    setCursorStack((stack) => [...stack, data.cursor]);
  };

  const loadPrevPage = () => {
    if (cursorStack.length <= 1) return;
    setCursorStack((stack) => stack.slice(0, -1));
  };

  const needle = search.trim().toLocaleLowerCase('id-ID');
  const visibleFolders = folders.filter((folder) => folder.toLocaleLowerCase('id-ID').includes(needle));
  const visibleObjects = objects.filter((object) => object.key.toLocaleLowerCase('id-ID').includes(needle));
  const foldersOnly = !objects.length;

  return (
    <Container className="space-y-6 px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
      <AdminPageHeader title="Penyimpanan" description="Telusuri file R2 dan periksa keterkaitannya dengan konten." actions={<Button variant="outline" onClick={() => void listQuery.refetch()} disabled={listQuery.isFetching}><RefreshCw className={`h-4 w-4 ${listQuery.isFetching ? 'animate-spin' : ''}`} aria-hidden />Muat ulang</Button>} />
      <aside className="flex gap-4 rounded-lg bg-amber-50 p-5 text-amber-900"><AlertTriangle className="h-5 w-5 shrink-0" aria-hidden /><div><h2 className="text-sm font-semibold">File yang masih dipakai tidak boleh dihapus langsung.</h2><p className="mt-2 text-xs">Perubahan sampul dan PDF dilakukan melalui Edit Buku. File yang tidak direferensikan tetap perlu ditinjau sebelum dihapus.</p></div></aside>
      <section aria-label="Penjelajah penyimpanan" className="min-w-0 space-y-5 rounded-lg bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <select aria-label="Folder penyimpanan" className={`${adminSelectClassName} sm:max-w-xs`} value={prefix} onChange={(event) => navigatePrefix(event.target.value)}>
            {PRESET_PREFIXES.map((preset) => <option key={preset.value} value={preset.value}>{preset.label}</option>)}
            {!PRESET_PREFIXES.some((preset) => preset.value === prefix) && <option value={prefix}>{prefix}</option>}
          </select>
          <AdminSearch label="Cari file atau folder" placeholder="Cari nama file atau folder" value={search} onChange={setSearch} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label="Breadcrumb R2" className="flex flex-wrap items-center gap-1 text-xs font-semibold text-brand-primary"><span>R2 /</span>{breadcrumb.map((crumb, index) => <span key={crumb.value}>{index > 0 && <span className="mx-1 text-brand-text-muted" aria-hidden>/</span>}<button className="min-h-11 rounded px-2 hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary" onClick={() => navigatePrefix(crumb.value)}>{crumb.label === 'root' ? 'Root' : crumb.label}</button></span>)}</nav>
          {prefix && <Button variant="ghost" size="sm" onClick={() => navigatePrefix(parentPrefix(prefix))}>Naik folder</Button>}
        </div>
        <Table className="table-fixed">
          <TableHeader><TableRow><TableHead>Nama</TableHead><TableHead className="hidden w-36 sm:table-cell">{foldersOnly ? 'Jenis' : 'Status'}</TableHead><TableHead className="hidden w-28 md:table-cell">{foldersOnly ? 'Lokasi' : 'Ukuran'}</TableHead>{!foldersOnly && <TableHead className="hidden w-40 xl:table-cell">Diunggah</TableHead>}<TableHead className="w-28 text-right sm:w-40">Aksi</TableHead></TableRow></TableHeader>
          <TableBody>
            {listQuery.isLoading ? [0, 1, 2, 3].map((index) => <TableRow key={index}><TableCell colSpan={5}><Skeleton className="h-12" /></TableCell></TableRow>) : listQuery.isError ? <TableRow><TableCell colSpan={5} className="py-10 text-center"><div role="alert"><p>Gagal memuat penyimpanan.</p><Button variant="outline" className="mt-4" onClick={() => void listQuery.refetch()}>Coba Lagi</Button></div></TableCell></TableRow> : !visibleFolders.length && !visibleObjects.length ? <TableRow><TableCell colSpan={5} className="py-12 text-center text-sm text-brand-text-muted">{search ? 'Tidak ada file atau folder yang sesuai.' : 'Kosong di folder ini.'}</TableCell></TableRow> : <>
              {visibleFolders.map((folder) => <TableRow key={folder}>
                <TableCell className="py-4"><button className="inline-flex min-h-11 max-w-full items-center gap-3 rounded-sm text-left text-sm font-medium text-brand-text hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary" onClick={() => navigatePrefix(folder)}><Folder className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden /><span className="break-all">{folder.slice(prefix.length) || folder}</span></button></TableCell>
                <TableCell className="hidden text-xs text-brand-text-muted sm:table-cell">Folder</TableCell><TableCell className="hidden text-xs text-brand-text-muted md:table-cell">{prefix || 'Root'}</TableCell>{!foldersOnly && <TableCell className="hidden xl:table-cell" />}<TableCell className="text-right"><Button variant="ghost" size="sm" onClick={() => navigatePrefix(folder)}>Buka<ArrowRight className="h-4 w-4" aria-hidden /></Button></TableCell>
              </TableRow>)}
              {visibleObjects.map((object) => {
                const protectedBook = object.key.startsWith('books/');
                return <TableRow key={object.key}>
                  <TableCell className="py-4"><button onClick={() => setPreview(object)} className="min-h-11 max-w-full break-all rounded-sm text-left text-sm font-medium hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">{object.key.slice(prefix.length) || object.key}</button><p className="mt-1 text-xs text-brand-text-muted sm:hidden">{object.usage === 'used' ? 'Dipakai' : object.usage === 'orphan' ? 'Tidak direferensikan' : 'Status belum tersedia'} · {formatBytes(object.size)}</p></TableCell>
                  <TableCell className="hidden sm:table-cell"><Badge variant="outline" className={object.usage === 'used' ? 'border-brand-border bg-brand-tint text-brand-primary' : 'border-amber-200 bg-amber-50 text-amber-900'}>{object.usage === 'used' ? 'Dipakai' : object.usage === 'orphan' ? 'Tidak direferensikan' : 'Belum diketahui'}</Badge></TableCell>
                  <TableCell className="hidden text-xs text-brand-text-muted md:table-cell">{formatBytes(object.size)}</TableCell><TableCell className="hidden text-xs text-brand-text-muted xl:table-cell">{formatUploaded(object.uploaded)}</TableCell>
                  <TableCell className="text-right"><div className="flex flex-wrap justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setPreview(object)}>{protectedBook ? <LockKeyhole className="h-4 w-4" aria-hidden /> : null}Lihat</Button>
                    <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" aria-label={`Hapus ${object.key}`} disabled={object.usage !== 'orphan' || deleteMutation.isPending} className="text-destructive hover:text-destructive" title={object.usage === 'used' ? 'File masih dipakai. Ubah melalui pengelolaan konten.' : 'Hapus file'}><Trash2 className="h-4 w-4" aria-hidden /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Hapus file?</AlertDialogTitle><AlertDialogDescription><span className="break-all">{object.key}</span> ({formatBytes(object.size)}). File tidak direferensikan, tetapi tetap perlu diperiksa. Penghapusan tidak dapat dibatalkan.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction disabled={deleteMutation.isPending || object.usage !== 'orphan'} className="bg-destructive hover:bg-destructive/90" onClick={() => deleteMutation.mutate(object.key)}>Hapus</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
                  </div></TableCell>
                </TableRow>;
              })}
            </>}
          </TableBody>
        </Table>
        {!listQuery.isLoading && !listQuery.isError && <p role="status" className="text-xs text-brand-text-muted">{visibleFolders.length} folder · {visibleObjects.length} file. Buka folder untuk melihat file, status penggunaan, dan ukuran.{data?.truncated ? ' Pencarian berlaku pada halaman yang dimuat.' : ''}</p>}
        {(cursorStack.length > 1 || data?.truncated) && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-border pt-4"><Button variant="outline" size="sm" disabled={cursorStack.length <= 1 || listQuery.isFetching} onClick={loadPrevPage}>Sebelumnya</Button><Button variant="outline" size="sm" disabled={!data?.truncated || !data.cursor || listQuery.isFetching} onClick={loadMore}>Berikutnya</Button></div>}
      </section>
      <section aria-labelledby="storage-usage-title" className="rounded-lg bg-white p-5 sm:p-6"><h2 id="storage-usage-title" className="text-lg font-bold">Kenali status sebelum menghapus</h2><div className="mt-5 grid gap-6 sm:grid-cols-2"><div><p className="flex items-center gap-2 text-sm font-semibold text-brand-primary"><LockKeyhole className="h-4 w-4" aria-hidden />Dipakai</p><p className="mt-2 text-xs text-brand-text-muted">Masih terhubung ke artikel, galeri, atau buku. Ubah melalui pengelolaan konten terkait.</p></div><div><p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="h-4 w-4" aria-hidden />Tidak direferensikan</p><p className="mt-2 text-xs text-brand-text-muted">Tidak ditemukan referensi aktif. Periksa file dan pastikan tidak dibutuhkan sebelum menghapus.</p></div></div></section>
      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}><DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>{preview?.key.startsWith('books/') ? 'File buku terlindungi' : 'Pratinjau file'}</DialogTitle><DialogDescription className="break-all text-xs">{preview?.key}</DialogDescription></DialogHeader>
        {preview?.key.startsWith('books/') ? <div className="space-y-4"><p className="text-sm text-brand-text-muted">Sampul dan PDF buku dikelola melalui Buku Digital. Buka halaman baca publik dari koleksi buku.</p><Button asChild><Link to="/admin/books">Kelola Buku Digital</Link></Button></div> : preview && isImageKey(preview.key) ? <img src={preview.url} alt={preview.key} className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain" /> : preview ? <p className="text-sm"><a href={preview.url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center text-brand-primary underline">Buka file di tab baru</a> ({formatBytes(preview.size)})</p> : null}
      </DialogContent></Dialog>
    </Container>
  );
}
