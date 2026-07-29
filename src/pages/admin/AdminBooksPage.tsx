import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Copy, Edit, PlusCircle, Trash2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/goey-toaster';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { BookStatus, DigitalBookAdmin, PaginationInfo } from '@shared/types';
import { BookFileUploader } from '@/components/admin/BookFileUploader';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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

interface AdminBookListResponse {
  items: DigitalBookAdmin[];
  pagination: PaginationInfo;
}

interface BookFormState {
  title: string;
  slug: string;
  coverKey: string;
  pdfKey: string;
  status: BookStatus;
  pageCount: string;
  author: string;
  description: string;
  category: string;
  year: string;
}

const emptyForm: BookFormState = {
  title: '',
  slug: '',
  coverKey: '',
  pdfKey: '',
  status: 'private',
  pageCount: '',
  author: '',
  description: '',
  category: '',
  year: '',
};

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function toFormState(book: DigitalBookAdmin): BookFormState {
  return {
    title: book.title,
    slug: book.slug,
    coverKey: book.coverKey,
    pdfKey: book.pdfKey,
    status: book.status,
    pageCount: book.pageCount ? String(book.pageCount) : '',
    author: book.author ?? '',
    description: book.description ?? '',
    category: book.category ?? '',
    year: book.year ? String(book.year) : '',
  };
}

export function AdminBooksPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<DigitalBookAdmin | null>(null);
  const [form, setForm] = useState<BookFormState>(emptyForm);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.books.list({ includePrivate: true, limit: 50 }),
    queryFn: () => api<AdminBookListResponse>('/api/v1/books?include_private=true&limit=50'),
  });

  const books = data?.items ?? [];
  const isEditing = Boolean(editingBook);

  useEffect(() => {
    if (isEditing) return;
    setForm((current) => {
      if (!current.title || current.slug) return current;
      return { ...current, slug: generateSlug(current.title) };
    });
  }, [form.title, isEditing]);

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingBook(null);
    setForm(emptyForm);
  };

  const openCreateDialog = () => {
    setEditingBook(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (book: DigitalBookAdmin) => {
    setEditingBook(book);
    setForm(toFormState(book));
    setDialogOpen(true);
  };

  const payload = useMemo(() => ({
    title: form.title.trim(),
    slug: form.slug.trim(),
    coverKey: form.coverKey.trim(),
    pdfKey: form.pdfKey.trim(),
    status: form.status,
    pageCount: form.pageCount ? Number(form.pageCount) : null,
    author: form.author.trim() || null,
    description: form.description.trim() || null,
    category: form.category.trim() || null,
    year: form.year ? Number(form.year) : null,
  }), [form]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!payload.title || !payload.coverKey || !payload.pdfKey) {
        throw new Error('Judul, cover, dan PDF wajib diisi');
      }
      if (!payload.slug) {
        throw new Error('Slug tidak boleh kosong. Pastikan judul mengandung huruf atau angka latin.');
      }

      return editingBook
        ? api<DigitalBookAdmin>(`/api/v1/books/${editingBook.slug}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : api<DigitalBookAdmin>('/api/v1/books', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
    },
    onSuccess: () => {
      toast.success(editingBook ? 'Buku berhasil diperbarui' : 'Buku berhasil dibuat');
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.all });
      closeDialog();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Gagal menyimpan buku'),
  });

  const deleteMutation = useMutation({
    mutationFn: (slug: string) => api(`/api/v1/books/${slug}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Buku berhasil dihapus');
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.all });
    },
    onError: () => toast.error('Gagal menghapus buku'),
  });

  const copyPublicLink = async (slug: string) => {
    const url = `${window.location.origin}/buku/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link publik disalin');
    } catch {
      toast.error('Gagal menyalin link. Izinkan akses clipboard.');
    }
  };

  return (
    <Container className="py-6">
      <AdminPageHeader
        title="Buku Digital"
        description="Upload PDF, atur cover, status, dan link baca publik."
        actions={
          <Button type="button" onClick={openCreateDialog}>
            <PlusCircle className="mr-2 h-4 w-4" /> Tambah Buku
          </Button>
        }
      />

        <Card>
          <CardHeader>
            <CardTitle>Manajemen Perpustakaan</CardTitle>
            <CardDescription>Upload PDF, atur cover, status, dan link baca publik.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg bg-brand-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Buku</TableHead>
                    <TableHead className="hidden sm:table-cell">Status</TableHead>
                    <TableHead className="hidden md:table-cell">Halaman</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 4 }).map((_, index) => (
                      <TableRow key={index}>
                        <TableCell><Skeleton className="h-5 w-56" /></TableCell>
                        <TableCell className="hidden sm:table-cell"><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-12" /></TableCell>
                        <TableCell><Skeleton className="ml-auto h-8 w-24" /></TableCell>
                      </TableRow>
                    ))
                  ) : books.length > 0 ? (
                    books.map((book) => (
                      <TableRow key={book.slug}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="hidden h-14 w-11 overflow-hidden rounded border bg-brand-surface-muted sm:block">
                              <img src={book.coverUrl} alt={`Sampul buku ${book.title}`} className="h-full w-full object-cover" />
                            </div>
                            <div>
                              <div className="font-medium">{book.title}</div>
                              <div className="text-xs text-muted-foreground">/buku/{book.slug}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant={book.status === 'published' ? 'default' : 'secondary'}>
                            {book.status === 'published' ? 'Dipublikasikan' : 'Privat'}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{book.pageCount ?? '-'}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {book.status === 'published' && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Salin link publik buku ${book.title}`}
                                onClick={() => void copyPublicLink(book.slug)}
                              >
                                <Copy className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit buku ${book.title}`}
                              onClick={() => openEditDialog(book)}
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Hapus buku ${book.title}`}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Hapus buku?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Buku, cover, dan PDF akan dihapus permanen.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Batal</AlertDialogCancel>
                                  <AlertDialogAction
                                    disabled={deleteMutation.isPending}
                                    onClick={() => deleteMutation.mutate(book.slug)}
                                    className="bg-destructive hover:bg-destructive/90"
                                  >
                                    Hapus
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <BookOpen className="h-8 w-8 text-brand-accent" />
                          <div>
                            <p className="font-medium">Belum ada buku digital</p>
                            <p className="text-sm text-muted-foreground">Upload PDF pertama untuk mulai membuat flipbook.</p>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingBook ? 'Edit Buku Digital' : 'Tambah Buku Digital'}</DialogTitle>
            <DialogDescription>
              PDF akan dibaca sebagai flipbook di halaman publik ketika statusnya published.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="book-title">Judul</Label>
                <Input
                  id="book-title"
                  value={form.title}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  placeholder="Nama buku digital"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="book-slug">Slug</Label>
                <Input
                  id="book-slug"
                  value={form.slug}
                  disabled={isEditing}
                  onChange={(event) => setForm((current) => ({ ...current, slug: generateSlug(event.target.value) }))}
                  placeholder="nama-buku"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(value: BookStatus) => setForm((current) => ({ ...current, status: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="private">Privat</SelectItem>
                    <SelectItem value="published">Dipublikasikan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="book-pages">Jumlah halaman</Label>
                <Input
                  id="book-pages"
                  type="number"
                  min="0"
                  value={form.pageCount}
                  onChange={(event) => setForm((current) => ({ ...current, pageCount: event.target.value }))}
                  placeholder="Opsional"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="book-author">Penulis</Label>
                <Input
                  id="book-author"
                  value={form.author}
                  onChange={(event) => setForm((current) => ({ ...current, author: event.target.value }))}
                  placeholder="Opsional"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="book-category">Kategori</Label>
                <Input
                  id="book-category"
                  value={form.category}
                  onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                  placeholder="misal: Filosofi, Ritual, Mantra"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="book-year">Tahun terbit</Label>
                <Input
                  id="book-year"
                  type="number"
                  min="0"
                  max="9999"
                  value={form.year}
                  onChange={(event) => setForm((current) => ({ ...current, year: event.target.value }))}
                  placeholder="misal: 2023"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="book-description">Deskripsi</Label>
              <Textarea
                id="book-description"
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Ringkasan singkat tentang buku ini (opsional)"
                rows={4}
              />
            </div>

            <BookFileUploader
              label="Cover"
              value={form.coverKey}
              endpoint="/api/v1/books/upload/cover"
              accept="image/jpeg,image/png,image/webp,image/avif"
              kind="cover"
              onChange={(coverKey) => setForm((current) => ({ ...current, coverKey }))}
            />

            <BookFileUploader
              label="PDF"
              value={form.pdfKey}
              endpoint="/api/v1/books/upload/pdf"
              accept="application/pdf"
              kind="pdf"
              onChange={(pdfKey) => setForm((current) => ({ ...current, pdfKey }))}
            />

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Batal
              </Button>
              <Button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Buku'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Container>
  );
}
