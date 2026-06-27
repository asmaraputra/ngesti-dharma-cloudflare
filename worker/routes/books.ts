import { Hono, type Context } from "hono";
import type { D1BindValue } from "@cloudflare/workers-types";
import type { Env } from "../core-utils";
import {
	bad,
	internalError,
	isValidSlug,
	notFound,
	ok,
	sanitizeString,
	verifyImageMagicBytes,
} from "../core-utils";
import { isAuthenticated, requireAuthCompat } from "../middleware/auth";
import {
	isBookVisibleToPublic,
	isValidBookStatus,
	toAdminBook,
	toPublicBook,
	type BookRecord,
} from "../book-utils";
import type { BookPageImageManifest, BookStatus } from "@shared/types";
import {
	BOOK_PDF_ENVELOPE,
	BOOK_PDF_ENVELOPE_LENGTH,
	BOOK_PDF_READER_HEADER,
	BOOK_PDF_READER_HEADER_VALUE,
} from "@shared/book-pdf";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const MAX_RELATED_LIMIT = 12;
const MAX_COVER_SIZE = 5 * 1024 * 1024;
const MAX_PDF_SIZE = 50 * 1024 * 1024;
const MAX_PAGE_IMAGE_SIZE = 4 * 1024 * 1024;
const MAX_HQ_PAGE_IMAGE_SIZE = 8 * 1024 * 1024;
const MAX_PAGE_MANIFEST_SIZE = 2 * 1024 * 1024;
const CACHE_TTL_BOOK_LIST = 120;
const CACHE_TTL_BOOK_DETAIL = 300;
const CACHE_TTL_PAGE_IMAGE = 31536000;

interface BookPayload {
	slug?: string;
	title?: string;
	coverKey?: string;
	pdfKey?: string;
	status?: BookStatus;
	pageCount?: number | null;
	pageImageManifestKey?: string | null;
	pageImageReady?: boolean | number | null;
	pageImageVersion?: number | null;
	author?: string | null;
	description?: string | null;
	category?: string | null;
	year?: number | null;
}

interface RawPageManifestEntry {
	index: number;
	key: string;
	thumbKey: string;
	width: number;
	height: number;
	size: number;
	contentType: string;
	/** Optional high-resolution tile (~2400px) used by the WebGL reader at zoom > 1.4. */
	hqKey?: string;
	hqWidth?: number;
	hqHeight?: number;
}

interface RawPageManifest {
	version: number;
	pages: RawPageManifestEntry[];
}

function normalizeOptionalText(value: unknown): string | null | undefined {
	if (value === undefined) return undefined;
	if (value === null) return null;
	if (typeof value !== "string") return undefined;
	const trimmed = sanitizeString(value).trim();
	return trimmed.length > 0 ? trimmed : null;
}

function normalizeOptionalYear(value: unknown): number | null | undefined {
	if (value === undefined) return undefined;
	if (value === null || value === "") return null;
	const parsed =
		typeof value === "number" ? value : Number.parseInt(String(value), 10);
	if (!Number.isFinite(parsed)) return null;
	// Allow a sane historical range
	if (parsed < 0 || parsed > 9999) return null;
	return Math.floor(parsed);
}

function normalizeBookPayload(payload: BookPayload): BookPayload {
	return {
		slug: payload.slug?.trim(),
		title: payload.title ? sanitizeString(payload.title) : undefined,
		coverKey: payload.coverKey?.trim(),
		pdfKey: payload.pdfKey?.trim(),
		status: payload.status,
		pageCount:
			typeof payload.pageCount === "number" &&
			Number.isFinite(payload.pageCount)
				? Math.max(Math.floor(payload.pageCount), 0)
				: null,
		pageImageManifestKey:
			payload.pageImageManifestKey === undefined
				? undefined
				: payload.pageImageManifestKey?.trim() || null,
		pageImageReady:
			payload.pageImageReady === undefined
				? undefined
				: payload.pageImageReady === true || payload.pageImageReady === 1,
		pageImageVersion:
			payload.pageImageVersion === undefined
				? undefined
				: typeof payload.pageImageVersion === "number" &&
						Number.isFinite(payload.pageImageVersion)
					? Math.max(Math.floor(payload.pageImageVersion), 0)
					: null,
		author: normalizeOptionalText(payload.author),
		description: normalizeOptionalText(payload.description),
		category: normalizeOptionalText(payload.category),
		year: normalizeOptionalYear(payload.year),
	};
}

function validateBookKeys(coverKey?: string, pdfKey?: string): string | null {
	if (!coverKey || !coverKey.startsWith("books/covers/")) {
		return "Cover buku wajib diupload melalui form buku digital";
	}
	if (!pdfKey || !pdfKey.startsWith("books/pdf/")) {
		return "PDF buku wajib diupload melalui form buku digital";
	}
	return null;
}

function validatePageManifestKey(key?: string | null): string | null {
	if (!key) return null;
	if (!key.startsWith("books/pages/") || !key.endsWith("/manifest.json")) {
		return "Manifest halaman buku tidak valid";
	}
	return null;
}

function getExtension(filename: string, fallback: string): string {
	return (
		filename
			.split(".")
			.pop()
			?.toLowerCase()
			.replace(/[^a-z0-9]/g, "") || fallback
	);
}

type BookContext = Context<{ Bindings: Env }>;
type R2RangeResult = { offset?: number; length?: number };

function buildAssetUrl(c: BookContext, key: string): string {
	void c;
	return `/api/v1/books/files/${key}`;
}

type PageImageVariant = "page" | "thumb" | "hq";

function buildPageImageUrl(
	book: BookRecord,
	pageNumber: number,
	variant: PageImageVariant = "page",
): string {
	const base = `/api/v1/books/${book.slug}/pages/${pageNumber}`;
	if (variant === "thumb") return `${base}?thumb=true`;
	if (variant === "hq") return `${base}?variant=hq`;
	return base;
}

function getReturnedRange(
	object: { range?: R2RangeResult },
	totalSize: number,
) {
	if (!object.range) return null;
	const { offset, length } = object.range;
	if (typeof offset !== "number" || typeof length !== "number") return null;
	if (offset === 0 && length >= totalSize) return null;

	return {
		start: offset,
		end: offset + length - 1,
		length,
	};
}

function buildBookPdfHeaders(
	book: BookRecord,
	contentLength: number,
): Headers {
	const headers = new Headers();
	headers.set("Content-Type", "application/octet-stream");
	headers.set("Content-Disposition", "inline");
	headers.set(
		"Cache-Control",
		book.status === "published" ? "public, max-age=3600" : "private, no-store",
	);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("Accept-Ranges", "bytes");
	const updatedAt = book.updated_at ?? book.created_at;
	if (updatedAt) {
		const date = new Date(updatedAt);
		if (!Number.isNaN(date.getTime())) {
			headers.set("Last-Modified", date.toUTCString());
		}
	}
	headers.set("Content-Length", String(contentLength));
	return headers;
}

function wrapPdfWithEnvelope(pdfBytes: ArrayBuffer): Uint8Array {
	const wrapped = new Uint8Array(BOOK_PDF_ENVELOPE_LENGTH + pdfBytes.byteLength);
	wrapped.set(BOOK_PDF_ENVELOPE, 0);
	wrapped.set(new Uint8Array(pdfBytes), BOOK_PDF_ENVELOPE_LENGTH);
	return wrapped;
}

async function readR2ObjectBytes(object: {
	body: ReadableStream<Uint8Array> | null;
	arrayBuffer?: () => Promise<ArrayBuffer>;
}): Promise<ArrayBuffer> {
	if (typeof object.arrayBuffer === "function") {
		return object.arrayBuffer();
	}
	if (!object.body) {
		throw new Error("Empty R2 object body");
	}

	const reader = object.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		if (value) {
			chunks.push(value);
			total += value.byteLength;
		}
	}

	const combined = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		combined.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return combined.buffer;
}

async function resolveBookPdfAccess(c: BookContext, slug: string) {
	if (!isValidSlug(slug)) {
		return { error: bad(c, "Invalid slug format") as Response };
	}

	const book = await getBookForAsset(c, slug);
	if (!book) {
		return { error: notFound(c, "Book not found") as Response };
	}

	const authenticated = await isAuthenticated(c);
	if (!authenticated && !isBookVisibleToPublic(book)) {
		return { error: notFound(c, "Book not found") as Response };
	}

	return { book };
}

async function uploadBookAsset(
	c: BookContext,
	options: {
		fieldName: string;
		folder: string;
		allowedTypes: string[];
		maxSize: number;
		fallbackExtension: string;
	},
) {
	if (!c.env.R2_IMAGES) {
		return c.json({ success: false, error: "Storage not configured" }, 503);
	}

	const formData = await c.req.formData();
	const file = formData.get(options.fieldName) as File | null;

	if (!file) {
		return bad(c, "File wajib diisi");
	}
	if (!options.allowedTypes.includes(file.type)) {
		return bad(c, `Tipe file tidak valid: ${file.type || "unknown"}`);
	}
	if (file.size > options.maxSize) {
		return bad(c, "Ukuran file terlalu besar");
	}

	// Verify magic bytes match the claimed Content-Type. Defends against
	// uploads that lie about their MIME type (e.g. an executable relabelled
	// as image/webp). The buffer is consumed once here and re-used in R2.put.
	const verified = await verifyImageMagicBytes(file, options.allowedTypes);
	if ("error" in verified) {
		return bad(c, verified.error);
	}

	const ext = getExtension(file.name, options.fallbackExtension);
	const filename = `${options.folder}/${Date.now()}-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}.${ext}`;

	await c.env.R2_IMAGES.put(filename, verified.buffer, {
		httpMetadata: {
			contentType: file.type,
			cacheControl: "private, max-age=0, no-store",
		},
		customMetadata: {
			originalName: file.name,
			uploadedAt: new Date().toISOString(),
		},
	});

	return ok(c, {
		key: filename,
		url: buildAssetUrl(c, filename),
		size: file.size,
		type: file.type,
	});
}

async function uploadBookPageImage(c: BookContext) {
	if (!c.env.R2_IMAGES) {
		return c.json({ success: false, error: "Storage not configured" }, 503);
	}

	const formData = await c.req.formData();
	const file = formData.get("file") as File | null;
	const slug = String(formData.get("slug") ?? "").trim();
	const kind = String(formData.get("kind") ?? "").trim();
	const page = Number.parseInt(String(formData.get("page") ?? ""), 10);
	const version = Number.parseInt(String(formData.get("version") ?? "1"), 10);

	if (!file) return bad(c, "File halaman wajib diisi");
	if (!isValidSlug(slug)) return bad(c, "Invalid slug format");
	if (kind !== "page" && kind !== "thumb" && kind !== "hq")
		return bad(c, "Jenis gambar halaman tidak valid");
	if (!Number.isFinite(page) || page < 1)
		return bad(c, "Nomor halaman tidak valid");
	if (!Number.isFinite(version) || version < 1)
		return bad(c, "Versi halaman tidak valid");
	if (!["image/webp", "image/jpeg", "image/png"].includes(file.type)) {
		return bad(c, `Tipe file tidak valid: ${file.type || "unknown"}`);
	}
	const maxSize = kind === "hq" ? MAX_HQ_PAGE_IMAGE_SIZE : MAX_PAGE_IMAGE_SIZE;
	if (file.size > maxSize) {
		return bad(c, "Ukuran gambar halaman terlalu besar");
	}

	// Verify magic bytes — page images are always one of webp / jpeg / png.
	const allowedTypes = ["image/webp", "image/jpeg", "image/png"] as const;
	const verified = await verifyImageMagicBytes(file, allowedTypes);
	if ("error" in verified) {
		return bad(c, verified.error);
	}

	const ext =
		file.type === "image/webp" ? "webp" : getExtension(file.name, "webp");
	const filename = `books/pages/${slug}/v${version}/${kind}-${page}.${ext}`;
	await c.env.R2_IMAGES.put(filename, verified.buffer, {
		httpMetadata: {
			contentType: file.type,
			cacheControl: "private, max-age=0, no-store",
		},
		customMetadata: {
			page: String(page),
			kind,
			uploadedAt: new Date().toISOString(),
		},
	});

	return ok(c, { key: filename, size: file.size, type: file.type });
}

function isRawPageEntry(value: unknown): value is RawPageManifestEntry {
	if (!value || typeof value !== "object") return false;
	const entry = value as Partial<RawPageManifestEntry>;
	const baseValid =
		typeof entry.index === "number" &&
		typeof entry.key === "string" &&
		typeof entry.thumbKey === "string" &&
		typeof entry.width === "number" &&
		typeof entry.height === "number" &&
		typeof entry.size === "number" &&
		typeof entry.contentType === "string" &&
		entry.key.startsWith("books/pages/") &&
		entry.thumbKey.startsWith("books/pages/");
	if (!baseValid) return false;
	// hqKey is optional but if present must point to the same prefix.
	if (entry.hqKey !== undefined) {
		if (
			typeof entry.hqKey !== "string" ||
			!entry.hqKey.startsWith("books/pages/")
		)
			return false;
		if (entry.hqWidth !== undefined && typeof entry.hqWidth !== "number")
			return false;
		if (entry.hqHeight !== undefined && typeof entry.hqHeight !== "number")
			return false;
	}
	return true;
}

function parsePageManifest(value: unknown): RawPageManifest | null {
	if (!value || typeof value !== "object") return null;
	const manifest = value as Partial<RawPageManifest>;
	if (typeof manifest.version !== "number" || !Array.isArray(manifest.pages))
		return null;
	if (!manifest.pages.every(isRawPageEntry)) return null;
	return {
		version: Math.floor(manifest.version),
		pages: manifest.pages
			.map((page) => ({ ...page, index: Math.floor(page.index) }))
			.sort((a, b) => a.index - b.index),
	};
}

async function readPageManifest(
	c: BookContext,
	book: BookRecord,
): Promise<RawPageManifest | null> {
	if (!book.pageImageManifestKey || !book.pageImageReady) return null;
	const object = await c.env.R2_IMAGES.get(book.pageImageManifestKey);
	if (!object?.body) return null;
	const text = await new Response(object.body).text();
	try {
		return parsePageManifest(JSON.parse(text));
	} catch {
		return null;
	}
}

function toPublicPageManifest(
	book: BookRecord,
	manifest: RawPageManifest,
): BookPageImageManifest {
	return {
		version: manifest.version,
		pageCount: manifest.pages.length,
		pages: manifest.pages.map((page) => ({
			index: page.index,
			imageUrl: buildPageImageUrl(book, page.index + 1, "page"),
			thumbUrl: buildPageImageUrl(book, page.index + 1, "thumb"),
			width: page.width,
			height: page.height,
			size: page.size,
			contentType: page.contentType,
			hqUrl: page.hqKey
				? buildPageImageUrl(book, page.index + 1, "hq")
				: undefined,
			hqWidth: page.hqWidth,
			hqHeight: page.hqHeight,
		})),
	};
}

async function deletePageImageAssets(c: BookContext, book: BookRecord) {
	if (!c.env.R2_IMAGES || !book.pageImageManifestKey) return;

	const keys = new Set<string>([book.pageImageManifestKey]);
	try {
		const manifest = await readPageManifest(c, book);
		manifest?.pages.forEach((page) => {
			keys.add(page.key);
			keys.add(page.thumbKey);
			if (page.hqKey) keys.add(page.hqKey);
		});
	} catch (error) {
		console.error("[BOOK PAGE DELETE] Failed to read page manifest:", error);
	}

	await Promise.allSettled(
		[...keys].map((key) =>
			c.env.R2_IMAGES.delete(key).catch(() =>
				console.error("[BOOK PAGE DELETE] Failed to delete R2 asset:", key),
			),
		),
	);
}

async function getBookForAsset(c: BookContext, slug: string) {
	const { results } = await c.env.DB.prepare(
		"SELECT * FROM books WHERE slug = ?",
	)
		.bind(slug)
		.all<BookRecord>();

	return results?.[0] ?? null;
}

export function bookRoutes(app: Hono<{ Bindings: Env }>) {
	app.post("/books/upload/cover", requireAuthCompat, async (c) => {
		try {
			return await uploadBookAsset(c, {
				fieldName: "file",
				folder: "books/covers",
				allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
				maxSize: MAX_COVER_SIZE,
				fallbackExtension: "webp",
			});
		} catch (error) {
			return internalError(c, "Failed to upload book cover", error);
		}
	});

	app.post("/books/upload/pdf", requireAuthCompat, async (c) => {
		try {
			return await uploadBookAsset(c, {
				fieldName: "file",
				folder: "books/pdf",
				allowedTypes: ["application/pdf"],
				maxSize: MAX_PDF_SIZE,
				fallbackExtension: "pdf",
			});
		} catch (error) {
			return internalError(c, "Failed to upload book PDF", error);
		}
	});

	app.post("/books/upload/page-image", requireAuthCompat, async (c) => {
		try {
			return await uploadBookPageImage(c);
		} catch (error) {
			return internalError(c, "Failed to upload book page image", error);
		}
	});

	app.post("/books/upload/page-manifest", requireAuthCompat, async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: false, error: "Storage not configured" }, 503);
			}

			const body = await c.req.json<{
				slug?: string;
				version?: number;
				pages?: RawPageManifestEntry[];
			}>();
			const slug = body.slug?.trim() ?? "";
			const version = Number.isFinite(body.version)
				? Math.max(Math.floor(body.version!), 1)
				: 1;
			if (!isValidSlug(slug)) return bad(c, "Invalid slug format");

			const manifest = parsePageManifest({ version, pages: body.pages });
			if (!manifest || manifest.pages.length === 0) {
				return bad(c, "Manifest halaman tidak valid");
			}

			const key = `books/pages/${slug}/v${version}/manifest.json`;
			const payload = JSON.stringify(manifest);
			if (
				new TextEncoder().encode(payload).byteLength > MAX_PAGE_MANIFEST_SIZE
			) {
				return bad(c, "Manifest halaman terlalu besar");
			}

			await c.env.R2_IMAGES.put(key, payload, {
				httpMetadata: {
					contentType: "application/json",
					cacheControl: "private, max-age=0, no-store",
				},
			});

			return ok(c, {
				key,
				pageCount: manifest.pages.length,
				version,
			});
		} catch (error) {
			return internalError(c, "Failed to upload book page manifest", error);
		}
	});

	app.get("/books/files/:path{.+}", requireAuthCompat, async (c) => {
		try {
			const key = c.req.param("path");
			const object = await c.env.R2_IMAGES.get(key);
			if (!object) {
				return notFound(c, "File not found");
			}

			const headers = new Headers();
			headers.set(
				"Content-Type",
				object.httpMetadata?.contentType || "application/octet-stream",
			);
			headers.set("Cache-Control", "private, no-store");
			headers.set("X-Content-Type-Options", "nosniff");
			return new Response(object.body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book file", error);
		}
	});

	app.get("/books", async (c) => {
		try {
			const page = Math.max(
				Number.parseInt(c.req.query("page") || String(DEFAULT_PAGE), 10) ||
					DEFAULT_PAGE,
				1,
			);
			const limit = Math.min(
				Math.max(
					Number.parseInt(c.req.query("limit") || String(DEFAULT_LIMIT), 10) ||
						DEFAULT_LIMIT,
					1,
				),
				MAX_LIMIT,
			);
			const includePrivate =
				c.req.query("include_private") === "true" && (await isAuthenticated(c));
			const offset = (page - 1) * limit;

			const conditions: string[] = [];
			const bindValues: D1BindValue[] = [];

			if (!includePrivate) {
				conditions.push("status = 'published'");
			}

			const whereClause =
				conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
			const { results } = await c.env.DB.prepare(
				`SELECT *, COUNT(*) OVER() as _total FROM books ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
			)
				.bind(...bindValues, limit, offset)
				.all<BookRecord & { _total: number }>();

			const total = results?.[0]?._total ?? 0;
			const items = (results ?? []).map(({ _total: _, ...record }) =>
				includePrivate ? toAdminBook(record) : toPublicBook(record),
			);

			const response = ok(c, {
				items,
				pagination: {
					page,
					limit,
					total,
					pages: Math.ceil(total / limit),
				},
			});

			if (!includePrivate) {
				response.headers.set(
					"Cache-Control",
					`public, max-age=${CACHE_TTL_BOOK_LIST}, stale-while-revalidate=300`,
				);
			}

			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch books", error);
		}
	});

	app.get("/books/:slug/pages", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const book = await getBookForAsset(c, slug);
			if (!book) {
				return notFound(c, "Book not found");
			}

			const authenticated = await isAuthenticated(c);
			if (!authenticated && !isBookVisibleToPublic(book)) {
				return notFound(c, "Book not found");
			}

			const manifest = await readPageManifest(c, book);
			if (!manifest) {
				return notFound(c, "Page images not found");
			}

			const response = ok(c, toPublicPageManifest(book, manifest));
			response.headers.set(
				"Cache-Control",
				book.status === "published"
					? `public, max-age=${CACHE_TTL_BOOK_DETAIL}, stale-while-revalidate=600`
					: "private, no-store",
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch book page images", error);
		}
	});

	app.get("/books/:slug/pages/:page", async (c) => {
		const slug = c.req.param("slug");
		const pageNumber = Number.parseInt(c.req.param("page"), 10);
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}
		if (!Number.isFinite(pageNumber) || pageNumber < 1) {
			return bad(c, "Invalid page number");
		}

		try {
			const book = await getBookForAsset(c, slug);
			if (!book) {
				return notFound(c, "Book not found");
			}

			const authenticated = await isAuthenticated(c);
			if (!authenticated && !isBookVisibleToPublic(book)) {
				return notFound(c, "Book not found");
			}

			const manifest = await readPageManifest(c, book);
			const page = manifest?.pages.find(
				(item) => item.index === pageNumber - 1,
			);
			if (!page) {
				return notFound(c, "Page image not found");
			}

			let key: string;
			const variant = c.req.query("variant");
			if (c.req.query("thumb") === "true") {
				key = page.thumbKey;
			} else if (variant === "hq" && page.hqKey) {
				key = page.hqKey;
			} else {
				key = page.key;
			}
			const object = await c.env.R2_IMAGES.get(key);
			if (!object) {
				return notFound(c, "Page image not found");
			}

			const headers = new Headers();
			headers.set(
				"Content-Type",
				object.httpMetadata?.contentType || page.contentType || "image/webp",
			);
			headers.set(
				"Cache-Control",
				book.status === "published"
					? `public, max-age=${CACHE_TTL_PAGE_IMAGE}, immutable`
					: "private, no-store",
			);
			headers.set("X-Content-Type-Options", "nosniff");
			return new Response(object.body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book page image", error);
		}
	});

	app.get("/books/:slug/related", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		const limit = Math.min(
			Math.max(Number.parseInt(c.req.query("limit") || "4", 10) || 4, 1),
			MAX_RELATED_LIMIT,
		);

		try {
			const { results: sourceRows } = await c.env.DB.prepare(
				"SELECT category FROM books WHERE slug = ? AND status = 'published'",
			)
				.bind(slug)
				.all<{ category: string | null }>();

			if (!sourceRows || sourceRows.length === 0) {
				return notFound(c, "Book not found");
			}

			const category = sourceRows[0].category ?? null;

			// Single query: rank category matches first, then most recently created.
			// When source has no category, the CASE collapses to one bucket and returns latest published.
			const { results } = await c.env.DB.prepare(
				`SELECT * FROM books
				 WHERE slug != ?
				   AND status = 'published'
				 ORDER BY
				   CASE WHEN ? IS NOT NULL AND category = ? THEN 0 ELSE 1 END,
				   created_at DESC
				 LIMIT ?`,
			)
				.bind(slug, category, category, limit)
				.all<BookRecord>();

			const items = (results ?? []).map((book) => toPublicBook(book));
			const response = ok(c, { items });
			response.headers.set(
				"Cache-Control",
				`public, max-age=${CACHE_TTL_BOOK_DETAIL}, stale-while-revalidate=600`,
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch related books", error);
		}
	});

	app.get("/books/:slug", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const book = await getBookForAsset(c, slug);
			if (!book) {
				return notFound(c, "Book not found");
			}

			const authenticated = await isAuthenticated(c);
			if (!authenticated && !isBookVisibleToPublic(book)) {
				return notFound(c, "Book not found");
			}

			const response = ok(
				c,
				authenticated ? toAdminBook(book) : toPublicBook(book),
			);
			if (book.status === "published") {
				response.headers.set(
					"Cache-Control",
					`public, max-age=${CACHE_TTL_BOOK_DETAIL}, stale-while-revalidate=600`,
				);
			}
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch book", error);
		}
	});

	app.get("/books/:slug/cover", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const book = await getBookForAsset(c, slug);
			if (!book) {
				return notFound(c, "Book not found");
			}

			const authenticated = await isAuthenticated(c);
			if (!authenticated && !isBookVisibleToPublic(book)) {
				return notFound(c, "Book not found");
			}

			const object = await c.env.R2_IMAGES.get(book.coverKey);
			if (!object) {
				return notFound(c, "Cover not found");
			}

			const headers = new Headers();
			headers.set(
				"Content-Type",
				object.httpMetadata?.contentType || "image/webp",
			);
			headers.set(
				"Cache-Control",
				book.status === "published"
					? "public, max-age=31536000, immutable"
					: "private, no-store",
			);
			headers.set("X-Content-Type-Options", "nosniff");
			const body = await object.arrayBuffer();
			return new Response(body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book cover", error);
		}
	});

	// Legacy '/pdf' URLs redirect to the SPA reader so download managers (IDM, etc.)
	// never receive a direct PDF response from a bookmarked link.
	app.get("/books/:slug/pdf", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}
		return c.redirect(`/buku/${slug}`, 302);
	});

	// POST is the primary delivery path — IDM rarely intercepts POST responses.
	app.post("/books/:slug/read", async (c) => {
		const slug = c.req.param("slug");
		if (c.req.header(BOOK_PDF_READER_HEADER) !== BOOK_PDF_READER_HEADER_VALUE) {
			return c.json({ success: false, error: "Forbidden" }, 403);
		}

		try {
			const access = await resolveBookPdfAccess(c, slug);
			if ("error" in access && access.error) return access.error;
			const { book } = access;

			const object = await c.env.R2_IMAGES.get(book.pdfKey);
			if (!object) {
				return notFound(c, "PDF not found");
			}

			const body = wrapPdfWithEnvelope(await readR2ObjectBytes(object));
			const headers = buildBookPdfHeaders(book, body.byteLength);
			return new Response(body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book PDF", error);
		}
	});

	// GET/HEAD kept for size probes (HEAD) and byte-range consumers. Full GET bodies
	// include the anti-IDM envelope; Range requests skip it to preserve offsets.
	app.on(["GET", "HEAD"], ["/books/:slug/read"], async (c) => {
		const slug = c.req.param("slug");

		try {
			const access = await resolveBookPdfAccess(c, slug);
			if ("error" in access && access.error) return access.error;
			const { book } = access;

			const hasRange = c.req.raw.headers.has("range");
			const object = await c.env.R2_IMAGES.get(
				book.pdfKey,
				hasRange ? { range: c.req.raw.headers } : undefined,
			);
			if (!object) {
				return notFound(c, "PDF not found");
			}

			const returnedRange = getReturnedRange(object, object.size);
			const isRangedBody = Boolean(hasRange || returnedRange);
			const headers = buildBookPdfHeaders(
				book,
				c.req.method === "HEAD" || isRangedBody
					? (returnedRange?.length ?? object.size)
					: object.size + BOOK_PDF_ENVELOPE_LENGTH,
			);

			if (returnedRange) {
				headers.set(
					"Content-Range",
					`bytes ${returnedRange.start}-${returnedRange.end}/${object.size}`,
				);
				headers.set("Content-Length", String(returnedRange.length));
			}

			if (c.req.method === "HEAD") {
				return new Response(null, { headers });
			}

			if (isRangedBody) {
				return new Response(object.body, {
					headers,
					status: returnedRange ? 206 : 200,
				});
			}

			const body = wrapPdfWithEnvelope(await readR2ObjectBytes(object));
			return new Response(body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book PDF", error);
		}
	});

	app.post("/books", requireAuthCompat, async (c) => {
		const payload = normalizeBookPayload(await c.req.json<BookPayload>());

		if (!payload.slug || !payload.title) {
			return bad(c, "Slug dan judul wajib diisi");
		}
		if (!isValidSlug(payload.slug)) {
			return bad(c, "Invalid slug format");
		}
		if (!isValidBookStatus(payload.status)) {
			return bad(c, "Status buku tidak valid");
		}

		const keyError = validateBookKeys(payload.coverKey, payload.pdfKey);
		if (keyError) {
			return bad(c, keyError);
		}
		const manifestKeyError = validatePageManifestKey(
			payload.pageImageManifestKey,
		);
		if (manifestKeyError) {
			return bad(c, manifestKeyError);
		}

		try {
			const { results: existing } = await c.env.DB.prepare(
				"SELECT id FROM books WHERE slug = ?",
			)
				.bind(payload.slug)
				.all<{ id: string }>();

			if (existing && existing.length > 0) {
				return bad(c, "Buku dengan slug ini sudah ada");
			}

			const id = payload.slug;
			await c.env.DB.prepare(
				`INSERT INTO books (id, slug, title, coverKey, pdfKey, status, pageCount, pageImageManifestKey, pageImageReady, pageImageVersion, author, description, category, year)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
				.bind(
					id,
					payload.slug,
					payload.title,
					payload.coverKey,
					payload.pdfKey,
					payload.status,
					payload.pageCount,
					payload.pageImageManifestKey ?? null,
					payload.pageImageReady ? 1 : 0,
					payload.pageImageVersion ?? 0,
					payload.author ?? null,
					payload.description ?? null,
					payload.category ?? null,
					payload.year ?? null,
				)
				.run();

			const { results } = await c.env.DB.prepare(
				"SELECT * FROM books WHERE slug = ?",
			)
				.bind(payload.slug)
				.all<BookRecord>();

			return ok(c, toAdminBook(results![0]));
		} catch (error) {
			return internalError(c, "Failed to create book", error);
		}
	});

	app.put("/books/:slug", requireAuthCompat, async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		const payload = normalizeBookPayload(await c.req.json<BookPayload>());

		if (payload.status !== undefined && !isValidBookStatus(payload.status)) {
			return bad(c, "Status buku tidak valid");
		}

		const coverKey = payload.coverKey;
		const pdfKey = payload.pdfKey;
		if (
			(coverKey !== undefined && !coverKey.startsWith("books/covers/")) ||
			(pdfKey !== undefined && !pdfKey.startsWith("books/pdf/"))
		) {
			return bad(c, "File buku wajib diupload melalui form buku digital");
		}
		const manifestKeyError = validatePageManifestKey(
			payload.pageImageManifestKey,
		);
		if (manifestKeyError) {
			return bad(c, manifestKeyError);
		}

		try {
			const existing = await getBookForAsset(c, slug);
			if (!existing) {
				return notFound(c, "Book not found");
			}

			const updateFields: string[] = [];
			const bindValues: D1BindValue[] = [];

			if (payload.title !== undefined) {
				updateFields.push("title = ?");
				bindValues.push(payload.title);
			}
			if (payload.coverKey !== undefined) {
				updateFields.push("coverKey = ?");
				bindValues.push(payload.coverKey);
			}
			if (payload.pdfKey !== undefined) {
				updateFields.push("pdfKey = ?");
				bindValues.push(payload.pdfKey);
			}
			if (payload.status !== undefined) {
				updateFields.push("status = ?");
				bindValues.push(payload.status);
			}
			if (payload.pageCount !== undefined) {
				updateFields.push("pageCount = ?");
				bindValues.push(payload.pageCount);
			}
			if (payload.pageImageManifestKey !== undefined) {
				updateFields.push("pageImageManifestKey = ?");
				bindValues.push(payload.pageImageManifestKey);
			}
			if (payload.pageImageReady !== undefined) {
				updateFields.push("pageImageReady = ?");
				bindValues.push(payload.pageImageReady ? 1 : 0);
			}
			if (payload.pageImageVersion !== undefined) {
				updateFields.push("pageImageVersion = ?");
				bindValues.push(payload.pageImageVersion ?? 0);
			}
			if (payload.author !== undefined) {
				updateFields.push("author = ?");
				bindValues.push(payload.author);
			}
			if (payload.description !== undefined) {
				updateFields.push("description = ?");
				bindValues.push(payload.description);
			}
			if (payload.category !== undefined) {
				updateFields.push("category = ?");
				bindValues.push(payload.category);
			}
			if (payload.year !== undefined) {
				updateFields.push("year = ?");
				bindValues.push(payload.year);
			}

			if (updateFields.length === 0) {
				return ok(c, toAdminBook(existing));
			}

			updateFields.push("updated_at = CURRENT_TIMESTAMP");
			bindValues.push(slug);

			const result = await c.env.DB.prepare(
				`UPDATE books SET ${updateFields.join(", ")} WHERE slug = ?`,
			)
				.bind(...bindValues)
				.run();

			if ((result.meta?.changes ?? 0) === 0) {
				return notFound(c, "Book not found");
			}

			// Delete old R2 assets if they were replaced with new uploads
			if (c.env.R2_IMAGES) {
				const keysToDelete: string[] = [];
				if (
					payload.coverKey !== undefined &&
					payload.coverKey !== existing.coverKey
				) {
					keysToDelete.push(existing.coverKey);
				}
				if (
					payload.pdfKey !== undefined &&
					payload.pdfKey !== existing.pdfKey
				) {
					keysToDelete.push(existing.pdfKey);
				}
				if (keysToDelete.length > 0) {
					await Promise.allSettled(
						keysToDelete.map((key) =>
							c.env.R2_IMAGES.delete(key).catch(() =>
								console.error(
									"[BOOK UPDATE] Failed to delete old R2 asset:",
									key,
								),
							),
						),
					);
				}
				if (
					(payload.pdfKey !== undefined &&
						payload.pdfKey !== existing.pdfKey) ||
					(payload.pageImageManifestKey !== undefined &&
						payload.pageImageManifestKey !== existing.pageImageManifestKey)
				) {
					await deletePageImageAssets(c, existing);
				}
			}

			const updated = await getBookForAsset(c, slug);
			return ok(c, toAdminBook(updated!));
		} catch (error) {
			return internalError(c, "Failed to update book", error);
		}
	});

	app.delete("/books/:slug", requireAuthCompat, async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const existing = await getBookForAsset(c, slug);
			if (!existing) {
				return notFound(c, "Book not found");
			}

			const result = await c.env.DB.prepare("DELETE FROM books WHERE slug = ?")
				.bind(slug)
				.run();

			if ((result.meta?.changes ?? 0) === 0) {
				return notFound(c, "Book not found");
			}

			if (c.env.R2_IMAGES) {
				await Promise.all([
					c.env.R2_IMAGES.delete(existing.coverKey).catch(() =>
						console.error(
							"[BOOK DELETE] Failed to delete cover:",
							existing.coverKey,
						),
					),
					c.env.R2_IMAGES.delete(existing.pdfKey).catch(() =>
						console.error(
							"[BOOK DELETE] Failed to delete PDF:",
							existing.pdfKey,
						),
					),
				]);
				await deletePageImageAssets(c, existing);
			}

			return ok(c, { slug, deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete book", error);
		}
	});
}
