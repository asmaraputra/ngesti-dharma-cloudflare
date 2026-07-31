import {
	PUBLIC_IMAGE_PREFIXES,
	STATIC_ASSET_KEYS,
	isPublicImageKey,
} from "@shared/r2-keys";

export type R2UsageStatus = "used" | "orphan";

/** Re-ekspor demi call site Worker yang sudah ada; kebijakan hidup di shared. */
export const R2_PUBLIC_IMAGE_PREFIXES = PUBLIC_IMAGE_PREFIXES;

/** Reject path traversal / empty keys before R2 delete or list prefix. */
export function isSafeR2Key(key: string): boolean {
	if (!key || key.length > 1024) return false;
	if (key.startsWith("/") || key.includes("\\") || key.includes("\0"))
		return false;
	if (key.split("/").some((seg) => seg === ".." || seg === ".")) return false;
	return true;
}

export function isPublicR2ImageKey(key: string): boolean {
	return isSafeR2Key(key) && isPublicImageKey(key);
}

export interface R2UsageIndex {
	/** Exact R2 object keys referenced from D1, source code, or folder-driven sets. */
	keys: Set<string>;
	/** Prefixes treated as used (e.g. current book page-image version dir). */
	prefixes: string[];
}

/** Map a stored URL/path to an R2 object key, or null if external / not R2. */
export function refToR2Key(ref: string): string | null {
	let s = ref.trim();
	if (!s || s.startsWith("data:")) return null;

	if (/^https?:\/\//i.test(s)) {
		try {
			s = new URL(s).pathname;
		} catch {
			return null;
		}
	}

	s = s.replace(/^\/+/, "");

	// Cloudflare image transform: .../cdn-cgi/image/<opts>/<path>
	const cdn = s.match(/^cdn-cgi\/image\/[^/]+\/(.+)$/i);
	if (cdn) s = cdn[1].replace(/^\/+/, "");

	// Worker image proxy: /api/v1/images/ is current, /api/images/ is what older
	// rows still store. Strip either or orphan detection mis-flags live objects.
	if (s.startsWith("api/v1/images/")) s = s.slice("api/v1/images/".length);
	else if (s.startsWith("api/images/")) s = s.slice("api/images/".length);
	if (s.startsWith("api/v1/books/files/"))
		s = s.slice("api/v1/books/files/".length);

	try {
		s = decodeURIComponent(s);
	} catch {
		/* keep raw */
	}

	if (!isSafeR2Key(s)) return null;
	// Known app prefixes only — avoid flagging random paths as keys
	if (!/^(uploads|body|articles|books)\//.test(s)) return null;
	return s;
}

function addRef(index: R2UsageIndex, ref: string | null | undefined) {
	if (!ref) return;
	const key = refToR2Key(ref);
	if (key) index.keys.add(key);
}

function scanHtmlForKeys(index: R2UsageIndex, html: string) {
	for (const m of html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)) {
		addRef(index, m[1]);
	}
	// Bare worker image paths sometimes appear without quotes in odd content
	for (const m of html.matchAll(
		/\/(?:api\/images|uploads|body|articles)\/[^\s"'<>]+/gi,
	)) {
		addRef(index, m[0]);
	}
}

/**
 * Build usage index from D1. Page-image tiles under the active manifest dir
 * count as used without reading the manifest JSON.
 * Hero folder is folder-driven — every object under body/hero-bgn/ is used.
 * Hardcoded source-code assets come from STATIC_ASSET_KEYS: they are referenced
 * from components / index.html / SEO config, never from D1, so without them the
 * orphan flag would mark live assets as safe to delete.
 */
export async function buildR2UsageIndex(
	db: D1Database,
): Promise<R2UsageIndex> {
	const index: R2UsageIndex = { keys: new Set(), prefixes: [] };

	// Folder-driven hero slideshow
	index.prefixes.push("body/hero-bgn/");

	// Referenced from source code, not D1.
	for (const key of STATIC_ASSET_KEYS) index.keys.add(key);

	const books = await db
		.prepare(
			"SELECT coverKey, pdfKey, pageImageManifestKey FROM books",
		)
		.all<{
			coverKey: string;
			pdfKey: string;
			pageImageManifestKey: string | null;
		}>();

	for (const row of books.results ?? []) {
		if (row.coverKey) index.keys.add(row.coverKey);
		if (row.pdfKey) index.keys.add(row.pdfKey);
		if (row.pageImageManifestKey) {
			index.keys.add(row.pageImageManifestKey);
			// books/pages/slug/v123/manifest.json → books/pages/slug/v123/
			const dir = row.pageImageManifestKey.replace(/\/[^/]+$/, "/");
			if (dir.startsWith("books/pages/")) index.prefixes.push(dir);
		}
	}

	const gallery = await db
		.prepare("SELECT src FROM gallery_images")
		.all<{ src: string }>();
	for (const row of gallery.results ?? []) {
		addRef(index, row.src);
	}

	const articles = await db
		.prepare("SELECT imageUrl, content FROM articles")
		.all<{ imageUrl: string; content: string | null }>();
	for (const row of articles.results ?? []) {
		addRef(index, row.imageUrl);
		if (row.content) scanHtmlForKeys(index, row.content);
	}

	return index;
}

export function usageForKey(
	key: string,
	index: R2UsageIndex,
): R2UsageStatus {
	if (index.keys.has(key)) return "used";
	for (const prefix of index.prefixes) {
		if (key.startsWith(prefix)) return "used";
	}
	return "orphan";
}
