import { lazy, Suspense, useState, useEffect, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { SEO } from "@/components/SEO";
import { JsonLd } from "@/components/JsonLd";
import { organizationSchema } from "@/lib/structured-data";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { HomeHeroSection } from "@/components/home/HomeHeroSection";
import { UpcomingEventsSection } from "@/components/home/UpcomingEventsSection";
import { HomeArticlesSection } from "@/components/home/HomeArticlesSection";
import { HomeBooksSection } from "@/components/home/HomeBooksSection";
import { HomeGallerySection } from "@/components/home/HomeGallerySection";
import { buildGalleryLightboxSlides } from "@/components/home/home-gallery-utils";
import { HomeLocationSection } from "@/components/home/HomeLocationSection";

import type { ArticleListResponse, GalleryImage, BookListResponse } from "@shared/types";

const HomeLightbox = lazy(() => import("@/components/home/HomeLightbox"));

const HOME_ARTICLES_LIMIT = 4;

export function HomePage() {
	const [lightboxIndex, setLightboxIndex] = useState(-1);

	const { data: articlesResponse, isPending: isArticlesLoading } = useQuery({
		queryKey: queryKeys.articles.list({ limit: HOME_ARTICLES_LIMIT }),
		queryFn: () =>
			api<ArticleListResponse>(`/api/v1/articles?limit=${HOME_ARTICLES_LIMIT}`),
		staleTime: 5 * 60 * 1000,
	});

	const { data: galleryPreview = [], isPending: isGalleryLoading } = useQuery({
		queryKey: queryKeys.gallery.list({ limit: 8, random: true }),
		queryFn: () => api<GalleryImage[]>("/api/v1/gallery?random=1&limit=7"),
		staleTime: 10 * 60 * 1000,
		refetchOnWindowFocus: false,
	});

	const { data: booksResponse, isPending: isBooksLoading } = useQuery({
		queryKey: queryKeys.books.list({ page: 1, limit: 4 }),
		queryFn: () => api<BookListResponse>("/api/v1/books?limit=4"),
		staleTime: 5 * 60 * 1000,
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
		<div className="bg-brand-background font-sans">
			<SEO
				titleAbsolute="Pura Ngesti Dharma - Tempat Suci Spiritual"
				canonical="/"
			/>
			<JsonLd data={organizationSchema()} />

			<HomeHeroSection />
			<UpcomingEventsSection />
			<HomeArticlesSection
				articles={articles}
				isLoading={isArticlesLoading}
				limit={HOME_ARTICLES_LIMIT}
			/>
			<HomeBooksSection books={homeBooks} isLoading={isBooksLoading} />
			<HomeGallerySection
				images={galleryPreview}
				isLoading={isGalleryLoading}
				onImageClick={handleImageClick}
			/>
			<HomeLocationSection />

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