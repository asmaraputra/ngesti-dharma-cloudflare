import { describe, expect, it } from "vitest";
import {
	ARTICLE_DRAFT_SQL,
	ARTICLE_PUBLIC_SQL,
	BOOK_PRIVATE_SQL,
	BOOK_PUBLIC_SQL,
	isArticleVisibleToPublic,
	isBookVisibleToPublic,
} from "../visibility";

describe("visibilitas artikel", () => {
	it("publik saat status published atau NULL (baris pra-migrasi 0006)", () => {
		expect(isArticleVisibleToPublic({ status: "published" })).toBe(true);
		expect(isArticleVisibleToPublic({ status: undefined })).toBe(true);
	});

	it("tidak publik saat draft", () => {
		expect(isArticleVisibleToPublic({ status: "draft" })).toBe(false);
	});
});

describe("visibilitas buku", () => {
	it("publik hanya saat status published", () => {
		expect(isBookVisibleToPublic({ status: "published" })).toBe(true);
		expect(isBookVisibleToPublic({ status: "private" })).toBe(false);
	});

	// Perbedaan yang mengikat terhadap aturan artikel: status NULL bukan publik.
	it("tidak publik saat status NULL", () => {
		expect(isBookVisibleToPublic({ status: null })).toBe(false);
		expect(isBookVisibleToPublic({ status: undefined })).toBe(false);
	});
});

describe("predikat SQL", () => {
	// Tanpa kurung, `OR` di predikat artikel akan menangkap kondisi tetangga
	// saat digabung dengan `AND` di WHERE, jadi baris draf ikut lolos.
	it("selalu terkurung agar aman disisipkan ke WHERE dan CASE WHEN", () => {
		for (const sql of [
			ARTICLE_PUBLIC_SQL,
			ARTICLE_DRAFT_SQL,
			BOOK_PUBLIC_SQL,
			BOOK_PRIVATE_SQL,
		]) {
			expect(sql.startsWith("(")).toBe(true);
			expect(sql.endsWith(")")).toBe(true);
		}
	});

	it("aturan artikel lebih toleran daripada buku", () => {
		expect(ARTICLE_PUBLIC_SQL).toContain("status IS NULL");
		expect(BOOK_PUBLIC_SQL).not.toContain("status IS NULL");
	});
});
