import { useState, ImgHTMLAttributes, useMemo } from 'react';

// Width variants for responsive srcSet
const WIDTH_VARIANTS = [400, 800, 1200, 1600];

// R2 custom domain base URL
const R2_BASE_URL = 'https://img.ngesti-dharma.com';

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
  /** Responsive sizes attribute for srcSet */
  sizes?: string;
  /** Enable WebP format (auto-detected from browser support) */
  enableWebP?: boolean;
}

/**
 * Check if URL is from R2 custom domain or local API
 */
function isR2Image(src: string): boolean {
  return src.startsWith(R2_BASE_URL) || src.startsWith('/api/images/') || src.startsWith('/body/') || src.startsWith('/uploads/');
}

/**
 * Generate optimized URL with transformation params
 */
function getOptimizedUrl(src: string, width?: number, format?: string): string {
  // Only apply transformations to R2 images
  if (!isR2Image(src)) {
    return src;
  }

  // Convert R2 custom domain URLs to API route for transformation
  let apiUrl = src;
  if (src.startsWith(R2_BASE_URL)) {
    // Extract path from R2 URL and convert to API route
    const path = src.replace(R2_BASE_URL + '/', '');
    apiUrl = `/api/images/${path}`;
  } else if (src.startsWith('/body/') || src.startsWith('/uploads/')) {
    // Convert direct paths to API route
    apiUrl = `/api/images${src}`;
  }

  const params = new URLSearchParams();
  if (width) params.set('w', width.toString());
  if (format) params.set('f', format);
  params.set('q', '80'); // Default quality

  const queryString = params.toString();
  return queryString ? `${apiUrl}?${queryString}` : apiUrl;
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
  enableWebP = true,
  ...props
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Generate srcSet for responsive images
  const { srcSet, optimizedSrc } = useMemo(() => {
    // For non-R2 images, just return original src
    if (!isR2Image(src)) {
      return { srcSet: undefined, optimizedSrc: src };
    }

    // Generate srcSet with width variants
    const srcSetEntries = WIDTH_VARIANTS.map(w => {
      const url = getOptimizedUrl(src, w, enableWebP ? 'auto' : undefined);
      return `${url} ${w}w`;
    });

    // Also include original/max size
    const maxUrl = getOptimizedUrl(src, undefined, enableWebP ? 'auto' : undefined);
    
    return {
      srcSet: srcSetEntries.join(', '),
      optimizedSrc: maxUrl,
    };
  }, [src, enableWebP]);

  // Default sizes if not provided
  const responsiveSizes = sizes || '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw';

  const handleLoad = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  const handleError = () => {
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
        src={optimizedSrc}
        srcSet={srcSet}
        sizes={srcSet ? responsiveSizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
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
