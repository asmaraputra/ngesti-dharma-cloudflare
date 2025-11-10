import { useState } from 'react';
import { UploadCloud, X } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
// IMPORTANT: These should be configured in a more secure way in a real app.
// Using Cloudinary's demo account for this implementation.
const CLOUDINARY_CLOUD_NAME = 'demo';
const CLOUDINARY_UPLOAD_PRESET = 'docs_upload_example';
interface ImageUploaderProps {
  initialImageUrl?: string | null;
  onUploadSuccess: (url: string) => void;
}
export function ImageUploader({ initialImageUrl, onUploadSuccess }: ImageUploaderProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadProgress(0);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, true);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const progress = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(progress);
        }
      };
      xhr.onload = () => {
        if (xhr.status === 200) {
          const response = JSON.parse(xhr.responseText);
          const secureUrl = response.secure_url;
          setImageUrl(secureUrl);
          onUploadSuccess(secureUrl);
          setUploadProgress(null);
        } else {
          const response = JSON.parse(xhr.responseText);
          setError(response.error.message || 'Upload failed. Please try again.');
          setUploadProgress(null);
        }
      };
      xhr.onerror = () => {
        setError('A network error occurred during upload.');
        setUploadProgress(null);
      };
      xhr.send(formData);
    } catch (err) {
      setError('An unexpected error occurred.');
      setUploadProgress(null);
    }
  };
  const handleRemoveImage = () => {
    setImageUrl(null);
    onUploadSuccess(''); // Clear the URL in the parent form
  };
  return (
    <div className="w-full">
      {imageUrl ? (
        <div className="relative group w-full aspect-video rounded-md overflow-hidden border bg-muted">
          <img src={imageUrl} alt="Uploaded preview" className="w-full h-full object-contain" />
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
      ) : (
        <label
          htmlFor="image-upload"
          className={cn(
            "relative flex flex-col items-center justify-center w-full aspect-video rounded-md border-2 border-dashed border-muted-foreground/30 cursor-pointer hover:bg-muted/50 transition-colors",
            error && "border-destructive"
          )}
        >
          <div className="text-center p-4">
            <UploadCloud className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="font-semibold text-brand-accent">Click to upload</span>
            </p>
            <p className="text-xs text-muted-foreground">PNG, JPG, GIF up to 10MB</p>
          </div>
          <input
            id="image-upload"
            type="file"
            className="sr-only"
            accept="image/png, image/jpeg, image/gif"
            onChange={handleFileSelect}
            disabled={uploadProgress !== null}
          />
        </label>
      )}
      {uploadProgress !== null && (
        <div className="mt-2">
          <Progress value={uploadProgress} className="w-full" />
          <p className="text-sm text-center mt-1 text-muted-foreground">{uploadProgress}%</p>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}