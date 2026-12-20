import { isPublicImagePath } from "@shared/r2-keys";

export type RuntimeCachePolicy =
	| "public-api"
	| "public-image"
	| "network-only"
	| "other";

const PUBLIC_API_PATHS = new Set([
	"/api/v1/articles",
	"/api/v1/books",
	"/api/v1/categories",
	"/api/v1/gallery",
]);
export function getRuntimeCachePolicy({
	url,
	method,
}: {
	url: URL;
	method: string;
}): RuntimeCachePolicy {
	if (url.pathname.startsWith("/admin")) return "network-only";

	if (url.pathname.startsWith("/api/")) {
		if (method !== "GET") return "network-only";
		if (
			url.searchParams.has("include_drafts") ||
			url.searchParams.has("include_private")
		) {
			return "network-only";
		}
		return PUBLIC_API_PATHS.has(url.pathname) ? "public-api" : "network-only";
	}

	if (
		method === "GET" &&
		isPublicImagePath(url.pathname) &&
		(url.hostname === "ngestidharma.web.id" ||
			url.hostname === "img.ngestidharma.web.id")
	) {
		return "public-image";
	}
	if (
		url.hostname === "img.ngestidharma.web.id" ||
		url.hostname.endsWith(".r2.dev")
	) {
		return "network-only";
	}

	return "other";
}
