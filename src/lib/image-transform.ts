/**
 * Cloudflare Image Transformations utilities
 *
 * Uses Cloudflare's /cdn-cgi/image/ endpoint to transform images on-the-fly.
 * Images are served from R2 custom domain and transformed at edge.
 *
 * @see https://developers.cloudflare.com/images/transform-images/transform-via-url/
 */

import { PUBLIC_IMAGE_PATH_PREFIXES } from "@shared/r2-keys";

// Production domain where Image Transformations are enabled
export const IMAGE_TRANSFORM_HOST = "https://ngestidharma.web.id";

// R2 custom domain for image storage (legacy — kept for backward compat with
// stored URLs in DB and any third-party references). Frontend code prefers
// IMAGE_TRANSFORM_HOST so requests flow through the Worker which sets a
// 1-year `Cache-Control: immutable` header. Without that header the R2 custom
// domain returns `cf-cache-status: DYNAMIC` and every transform variant cold
// fetches the origin (~1.4s TTFB).
export const R2_BASE_URL = "https://img.ngestidharma.web.id";

// Expired old domain; stored rows may still reference it.
const LEGACY_ORIGIN = "ngesti-dharma.com";

// R2 path prefixes that are served by the Worker with proper cache headers.
// Kebijakannya dimiliki `shared/r2-keys.ts`, bersama handler Worker dan
// Service Worker. Dipakai lewat `includes()` maupun `startsWith()` di bawah,
// jadi call site ini butuh daftarnya, bukan predikat path.
const WORKER_BACKED_PREFIXES = PUBLIC_IMAGE_PATH_PREFIXES;

// Standard breakpoints for responsive images
export const SRCSET_WIDTHS = [320, 640, 768, 1024, 1280, 1920] as const;
/** Hero / full-bleed — cap at 1024 to avoid shipping 1920w on mobile */
export const HERO_SRCSET_WIDTHS = [320, 640, 768, 1024] as const;
/** Card thumbnails — display max ~768px */
export const CARD_SRCSET_WIDTHS = [320, 480, 640, 768] as const;

export interface TransformOptions {
	/** Target width in pixels */
	width?: number;
	/** Target height in pixels */
	height?: number;
	/** Quality (1-100), default 80 */
	quality?: number;
	/** Output format, default 'auto' lets browser decide */
	format?: "auto" | "webp" | "avif" | "jpeg" | "png";
	/** Resize fit mode */
	fit?: "scale-down" | "contain" | "cover" | "crop" | "pad";
	/** Preserve animation for GIFs */
	anim?: boolean;
	/** Background color for transparent images (hex without #) */
	background?: string;
	/** Device pixel ratio (1-3) */
	dpr?: number;
	/** With fit=cover, scale height per srcset width (requires height) */
	coverRefWidth?: number;
}

/**
 * Check if a URL is from our R2 storage and should be transformed
 */
export function isTransformableUrl(src: string): boolean {
	// Skip empty URLs
	if (!src) return false;

	// Skip SVGs - they don't benefit from raster transforms
	if (src.toLowerCase().endsWith(".svg")) return false;

	// ponytail: cdn-cgi/image returns 415 for AVIF sources on our zone — serve raw
	if (src.toLowerCase().endsWith(".avif")) return false;

	// Skip data URLs
	if (src.startsWith("data:")) return false;

	// Check if it's from our R2 domain (legacy stored URLs)
	if (
		src.includes("img.ngestidharma.web.id") ||
		src.includes(`img.${LEGACY_ORIGIN}`)
	) {
		return true;
	}

	// Check if it's served via worker on the apex domain
	if (
		(src.includes("ngestidharma.web.id/") ||
			src.includes(`${LEGACY_ORIGIN}/`)) &&
		WORKER_BACKED_PREFIXES.some((p) => src.includes(p))
	) {
		return true;
	}

	// Check for local paths that map to R2 / Worker
	if (WORKER_BACKED_PREFIXES.some((p) => src.startsWith(p))) return true;

	// Book cover API — served by Worker, transformable via cdn-cgi.
	// Allow query string: API coverUrl carries ?v=<updated_at> cache-buster.
	if (/\/books\/[^/]+\/cover(\?|$)/.test(src)) return true;

	return false;
}

/**
 * Check if we're in a production environment where transforms are available
 */
export function isTransformEnabled(): boolean {
	// SSR check
	if (typeof window === "undefined") return false;

	// Skip in development - cdn-cgi not available on localhost
	const hostname = window.location.hostname;
	if (hostname === "localhost" || hostname === "127.0.0.1") return false;

	return true;
}

/**
 * Normalize image URL.
 *
 * Returns a URL that the browser can fetch directly. For R2-backed paths
 * (anything in WORKER_BACKED_PREFIXES) we route through the apex domain so
 * the Worker's `Cache-Control: public, max-age=31536000, immutable` header
 * lets Cloudflare's edge cache reuse the image transform output for a year.
 * URLs that already point at the R2 custom domain are rewritten to the apex
 * domain for the same reason.
 */
export function normalizeImageUrl(src: string): string {
	if (!src) return src;

	// Expired-domain URLs stored in D1 before migration move to the new apex.
	if (/^https?:\/\/(?:img\.)?ngesti-dharma\.com(\/|$)/.test(src)) {
		return `${IMAGE_TRANSFORM_HOST}${src.replace(/^https?:\/\/(?:img\.)?ngesti-dharma\.com/, "")}`;
	}

	// Rewrite R2 custom-domain URLs onto the worker-backed apex domain.
	// Stored URLs may use https://img.ngestidharma.web.id/... — instead of
	// backfilling the database we rewrite at render time.
	if (
		src.startsWith("https://img.ngestidharma.web.id/") ||
		src.startsWith("http://img.ngestidharma.web.id/")
	) {
		const path = src.replace(/^https?:\/\/img\.ngestidharma\.web\.id/, "");
		if (WORKER_BACKED_PREFIXES.some((p) => path.startsWith(p))) {
			return `${IMAGE_TRANSFORM_HOST}${path}`;
		}
		// Unknown prefix — leave the URL alone.
		return src;
	}

	// Already a full URL on another origin - use as-is
	if (src.startsWith("http://") || src.startsWith("https://")) {
		return src;
	}

	// Local paths like /body/... or /uploads/... - serve via worker on apex
	if (WORKER_BACKED_PREFIXES.some((p) => src.startsWith(p))) {
		return `${IMAGE_TRANSFORM_HOST}${src}`;
	}

	// Book cover API paths — resolve to apex domain for cdn-cgi transforms.
	// API coverUrl carries ?v=<updated_at> cache-buster; keep it (worker
	// ignores it, edge cache keys on it so a new cover busts old transforms).
	if (src.startsWith("/api/v1/books/") && /\/cover(\?|$)/.test(src)) {
		return `${IMAGE_TRANSFORM_HOST}${src}`;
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

	return parts.join(",");
}

/**
 * Get a transformed image URL using Cloudflare Image Transformations
 *
 * @example
 * getTransformUrl('/body/hero.jpg', { width: 800, quality: 80 })
 * // => 'https://ngestidharma.web.id/cdn-cgi/image/w=800,q=80,f=auto/https://ngestidharma.web.id/body/hero.jpg'
 */
export function getTransformUrl(
	src: string,
	options: TransformOptions = {},
): string {
	// Check if transforms are enabled and URL is transformable
	if (!isTransformEnabled() || !isTransformableUrl(src)) {
		return normalizeImageUrl(src);
	}

	// Normalize the source URL first. The caller's src may be relative
	// (/api/v1/images/...) while normalizeImageUrl outputs an absolute
	// https://ngestidharma.web.id URL. Without this, getTransformUrl would
	// emit https://ngestidharma.web.id/cdn-cgi/image/.../https://ngestidharma.web.id/...
	// and cdn-cgi would 502 (ERROR 9509) on the doubled host.
	const sourceUrl = normalizeImageUrl(src);
	if (!sourceUrl.startsWith("http")) {
		return normalizeImageUrl(src);
	}

	// Apply default options
	const finalOptions: TransformOptions = {
		quality: 80,
		format: "auto",
		fit: "scale-down",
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
	options: Omit<TransformOptions, "width"> & {
		srcsetWidths?: readonly number[];
	} = {},
): string {
	// If transforms aren't enabled, return empty (browser will use src)
	if (!isTransformEnabled() || !isTransformableUrl(src)) {
		return "";
	}

	const { srcsetWidths, coverRefWidth, height, fit, ...rest } = options;
	const widths = srcsetWidths ?? SRCSET_WIDTHS;

	return widths.map((width) => {
		const scaledHeight =
			fit === "cover" && height && coverRefWidth
				? Math.round((height * width) / coverRefWidth)
				: height;
		return `${getTransformUrl(src, { ...rest, fit, height: scaledHeight, width })} ${width}w`;
	}).join(", ");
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
		srcsetWidths?: readonly number[];
	} = {},
): { src: string; srcSet: string } {
	const {
		defaultWidth = 800,
		sizes: _sizes,
		srcsetWidths,
		...transformOptions
	} = options;

	return {
		src: getTransformUrl(src, { ...transformOptions, width: defaultWidth }),
		srcSet: generateSrcSet(src, { ...transformOptions, srcsetWidths }),
	};
}
