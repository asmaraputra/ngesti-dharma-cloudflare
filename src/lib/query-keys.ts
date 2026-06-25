export const queryKeys = {
	articles: {
		all: ["articles"] as const,
		list: (params: {
			page?: number;
			limit?: number;
			search?: string;
			category?: string;
		}) => ["articles", "list", params] as const,
		detail: (slug: string) => ["articles", slug] as const,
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
		list: (params: {
			page?: number;
			limit?: number;
			includePrivate?: boolean;
		}) => ["books", "list", params] as const,
		detail: (slug: string) => ["books", slug] as const,
		related: (slug: string, limit?: number) =>
			["books", slug, "related", limit ?? 4] as const,
	},
	analytics: {
		overview: ["analytics", "overview"] as const,
	},
	errorLogs: {
		all: ["error-logs"] as const,
		list: (params: {
			page?: number;
			limit?: number;
			severity?: string;
			search?: string;
		}) => ["error-logs", "list", params] as const,
		summary: ["error-logs", "summary"] as const,
	},
} as const;
