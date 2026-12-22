export const queryKeys = {
	articles: {
		all: ["articles"] as const,
		list: (params: {
			page?: number;
			limit?: number;
			search?: string;
			category?: string;
			includeDrafts?: boolean;
		}) => ["articles", "list", params] as const,
		detail: (slug: string) => ["articles", slug] as const,
		adjacent: (slug: string) => ["articles", slug, "adjacent"] as const,
		related: (slug: string, limit?: number) =>
			["articles", slug, "related", limit ?? 4] as const,
	},
	gallery: {
		all: ["gallery"] as const,
		list: (params: { page?: number; limit?: number; random?: boolean }) =>
			["gallery", "list", params] as const,
	},
	categories: {
		all: ["categories"] as const,
	},
	books: {
		all: ["books"] as const,
		collection: ["books", "collection"] as const,
		adminCollection: (limit: number) => ["books", "admin-collection", { limit }] as const,
		list: (params: {
			page?: number;
			limit?: number;
			includePrivate?: boolean;
		}) => ["books", "list", params] as const,
		detail: (slug: string) => ["books", slug] as const,
	},
	analytics: {
		overview: ["analytics", "overview"] as const,
	},
	hero: {
		backgrounds: ["hero", "backgrounds"] as const,
	},
	errorLogs: {
		all: ["error-logs"] as const,
		list: (params: {
			page?: number;
			limit?: number;
			severity?: string;
			triageCategory?: string;
			search?: string;
		}) => ["error-logs", "list", params] as const,
		summary: ["error-logs", "summary"] as const,
	},
	storage: {
		all: ["storage"] as const,
		list: (params: { prefix?: string; cursor?: string | null }) =>
			["storage", "list", params] as const,
	},
} as const;
