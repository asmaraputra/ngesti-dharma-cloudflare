/**
 * Cloudflare Image Transformations utilities
 * 
 * Uses Cloudflare's /cdn-cgi/image/ endpoint to transform images on-the-fly.
 * Images are served from R2 custom domain and transformed at edge.
 * 
 * @see https://developers.cloudflare.com/images/transform-images/transform-via-url/
 */

// Production domain where Image Transformations are enabled
export const IMAGE_TRANSFORM_HOST = 'https://ngesti-dharma.com';

// R2 custom domain for image storage
export const R2_BASE_URL = 'https://img.ngesti-dharma.com';

// Standard breakpoints for responsive images
export const SRCSET_WIDTHS = [320, 640, 768, 1024, 1280, 1920] as const;

export interface TransformOptions {
  /** Target width in pixels */
  width?: number;
  /** Target height in pixels */
  height?: number;
  /** Quality (1-100), default 80 */
  quality?: number;
  /** Output format, default 'auto' lets browser decide */
  format?: 'auto' | 'webp' | 'avif' | 'jpeg' | 'png';
  /** Resize fit mode */
  fit?: 'scale-down' | 'contain' | 'cover' | 'crop' | 'pad';
  /** Preserve animation for GIFs */
  anim?: boolean;
  /** Background color for transparent images (hex without #) */
  background?: string;
  /** Device pixel ratio (1-3) */
  dpr?: number;
}

/**
 * Check if a URL is from our R2 storage and should be transformed
 */
export function isTransformableUrl(src: string): boolean {
  // Skip empty URLs
  if (!src) return false;
  
  // Skip SVGs - they don't benefit from raster transforms
  if (src.toLowerCase().endsWith('.svg')) return false;
  
  // Skip data URLs
  if (src.startsWith('data:')) return false;
  
  // Check if it's from our R2 domain
  if (src.includes('img.ngesti-dharma.com')) return true;
  
  // Check for local paths that map to R2
  if (src.startsWith('/body/') || src.startsWith('/uploads/')) return true;
  
  return false;
}

/**
 * Check if we're in a production environment where transforms are available
 */
export function isTransformEnabled(): boolean {
  // SSR check
  if (typeof window === 'undefined') return false;
  
  // Skip in development - cdn-cgi not available on localhost
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return false;
  
  return true;
}

/**
 * Normalize image URL to use R2 custom domain
 */
export function normalizeImageUrl(src: string): string {
  // Already a full URL - use as-is
  if (src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }
  
  // Local paths like /body/... or /uploads/... - convert to R2 custom domain
  if (src.startsWith('/body/') || src.startsWith('/uploads/')) {
    return `${R2_BASE_URL}${src}`;
  }
  
  // Other relative paths - use as-is (might be local assets)
  return src;
}

/**
 * Build transformation options string for Cloudflare cdn-cgi URL
 */
function buildOptionsString(options: TransformOptions): string {
  const parts: string[] = [];
  
  if (options.width) parts.push(`w=${options.width}`);
  if (options.height) parts.push(`h=${options.height}`);
  if (options.quality) parts.push(`q=${options.quality}`);
  if (options.format) parts.push(`f=${options.format}`);
  if (options.fit) parts.push(`fit=${options.fit}`);
  if (options.anim !== undefined) parts.push(`anim=${options.anim}`);
  if (options.background) parts.push(`background=${options.background}`);
  if (options.dpr) parts.push(`dpr=${options.dpr}`);
  
  return parts.join(',');
}

/**
 * Get a transformed image URL using Cloudflare Image Transformations
 * 
 * @example
 * getTransformUrl('/body/hero.jpg', { width: 800, quality: 80 })
 * // => 'https://ngesti-dharma.com/cdn-cgi/image/w=800,q=80,f=auto/https://img.ngesti-dharma.com/body/hero.jpg'
 */
export function getTransformUrl(src: string, options: TransformOptions = {}): string {
  // Check if transforms are enabled and URL is transformable
  if (!isTransformEnabled() || !isTransformableUrl(src)) {
    return normalizeImageUrl(src);
  }
  
  // Normalize the source URL first
  const sourceUrl = normalizeImageUrl(src);
  
  // Apply default options
  const finalOptions: TransformOptions = {
    quality: 80,
    format: 'auto',
    fit: 'scale-down',
    ...options,
  };
  
  // Build the options string
  const optionsStr = buildOptionsString(finalOptions);
  
  // Return the transformation URL
  return `${IMAGE_TRANSFORM_HOST}/cdn-cgi/image/${optionsStr}/${sourceUrl}`;
}

/**
 * Generate srcSet string for responsive images
 * 
 * @example
 * generateSrcSet('/body/hero.jpg')
 * // => '...320w, ...640w, ...768w, ...1024w, ...1280w, ...1920w'
 */
export function generateSrcSet(
  src: string, 
  options: Omit<TransformOptions, 'width'> = {}
): string {
  // If transforms aren't enabled, return empty (browser will use src)
  if (!isTransformEnabled() || !isTransformableUrl(src)) {
    return '';
  }
  
  return SRCSET_WIDTHS
    .map(width => `${getTransformUrl(src, { ...options, width })} ${width}w`)
    .join(', ');
}

/**
 * Get optimized image props for use with img element
 * 
 * @example
 * const props = getOptimizedImageProps('/body/hero.jpg', { priority: true });
 * <img {...props} alt="Hero" />
 */
export function getOptimizedImageProps(
  src: string,
  options: TransformOptions & { 
    /** Default width for src attribute */
    defaultWidth?: number;
    /** Sizes attribute for responsive behavior */
    sizes?: string;
  } = {}
): { src: string; srcSet: string } {
  const { defaultWidth = 800, sizes: _sizes, ...transformOptions } = options;
  
  return {
    src: getTransformUrl(src, { ...transformOptions, width: defaultWidth }),
    srcSet: generateSrcSet(src, transformOptions),
  };
}

/**
 * Preload a critical image (for LCP optimization)
 * Call this early in component lifecycle for hero images
 */
export function preloadImage(src: string, options: TransformOptions = {}): void {
  if (typeof document === 'undefined') return;
  
  const url = getTransformUrl(src, options);
  
  // Check if already preloaded
  const existing = document.querySelector(`link[rel="preload"][href="${url}"]`);
  if (existing) return;
  
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  link.setAttribute('fetchpriority', 'high');
  
  document.head.appendChild(link);
}
