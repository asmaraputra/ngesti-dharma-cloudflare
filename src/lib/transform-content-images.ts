/**
 * Transform Content Images Utility
 * 
 * Transforms image URLs in HTML content to use Cloudflare Image Transformations.
 * This ensures images in article content get the same optimization as OptimizedImage component.
 */

import {
    getTransformUrl,
    generateSrcSet,
    isTransformableUrl,
    isTransformEnabled,
    normalizeImageUrl
} from './image-transform';

export interface TransformContentOptions {
    /** Default width for transformed images */
    width?: number;
    /** Image quality (1-100) */
    quality?: number;
    /** Add loading="lazy" attribute */
    lazyLoad?: boolean;
    /** Add decoding="async" attribute */
    asyncDecode?: boolean;
    /** Add responsive srcset */
    generateSrcSet?: boolean;
}

const DEFAULT_OPTIONS: TransformContentOptions = {
    width: 800,
    quality: 80,
    lazyLoad: true,
    asyncDecode: true,
    generateSrcSet: true, // Enable responsive srcset
};

/**
 * Transform all image URLs in HTML content to use Cloudflare optimization
 * Also adds lazy loading and async decoding attributes
 * 
 * @param html - Raw HTML content with image tags
 * @param options - Transform options
 * @returns Transformed HTML with optimized image URLs
 * 
 * @example
 * const optimizedHtml = transformContentImages(article.content);
 * // <img src="https://ngesti-dharma.com/cdn-cgi/image/w=800,q=80/https://img.ngesti-dharma.com/articles/123.jpg" loading="lazy" decoding="async">
 */
export function transformContentImages(
    html: string,
    options: TransformContentOptions = {}
): string {
    if (!html) return html;

    const opts = { ...DEFAULT_OPTIONS, ...options };

    // Regex to match img tags and capture attributes
    const imgRegex = /<img\s+([^>]*?)src=["']([^"']+)["']([^>]*?)\/?>/gi;

    return html.replace(imgRegex, (match, beforeSrc, src, afterSrc) => {
        // Skip data URLs and external non-transformable URLs
        if (src.startsWith('data:')) {
            return match;
        }

        // Normalize the URL first
        let processedSrc = normalizeImageUrl(src);

        // Transform if possible (in production with transformable URL)
        if (isTransformEnabled() && isTransformableUrl(src)) {
            processedSrc = getTransformUrl(src, {
                width: opts.width,
                quality: opts.quality,
                format: 'auto',
                fit: 'scale-down',
            });
        }

        // Build attributes string
        let attrs = `${beforeSrc}${afterSrc}`.trim();

        // Add loading="lazy" if not present and lazyLoad is enabled
        if (opts.lazyLoad && !attrs.toLowerCase().includes('loading=')) {
            attrs += ' loading="lazy"';
        }

        // Add decoding="async" if not present and asyncDecode is enabled
        if (opts.asyncDecode && !attrs.toLowerCase().includes('decoding=')) {
            attrs += ' decoding="async"';
        }

        // Ensure proper styling for content images (inline styles for email compatibility)
        // Note: Don't add style if already present to avoid overriding component styles
        if (!attrs.toLowerCase().includes('style=')) {
            attrs += ' style="max-width: 100%; height: auto !important; display: block; border-radius: 0.5rem;"';
        }

        // Generate srcset for responsive images
        let srcsetAttr = '';
        if (opts.generateSrcSet && isTransformEnabled() && isTransformableUrl(src)) {
            const srcset = generateSrcSet(src, { quality: opts.quality, format: 'auto' });
            if (srcset) {
                srcsetAttr = ` srcset="${srcset}" sizes="(max-width: 768px) 100vw, 800px"`;
            }
        }

        return `<img ${attrs} src="${processedSrc}"${srcsetAttr}>`;
    });
}

/**
 * Extract all image URLs from HTML content
 * Useful for preloading or validation
 * 
 * @param html - HTML content to parse
 * @returns Array of image URLs found in the content
 */
export function extractImageUrls(html: string): string[] {
    if (!html) return [];

    const urls: string[] = [];
    const imgRegex = /<img\s+[^>]*?src=["']([^"']+)["'][^>]*?>/gi;

    let match;
    while ((match = imgRegex.exec(html)) !== null) {
        const url = match[1];
        if (url && !url.startsWith('data:')) {
            urls.push(normalizeImageUrl(url));
        }
    }

    return urls;
}

/**
 * Preload first few images in content for faster LCP
 * 
 * @param html - HTML content
 * @param count - Number of images to preload (default: 1)
 */
export function preloadContentImages(html: string, count: number = 1): void {
    if (typeof document === 'undefined') return;

    const urls = extractImageUrls(html).slice(0, count);

    urls.forEach(url => {
        // Check if already preloaded
        const existing = document.querySelector(`link[rel="preload"][href="${url}"]`);
        if (existing) return;

        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'image';
        link.href = isTransformEnabled() && isTransformableUrl(url)
            ? getTransformUrl(url, { width: 800, quality: 80 })
            : url;

        document.head.appendChild(link);
    });
}
