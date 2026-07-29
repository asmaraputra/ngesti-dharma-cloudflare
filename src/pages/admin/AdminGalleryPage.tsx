import { useState } from 'react';
import { PlusCircle, Edit, Trash2 } from 'lucide-react';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useGalleryList } from '@/lib/queries/gallery';
import type { GalleryImage } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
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

  const { data: galleryData, isLoading } = useGalleryList({ page: 1, limit: 100 });

  const images = galleryData?.items ?? [];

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
      <Container className="py-6">
        <AdminPageHeader
          title="Manajemen Galeri"
          description="Unggah, edit, dan hapus foto galeri."
          actions={
            <Button type="button" onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" /> Tambah Gambar
            </Button>
          }
        />
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="rounded-lg aspect-[4/3]" />)}
          </div>
        ) : images.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {images.map((image) => (
              <Card key={image.id} className="overflow-hidden">
                <CardHeader className="p-0">
                  <OptimizedImage
                    src={image.src}
                    alt={image.alt}
                    className="w-full h-40"
                    objectFit="cover"
                  />
                </CardHeader>
                <CardContent className="p-4">
                  {image.title ? (
                    <p className="text-sm font-medium truncate" title={image.title}>{image.title}</p>
                  ) : null}
                  <p className="text-sm text-muted-foreground truncate" title={image.alt}>{image.alt}</p>
                </CardContent>
                <CardFooter className="p-4 pt-0 flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit gambar ${image.title || image.alt}`}
                    onClick={() => handleOpenDialog(image)}
                  >
                    <Edit className="h-4 w-4" aria-hidden />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus gambar ${image.title || image.alt}`}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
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
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 border-2 border-dashed rounded-lg">
            <h3 className="text-xl font-semibold">Tidak Ada Gambar</h3>
            <p className="text-muted-foreground mt-2">Mulai dengan menambahkan gambar baru ke galeri.</p>
            <Button type="button" className="mt-4" onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" /> Tambah Gambar Baru
            </Button>
          </div>
        )}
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
