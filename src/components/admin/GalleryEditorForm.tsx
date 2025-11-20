import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import type { GalleryImage } from '@shared/types';
import { ImageUploader } from './ImageUploader';
const galleryImageSchema = z.object({
  src: z.string().min(1, 'Please upload an image').url('Must be a valid image URL'),
  alt: z.string().min(3, 'Alt text must be at least 3 characters long'),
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
    },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="src"
          render={() => (
            <FormItem>
              <FormLabel>Image</FormLabel>
              <FormControl>
                <ImageUploader
                  initialImageUrl={initialData?.src}
                  onUploadSuccess={(url) => {
                    console.log('Image uploaded, setting form value:', url);
                    form.setValue('src', url, { shouldValidate: true, shouldDirty: true });
                  }}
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
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>
    </Form>
  );
}