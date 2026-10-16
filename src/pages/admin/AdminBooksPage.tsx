import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from '@/components/ui/goey-toaster';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useAdminBookList } from '@/lib/queries/books';
import type { BookStatus, DigitalBookAdmin } from '@shared/types';
import { BookFileUploader } from '@/components/admin/BookFileUploader';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AdminBookCatalog } from '@/components/admin/AdminBookCatalog';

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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<DigitalBookAdmin | null>(null);
  const [form, setForm] = useState<BookFormState>(emptyForm);

  const { data, isLoading, isError, refetch } = useAdminBookList(50);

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

  const saveMutation = useAdminMutation({
    run: () => {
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
    invalidates: [queryKeys.books.all, queryKeys.analytics.overview],
    success: editingBook ? 'Buku berhasil diperbarui' : 'Buku berhasil dibuat',
    error: 'Gagal menyimpan buku',
    onDone: closeDialog,
  });

  const deleteMutation = useAdminMutation<unknown, string>({
    run: (slug) => api(`/api/v1/books/${slug}`, { method: 'DELETE' }),
    invalidates: [queryKeys.books.all, queryKeys.analytics.overview],
    success: 'Buku berhasil dihapus',
    error: 'Gagal menghapus buku',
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
    <Container className="px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
      <AdminPageHeader
        title="Buku Digital"
        description="Rawat koleksi, kelola akses, dan bagikan pengetahuan."
        actions={
          <Button type="button" onClick={openCreateDialog}>
            Tambah buku <Plus className="ml-2 h-4 w-4" aria-hidden />
          </Button>
        }
      />

      <AdminBookCatalog books={books} total={data?.pagination?.total ?? books.length} isLoading={isLoading} isError={isError} onRetry={() => void refetch()} onEdit={openEditDialog} onCopy={(slug) => void copyPublicLink(slug)} onDelete={(slug) => deleteMutation.mutate(slug)} isDeleting={deleteMutation.isPending} />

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
