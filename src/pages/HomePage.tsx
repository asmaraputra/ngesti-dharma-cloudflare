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
import { useQuery } from "@tanstack/react-query";
import { SEO } from "@/components/SEO";
import { JsonLd } from "@/components/JsonLd";
import { organizationSchema } from "@/lib/structured-data";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { HomeHeroSection } from "@/components/home/HomeHeroSection";
import { UpcomingEventsSection } from "@/components/home/UpcomingEventsSection";
import { buildGalleryLightboxSlides } from "@/components/home/home-gallery-utils";

import type { ArticleListResponse, GalleryImage, BookListResponse } from "@shared/types";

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
	} = useQuery({
		queryKey: queryKeys.articles.list({ limit: HOME_ARTICLES_LIMIT }),
		queryFn: () =>
			api<ArticleListResponse>(`/api/v1/articles?limit=${HOME_ARTICLES_LIMIT}`),
		staleTime: 5 * 60 * 1000,
		enabled: belowFoldReady,
	});

	const {
		data: galleryPreview = [],
		isPending: isGalleryLoading,
		isError: isGalleryError,
		refetch: refetchGallery,
	} = useQuery({
		queryKey: queryKeys.gallery.list({ limit: 8, random: true }),
		queryFn: () => api<GalleryImage[]>("/api/v1/gallery?random=1&limit=7"),
		staleTime: 10 * 60 * 1000,
		refetchOnWindowFocus: false,
		enabled: belowFoldReady,
	});

	const {
		data: booksResponse,
		isPending: isBooksLoading,
		isError: isBooksError,
		refetch: refetchBooks,
	} = useQuery({
		queryKey: queryKeys.books.list({ page: 1, limit: 4 }),
		queryFn: () => api<BookListResponse>("/api/v1/books?limit=4"),
		staleTime: 5 * 60 * 1000,
		enabled: belowFoldReady,
	});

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