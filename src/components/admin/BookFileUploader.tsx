import { useEffect, useRef, useState } from 'react';
import { FileText, ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { toast } from '@/components/ui/goey-toaster';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { compressImage } from '@/lib/image-compression';
import { uploadFormData } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface BookUploadResponse {
  key: string;
  url: string;
  size: number;
  type: string;
}

interface BookFileUploaderProps {
  label: string;
  value: string;
  endpoint: string;
  accept: string;
  kind: 'cover' | 'pdf';
  onChange: (key: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
  onUploadSuccess?: (file: File, uploaded: BookUploadResponse) => Promise<void> | void;
}

const MAX_SIZES: Record<'cover' | 'pdf', number> = {
  cover: 5 * 1024 * 1024,  // 5 MB
  pdf: 50 * 1024 * 1024,   // 50 MB
};

const MAX_SIZE_LABELS: Record<'cover' | 'pdf', string> = {
  cover: '5 MB',
  pdf: '50 MB',
};

export function BookFileUploader({
  label,
  value,
  endpoint,
  accept,
  kind,
  onChange,
  onUploadSuccess,
  onUploadingChange,
  disabled,
}: BookFileUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(value ? `/api/v1/books/files/${value}` : '');
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<AbortController | null>(null);

  useEffect(() => () => {
    uploadRef.current?.abort();
    uploadRef.current = null;
  }, []);

  useEffect(() => {
    setPreviewUrl(value ? `/api/v1/books/files/${value}` : '');
  }, [value]);

  const uploadFile = async (file: File, signal: AbortSignal): Promise<BookUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);

    return uploadFormData<BookUploadResponse>(endpoint, formData, { signal });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || disabled || uploadRef.current) return;

    // Client-side size validation — gives instant feedback before any upload starts
    const maxSize = MAX_SIZES[kind];
    if (file.size > maxSize) {
      toast.error(`Ukuran file terlalu besar. Maksimal ${MAX_SIZE_LABELS[kind]} untuk ${label}.`);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      return;
    }

    const controller = new AbortController();
    uploadRef.current = controller;
    const ownsUpload = () => uploadRef.current === controller && !controller.signal.aborted;
    try {
      setIsUploading(true);
      onUploadingChange?.(true);

      // Cover only: match gallery path (WebP ≤0.5MB). PDF stays raw.
      let toUpload = file;
      if (kind === 'cover') {
        toast.info('Mengompres cover...', { duration: 2000 });
        const compressed = await compressImage(file, {
          maxSizeMB: 0.5,
          maxWidthOrHeight: 1600,
        });
        // Ensure R2 key extension matches WebP content-type (server uses file.name).
        const base = file.name.replace(/\.[^.]+$/, '') || 'cover';
        toUpload = new File([compressed], `${base}.webp`, {
          type: compressed.type || 'image/webp',
          lastModified: Date.now(),
        });
      }

      if (!ownsUpload()) return;
      const uploaded = await uploadFile(toUpload, controller.signal);
      if (!ownsUpload()) return;
      await onUploadSuccess?.(toUpload, uploaded);
      if (!ownsUpload()) return;
      setPreviewUrl(uploaded.url);
      onChange(uploaded.key);
      toast.success(`${label} berhasil diunggah`);
    } catch (error) {
      if (ownsUpload()) toast.error(error instanceof Error ? error.message : 'Upload gagal');
    } finally {
      if (uploadRef.current === controller) {
        uploadRef.current = null;
        setIsUploading(false);
        onUploadingChange?.(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    }
  };

  const Icon = kind === 'cover' ? ImageIcon : FileText;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Icon className="h-4 w-4 text-brand-accent" />
          <span>{label}</span>
        </div>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || isUploading}
            onClick={() => {
              onChange('');
              setPreviewUrl('');
            }}
          >
            <X className="mr-2 h-4 w-4" />
            Hapus
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Input value={value} readOnly placeholder="Belum ada file" className="font-mono text-xs" />
        <input ref={inputRef} type="file" accept={accept} disabled={disabled || isUploading} className="hidden" onChange={handleFileSelect} />
        <Button type="button" aria-label={`Upload ${label}`} onClick={() => inputRef.current?.click()} disabled={disabled || isUploading} className="w-28">
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Upload
            </>
          )}
        </Button>
      </div>

      {previewUrl && kind === 'cover' && (
        <div className="relative aspect-[4/3] w-full max-w-xs overflow-hidden rounded-lg border bg-brand-surface-muted">
          <img src={previewUrl} alt="Preview cover buku" className="h-full w-full object-cover" />
        </div>
      )}

      {previewUrl && kind === 'pdf' && (
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          className={cn(
            'inline-flex items-center rounded-md border border-brand-accent/15 bg-brand-surface px-3 py-2 text-sm text-brand-text-muted transition-colors',
            'hover:border-brand-accent hover:text-brand-text'
          )}
        >
          <FileText className="mr-2 h-4 w-4" />
          Buka PDF
        </a>
      )}
    </div>
  );
}
