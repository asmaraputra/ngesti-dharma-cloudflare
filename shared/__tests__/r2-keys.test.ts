import { describe, expect, it } from "vitest";
import {
	PUBLIC_IMAGE_PATH_PREFIXES,
	PUBLIC_IMAGE_PREFIXES,
	isPublicImageKey,
	isPublicImagePath,
} from "../r2-keys";

describe("bentuk prefix", () => {
	// Empat file dulu menyimpan daftar ini dengan empat konvensi slash. Bentuk
	// path diturunkan dari bentuk kunci supaya keduanya tidak bisa berbeda isi.
	it("bentuk path adalah turunan dari bentuk kunci", () => {
		expect(PUBLIC_IMAGE_PATH_PREFIXES).toEqual(
			PUBLIC_IMAGE_PREFIXES.map((prefix) => `/${prefix}/`),
		);
	});

	it("bentuk kunci tanpa slash, bentuk path berslash dua sisi", () => {
		for (const prefix of PUBLIC_IMAGE_PREFIXES) {
			expect(prefix.startsWith("/")).toBe(false);
			expect(prefix.endsWith("/")).toBe(false);
		}
		for (const prefix of PUBLIC_IMAGE_PATH_PREFIXES) {
			expect(prefix.startsWith("/")).toBe(true);
			expect(prefix.endsWith("/")).toBe(true);
		}
	});
});

describe("isPublicImageKey", () => {
	it("menerima kunci di bawah prefix publik", () => {
		expect(isPublicImageKey("uploads/foto.webp")).toBe(true);
		expect(isPublicImageKey("body/hero-bgn/x.avif")).toBe(true);
		expect(isPublicImageKey("articles/thumb.jpg")).toBe(true);
	});

	it("menolak prefix non-publik dan nama yang cuma berawalan sama", () => {
		expect(isPublicImageKey("books/pdf/rahasia.pdf")).toBe(false);
		expect(isPublicImageKey("books/covers/c.png")).toBe(false);
		// "uploadsX/" bukan folder "uploads/"
		expect(isPublicImageKey("uploadsX/foto.webp")).toBe(false);
		expect(isPublicImageKey("uploads")).toBe(false);
	});

	it("bentuk path bukan bentuk kunci", () => {
		expect(isPublicImageKey("/uploads/foto.webp")).toBe(false);
	});
});

describe("isPublicImagePath", () => {
	it("menerima path publik, menolak yang lain", () => {
		expect(isPublicImagePath("/uploads/foto.webp")).toBe(true);
		expect(isPublicImagePath("/articles/thumb.jpg")).toBe(true);
		expect(isPublicImagePath("/api/v1/books/slug/read")).toBe(false);
		expect(isPublicImagePath("/admin")).toBe(false);
		// bentuk kunci bukan bentuk path
		expect(isPublicImagePath("uploads/foto.webp")).toBe(false);
	});
});
