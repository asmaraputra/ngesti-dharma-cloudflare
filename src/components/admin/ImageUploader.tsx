import { useState, useRef, useCallback } from 'react';
import { X, Upload, Loader2 } from 'lucide-react';
import { OptimizedImage } from '@/components/OptimizedImage';
import { compressImage } from '@/lib/image-compression';
import { toast } from 'sonner';

interface ImageUploaderProps {
  initialImageUrl?: string | null;
  onUploadSuccess: (url: string) => void;
  className?: string;
  height?: string;
  folder?: string;
}

export function ImageUploader({ 
  initialImageUrl, 
  onUploadSuccess, 
  className, 
  height = "h-64",
  folder = "uploads"
}: ImageUploaderProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = useCallback(async (file: File) => {
    const uploadToR2 = async (f: File): Promise<string> => {
      const formData = new FormData();
      formData.append('file', f);
      formData.append('folder', folder);

      const response = await fetch('/api/upload/image', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const result = await response.json();
      if (result.success && result.data?.url) {
        return result.data.url;
      }
      throw new Error('Invalid response from server');
    };

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    try {
      setIsUploading(true);
      toast.info('Compressing image...', { duration: 2000 });

      const compressedFile = await compressImage(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1600,
      });

      toast.info('Uploading...', { duration: 2000 });
      const url = await uploadToR2(compressedFile as File);
      
      setImageUrl(url);
      onUploadSuccess(url);
      toast.success('Image uploaded successfully');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  }, [folder, onUploadSuccess]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleUpload(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleRemoveImage = () => {
    setImageUrl(null);
    onUploadSuccess('');
  };

  if (imageUrl) {
    return (
      <div className="relative group w-full aspect-video rounded-md overflow-hidden border bg-muted">
        <OptimizedImage 
          src={imageUrl} 
          alt="Uploaded preview" 
          className="w-full h-full" 
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <button
            type="button"
            onClick={handleRemoveImage}
            className="p-2 rounded-full bg-destructive/80 text-destructive-foreground hover:bg-destructive"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full ${className || ''}`}>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept="image/*"
        className="hidden"
      />
      <div
        onClick={() => !isUploading && fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`
          ${height} w-full flex flex-col items-center justify-center gap-2
          border-2 border-dashed rounded-md cursor-pointer transition-colors
          ${isDragging 
            ? 'border-primary bg-primary/10' 
            : 'border-muted-foreground/30 bg-background hover:bg-muted/50'}
          ${isUploading ? 'pointer-events-none opacity-60' : ''}
        `}
      >
        {isUploading ? (
          <>
            <Loader2 className="h-10 w-10 text-muted-foreground animate-spin" />
            <p className="text-sm text-muted-foreground">Uploading...</p>
          </>
        ) : (
          <>
            <Upload className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Drop image here or click to upload
            </p>
            <p className="text-xs text-muted-foreground/60">
              JPEG, PNG, GIF, WebP up to 5MB
            </p>
          </>
        )}
      </div>
    </div>
  );
}