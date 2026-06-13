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
  src: z.string().min(1, 'Please upload an image').refine(
    (val) => val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://'),
    'Must be a valid image URL or path'
  ),
  alt: z.string().min(3, 'Alt text must be at least 3 characters long'),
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
              <FormLabel>Image</FormLabel>
              <FormControl>
                <CompactImageUploader
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Enter image URL or upload..."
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
              <FormLabel>Alt Text (Description)</FormLabel>
              <FormControl>
                <Input placeholder="A description of the image" {...field} />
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
          {isSubmitting ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>
    </Form>
  );
}