export interface CompressionOptions {
  maxSizeMB: number;
  maxWidthOrHeight: number;
  useWebWorker: boolean;
  fileType?: string;
}

export const defaultCompressionOptions: CompressionOptions = {
  maxSizeMB: 1, // Max 1MB
  maxWidthOrHeight: 1920, // Max 1920px width/height
  useWebWorker: true,
  fileType: 'image/webp', // Convert to WebP for better compression
};

export async function compressImage(file: File, options: Partial<CompressionOptions> = {}): Promise<File> {
  try {
    const mergedOptions = { ...defaultCompressionOptions, ...options };
    const { default: imageCompression } = await import('browser-image-compression');
    const compressedFile = await imageCompression(file, mergedOptions);
    
    // Create a new file with the correct name and type if changed
    // (browser-image-compression might return a Blob, we ensure it's a File)
    return new File([compressedFile], file.name, {
      type: compressedFile.type,
      lastModified: Date.now(),
    });
  } catch (error) {
    console.error('Image compression failed:', error);
    throw error;
  }
}
