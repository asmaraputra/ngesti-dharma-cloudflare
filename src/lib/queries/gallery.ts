import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { GalleryImage, PaginationInfo } from "@shared/types";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export interface GalleryListResponse {
	items: GalleryImage[];
	pagination: PaginationInfo;
}

const LIST_STALE_TIME = 5 * 60 * 1000;

export interface GalleryListParams {
	page?: number;
	limit?: number;
}

function listPath({ page, limit }: GalleryListParams): string {
	const params = new URLSearchParams();
	if (limit !== undefined) params.set("limit", String(limit));
	if (page !== undefined) params.set("page", String(page));
	const query = params.toString();
	return query ? `/api/v1/gallery?${query}` : "/api/v1/gallery";
}

function randomPath(limit: number): string {
	return `/api/v1/gallery?random=1&limit=${limit}`;
}

/**
 * Exported for the test that pins keys and URLs to the same params. The bug this
 * closes: the home page keyed a random query on `limit: 8` while requesting
 * `limit=7`, because the key and the URL were typed independently.
 */
export function galleryListRequest(params: GalleryListParams) {
	return { queryKey: queryKeys.gallery.list(params), path: listPath(params) };
}

export function galleryRandomRequest(limit: number) {
	return {
		queryKey: queryKeys.gallery.list({ limit, random: true }),
		path: randomPath(limit),
	};
}

interface GalleryListOptions {
	enabled?: boolean;
	keepPrevious?: boolean;
}

export function useGalleryList(
	params: GalleryListParams,
	{ enabled = true, keepPrevious = false }: GalleryListOptions = {},
) {
	const { queryKey, path } = galleryListRequest(params);
	return useQuery({
		queryKey,
		queryFn: () => api<GalleryListResponse>(path),
		staleTime: LIST_STALE_TIME,
		enabled,
		...(keepPrevious ? { placeholderData: keepPreviousData } : {}),
	});
}

/** Random sample. The server picks the rows, so window refetches would reshuffle. */
export function useGalleryRandom(
	limit: number,
	{ enabled = true }: { enabled?: boolean } = {},
) {
	const { queryKey, path } = galleryRandomRequest(limit);
	return useQuery({
		queryKey,
		queryFn: () => api<GalleryImage[]>(path),
		staleTime: LIST_STALE_TIME,
		refetchOnWindowFocus: false,
		enabled,
	});
}
