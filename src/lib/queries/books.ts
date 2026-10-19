import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type {
	BookListResponse,
	DigitalBook,
	DigitalBookAdmin,
	PaginationInfo,
} from "@shared/types";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

/**
 * Book server state. `retry: false` is deliberate and applies to every book
 * request: a missing or private book answers 404/403, and retrying that just
 * delays the empty state the page already renders.
 */
const LIST_STALE_TIME = 5 * 60 * 1000;
const DETAIL_STALE_TIME = 5 * 60 * 1000;

export interface AdminBookListResponse {
	items: DigitalBookAdmin[];
	pagination: PaginationInfo;
}

export interface BookListParams {
	page?: number;
	limit?: number;
	/** Admin only. Includes books with status `private`. */
	includePrivate?: boolean;
}

function listPath({ page, limit, includePrivate }: BookListParams): string {
	const params = new URLSearchParams();
	if (page !== undefined) params.set("page", String(page));
	if (limit !== undefined) params.set("limit", String(limit));
	if (includePrivate) params.set("include_private", "true");
	const query = params.toString();
	return query ? `/api/v1/books?${query}` : "/api/v1/books";
}

/** Exported for the test that pins keys and URLs to the same params. */
export function bookListRequest(params: BookListParams) {
	return { queryKey: queryKeys.books.list(params), path: listPath(params) };
}

export function useBookList(
	params: BookListParams = {},
	{ enabled = true }: { enabled?: boolean } = {},
) {
	const { queryKey, path } = bookListRequest(params);
	return useQuery({
		queryKey,
		queryFn: () => api<BookListResponse>(path),
		staleTime: LIST_STALE_TIME,
		retry: false,
		refetchOnWindowFocus: false,
		enabled,
	});
}

/** The public filters need metadata from every page, without fetching PDFs. */
export function usePublicBookCollection() {
	return useQuery({
		queryKey: queryKeys.books.collection,
		queryFn: async ({ signal }) => {
			const items: DigitalBook[] = [];
			let page = 1;
			let pages: number;
			do {
				const result = await api<BookListResponse>(listPath({ page, limit: 50 }), { signal });
				items.push(...result.items);
				pages = result.pagination.pages;
				page += 1;
			} while (page <= pages);
			return items;
		},
		staleTime: LIST_STALE_TIME,
		retry: false,
		refetchOnWindowFocus: false,
	});
}

export function useAdminBookList(limit = 50) {
	return useInfiniteQuery({
		queryKey: queryKeys.books.adminCollection(limit),
		initialPageParam: 1,
		queryFn: ({ pageParam, signal }) => api<AdminBookListResponse>(listPath({ includePrivate: true, limit, page: pageParam }), { signal }),
		getNextPageParam: (lastPage, _pages, lastPageParam) =>
			lastPageParam < (lastPage.pagination?.pages ?? 1) ? lastPageParam + 1 : undefined,
		staleTime: LIST_STALE_TIME,
		retry: false,
		refetchOnWindowFocus: false,
	});
}

export function useBookDetail(slug: string | undefined) {
	return useQuery({
		queryKey: queryKeys.books.detail(slug ?? ""),
		queryFn: () => api<DigitalBook>(`/api/v1/books/${slug}`),
		staleTime: DETAIL_STALE_TIME,
		retry: false,
		refetchOnWindowFocus: false,
		enabled: Boolean(slug),
	});
}
