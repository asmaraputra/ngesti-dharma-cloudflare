/**
 * Image Optimization Utilities
 * Provides functions for responsive image loading, format detection, and lazy loading
 */

export interface ImageParams {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'avif' | 'webp' | 'jpg' | 'auto';
  fit?: 'crop' | 'scale' | 'fill';
}

export interface ResponsiveImageConfig {
  src: string;
  widths: number[];
  quality?: number;
}

/**
 * Check if browser supports AVIF format
 */
export function supportsAvif(): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return canvas.toDataURL('image/avif').indexOf('data:image/avif') === 0;
}

/**
 * Check if browser supports WebP format
 */
export function supportsWebp(): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
}

/**
 * Get the best supported image format for the current browser
 */
export function getBestImageFormat(): 'avif' | 'webp' | 'jpg' {
  if (supportsAvif()) return 'avif';
  if (supportsWebp()) return 'webp';
  return 'jpg';
}

/**
 * Check if URL is from Uploadthing CDN
 */
export function isUploadthingUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.includes('ufs.sh');
  } catch {
    return false;
  }
}

/**
 * Get optimized Uploadthing URL with CDN transformations
 * @param url Original Uploadthing URL
 * @param params Image optimization parameters
 */
export function getOptimizedUploadthingUrl(url: string, params: ImageParams = {}): string {
  try {
    const urlObj = new URL(url);
    const searchParams = urlObj.searchParams;

    // Set width
    if (params.width) {
      searchParams.set('w', params.width.toString());
    }

    // Set height
    if (params.height) {
      searchParams.set('h', params.height.toString());
    }

    // Set quality (default 75 for good balance)
    const quality = params.quality ?? 75;
    searchParams.set('q', quality.toString());

    // Set format - Uploadthing uses 'f' parameter
    const format = params.format === 'auto' ? 'auto' : params.format;
    if (format === 'avif') {
      searchParams.set('f', 'avif');
    } else if (format === 'webp') {
      searchParams.set('f', 'webp');
    } else if (format === 'auto') {
      searchParams.set('f', 'auto');
    } else {
      searchParams.set('f', 'jpg');
    }

    return urlObj.toString();
  } catch (error) {
    console.warn('Failed to optimize Uploadthing URL:', error);
    return url;
  }
}

/**
 * Generate optimized Unsplash URL with parameters
 * @param url Original Unsplash URL
 * @param params Image optimization parameters
 */
export function getOptimizedUnsplashUrl(url: string, params: ImageParams = {}): string {
  try {
    const urlObj = new URL(url);
    const searchParams = urlObj.searchParams;

    // Set width
    if (params.width) {
      searchParams.set('w', params.width.toString());
    }

    // Set height
    if (params.height) {
      searchParams.set('h', params.height.toString());
    }

    // Set quality (default 75 for good balance)
    const quality = params.quality ?? 75;
    searchParams.set('q', quality.toString());

    // Set format
    const format = params.format === 'auto' ? getBestImageFormat() : params.format;
    if (format === 'avif') {
      searchParams.set('fm', 'avif');
    } else if (format === 'webp') {
      searchParams.set('fm', 'webp');
    } else {
      searchParams.set('fm', 'jpg');
    }

    // Set fit mode (default crop)
    searchParams.set('fit', params.fit ?? 'crop');

    // Enable auto formatting and optimization
    searchParams.set('auto', 'format');

    return urlObj.toString();
  } catch (error) {
    console.warn('Failed to optimize image URL:', error);
    return url;
  }
}

/**
 * Generate optimized image URL - auto-routes to correct handler based on image source
 * @param url Original image URL
 * @param params Image optimization parameters
 */
export function getOptimizedImageUrl(url: string, params: ImageParams = {}): string {
  if (isUploadthingUrl(url)) {
    return getOptimizedUploadthingUrl(url, params);
  }
  return getOptimizedUnsplashUrl(url, params);
}

/**
 * Generate srcSet string for responsive images
 * @param config Responsive image configuration
 */
export function generateSrcSet(config: ResponsiveImageConfig): string {
  const { src, widths, quality = 75 } = config;
  const format = getBestImageFormat();

  return widths
    .map((width) => {
      const optimizedUrl = getOptimizedImageUrl(src, {
        width,
        quality,
        format,
        fit: 'crop',
      });
      return `${optimizedUrl} ${width}w`;
    })
    .join(', ');
}

/**
 * Generate sizes attribute for responsive images based on image type
 * Optimized for actual displayed dimensions on different screen sizes
 */
export function generateSizes(imageType?: 'thumbnail' | 'card' | 'hero' | 'full'): string {
  switch (imageType) {
    case 'thumbnail':
      // Thumbnails are typically 200-256px on mobile, smaller on desktop
      return '(max-width: 640px) 200px, (max-width: 1024px) 256px, 200px';
    case 'card':
      // Cards are ~half width on tablet, full on mobile
      return '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px';
    case 'hero':
      // Hero images are full width but capped at 1280px
      return '(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 1280px';
    case 'full':
      return '100vw';
    default:
      return '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw';
  }
}

/**
 * Intersection Observer options for lazy loading
 */
export const LAZY_LOAD_OPTIONS: IntersectionObserverInit = {
  root: null,
  rootMargin: '50px', // Start loading 50px before image enters viewport
  threshold: 0.01,
};

/**
 * Create an Intersection Observer for lazy loading images
 * @param callback Function to call when element intersects
 */
export function createLazyLoadObserver(
  callback: (entry: IntersectionObserverEntry) => void
): IntersectionObserver {
  return new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        callback(entry);
      }
    });
  }, LAZY_LOAD_OPTIONS);
}

/**
 * Preload an image to avoid layout shift
 * @param src Image source URL
 */
export function preloadImage(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Get responsive image widths based on device type
 * Optimized to reduce HTTP requests while maintaining quality
 */
export function getResponsiveWidths(type: 'thumbnail' | 'card' | 'hero' | 'full'): number[] {
  switch (type) {
    case 'thumbnail':
      return [200, 400];
    case 'card':
      return [400, 800];
    case 'hero':
      return [800, 1280]; // Reduced max to 1280 for faster LCP
    case 'full':
      return [800, 1280]; // Reduced max to 1280
    default:
      return [400, 800];
  }
}

/**
 * Get recommended quality based on image type
 * Lower quality for hero = faster LCP
 */
export function getRecommendedQuality(type: 'thumbnail' | 'card' | 'hero' | 'full'): number {
  switch (type) {
    case 'thumbnail':
      return 60;
    case 'card':
      return 70;
    case 'hero':
      return 60; // Lower quality for faster LCP
    case 'full':
      return 75;
    default:
      return 70;
  }
}

/**
 * Calculate blur data URL for placeholder
 * @param width Blur image width
 * @param height Blur image height
 */
export function getBlurDataUrl(width = 10, height = 10): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  
  if (ctx) {
    // Create a subtle gradient
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#f3f4f6');
    gradient.addColorStop(1, '#e5e7eb');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
  
  return canvas.toDataURL('image/jpeg', 0.1);
}
