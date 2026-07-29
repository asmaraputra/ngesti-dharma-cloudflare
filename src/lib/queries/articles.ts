import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type {
	AdjacentArticlesResponse,
	Article,
	ArticleListResponse,
	ArticleSummary,
} from "@shared/types";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

/**
 * Article server state. The key, the URL, and the cache policy are decided here
 * so they cannot drift: the same list used to be fetched under three different
 * staleTimes and two different key shapes depending on which page asked.
 */
const LIST_STALE_TIME = 2 * 60 * 1000;
const DETAIL_STALE_TIME = 5 * 60 * 1000;

export interface ArticleListParams {
	page?: number;
	limit?: number;
	search?: string;
	category?: string;
	/** Admin only. Public callers must leave this off. */
	includeDrafts?: boolean;
}

function listPath({
	page,
	limit,
	search,
	category,
	includeDrafts,
}: ArticleListParams): string {
	const params = new URLSearchParams();
	if (page !== undefined) params.set("page", String(page));
	if (limit !== undefined) params.set("limit", String(limit));
	if (search) params.set("search", search);
	if (category) params.set("category", category);
	if (includeDrafts) params.set("include_drafts", "true");
	const query = params.toString();
	return query ? `/api/v1/articles?${query}` : "/api/v1/articles";
}

/** Exported for the test that pins keys and URLs to the same params. */
export function articleListRequest(params: ArticleListParams) {
	return { queryKey: queryKeys.articles.list(params), path: listPath(params) };
}

interface ArticleListOptions {
	/** Defer until the section scrolls into view (home page below-fold sections). */
	enabled?: boolean;
	/** Keep the previous page visible while the next one loads (paginated lists). */
	keepPrevious?: boolean;
}

export function useArticleList(
	params: ArticleListParams = {},
	{ enabled = true, keepPrevious = false }: ArticleListOptions = {},
) {
	const { queryKey, path } = articleListRequest(params);
	return useQuery({
		queryKey,
		queryFn: () => api<ArticleListResponse>(path),
		staleTime: LIST_STALE_TIME,
		enabled,
		...(keepPrevious ? { placeholderData: keepPreviousData } : {}),
	});
}

/** Admin list, drafts included. Selects straight to items, which is all it renders. */
export function useAdminArticleList() {
	return useQuery({
		queryKey: queryKeys.articles.list({ includeDrafts: true }),
		queryFn: () => api<ArticleListResponse>(listPath({ includeDrafts: true })),
		staleTime: LIST_STALE_TIME,
		select: (response): ArticleSummary[] => response.items ?? [],
	});
}

export function useArticleDetail(slug: string | undefined) {
	return useQuery({
		queryKey: queryKeys.articles.detail(slug ?? ""),
		queryFn: () => api<Article>(`/api/v1/articles/${slug}`),
		staleTime: DETAIL_STALE_TIME,
		enabled: Boolean(slug),
	});
}

export function useAdjacentArticles(slug: string | undefined) {
	return useQuery({
		queryKey: queryKeys.articles.adjacent(slug ?? ""),
		queryFn: () =>
			api<AdjacentArticlesResponse>(`/api/v1/articles/${slug}/adjacent`),
		staleTime: DETAIL_STALE_TIME,
		enabled: Boolean(slug),
	});
}

export function useRelatedArticles(slug: string, limit = 4) {
	return useQuery({
		queryKey: queryKeys.articles.related(slug, limit),
		queryFn: () =>
			api<{ items: Article[] }>(
				`/api/v1/articles/${slug}/related?limit=${limit}`,
			),
		staleTime: DETAIL_STALE_TIME,
		enabled: Boolean(slug),
	});
}
