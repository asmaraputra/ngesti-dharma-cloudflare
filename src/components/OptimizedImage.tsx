import { useState, useEffect, ImgHTMLAttributes, useMemo } from 'react';
import { 
  getTransformUrl, 
  generateSrcSet, 
  normalizeImageUrl,
  isTransformableUrl,
  isTransformEnabled,
  type TransformOptions 
} from '@/lib/image-transform';

export interface OptimizedImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'sizes'> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  priority?: boolean;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  showPlaceholder?: boolean;
  onLoad?: () => void;
  onError?: () => void;
  /** Responsive sizes attribute for browser native responsive loading */
  sizes?: string;
  /** Image quality (1-100), default 80 */
  quality?: number;
  /** Output format, default 'auto' */
  format?: TransformOptions['format'];
  /** Enable Cloudflare Image Transformations, default true */
  enableTransform?: boolean;
}

export function OptimizedImage({
  src,
  alt,
  width,
  height,
  priority = false,
  objectFit = 'cover',
  showPlaceholder = true,
  className = '',
  onLoad,
  onError,
  sizes,
  quality = 80,
  format = 'auto',
  enableTransform = true,
  ...props
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
    setUseFallback(false);
  }, [src]);

  // Memoize transform options
  const transformOptions: TransformOptions = useMemo(() => ({
    quality,
    format,
    fit: objectFit === 'cover' ? 'cover' : objectFit === 'contain' ? 'contain' : 'scale-down',
  }), [quality, format, objectFit]);

  // Determine if we should use image transformations
  const shouldTransform = enableTransform && 
    isTransformEnabled() && 
    isTransformableUrl(src) && 
    !useFallback;

  // Generate image URLs (memoized to prevent recalculation)
  const { imageSrc, imageSrcSet } = useMemo(() => {
    if (shouldTransform) {
      // Use Cloudflare Image Transformations
      const defaultWidth = width || 800;
      return {
        imageSrc: getTransformUrl(src, { ...transformOptions, width: defaultWidth }),
        imageSrcSet: generateSrcSet(src, transformOptions),
      };
    }
    // Fallback to original URL (normalized)
    return {
      imageSrc: normalizeImageUrl(src),
      imageSrcSet: '',
    };
  }, [src, shouldTransform, transformOptions, width]);

  // Default sizes for responsive images
  const responsiveSizes = sizes || '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw';

  const handleLoad = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  const handleError = () => {
    // If transformation failed, try fallback to original URL
    if (shouldTransform && !useFallback) {
      setUseFallback(true);
      return;
    }
    // If fallback also failed, show error state
    setHasError(true);
    onError?.();
  };

  // Object fit classes
  const objectFitClass = {
    cover: 'object-cover',
    contain: 'object-contain',
    fill: 'object-fill',
    none: 'object-none',
    'scale-down': 'object-scale-down',
  }[objectFit];

  // Error state
  if (hasError) {
    return (
      <div
        className={`flex items-center justify-center bg-gray-200 text-gray-500 ${className}`}
        style={{ width, height }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Gradient placeholder - shows while loading */}
      {showPlaceholder && !isLoaded && !priority && (
        <div
          aria-hidden="true"
          className="absolute inset-0 w-full h-full animate-pulse"
          style={{
            background: 'linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 50%, #f3f4f6 100%)',
          }}
        />
      )}

      <img
        src={imageSrc}
        srcSet={imageSrcSet || undefined}
        sizes={imageSrcSet ? responsiveSizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        // @ts-expect-error - React 18 doesn't fully support fetchpriority yet
        fetchpriority={priority ? 'high' : undefined}
        decoding="async"
        onLoad={handleLoad}
        onError={handleError}
        className={`${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } transition-opacity duration-200 ${objectFitClass}`}
        style={{
          width: '100%',
          height: '100%',
        }}
        {...props}
      />
    </div>
  );
}
