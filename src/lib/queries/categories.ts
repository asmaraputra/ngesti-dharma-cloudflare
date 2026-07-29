import { useQuery } from "@tanstack/react-query";
import type { Category } from "@shared/types";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

/** Categories are the most static data in the app, so they sit on a long stale window. */
const STALE_TIME = 10 * 60 * 1000;

export function useCategoryList() {
	return useQuery({
		queryKey: queryKeys.categories.all,
		queryFn: () => api<Category[]>("/api/v1/categories"),
		staleTime: STALE_TIME,
	});
}
