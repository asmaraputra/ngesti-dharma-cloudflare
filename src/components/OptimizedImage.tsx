import { useState, useRef, useEffect, ImgHTMLAttributes } from 'react';
import {
  getOptimizedImageUrl,
  generateSrcSet,
  generateSizes,
  createLazyLoadObserver,
  getResponsiveWidths,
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

  // Generate optimized URLs
  const imageParams: ImageParams = {
    width: width || (responsive ? undefined : 1200),
    height,
    quality,
    format: 'auto',
    fit: 'crop',
  };

  const optimizedSrc = getOptimizedImageUrl(src, imageParams);
  
  // Generate srcSet for responsive images
  const srcSet = responsive
    ? generateSrcSet({
        src,
        widths: getResponsiveWidths(imageType),
        quality,
      })
    : undefined;

  const sizesAttr = responsive ? (sizes || generateSizes()) : undefined;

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

  return (
    <div className={`relative ${className}`} ref={imgRef}>
      {/* Skeleton loader - skip for priority images */}
      {!isLoaded && !priority && (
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
          decoding={priority ? 'sync' : 'async'}
          fetchpriority={priority ? 'high' : 'auto'}
          onLoad={handleLoad}
          onError={handleError}
          className={`${
            isLoaded || priority ? 'opacity-100' : 'opacity-0'
          } ${!priority ? 'transition-opacity duration-300' : ''} ${objectFit === 'cover' ? 'object-cover' : ''} ${
            objectFit === 'contain' ? 'object-contain' : ''
          } ${objectFit === 'fill' ? 'object-fill' : ''} ${
            objectFit === 'none' ? 'object-none' : ''
          } ${objectFit === 'scale-down' ? 'object-scale-down' : ''}`}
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
