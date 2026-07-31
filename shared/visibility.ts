/**
 * Kebijakan visibilitas publik untuk Artikel dan Buku.
 *
 * Satu modul memiliki aturan ini karena ia dipakai dalam empat bentuk yang
 * mudah bergeser satu terhadap yang lain:
 *
 *   1. predikat `WHERE` di store D1 (`worker/stores/*`)
 *   2. agregat kondisional `SUM(CASE WHEN ... )` (`worker/routes/analytics.ts`)
 *   3. gerbang baris di worker (`worker/routes/book*.ts`)
 *   4. hitungan di admin React (`AdminDashboardPage`, `AdminArticlesChart`)
 *
 * Aturan Artikel dan Buku **berbeda dan tidak boleh disatukan** — lihat
 * `CONTEXT.md` § Aturan penamaan yang mengikat. Artikel lebih toleran karena
 * baris sebelum migrasi 0006 punya `status` NULL dan harus tetap terbaca.
 * Buku selalu ditulis dengan status eksplisit, jadi NULL bukan publik.
 */

import type { Article, BookStatus } from "./types";

/**
 * Predikat SQL: artikel yang terlihat publik.
 *
 * Dibungkus tanda kurung supaya aman disisipkan apa adanya ke `WHERE`,
 * `AND`, maupun `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`. Tanpa kurung, `OR`
 * di dalamnya akan menangkap kondisi tetangga saat digabung dengan `AND`.
 */
export const ARTICLE_PUBLIC_SQL = "(status = 'published' OR status IS NULL)";

/**
 * Predikat SQL: buku yang terlihat publik.
 *
 * Sengaja lebih ketat dari `ARTICLE_PUBLIC_SQL`: status NULL **bukan** publik.
 * Dikurung demi bentuk yang sama, bukan karena presedensi.
 */
export const BOOK_PUBLIC_SQL = "(status = 'published')";

/** Predikat SQL: artikel draf. Pasangan hitungan dari `ARTICLE_PUBLIC_SQL`. */
export const ARTICLE_DRAFT_SQL = "(status = 'draft')";

/** Predikat SQL: buku privat. Pasangan hitungan dari `BOOK_PUBLIC_SQL`. */
export const BOOK_PRIVATE_SQL = "(status = 'private')";

/** Versi baris dari `ARTICLE_PUBLIC_SQL`. Status NULL dianggap publik. */
export function isArticleVisibleToPublic(
	article: Pick<Article, "status">,
): boolean {
	return article.status === "published" || article.status == null;
}

/** Versi baris dari `BOOK_PUBLIC_SQL`. Status NULL **tidak** publik. */
export function isBookVisibleToPublic(book: {
	status: BookStatus | null | undefined;
}): boolean {
	return book.status === "published";
}
