import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Upload, Loader2, Maximize2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { compressImage } from "@/lib/image-compression";
import { OptimizedImage } from "@/components/OptimizedImage";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

interface CompactImageUploaderProps {
  value?: string;
  onChange: (url: string) => void;
  placeholder?: string;
  folder?: string;
}

export function CompactImageUploader({ value, onChange, placeholder, folder = "uploads" }: CompactImageUploaderProps) {
  const [localValue, setLocalValue] = useState(value || "");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalValue(value || "");
  }, [value]);

  const uploadToR2 = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setLocalValue(newValue);
    onChange(newValue);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      toast.info("Compressing image...", { duration: 2000 });
      
      const compressedFile = await compressImage(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1600,
      });

      toast.info("Uploading...", { duration: 2000 });
      const url = await uploadToR2(compressedFile);
      
      setLocalValue(url);
      onChange(url);
      toast.success("Image uploaded successfully");
      
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const isLoading = isUploading;

  return (
    <div className="space-y-3">
      <div className="flex w-full items-center space-x-2">
        <Input
          placeholder={placeholder || "https://..."}
          value={localValue}
          onChange={handleChange}
          className="flex-1"
          disabled={isLoading}
        />
        <div className="shrink-0">
          <input
            type="file"
            className="hidden"
            ref={fileInputRef}
            accept="image/*"
            onChange={handleFileSelect}
          />
          <Button 
            type="button" 
            onClick={triggerFileSelect}
            disabled={isLoading}
            className="w-[100px]"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Upload
              </>
            )}
          </Button>
        </div>
      </div>
      
      {/* Optional Preview */}
      {localValue && (
        <div className="relative w-full max-w-xs aspect-video rounded-md overflow-hidden border bg-muted group">
          <OptimizedImage 
            src={localValue} 
            alt="Preview" 
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="h-8 w-8"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl w-full p-0 overflow-hidden bg-transparent border-none shadow-none">
                <VisuallyHidden>
                  <DialogTitle>Image Preview</DialogTitle>
                </VisuallyHidden>
                <div className="relative w-full h-full flex items-center justify-center">
                  <OptimizedImage 
                    src={localValue} 
                    alt="Full view" 
                    priority={true}
                    className="max-w-full max-h-[90vh] rounded-md"
                  />
                </div>
              </DialogContent>
            </Dialog>
            
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="h-8 w-8"
              onClick={() => {
                setLocalValue("");
                onChange("");
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
