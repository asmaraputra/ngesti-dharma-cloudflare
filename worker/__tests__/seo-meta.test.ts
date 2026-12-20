// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Env } from "../core-utils";
import { resolveSeoMeta } from "../lib/seo-meta";
import { META_DESC_MAX, META_TITLE_MAX } from "../lib/meta-text";

function fakeEnv(opts: {
	article?: Record<string, unknown> | null;
	book?: Record<string, unknown> | null;
}): Env {
	return {
		DB: {
			prepare(sql: string) {
				return {
					bind(..._params: unknown[]) {
						return {
							async first<T>() {
								if (sql.includes("FROM articles")) {
									return (opts.article ?? null) as T | null;
								}
								if (sql.includes("FROM books")) {
									return (opts.book ?? null) as T | null;
								}
								return null;
							},
						};
					},
				};
			},
		},
	} as unknown as Env;
}

describe("resolveSeoMeta", () => {
	it("skips admin and api paths", async () => {
		const env = fakeEnv({});
		expect(await resolveSeoMeta("/admin", env)).toBeNull();
		expect(await resolveSeoMeta("/api/v1/articles", env)).toBeNull();
	});

	it("injects organization JSON-LD on home with valid @id", async () => {
		const meta = await resolveSeoMeta("/", fakeEnv({}));
		expect(meta).not.toBeNull();
		expect(meta!.canonical).toBe("https://ngestidharma.web.id/");
		expect(meta!.jsonLd?.length).toBe(1);
		expect(meta!.jsonLd![0]).toMatchObject({
			"@type": ["Organization", "PlaceOfWorship"],
			"@id": "https://ngestidharma.web.id/#organization",
			url: "https://ngestidharma.web.id/",
		});
		const id = (meta!.jsonLd![0] as { "@id": string })["@id"];
		expect(id).not.toContain("undefined");
	});

	it("clamps long article title and description", async () => {
		const meta = await resolveSeoMeta(
			"/blog/long-post",
			fakeEnv({
				article: {
					title:
						"Menelusuri Jejak Arkeologi dan Spiritual di Pura Ngesti Dharma, Banyuwangi",
					excerpt: "A".repeat(400),
					imageUrl: "https://img.example/a.webp",
					author: "Author",
					date: "2025-12-05",
					updated_at: "2025-12-05",
				},
			}),
		);
		expect(meta).not.toBeNull();
		expect(meta!.title.length).toBeLessThanOrEqual(META_TITLE_MAX);
		expect(meta!.description.length).toBeLessThanOrEqual(META_DESC_MAX);
		expect(meta!.ogType).toBe("article");
		expect(meta!.jsonLd?.length).toBe(2);
	});

	it("returns book meta with Book JSON-LD", async () => {
		const meta = await resolveSeoMeta(
			"/buku/dainika",
			fakeEnv({
				book: {
					title: "DAINIKA UPASANA MANTRA",
					description: "UNTUK KEPERLUAN SEHARI-HARI",
					coverKey: "books/covers/x.webp",
					author: null,
					pageCount: 10,
					year: 2020,
				},
			}),
			"https://img.ngestidharma.web.id",
		);
		expect(meta).not.toBeNull();
		expect(meta!.ogType).toBe("book");
		expect(meta!.ogImage).toContain("books/covers/x.webp");
		expect(meta!.jsonLd?.[0]).toMatchObject({ "@type": "Book" });
	});

	it("marks unknown paths noindex", async () => {
		const meta = await resolveSeoMeta("/no-such-page", fakeEnv({}));
		expect(meta?.noindex).toBe(true);
	});
});
