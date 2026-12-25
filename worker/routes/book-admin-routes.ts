import type { Hono } from "hono";
import {
	BOOK_COVER_PREFIX,
	BOOK_PDF_PREFIX,
	isBookAssetKey,
	isBookCoverKey,
	isBookPdfKey,
} from "@shared/r2-keys";
import type { BookStatus } from "@shared/types";
import type { Env } from "../core-utils";
import {
	bad,
	internalError,
	isValidSlug,
	notFound,
	ok,
	sanitizeString,
} from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import {
	isValidBookStatus,
	toAdminBook,
	type BookContext,
} from "../book-utils";
import {
	type AllowedAssetMime,
	uploadValidatedR2Object,
} from "../r2-assets";
import { isSafeR2Key } from "../r2-usage";
import { bookStore } from "../stores/books";

const MAX_COVER_SIZE = 5 * 1024 * 1024;
const MAX_PDF_SIZE = 50 * 1024 * 1024;

interface BookPayload {
	slug?: string;
	title?: string;
	coverKey?: string;
	pdfKey?: string;
	status?: BookStatus;
	pageCount?: number | null;
	author?: string | null;
	description?: string | null;
	category?: string | null;
	year?: number | null;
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
		author: normalizeOptionalText(payload.author),
		description: normalizeOptionalText(payload.description),
		category: normalizeOptionalText(payload.category),
		year: normalizeOptionalYear(payload.year),
	};
}

function validateBookKeys(coverKey?: string, pdfKey?: string): string | null {
	if (!coverKey || !isBookCoverKey(coverKey)) {
		return "Cover buku wajib diupload melalui form buku digital";
	}
	if (!pdfKey || !isBookPdfKey(pdfKey)) {
		return "PDF buku wajib diupload melalui form buku digital";
	}
	return null;
}

function buildAssetUrl(c: BookContext, key: string): string {
	void c;
	return `/api/v1/books/files/${key}`;
}

async function uploadBookAsset(
	c: BookContext,
	options: {
		fieldName: string;
		folder: string;
		allowedTypes: readonly AllowedAssetMime[];
		maxSize: number;
	},
) {
	const formData = await c.req.formData();
	const file = formData.get(options.fieldName) as File | null;

	const uploaded = await uploadValidatedR2Object({
		r2: c.env.R2_IMAGES,
		file,
		folder: options.folder,
		allowedTypes: options.allowedTypes,
		maxSize: options.maxSize,
		cacheControl: "private, max-age=0, no-store",
		randomLength: 10,
		missingFileMessage: "File wajib diisi",
		invalidTypeMessage: `Tipe file tidak valid: ${file?.type || "unknown"}`,
		fileTooLargeMessage: "Ukuran file terlalu besar",
	});
	if (!uploaded.ok) {
		return c.json({ success: false, error: uploaded.error }, uploaded.status);
	}

	return ok(c, {
		key: uploaded.key,
		url: buildAssetUrl(c, uploaded.key),
		size: uploaded.size,
		type: uploaded.type,
	});
}

export function registerBookAdminAssetRoutes(
	app: Hono<{ Bindings: Env }>,
) {
	app.post("/books/upload/cover", requireAuthCompat, async (c) => {
		try {
			return await uploadBookAsset(c, {
				fieldName: "file",
				folder: BOOK_COVER_PREFIX.slice(0, -1),
				allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
				maxSize: MAX_COVER_SIZE,
			});
		} catch (error) {
			return internalError(c, "Failed to upload book cover", error);
		}
	});

	app.post("/books/upload/pdf", requireAuthCompat, async (c) => {
		try {
			return await uploadBookAsset(c, {
				fieldName: "file",
				folder: BOOK_PDF_PREFIX.slice(0, -1),
				allowedTypes: ["application/pdf"],
				maxSize: MAX_PDF_SIZE,
			});
		} catch (error) {
			return internalError(c, "Failed to upload book PDF", error);
		}
	});

	app.get("/books/files/:path{.+}", requireAuthCompat, async (c) => {
		try {
			const key = c.req.param("path");
			if (!key || !isSafeR2Key(key) || !isBookAssetKey(key)) {
				return notFound(c, "File not found");
			}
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
}

export function registerBookMutationRoutes(
	app: Hono<{ Bindings: Env }>,
) {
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

		try {
			const store = bookStore(c.env);
			if (await store.exists(payload.slug)) {
				return bad(c, "Buku dengan slug ini sudah ada");
			}

			await store.insert({
				id: payload.slug,
				slug: payload.slug,
				title: payload.title,
				coverKey: payload.coverKey!,
				pdfKey: payload.pdfKey!,
				status: payload.status,
				pageCount: payload.pageCount ?? null,
				author: payload.author ?? null,
				description: payload.description ?? null,
				category: payload.category ?? null,
				year: payload.year ?? null,
			});

			const created = await store.findBySlug(payload.slug);
			if (!created) {
				return internalError(c, "Failed to create book", "row missing after insert");
			}

			return ok(c, toAdminBook(created));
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
			(coverKey !== undefined && !isBookCoverKey(coverKey)) ||
			(pdfKey !== undefined && !isBookPdfKey(pdfKey))
		) {
			return bad(c, "File buku wajib diupload melalui form buku digital");
		}

		try {
			const store = bookStore(c.env);
			const existing = await store.findBySlug(slug);
			if (!existing) {
				return notFound(c, "Book not found");
			}

			const updated = await store.updateFields(slug, {
				title: payload.title,
				coverKey: payload.coverKey,
				pdfKey: payload.pdfKey,
				status: payload.status,
				pageCount: payload.pageCount,
				author: payload.author,
				description: payload.description,
				category: payload.category,
				year: payload.year,
			});

			if (!updated) {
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
			}

			return ok(c, toAdminBook(updated));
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
			const store = bookStore(c.env);
			const existing = await store.findBySlug(slug);
			if (!existing) {
				return notFound(c, "Book not found");
			}

			if (!(await store.remove(slug))) {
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
			}

			return ok(c, { slug, deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete book", error);
		}
	});
}
