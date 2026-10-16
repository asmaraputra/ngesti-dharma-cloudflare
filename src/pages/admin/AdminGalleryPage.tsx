import { useState } from 'react';
import { PlusCircle, Edit, Trash2 } from 'lucide-react';
import { AdminSearch, adminSelectClassName } from '@/components/admin/AdminSearch';
import { AdminActionMenu } from '@/components/admin/AdminActionMenu';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useGalleryList } from '@/lib/queries/gallery';
import type { GalleryImage } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { GalleryEditorForm } from '@/components/admin/GalleryEditorForm';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';

export function AdminGalleryPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<GalleryImage | null>(null);
  const [search, setSearch] = useState('');
  const [captionFilter, setCaptionFilter] = useState('all');

  const { data: galleryData, isLoading, isError, refetch } = useGalleryList({ page: 1, limit: 100 });

  const images = galleryData?.items ?? [];
  const visibleImages = images.filter((image) =>
    `${image.title} ${image.alt} ${image.src.split('/').pop()}`.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID')) &&
    (captionFilter === 'all' || (captionFilter === 'titled' ? Boolean(image.title?.trim()) : !image.title?.trim()))
  );

  const deleteMutation = useAdminMutation<unknown, string>({
    run: (id) => api(`/api/v1/gallery/${id}`, { method: 'DELETE' }),
    invalidates: [queryKeys.gallery.all, queryKeys.analytics.overview],
    success: 'Gambar berhasil dihapus.',
    error: 'Gagal menghapus gambar.',
  });

  const submitMutation = useAdminMutation<
    unknown,
    { src: string; alt: string; title?: string }
  >({
    run: (values) =>
      editingImage
        ? api(`/api/v1/gallery/${editingImage.id}`, { method: 'PUT', body: JSON.stringify(values) })
        : api('/api/v1/gallery', { method: 'POST', body: JSON.stringify(values) }),
    invalidates: [queryKeys.gallery.all, queryKeys.analytics.overview],
    success: editingImage ? 'Gambar berhasil diperbarui!' : 'Gambar berhasil ditambahkan!',
    error: editingImage ? 'Gagal memperbarui gambar.' : 'Gagal menambahkan gambar.',
    onDone: () => setIsDialogOpen(false),
  });

  const handleOpenDialog = (image: GalleryImage | null = null) => {
    setEditingImage(image);
    setIsDialogOpen(true);
  };

  return (
    <>
      <Container className="px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
        <AdminPageHeader
          title="Galeri"
          description="Unggah, beri keterangan, dan kelola dokumentasi pura."
          actions={
            <Button type="button" onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" /> Tambah Gambar
            </Button>
          }
        />
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <AdminSearch label="Cari gambar" placeholder="Cari judul atau nama file" value={search} onChange={setSearch} />
          {!isLoading && !isError && <p className="text-xs text-brand-text-muted">{galleryData?.pagination?.total ?? images.length} gambar</p>}
          <select aria-label="Filter keterangan gambar" className={adminSelectClassName} value={captionFilter} onChange={(event) => setCaptionFilter(event.target.value)}><option value="all">Semua keterangan</option><option value="titled">Dengan judul</option><option value="untitled">Tanpa judul</option></select>
        </div>
        {isError ? <div role="alert" className="rounded-lg border border-brand-border bg-white p-10 text-center"><p>Gagal memuat galeri.</p><Button variant="outline" className="mt-4" onClick={() => void refetch()}>Coba Lagi</Button></div> : isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="rounded-lg aspect-[4/3]" />)}
          </div>
        ) : visibleImages.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visibleImages.map((image) => (
              <Card key={image.id} className="min-w-0 border-brand-border shadow-none">
                <div className="aspect-[16/9] overflow-hidden rounded-t-lg">
                  <OptimizedImage
                    src={image.src}
                    alt={image.alt}
                    className="h-full w-full"
                    objectFit="cover"
                  />
                </div>
                <CardContent className="p-4">
                  {image.title ? (
                    <p className="text-sm font-medium truncate" title={image.title}>{image.title}</p>
                  ) : null}
                  <p className="text-sm text-muted-foreground truncate" title={image.alt}>{image.alt}</p>
                </CardContent>
                <CardFooter className="flex justify-between gap-2 p-4 pt-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit gambar ${image.title || image.alt}`}
                    onClick={() => handleOpenDialog(image)}
                  >
                    <Edit className="h-4 w-4" aria-hidden />Edit keterangan
                  </Button>
                  <AdminActionMenu label={`Aksi gambar ${image.title || image.alt}`}>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Hapus gambar ${image.title || image.alt}`}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />Hapus gambar
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Hapus gambar?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Tindakan ini tidak dapat dibatalkan. Gambar akan dihapus secara permanen dari galeri.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deleteMutation.mutate(image.id)}
                          className="bg-destructive hover:bg-destructive/90"
                          disabled={deleteMutation.isPending}
                        >
                          Hapus
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  </AdminActionMenu>
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 border-2 border-dashed rounded-lg">
            <h3 className="text-xl font-semibold">{images.length ? 'Tidak ada gambar yang sesuai.' : 'Tidak Ada Gambar'}</h3>
            <p className="text-brand-text-muted mt-2">{images.length ? 'Coba kata kunci atau filter lain.' : 'Mulai dengan menambahkan gambar baru ke galeri.'}</p>
            <Button type="button" className="mt-4" onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" /> Tambah Gambar Baru
            </Button>
          </div>
        )}
        {!isLoading && !isError && <p role="status" className="mt-6 text-xs text-brand-text-muted">{visibleImages.length} dari {images.length} gambar{(galleryData?.pagination?.total ?? 0) > images.length ? ` (${galleryData?.pagination?.total} tersimpan)` : ''}</p>}
      </Container>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingImage ? 'Edit Gambar' : 'Tambah Gambar Baru'}</DialogTitle>
            <DialogDescription>
              {editingImage ? 'Perbarui detail gambar ini.' : 'Berikan URL dan deskripsi untuk gambar baru.'}
            </DialogDescription>
          </DialogHeader>
          <GalleryEditorForm
            onSubmit={submitMutation.mutate}
            initialData={editingImage ?? undefined}
            isSubmitting={submitMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
