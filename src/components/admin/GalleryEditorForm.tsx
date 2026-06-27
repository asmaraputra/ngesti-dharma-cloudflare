import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import type { GalleryImage } from '@shared/types';
import { CompactImageUploader } from './CompactImageUploader';
const galleryImageSchema = z.object({
  src: z.string().min(1, 'Unggah gambar terlebih dahulu').refine(
    (val) => val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://'),
    'Harus berupa URL atau path gambar yang valid'
  ),
  alt: z.string().min(3, 'Teks alt minimal 3 karakter'),
  title: z.string().optional().default(''),
});
type GalleryEditorFormProps = {
  onSubmit: (values: z.infer<typeof galleryImageSchema>) => void;
  initialData?: Partial<GalleryImage>;
  isSubmitting: boolean;
};
export function GalleryEditorForm({ onSubmit, initialData, isSubmitting }: GalleryEditorFormProps) {
  const form = useForm<z.infer<typeof galleryImageSchema>>({
    resolver: zodResolver(galleryImageSchema),
    defaultValues: {
      src: initialData?.src || '',
      alt: initialData?.alt || '',
      title: initialData?.title || '',
    },
  });

  // Reset form setiap kali initialData berubah (fix stale form state saat edit→add atau edit→edit lain)
  useEffect(() => {
    form.reset({
      src: initialData?.src || '',
      alt: initialData?.alt || '',
      title: initialData?.title || '',
    });
  }, [initialData, form]);
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="src"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Gambar</FormLabel>
              <FormControl>
                <CompactImageUploader
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Masukkan URL gambar atau unggah..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="alt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Teks Alt (Deskripsi)</FormLabel>
              <FormControl>
                <Input placeholder="Deskripsi gambar" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Judul Foto (opsional)</FormLabel>
              <FormControl>
                <Input placeholder="Judul atau nama foto" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
        </Button>
      </form>
    </Form>
  );
}