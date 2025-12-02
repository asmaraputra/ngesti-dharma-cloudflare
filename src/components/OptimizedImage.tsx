import { useState, useRef, useEffect, ImgHTMLAttributes, useMemo } from 'react';
import {
  getOptimizedImageUrl,
  generateSrcSet,
  generateSizes,
  createLazyLoadObserver,
  getResponsiveWidths,
  getRecommendedQuality,
  type ImageParams,
} from '@/lib/image-utils';
import { Skeleton } from '@/components/ui/skeleton';

// Extend ImgHTMLAttributes to include fetchpriority
interface ImgWithFetchPriority extends ImgHTMLAttributes<HTMLImageElement> {
  fetchpriority?: 'high' | 'low' | 'auto';
}

export interface OptimizedImageProps extends Omit<ImgWithFetchPriority, 'src' | 'srcSet' | 'sizes'> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  priority?: boolean;
  quality?: number;
  responsive?: boolean;
  imageType?: 'thumbnail' | 'card' | 'hero' | 'full';
  sizes?: string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  blurPlaceholder?: boolean;
  onLoad?: () => void;
  onError?: () => void;
}

export function OptimizedImage({
  src,
  alt,
  width,
  height,
  priority = false,
  quality = 75,
  responsive = true,
  imageType = 'card',
  sizes,
  objectFit = 'cover',
  blurPlaceholder = true,
  className = '',
  onLoad,
  onError,
  ...props
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(priority);
  const imgRef = useRef<HTMLImageElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  // Use CSS gradient placeholder instead of blur image from CDN
  // This saves 400KB-1400KB per image!
  const showGradientPlaceholder = blurPlaceholder && !isLoaded;

  // Setup lazy loading with Intersection Observer
  useEffect(() => {
    if (priority || shouldLoad) return;

    const currentImg = imgRef.current;
    if (!currentImg) return;

    observerRef.current = createLazyLoadObserver(() => {
      setShouldLoad(true);
      if (observerRef.current && currentImg) {
        observerRef.current.unobserve(currentImg);
      }
    });

    observerRef.current.observe(currentImg);

    return () => {
      if (observerRef.current && currentImg) {
        observerRef.current.unobserve(currentImg);
      }
    };
  }, [priority, shouldLoad]);

  // Memoize optimized URLs to prevent recalculation
  const { optimizedSrc, srcSet, sizesAttr } = useMemo(() => {
    // Use recommended quality based on image type if not explicitly set
    const effectiveQuality = quality || getRecommendedQuality(imageType);
    
    const imageParams: ImageParams = {
      width: width || (responsive ? undefined : 1200),
      height,
      quality: effectiveQuality,
      format: 'auto',
      fit: 'crop',
    };

    const optimized = getOptimizedImageUrl(src, imageParams);
    
    // Generate srcSet - use fewer widths for hero to reduce requests
    const widths = getResponsiveWidths(imageType);
    const srcSetValue = responsive
      ? generateSrcSet({ src, widths, quality: effectiveQuality })
      : undefined;

    const sizesValue = responsive ? (sizes || generateSizes(imageType)) : undefined;

    return {
      optimizedSrc: optimized,
      srcSet: srcSetValue,
      sizesAttr: sizesValue,
    };
  }, [src, width, height, quality, responsive, imageType, sizes]);

  const handleLoad = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  const handleError = () => {
    setHasError(true);
    onError?.();
  };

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

  // Object fit classes
  const objectFitClass = {
    cover: 'object-cover',
    contain: 'object-contain',
    fill: 'object-fill',
    none: 'object-none',
    'scale-down': 'object-scale-down',
  }[objectFit];

  return (
    <div className={`relative overflow-hidden ${className}`} ref={imgRef}>
      {/* CSS gradient placeholder - lightweight alternative to blur images */}
      {showGradientPlaceholder && !priority && (
        <div
          aria-hidden="true"
          className="absolute inset-0 w-full h-full animate-pulse"
          style={{
            background: 'linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 50%, #f3f4f6 100%)',
            backgroundSize: '200% 200%',
          }}
        />
      )}

      {/* Skeleton loader - only show if no gradient placeholder */}
      {!isLoaded && !priority && !blurPlaceholder && (
        <Skeleton
          className="absolute inset-0 w-full h-full"
          style={{
            aspectRatio: width && height ? `${width} / ${height}` : undefined,
          }}
        />
      )}

      {/* Actual image - only load if priority or in viewport */}
      {shouldLoad && (
        <img
          src={optimizedSrc}
          srcSet={srcSet}
          sizes={sizesAttr}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          // Safari can be buggy with decoding="sync" and fetchpriority
          // defaulting to async is safer for cross-browser compatibility
          decoding="async"
          // fetchpriority removed to prevent Safari issues
          onLoad={handleLoad}
          onError={handleError}
          className={`${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } transition-opacity duration-300 ${objectFitClass}`}
          style={{
            width: '100%',
            height: '100%',
          }}
          {...props}
        />
      )}
    </div>
  );
}
