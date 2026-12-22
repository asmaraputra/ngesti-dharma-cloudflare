import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Image as ImageIcon, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { QualityGateResult } from '@shared/types';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/goey-toaster';
import { QualityCheckPanel } from './QualityCheckPanel';

interface ArticleQualityGateProps {
  title: string;
  author?: string;
  category?: string;
  excerpt?: string;
  content: string;
  imageUrl?: string;
  disabled?: boolean;
}

export function ArticleQualityGate({
  title,
  author,
  category,
  excerpt,
  content,
  imageUrl,
  disabled,
}: ArticleQualityGateProps) {
  const [articleResult, setArticleResult] = useState<QualityGateResult | null>(null);
  const [imageResult, setImageResult] = useState<QualityGateResult | null>(null);

  const articleCheck = useMutation({
    mutationFn: () =>
      api<QualityGateResult>('/api/v1/ai/quality-check/article', {
        method: 'POST',
        body: JSON.stringify({
          title,
          author,
          category,
          excerpt,
          content: content.slice(0, 6000),
          hasImage: Boolean(imageUrl?.trim()),
        }),
      }),
    onSuccess: (data) => setArticleResult(data),
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memeriksa kualitas artikel.',
      );
    },
  });

  const imageCheck = useMutation({
    mutationFn: () =>
      api<QualityGateResult>('/api/v1/ai/quality-check/image', {
        method: 'POST',
        body: JSON.stringify({
          imageUrl: imageUrl?.trim(),
          purpose: 'article_cover',
          title,
          alt: title,
        }),
      }),
    onSuccess: (data) => setImageResult(data),
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memeriksa kualitas sampul.',
      );
    },
  });

  const handleCheckArticle = () => {
    if (!title.trim() || content.trim().length < 30) {
      toast.error('Isi judul dan konten artikel (minimal 30 karakter) terlebih dahulu.');
      return;
    }
    articleCheck.mutate();
  };

  const handleCheckImage = () => {
    if (!imageUrl?.trim()) {
      toast.error('Unggah atau isi URL gambar sampul terlebih dahulu.');
      return;
    }
    imageCheck.mutate();
  };

  return (
    <div className="space-y-3 rounded-lg border border-brand-border bg-white p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-text">Pemeriksaan sebelum terbit</p>
          <p className="text-xs text-brand-text-muted">
            Cek kelengkapan teks dan kualitas sampul secara opsional dengan Gemini Decision.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || articleCheck.isPending}
            onClick={handleCheckArticle}
          >
            {articleCheck.isPending ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                Memeriksa...
              </>
            ) : (
              <>
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Cek Kesiapan
              </>
            )}
          </Button>
          {imageUrl?.trim() && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || imageCheck.isPending}
              onClick={handleCheckImage}
            >
              {imageCheck.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                  Memeriksa...
                </>
              ) : (
                <>
                  <ImageIcon className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Cek Sampul
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <QualityCheckPanel
        result={articleResult}
        heading="Kesiapan artikel"
        onDismiss={() => setArticleResult(null)}
      />
      <QualityCheckPanel
        result={imageResult}
        heading="Kualitas gambar sampul"
        onDismiss={() => setImageResult(null)}
      />
    </div>
  );
}
