import type { DigitalBook, DigitalBookAdmin, BookStatus } from "@shared/types";

export interface BookRecord {
	id: string;
	slug: string;
	title: string;
	coverKey: string;
	pdfKey: string;
	status: BookStatus;
	pageCount?: number | null;
	pageImageManifestKey?: string | null;
	pageImageReady?: number | boolean | null;
	pageImageVersion?: number | null;
	author?: string | null;
	description?: string | null;
	category?: string | null;
	year?: number | null;
	created_at?: string;
	updated_at?: string;
}

// 'pdf' as the URL kind triggers download manager extensions (IDM, etc.)
// that pattern-match URLs containing '/pdf'. We use 'read' as the public
// path so the fetch is invisible to those extensions.
export type BookAssetKind = "cover" | "pdf";
const BOOK_ASSET_PATH: Record<BookAssetKind, string> = {
	cover: "cover",
	pdf: "read",
};

export function isValidBookStatus(status: unknown): status is BookStatus {
	return status === "published" || status === "private";
}

export function isBookVisibleToPublic(
	book: Pick<BookRecord, "status">,
): boolean {
	return book.status === "published";
}

export function buildBookAssetUrl(
	book: Pick<BookRecord, "slug">,
	kind: BookAssetKind,
): string {
	return `/api/v1/books/${book.slug}/${BOOK_ASSET_PATH[kind]}`;
}

export function toPublicBook(book: BookRecord): DigitalBook {
	return {
		id: book.id,
		slug: book.slug,
		title: book.title,
		coverUrl: buildBookAssetUrl(book, "cover"),
		pdfUrl: buildBookAssetUrl(book, "pdf"),
		status: book.status,
		pageCount: book.pageCount ?? undefined,
		pageImagesReady: Boolean(book.pageImageReady),
		pageImagesUrl: book.pageImageReady
			? `/api/v1/books/${book.slug}/pages`
			: undefined,
		author: book.author ?? undefined,
		description: book.description ?? undefined,
		category: book.category ?? undefined,
		year: book.year ?? undefined,
		created_at: book.created_at,
		updated_at: book.updated_at,
	};
}

export function toAdminBook(book: BookRecord): DigitalBookAdmin {
	return {
		...toPublicBook(book),
		coverKey: book.coverKey,
		pdfKey: book.pdfKey,
		pageImageManifestKey: book.pageImageManifestKey ?? undefined,
		pageImageVersion: book.pageImageVersion ?? undefined,
	};
}
