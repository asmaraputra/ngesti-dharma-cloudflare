import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ImageUploader } from './ImageUploader';
const imageSchema = z.object({
  src: z.string().url('Must be a valid image URL.'),
  alt: z.string().min(3, 'Alt text must be at least 3 characters long.'),
});
type ImageInserterDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsertImage: (imageTag: string) => void;
};
export function ImageInserterDialog({ open, onOpenChange, onInsertImage }: ImageInserterDialogProps) {
  const form = useForm<z.infer<typeof imageSchema>>({
    resolver: zodResolver(imageSchema),
    defaultValues: {
      src: '',
      alt: '',
    },
  });
  const onSubmit = (values: z.infer<typeof imageSchema>) => {
    const imageTag = `<img src="${values.src}" alt="${values.alt}" style="max-width:100%;height:auto;border-radius:8px;margin:1rem 0;" />`;
    onInsertImage(imageTag);
    form.reset();
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Insert Image</DialogTitle>
          <DialogDescription>
            Upload an image and provide a description. It will be inserted into the article content.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
            <FormField
              control={form.control}
              name="src"
              render={() => (
                <FormItem>
                  <FormLabel>Image</FormLabel>
                  <FormControl>
                    <ImageUploader
                      onUploadSuccess={(url) => {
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
            <DialogFooter>
              <Button type="submit">Insert Image</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}