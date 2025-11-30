import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { CompactImageUploader } from './CompactImageUploader';
const imageSchema = z.object({
  src: z.string().min(1, 'Please provide an image').refine(
    (val) => val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://'),
    'Must be a valid image URL or path'
  ),
  alt: z.string().min(3, 'Alt text must be at least 3 characters long.'),
});
type ImageInserterDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsertImage: (imageTag: string) => void;
  onInsert?: (data: { src: string; alt: string }) => void;
};
export function ImageInserterDialog({ open, onOpenChange, onInsertImage, onInsert }: ImageInserterDialogProps) {
  const form = useForm<z.infer<typeof imageSchema>>({
    resolver: zodResolver(imageSchema),
    defaultValues: {
      src: '',
      alt: '',
    },
  });
  const onSubmit = (values: z.infer<typeof imageSchema>) => {
    if (onInsert) {
      onInsert(values);
    } else {
      const imageTag = `<img src="${values.src}" alt="${values.alt}" style="max-width:100%;height:auto;border-radius:8px;margin:1rem 0;" />`;
      onInsertImage(imageTag);
    }
    form.reset();
    onOpenChange(false);
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    form.handleSubmit(onSubmit)(e);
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
          <form onSubmit={handleFormSubmit} className="space-y-4 pt-4">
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
            <DialogFooter>
              <Button type="submit">Insert Image</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}