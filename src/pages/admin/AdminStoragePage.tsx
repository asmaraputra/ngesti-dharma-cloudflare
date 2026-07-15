import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronRight,
  Folder,
  HardDrive,
  Home,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from '@/components/ui/goey-toaster';

import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { Container } from "@/components/Container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  { value: "books/pdf/", label: "books/pdf" },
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
  const queryClient = useQueryClient();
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

  const deleteMutation = useMutation({
    mutationFn: (key: string) =>
      api<{ key: string; deleted: boolean }>(
        `/api/v1/upload/image/${key.split("/").map(encodeURIComponent).join("/")}`,
        { method: "DELETE" },
      ),
    onSuccess: (_data, key) => {
      toast.success(`Dihapus: ${key}`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.all });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus");
    },
  });

  const navigatePrefix = (next: string) => {
    setPrefix(next);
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

  return (
    <div className="min-h-screen bg-brand-background">
      <Container className="py-4 sm:py-6 lg:py-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-brand-text">
              Penyimpanan R2
            </h1>
            <p className="mt-1 text-sm text-brand-text-muted">
              Browse & hapus object di bucket. Badge{" "}
              <span className="font-medium text-brand-text">on</span> =
              terpakai,{" "}
              <span className="font-medium text-brand-text">off</span> = tidak
              direferensikan (aman ditinjau untuk hapus).
            </p>
            <div className="mt-2 flex gap-2 -ml-4">
              <Button variant="ghost" asChild>
                <Link to="/admin/dashboard">
                  <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Dashboard
                </Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/">
                  <Home className="mr-2 h-4 w-4" /> Beranda
                </Link>
              </Button>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${listQuery.isFetching ? "animate-spin" : ""}`}
            />
            Muat ulang
          </Button>
        </div>

        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <HardDrive className="h-5 w-5 text-brand-accent" />
              Filter prefix
            </CardTitle>
            <CardDescription>
              Hapus object lepas (orphan). Cover/PDF buku yang masih dipakai di
              D1 bisa putus jika dihapus di sini — prefer Edit Buku.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select
              value={
                PRESET_PREFIXES.some((p) => p.value === prefix)
                  ? prefix || "__root__"
                  : "__custom__"
              }
              onValueChange={(v) => {
                if (v === "__root__") navigatePrefix("");
                else if (v !== "__custom__") navigatePrefix(v);
              }}
            >
              <SelectTrigger className="w-full sm:max-w-xs">
                <SelectValue placeholder="Pilih prefix" />
              </SelectTrigger>
              <SelectContent>
                {PRESET_PREFIXES.map((p) => (
                  <SelectItem
                    key={p.value || "root"}
                    value={p.value || "__root__"}
                  >
                    {p.label}
                  </SelectItem>
                ))}
                {!PRESET_PREFIXES.some((p) => p.value === prefix) && prefix ? (
                  <SelectItem value="__custom__">{prefix}</SelectItem>
                ) : null}
              </SelectContent>
            </Select>
            <nav
              aria-label="Breadcrumb R2"
              className="flex flex-wrap items-center gap-1 text-sm text-brand-text-muted"
            >
              {breadcrumb.map((crumb, i) => (
                <span key={crumb.value || "root"} className="flex items-center gap-1">
                  {i > 0 ? <ChevronRight className="h-3.5 w-3.5" /> : null}
                  <button
                    type="button"
                    className="rounded px-1 py-0.5 hover:bg-brand-surface-muted hover:text-brand-text"
                    onClick={() => navigatePrefix(crumb.value)}
                  >
                    {crumb.label}
                  </button>
                </span>
              ))}
            </nav>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Object</CardTitle>
              <CardDescription>
                Prefix:{" "}
                <code className="text-xs">{data?.prefix || "(root)"}</code>
              </CardDescription>
            </div>
            {prefix ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigatePrefix(parentPrefix(prefix))}
              >
                Naik folder
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead className="w-[7rem]">Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Ukuran</TableHead>
                    <TableHead className="hidden md:table-cell">
                      Diunggah
                    </TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listQuery.isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={5}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : listQuery.isError ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-brand-text-muted"
                      >
                        Gagal memuat.{" "}
                        {listQuery.error instanceof Error
                          ? listQuery.error.message
                          : null}
                      </TableCell>
                    </TableRow>
                  ) : folders.length === 0 && objects.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-brand-text-muted"
                      >
                        Kosong di prefix ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    <>
                      {folders.map((folder) => (
                        <TableRow key={folder}>
                          <TableCell>
                            <button
                              type="button"
                              className="inline-flex items-center gap-2 font-medium text-brand-text hover:text-brand-accent"
                              onClick={() => navigatePrefix(folder)}
                            >
                              <Folder className="h-4 w-4 text-brand-accent" />
                              {folder.slice(prefix.length) || folder}
                            </button>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">folder</Badge>
                          </TableCell>
                          <TableCell className="hidden text-brand-text-muted sm:table-cell">
                            —
                          </TableCell>
                          <TableCell className="hidden text-brand-text-muted md:table-cell">
                            —
                          </TableCell>
                          <TableCell />
                        </TableRow>
                      ))}
                      {objects.map((obj) => (
                        <TableRow key={obj.key}>
                          <TableCell>
                            <button
                              type="button"
                              className="max-w-[min(60vw,28rem)] truncate text-left font-mono text-xs text-brand-text hover:text-brand-accent sm:text-sm"
                              title={obj.key}
                              onClick={() => setPreview(obj)}
                            >
                              {obj.key.slice(prefix.length) || obj.key}
                            </button>
                          </TableCell>
                          <TableCell>
                            {obj.usage === "used" ? (
                              <Badge
                                variant="secondary"
                                className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100"
                                title="on — direferensikan di D1 atau folder hero"
                              >
                                on
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-amber-300 bg-amber-50 text-amber-900"
                                title="off — tidak di D1; kandidat hapus"
                              >
                                off
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-brand-text-muted sm:table-cell">
                            {formatBytes(obj.size)}
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-brand-text-muted md:table-cell">
                            {formatUploaded(obj.uploaded)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {isImageKey(obj.key) ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setPreview(obj)}
                                >
                                  Lihat
                                </Button>
                              ) : (
                                <Button type="button" size="sm" variant="ghost" asChild>
                                  <a
                                    href={obj.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Buka
                                  </a>
                                </Button>
                              )}
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive"
                                    disabled={deleteMutation.isPending}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>
                                      Hapus object R2?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                      <code className="break-all text-xs">
                                        {obj.key}
                                      </code>
                                      <br />
                                      ({formatBytes(obj.size)}) — tidak bisa
                                      dibatalkan.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Batal</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() =>
                                        deleteMutation.mutate(obj.key)
                                      }
                                    >
                                      Hapus
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </>
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cursorStack.length <= 1}
                onClick={loadPrevPage}
              >
                Halaman sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!data?.truncated || !data.cursor}
                onClick={loadMore}
              >
                Muat berikutnya
              </Button>
            </div>
          </CardContent>
        </Card>
      </Container>

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription className="break-all font-mono text-xs">
              {preview?.key}
            </DialogDescription>
          </DialogHeader>
          {preview && isImageKey(preview.key) ? (
            <div className="relative max-h-[70vh] overflow-auto rounded-lg border bg-brand-surface-muted">
              <img
                src={preview.url}
                alt={preview.key}
                className="mx-auto max-h-[70vh] w-auto object-contain"
              />
            </div>
          ) : preview ? (
            <p className="text-sm text-brand-text-muted">
              Bukan gambar —{" "}
              <a
                className="text-brand-accent underline"
                href={preview.url}
                target="_blank"
                rel="noreferrer"
              >
                buka di tab baru
              </a>{" "}
              ({formatBytes(preview.size)})
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
