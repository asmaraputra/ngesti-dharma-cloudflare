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
const PUBLIC_IMAGE_PREFIXES = ["/uploads/", "/body/", "/articles/"];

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

	const isPublicImagePath = PUBLIC_IMAGE_PREFIXES.some((prefix) =>
		url.pathname.startsWith(prefix),
	);
	if (
		method === "GET" &&
		isPublicImagePath &&
		(url.hostname === "ngesti-dharma.com" ||
			url.hostname === "img.ngesti-dharma.com")
	) {
		return "public-image";
	}
	if (
		url.hostname === "img.ngesti-dharma.com" ||
		url.hostname.endsWith(".r2.dev")
	) {
		return "network-only";
	}

	return "other";
}
