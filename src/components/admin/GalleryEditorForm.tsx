import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import * as z from 'zod';
import { useEffect, useState } from 'react';
import { Image as ImageIcon, Loader2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from '@/components/ui/goey-toaster';
import type { GalleryImage, QualityGateResult } from '@shared/types';
import { CompactImageUploader } from './CompactImageUploader';
import { QualityCheckPanel } from './QualityCheckPanel';
const galleryImageSchema = z.object({
  src: z.string().min(1, 'Unggah gambar terlebih dahulu').refine(
    (val) => val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://'),
    'Harus berupa URL atau path gambar yang valid'
  ),
  alt: z.string().min(3, 'Teks alt minimal 3 karakter'),
  title: z.string().optional(),
});
type GalleryEditorFormProps = {
  onSubmit: (values: z.infer<typeof galleryImageSchema>) => void;
  initialData?: Partial<GalleryImage>;
  isSubmitting: boolean;
};
export function GalleryEditorForm({ onSubmit, initialData, isSubmitting }: GalleryEditorFormProps) {
  const [qualityResult, setQualityResult] = useState<QualityGateResult | null>(null);
  const form = useForm<z.infer<typeof galleryImageSchema>>({
    resolver: zodResolver(galleryImageSchema),
    defaultValues: {
      src: initialData?.src || '',
      alt: initialData?.alt || '',
      title: initialData?.title || '',
    },
  });

  const watchedSrc = useWatch({ control: form.control, name: 'src' });

  // Reset form setiap kali initialData berubah (fix stale form state saat edit→add atau edit→edit lain)
  useEffect(() => {
    form.reset({
      src: initialData?.src || '',
      alt: initialData?.alt || '',
      title: initialData?.title || '',
    });
    setQualityResult(null);
  }, [initialData, form]);

  const qualityMutation = useMutation({
    mutationFn: () =>
      api<QualityGateResult>('/api/v1/ai/quality-check/image', {
        method: 'POST',
        body: JSON.stringify({
          imageUrl: form.getValues('src').trim(),
          purpose: 'gallery',
          title: form.getValues('title')?.trim() || '',
          alt: form.getValues('alt')?.trim() || '',
        }),
      }),
    onSuccess: (data) => setQualityResult(data),
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memeriksa kualitas gambar.',
      );
    },
  });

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
                  onChange={(nextUrl) => {
                    field.onChange(nextUrl);
                    setQualityResult(null);
                  }}
                  placeholder="Masukkan URL gambar atau unggah..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {watchedSrc?.trim() && (
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting || qualityMutation.isPending}
              onClick={() => qualityMutation.mutate()}
            >
              {qualityMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                  Memeriksa gambar...
                </>
              ) : (
                <>
                  <ImageIcon className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Cek Kualitas Gambar
                </>
              )}
            </Button>
            <QualityCheckPanel
              result={qualityResult}
              heading="Kualitas gambar galeri"
              onDismiss={() => setQualityResult(null)}
            />
          </div>
        )}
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