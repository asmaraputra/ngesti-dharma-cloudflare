import { useState } from 'react';
import { X } from 'lucide-react';
import { UploadDropzone } from '@/lib/uploadthing';
import { OptimizedImage } from '@/components/OptimizedImage';
import "@uploadthing/react/styles.css";

interface ImageUploaderProps {
  initialImageUrl?: string | null;
  onUploadSuccess: (url: string) => void;
  className?: string;
  height?: string;
}

export function ImageUploader({ initialImageUrl, onUploadSuccess, className, height = "h-64" }: ImageUploaderProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);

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
          imageType="card"
          quality={75}
          responsive={true}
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
      <UploadDropzone
        endpoint="imageUploader"
        onClientUploadComplete={(res) => {
          console.log("Files: ", res);
          if (res && res[0]) {
            const url = res[0].url;
            setImageUrl(url);
            onUploadSuccess(url);
          }
        }}
        onUploadError={(error: Error) => {
          alert(`Upload Error: ${error.message}`);
        }}
        appearance={{
          container: `border-2 border-dashed border-muted-foreground/30 bg-background hover:bg-muted/50 transition-colors ${height}`,
          label: "text-primary hover:text-primary/80",
          button: "bg-primary text-primary-foreground hover:bg-primary/90 ut-ready:bg-primary ut-uploading:cursor-not-allowed",
          allowedContent: "text-muted-foreground"
        }}
      />
    </div>
  );
}