import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Edit, Trash2, ArrowLeft, Home } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { GalleryImage, PaginationInfo } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { toast } from '@/components/ui/goey-toaster';
import { GalleryEditorForm } from '@/components/admin/GalleryEditorForm';
import { Container } from '@/components/Container';

interface GalleryListResponse {
  items: GalleryImage[];
  pagination: PaginationInfo;
}

export function AdminGalleryPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<GalleryImage | null>(null);
  const queryClient = useQueryClient();

  const { data: galleryData, isLoading } = useQuery({
    queryKey: queryKeys.gallery.list({ page: 1, limit: 100 }),
    queryFn: () => api<GalleryListResponse>('/api/v1/gallery?limit=100&page=1'),
  });

  const images = galleryData?.items ?? [];

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api(`/api/gallery/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Gambar berhasil dihapus.');
      void queryClient.invalidateQueries({ queryKey: queryKeys.gallery.all });
    },
    onError: () => toast.error('Gagal menghapus gambar.'),
  });

  const submitMutation = useMutation({
    mutationFn: (values: { src: string; alt: string; title?: string }) =>
      editingImage
        ? api(`/api/gallery/${editingImage.id}`, { method: 'PUT', body: JSON.stringify(values) })
        : api('/api/gallery', { method: 'POST', body: JSON.stringify(values) }),
    onSuccess: () => {
      toast.success(editingImage ? 'Gambar berhasil diperbarui!' : 'Gambar berhasil ditambahkan!');
      void queryClient.invalidateQueries({ queryKey: queryKeys.gallery.all });
      setIsDialogOpen(false);
    },
    onError: () => toast.error(editingImage ? 'Gagal memperbarui gambar.' : 'Gagal menambahkan gambar.'),
  });

  const handleOpenDialog = (image: GalleryImage | null = null) => {
    setEditingImage(image);
    setIsDialogOpen(true);
  };

  return (
    <div className="min-h-screen bg-brand-background">
      <Container className="py-4 sm:py-6 lg:py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-display font-bold">Manajemen Galeri</h1>
            <div className="flex gap-2 -ml-4 mt-2">
              <Button variant="ghost" asChild>
                <Link to="/admin/dashboard"><ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Dashboard</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/"><Home className="mr-2 h-4 w-4" /> Beranda</Link>
              </Button>
            </div>
          </div>
          <Button type="button" onClick={() => handleOpenDialog()}>
            <PlusCircle className="mr-2 h-4 w-4" /> Tambah Gambar Baru
          </Button>
        </div>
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
                  <Button type="button" variant="ghost" size="icon" onClick={() => handleOpenDialog(image)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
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
    </div>
  );
}
