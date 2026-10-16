import {
	lazy,
	Suspense,
	useState,
	useEffect,
	useMemo,
	useCallback,
	useRef,
} from "react";
import { useBelowFoldReady } from "@/hooks/use-below-fold-ready";
import { SEO } from "@/components/SEO";
import { JsonLd } from "@/components/JsonLd";
import { organizationSchema } from "@/lib/structured-data";
import { useArticleList } from "@/lib/queries/articles";
import { useBookList } from "@/lib/queries/books";
import { useGalleryRandom } from "@/lib/queries/gallery";
import { HomeHeroSection } from "@/components/home/HomeHeroSection";
import { UpcomingEventsSection } from "@/components/home/UpcomingEventsSection";
import { HomeQuickAccessSection } from "@/components/home/HomeQuickAccessSection";
import { buildGalleryLightboxSlides } from "@/components/home/home-gallery-utils";

const HomeArticlesSection = lazy(() =>
	import("@/components/home/HomeArticlesSection").then((m) => ({
		default: m.HomeArticlesSection,
	})),
);
const HomeBooksSection = lazy(() =>
	import("@/components/home/HomeBooksSection").then((m) => ({
		default: m.HomeBooksSection,
	})),
);
const HomeGallerySection = lazy(() =>
	import("@/components/home/HomeGallerySection").then((m) => ({
		default: m.HomeGallerySection,
	})),
);
const HomeLocationSection = lazy(() =>
	import("@/components/home/HomeLocationSection").then((m) => ({
		default: m.HomeLocationSection,
	})),
);
const HomeLightbox = lazy(() => import("@/components/home/HomeLightbox"));

const HOME_ARTICLES_LIMIT = 4;
// The masonry renders 7 tiles (buildHomeMasonryTiles), so 7 is what we request.
// The old code keyed the cache on 8 while asking the server for 7.
const HOME_GALLERY_LIMIT = 7;

function BelowFoldFallback({ minHeight = "24rem" }: { minHeight?: string }) {
	return (
		<div
			className="w-full"
			style={{ minHeight }}
			aria-hidden="true"
		/>
	);
}

export function HomePage() {
	const [lightboxIndex, setLightboxIndex] = useState(-1);
	const belowFoldSentinelRef = useRef<HTMLDivElement>(null);
	const belowFoldReady = useBelowFoldReady(belowFoldSentinelRef);

	const {
		data: articlesResponse,
		isPending: isArticlesLoading,
		isError: isArticlesError,
		refetch: refetchArticles,
	} = useArticleList(
		{ limit: HOME_ARTICLES_LIMIT },
		{ enabled: belowFoldReady },
	);

	const {
		data: galleryPreview = [],
		isPending: isGalleryLoading,
		isError: isGalleryError,
		refetch: refetchGallery,
	} = useGalleryRandom(HOME_GALLERY_LIMIT, { enabled: belowFoldReady });

	const {
		data: booksResponse,
		isPending: isBooksLoading,
		isError: isBooksError,
		refetch: refetchBooks,
	} = useBookList({ page: 1, limit: 4 }, { enabled: belowFoldReady });

	const articles = articlesResponse?.items ?? [];
	const homeBooks = booksResponse?.items ?? [];

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	const lightboxSlides = useMemo(
		() => buildGalleryLightboxSlides(galleryPreview),
		[galleryPreview],
	);

	const handleImageClick = useCallback((index: number) => {
		setLightboxIndex(index);
	}, []);

	return (
		<div className="font-sans">
			<SEO
				titleAbsolute="Pura Ngesti Dharma - Tempat Suci Spiritual"
				canonical="/"
			/>
			<JsonLd data={organizationSchema()} />

			<HomeHeroSection />
			<UpcomingEventsSection />
			<div
				ref={belowFoldSentinelRef}
				className="h-px w-full"
				aria-hidden="true"
			/>
			<HomeQuickAccessSection />
			<Suspense fallback={<BelowFoldFallback minHeight="28rem" />}>
				<HomeArticlesSection
					articles={articles}
					isLoading={isArticlesLoading}
					isError={isArticlesError}
					onRetry={() => void refetchArticles()}
					limit={HOME_ARTICLES_LIMIT}
				/>
			</Suspense>
			<Suspense fallback={<BelowFoldFallback minHeight="32rem" />}>
				<HomeBooksSection
					books={homeBooks}
					isLoading={isBooksLoading}
					isError={isBooksError}
					onRetry={() => void refetchBooks()}
				/>
			</Suspense>
			<Suspense fallback={<BelowFoldFallback minHeight="28rem" />}>
				<HomeGallerySection
					images={galleryPreview}
					isLoading={isGalleryLoading}
					isError={isGalleryError}
					onRetry={() => void refetchGallery()}
					onImageClick={handleImageClick}
				/>
			</Suspense>
			<Suspense fallback={<BelowFoldFallback minHeight="24rem" />}>
				<HomeLocationSection />
			</Suspense>

			<Suspense fallback={null}>
				<HomeLightbox
					open={lightboxIndex >= 0}
					index={lightboxIndex}
					slides={lightboxSlides}
					onClose={() => setLightboxIndex(-1)}
				/>
			</Suspense>
		</div>
	);
}
