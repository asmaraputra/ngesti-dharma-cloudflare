import { useState, useEffect, useRef, ImgHTMLAttributes, useMemo } from "react";
import {
	getTransformUrl,
	generateSrcSet,
	normalizeImageUrl,
	isTransformableUrl,
	isTransformEnabled,
	type TransformOptions,
} from "@/lib/image-transform";

export interface OptimizedImageProps
	extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "sizes"> {
	src: string;
	alt: string;
	width?: number;
	height?: number;
	priority?: boolean;
	objectFit?: "cover" | "contain" | "fill" | "none" | "scale-down";
	showPlaceholder?: boolean;
	onLoad?: () => void;
	onError?: () => void;
	/** Responsive sizes attribute for browser native responsive loading */
	sizes?: string;
	/** Image quality (1-100), default 80 */
	quality?: number;
	/** Output format, default 'auto' */
	format?: TransformOptions["format"];
	/** Enable Cloudflare Image Transformations, default true */
	enableTransform?: boolean;
	/** Cap srcset candidate widths (default: full SRCSET_WIDTHS) */
	srcsetWidths?: readonly number[];
}

export function OptimizedImage({
	src,
	alt,
	width,
	height,
	priority = false,
	objectFit = "cover",
	showPlaceholder = true,
	className = "",
	onLoad,
	onError,
	sizes,
	quality = 80,
	format = "auto",
	enableTransform = true,
	srcsetWidths,
	...props
}: OptimizedImageProps) {
	const [isLoaded, setIsLoaded] = useState(false);
	const [hasError, setHasError] = useState(false);
	const [useFallback, setUseFallback] = useState(false);
	const [retryCount, setRetryCount] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const retryTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
	const loadTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
	const imgRef = useRef<HTMLImageElement | null>(null);

	const MAX_RETRIES = 2; // Reduced from 3 for faster fallback
	// Priority images need fast feedback (3s). Lazy images get a longer
	// budget (8s) so 3G mobile users don't see fallback images appearing
	// before the real image has had a chance to download.
	const LOAD_TIMEOUT = priority ? 3000 : 8000;

	// Reset state when src changes
	useEffect(() => {
		if (src === undefined) return;

		setIsLoaded(false);
		setHasError(false);
		setUseFallback(false);
		setRetryCount(0);
		setReloadKey(0);

		// Check if image is already cached and complete
		if (imgRef.current?.complete && imgRef.current?.naturalWidth > 0) {
			setIsLoaded(true);
		}
	}, [src]);

	// Fallback timeout: force show image if loading stuck (fixes mobile/slow network issues)
	useEffect(() => {
		if (!isLoaded && !hasError) {
			loadTimeoutRef.current = setTimeout(() => {
				if (import.meta.env.DEV) {
					console.warn("[Image Timeout] Force showing image after timeout:", src);
				}
				setIsLoaded(true);
			}, LOAD_TIMEOUT);
		}

		return () => {
			if (loadTimeoutRef.current) {
				clearTimeout(loadTimeoutRef.current);
			}
		};
	}, [isLoaded, hasError, src, LOAD_TIMEOUT]);

	// Cleanup timeout on unmount
	useEffect(() => {
		return () => {
			if (retryTimeoutRef.current) {
				clearTimeout(retryTimeoutRef.current);
			}
			if (loadTimeoutRef.current) {
				clearTimeout(loadTimeoutRef.current);
			}
		};
	}, []);

	// Memoize transform options
	const transformOptions: TransformOptions = useMemo(
		() => ({
			quality,
			format,
			fit:
				objectFit === "cover"
					? "cover"
					: objectFit === "contain"
						? "contain"
						: "scale-down",
		}),
		[quality, format, objectFit],
	);

	// Determine if we should use image transformations
	const shouldTransform =
		enableTransform &&
		isTransformEnabled() &&
		isTransformableUrl(src) &&
		!useFallback;

	// Generate image URLs (memoized to prevent recalculation)
	const { imageSrc, imageSrcSet } = useMemo(() => {
		if (shouldTransform) {
			const defaultWidth = width || 800;
			const coverHeight =
				objectFit === "cover" && height
					? Math.round((height * defaultWidth) / (width || defaultWidth))
					: undefined;
			const srcsetOptions = {
				...transformOptions,
				srcsetWidths,
				...(objectFit === "cover" && height
					? { height, coverRefWidth: width || defaultWidth }
					: {}),
			};
			return {
				imageSrc: getTransformUrl(src, {
					...transformOptions,
					width: defaultWidth,
					...(coverHeight ? { height: coverHeight } : {}),
				}),
				imageSrcSet: generateSrcSet(src, srcsetOptions),
			};
		}
		// Fallback to original URL (normalized)
		return {
			imageSrc: normalizeImageUrl(src),
			imageSrcSet: "",
		};
	}, [src, shouldTransform, transformOptions, width, height, objectFit, srcsetWidths]);

	// Default sizes for responsive images
	const responsiveSizes =
		sizes || "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";

	const handleLoad = () => {
		setIsLoaded(true);
		// Clear fallback timeout if image loaded successfully
		if (loadTimeoutRef.current) {
			clearTimeout(loadTimeoutRef.current);
			loadTimeoutRef.current = undefined;
		}
		onLoad?.();
	};

	const handleError = () => {
		if (import.meta.env.DEV) {
			console.error("[Image Error]", { src, retryCount, useFallback });
		}

		// If transformation failed and not using fallback yet, try original URL immediately
		if (shouldTransform && !useFallback) {
			if (import.meta.env.DEV) {
				console.warn(
					"[Image Fallback] Transformation failed, switching to original URL",
				);
			}
			setUseFallback(true);
			setRetryCount(0);
			return;
		}

		// If we haven't exhausted retries with fallback, try once more
		if (retryCount < MAX_RETRIES) {
			const delay = 500 + retryCount * 300; // Progressive delay: 500ms, 800ms, 1100ms
			if (import.meta.env.DEV) {
				console.log(
					`[Image Retry] Retrying in ${delay}ms (Attempt ${retryCount + 1}/${MAX_RETRIES})`,
				);
			}

			if (retryTimeoutRef.current) {
				clearTimeout(retryTimeoutRef.current);
			}

			retryTimeoutRef.current = setTimeout(() => {
				setRetryCount((prev) => prev + 1);
				setReloadKey((prev) => prev + 1);
			}, delay);
			return;
		}

		// All attempts failed, show error state
		if (import.meta.env.DEV) {
			console.error("[Image Error] All attempts exhausted");
		}
		setHasError(true);
		onError?.();
	};

	// Object fit classes
	const objectFitClass = {
		cover: "object-cover",
		contain: "object-contain",
		fill: "object-fill",
		none: "object-none",
		"scale-down": "object-scale-down",
	}[objectFit];

	// Error state
	if (hasError) {
		return (
			<div
				className={`flex items-center justify-center bg-brand-surface-muted text-brand-text-muted ${className}`}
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
					<title>Gambar tidak tersedia</title>
					<rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
					<circle cx="8.5" cy="8.5" r="1.5" />
					<polyline points="21 15 16 10 5 21" />
				</svg>
			</div>
		);
	}

	return (
		<div className={`relative overflow-hidden ${className}`}>
			{/* Blur placeholder - shows while loading with smooth transition */}
			{showPlaceholder && !isLoaded && !priority && (
				<div
					aria-hidden="true"
					className="absolute inset-0 w-full h-full animate-pulse bg-gradient-to-br from-brand-surface-muted via-brand-surface to-brand-surface-muted"
				/>
			)}

			<img
				ref={imgRef}
				key={`${src}-${useFallback ? "fallback" : "optimized"}-${reloadKey}`}
				src={imageSrc}
				srcSet={imageSrcSet || undefined}
				sizes={imageSrcSet ? responsiveSizes : undefined}
				alt={alt}
				width={width}
				height={height}
				loading={priority ? "eager" : "lazy"}
				// React 18 doesn't recognize the camelCase `fetchPriority` prop and
				// logs a "React does not recognize the prop" warning when it is
				// forwarded to the DOM. Use the lowercase HTML attribute via spread
				// so React passes it through unchanged. (React 19 supports the
				// camelCase form natively — swap back when we upgrade.)
				{...(priority ? { fetchpriority: "high" } : {})}
				decoding={priority ? "auto" : "async"}
				onLoad={handleLoad}
				onError={handleError}
				// `image-edge` = 1px pure-black hairline (src/index.css) so light
				// photos still read as a surface on the warm beige background.
				className={`image-edge w-full h-full ${
					isLoaded ? "opacity-100" : "opacity-0"
				} transition-opacity duration-500 ease-smooth ${objectFitClass}`}
				{...props}
			/>
		</div>
	);
}
