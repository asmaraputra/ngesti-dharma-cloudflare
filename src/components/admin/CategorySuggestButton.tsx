import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Sparkles } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { CategorySuggestionResult } from '@shared/types';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/goey-toaster';

interface CategorySuggestButtonProps {
  title: string;
  content: string;
  contentKind: 'artikel' | 'buku';
  disabled?: boolean;
  onSelect: (category: string) => void;
}

export function CategorySuggestButton({
  title,
  content,
  contentKind,
  disabled,
  onSelect,
}: CategorySuggestButtonProps) {
  const [result, setResult] = useState<CategorySuggestionResult | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api<CategorySuggestionResult>('/api/v1/ai/category-suggest', {
        method: 'POST',
        body: JSON.stringify({
          title,
          content: content.slice(0, 6000),
          contentKind,
        }),
      }),
    onSuccess: (data) => {
      setResult(data);
      if (data.status === 'no_match') {
        toast.info('Belum ada kategori yang cukup cocok untuk konten ini.');
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'Gagal meminta saran kategori.',
      );
    },
  });

  const handleRequest = () => {
    if (title.trim().length < 3 && content.trim().length < 20) {
      toast.error(
        contentKind === 'buku'
          ? 'Isi judul atau deskripsi buku terlebih dahulu.'
          : 'Isi judul atau konten artikel terlebih dahulu.',
      );
      return;
    }
    mutation.mutate();
  };

  const applyCategory = (category: string) => {
    onSelect(category);
    setResult(null);
    toast.success(`Kategori "${category}" diterapkan.`);
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-brand-accent hover:bg-brand-accent/10 hover:text-brand-accent/80"
        disabled={disabled || mutation.isPending}
        onClick={handleRequest}
      >
        {mutation.isPending ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
            Mencari saran...
          </>
        ) : (
          <>
            <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Sarankan kategori
          </>
        )}
      </Button>

      {result?.status === 'suggested' && result.suggestedCategory && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand-border bg-brand-soft px-2.5 py-2 text-xs">
          <span className="text-brand-text-muted">
            Saran ({Math.round(result.fitsProbability * 100)}% cocok):
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 bg-white px-2 text-xs"
            onClick={() => applyCategory(result.suggestedCategory!)}
          >
            Terapkan: {result.suggestedCategory}
          </Button>
        </div>
      )}

      {result?.status === 'ambiguous' && (
        <div className="space-y-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
          <p>Pilihan masih berimbang, silakan pilih manual:</p>
          <div className="flex flex-wrap gap-1.5">
            {result.options.map((opt) => (
              <Button
                key={opt.category}
                type="button"
                variant="outline"
                size="sm"
                className="h-6 border-amber-300 bg-white px-2 text-xs text-amber-900 hover:bg-amber-100"
                onClick={() => applyCategory(opt.category)}
              >
                {opt.category} ({Math.round(opt.probability * 100)}%)
              </Button>
            ))}
          </div>
        </div>
      )}

      {result?.status === 'no_match' && (
        <p className="rounded-md border border-brand-border bg-brand-soft px-2.5 py-2 text-xs text-brand-text-muted">
          Tidak ada kategori yang cocok ({Math.round(result.fitsProbability * 100)}%). Anda bisa menambah atau mengisi kategori secara manual.
        </p>
      )}
    </div>
  );
}
