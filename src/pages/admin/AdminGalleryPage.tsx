import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Edit, Trash2, ArrowLeft, Home } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { GalleryImage } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { toast } from 'sonner';
import { GalleryEditorForm } from '@/components/admin/GalleryEditorForm';
export function AdminGalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<GalleryImage | null>(null);
  const fetchImages = async () => {
    setIsLoading(true);
    try {
      const data = await api<GalleryImage[]>('/api/gallery');
      setImages(data);
    } catch (error) {
      toast.error('Failed to fetch gallery images.');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchImages();
  }, []);
  const handleOpenDialog = (image: GalleryImage | null = null) => {
    setEditingImage(image);
    setIsDialogOpen(true);
  };
  const handleDelete = async (id: string) => {
    try {
      await api(`/api/gallery/${id}`, { method: 'DELETE' });
      toast.success('Image deleted successfully.');
      fetchImages();
    } catch (error) {
      toast.error('Failed to delete image.');
      console.error(error);
    }
  };
  const handleSubmit = async (values: { src: string; alt: string }) => {
    setIsSubmitting(true);
    try {
      if (editingImage) {
        await api(`/api/gallery/${editingImage.id}`, {
          method: 'PUT',
          body: JSON.stringify(values),
        });
        toast.success('Image updated successfully!');
      } else {
        await api('/api/gallery', {
          method: 'POST',
          body: JSON.stringify(values),
        });
        toast.success('Image added successfully!');
      }
      fetchImages();
      setIsDialogOpen(false);
    } catch (error) {
      toast.error(`Failed to ${editingImage ? 'update' : 'add'} image.`);
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-display font-bold">Gallery Management</h1>
            <div className="flex gap-2 -ml-4 mt-2">
              <Button variant="ghost" asChild>
                <Link to="/admin/dashboard"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/"><Home className="mr-2 h-4 w-4" /> Home</Link>
              </Button>
            </div>
          </div>
          <Button type="button" onClick={() => handleOpenDialog()}>
            <PlusCircle className="mr-2 h-4 w-4" /> Add New Image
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
                    imageType="thumbnail"
                    quality={75}
                    responsive={true}
                    className="w-full h-40" 
                  />
                </CardHeader>
                <CardContent className="p-4">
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
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This action cannot be undone. This will permanently delete the image from the gallery.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(image.id)} className="bg-destructive hover:bg-destructive/90">
                          Delete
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
            <h3 className="text-xl font-semibold">No Images Found</h3>
            <p className="text-muted-foreground mt-2">Get started by adding a new image to the gallery.</p>
            <Button type="button" className="mt-4" onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" /> Add New Image
            </Button>
          </div>
        )}
      </div>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingImage ? 'Edit Image' : 'Add New Image'}</DialogTitle>
            <DialogDescription>
              {editingImage ? 'Update the details for this image.' : 'Provide a URL and description for the new image.'}
            </DialogDescription>
          </DialogHeader>
          <GalleryEditorForm
            onSubmit={handleSubmit}
            initialData={editingImage || {}}
            isSubmitting={isSubmitting}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}