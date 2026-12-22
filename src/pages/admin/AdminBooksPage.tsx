import { useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Image as ImageIcon, Loader2, Plus } from 'lucide-react';
import { toast } from '@/components/ui/goey-toaster';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useAdminBookList } from '@/lib/queries/books';
import type { BookStatus, DigitalBookAdmin, QualityGateResult } from '@shared/types';
import { BookFileUploader } from '@/components/admin/BookFileUploader';
import { CategorySuggestButton } from '@/components/admin/CategorySuggestButton';
import { QualityCheckPanel } from '@/components/admin/QualityCheckPanel';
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
  const [slugEdited, setSlugEdited] = useState(false);
  const [formSession, setFormSession] = useState(0);
  const sessionRef = useRef(0);
  const [uploads, setUploads] = useState({ cover: false, pdf: false });
  const [coverQuality, setCoverQuality] = useState<QualityGateResult | null>(null);
  const isUploading = uploads.cover || uploads.pdf;

  const coverCheckMutation = useMutation({
    mutationFn: (vars: { session: number; coverKey: string; title: string }) =>
      api<QualityGateResult>('/api/v1/ai/quality-check/image', {
        method: 'POST',
        body: JSON.stringify({
          coverKey: vars.coverKey,
          purpose: 'book_cover',
          title: vars.title,
          alt: vars.title,
        }),
      }),
    onSuccess: (result, vars) => {
      if (sessionRef.current === vars.session) setCoverQuality(result);
    },
    onError: (err, vars) => {
      if (sessionRef.current === vars.session) {
        toast.error(
          err instanceof Error ? err.message : 'Gagal memeriksa kualitas cover.',
        );
      }
    },
  });

  const { data, isLoading, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } = useAdminBookList(50);

  const books = useMemo(() => [...new Map(data?.pages.flatMap((page) => page.items).map((book) => [book.slug, book])).values()], [data]);
  const isEditing = Boolean(editingBook);

  const closeDialog = () => {
    sessionRef.current += 1;
    setDialogOpen(false);
    setEditingBook(null);
    setForm(emptyForm);
    setCoverQuality(null);
    setUploads({ cover: false, pdf: false });
  };

  const openCreateDialog = () => {
    setFormSession(++sessionRef.current);
    setSlugEdited(false);
    setUploads({ cover: false, pdf: false });
    setCoverQuality(null);
    setEditingBook(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (book: DigitalBookAdmin) => {
    setFormSession(++sessionRef.current);
    setUploads({ cover: false, pdf: false });
    setCoverQuality(null);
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

  const saveMutation = useAdminMutation<DigitalBookAdmin, { session: number; slug: string | null; values: typeof payload }>({
    run: ({ slug, values }) => {
      if (isUploading) throw new Error('Tunggu unggahan file selesai sebelum menyimpan.');
      if (!values.title || !values.coverKey || !values.pdfKey) {
        throw new Error('Judul, cover, dan PDF wajib diisi');
      }
      if (!values.slug) {
        throw new Error('Slug tidak boleh kosong. Pastikan judul mengandung huruf atau angka latin.');
      }

      return slug
        ? api<DigitalBookAdmin>(`/api/v1/books/${slug}`, {
            method: 'PUT',
            body: JSON.stringify(values),
          })
        : api<DigitalBookAdmin>('/api/v1/books', {
            method: 'POST',
            body: JSON.stringify(values),
          });
    },
    invalidates: [queryKeys.books.all, queryKeys.analytics.overview],
    success: (_data, { slug }) => slug ? 'Buku berhasil diperbarui' : 'Buku berhasil dibuat',
    error: 'Gagal menyimpan buku',
    onDone: (_data, { session }) => { if (sessionRef.current === session) closeDialog(); },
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
          <Button type="button" onClick={openCreateDialog} disabled={saveMutation.isPending}>
            Tambah buku <Plus className="ml-2 h-4 w-4" aria-hidden />
          </Button>
        }
      />

      <AdminBookCatalog books={books} total={data?.pages[0]?.pagination?.total ?? books.length} isLoading={isLoading} isError={isError && !data} onRetry={() => void refetch()} onEdit={openEditDialog} onCopy={(slug) => void copyPublicLink(slug)} onDelete={(slug) => deleteMutation.mutate(slug)} isDeleting={deleteMutation.isPending} />

      {isFetchNextPageError && <p role="alert" className="mt-4 text-sm text-destructive">Gagal memuat buku berikutnya. Buku yang sudah dimuat tetap tersedia.</p>}
      {hasNextPage && <div className="mt-5 flex justify-center"><Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>{isFetchingNextPage ? 'Memuat buku...' : isFetchNextPageError ? 'Coba muat lagi' : 'Muat Lebih Banyak Buku'}</Button></div>}

      <Dialog open={dialogOpen} onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}>
        <DialogContent key={formSession} className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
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
                  onChange={(event) => {
                    const title = event.target.value;
                    setForm((current) => ({ ...current, title, ...(!isEditing && !slugEdited ? { slug: generateSlug(title) } : {}) }));
                  }}
                  placeholder="Nama buku digital"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="book-slug">Slug</Label>
                <Input
                  id="book-slug"
                  value={form.slug}
                  disabled={isEditing}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setForm((current) => ({ ...current, slug: generateSlug(event.target.value) }));
                  }}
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
                <CategorySuggestButton
                  title={form.title}
                  content={form.description}
                  contentKind="buku"
                  disabled={saveMutation.isPending}
                  onSelect={(category) => setForm((current) => ({ ...current, category }))}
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
              disabled={saveMutation.isPending}
              onUploadingChange={(cover) => { if (sessionRef.current === formSession) setUploads((current) => ({ ...current, cover })); }}
              onChange={(coverKey) => {
                if (sessionRef.current === formSession) {
                  setCoverQuality(null);
                  setForm((current) => ({ ...current, coverKey }));
                }
              }}
            />

            {form.coverKey && (
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saveMutation.isPending || isUploading || coverCheckMutation.isPending}
                  onClick={() =>
                    coverCheckMutation.mutate({
                      session: formSession,
                      coverKey: form.coverKey,
                      title: form.title,
                    })
                  }
                >
                  {coverCheckMutation.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                      Memeriksa cover...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                      Cek Kualitas Cover
                    </>
                  )}
                </Button>
                <QualityCheckPanel
                  result={coverQuality}
                  heading="Kualitas cover buku"
                  onDismiss={() => setCoverQuality(null)}
                />
              </div>
            )}

            <BookFileUploader
              label="PDF"
              value={form.pdfKey}
              endpoint="/api/v1/books/upload/pdf"
              accept="application/pdf"
              kind="pdf"
              disabled={saveMutation.isPending}
              onUploadingChange={(pdf) => { if (sessionRef.current === formSession) setUploads((current) => ({ ...current, pdf })); }}
              onChange={(pdfKey) => { if (sessionRef.current === formSession) setForm((current) => ({ ...current, pdfKey })); }}
            />

            {isUploading && <p role="status" className="text-sm text-brand-text-muted">Mengunggah file. Tunggu hingga selesai sebelum menyimpan buku.</p>}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Batal
              </Button>
              <Button
                type="button"
                disabled={saveMutation.isPending || isUploading}
                onClick={() => saveMutation.mutate({ session: formSession, slug: editingBook?.slug ?? null, values: payload })}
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
