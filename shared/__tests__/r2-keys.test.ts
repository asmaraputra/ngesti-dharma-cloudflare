import { describe, expect, it } from "vitest";
import {
	PUBLIC_IMAGE_PATH_PREFIXES,
	PUBLIC_IMAGE_PREFIXES,
	STATIC_ASSET_KEYS,
	isBookAssetKey,
	isBookCoverKey,
	isBookPdfKey,
	isDecisionImageKey,
	isOwnedAssetHost,
	isPublicImageKey,
	isPublicImagePath,
	isStaticAssetKey,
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

describe("book, decision, and host helpers", () => {
	it("classifies book cover and pdf keys strictly", () => {
		expect(isBookCoverKey("books/covers/a.webp")).toBe(true);
		expect(isBookCoverKey("books/pdf/a.pdf")).toBe(false);
		expect(isBookPdfKey("books/pdf/a.pdf")).toBe(true);
		expect(isBookPdfKey("books/pdfs/a.pdf")).toBe(false);
		expect(isBookAssetKey("books/covers/a.webp")).toBe(true);
		expect(isBookAssetKey("books/pdf/a.pdf")).toBe(true);
		expect(isBookAssetKey("uploads/a.webp")).toBe(false);
	});

	it("allows public images and book covers for AI image checks, never PDFs", () => {
		expect(isDecisionImageKey("uploads/a.webp")).toBe(true);
		expect(isDecisionImageKey("books/covers/a.webp")).toBe(true);
		expect(isDecisionImageKey("books/pdf/a.pdf")).toBe(false);
	});

	it("matches owned hosts exactly, including legacy and localhost", () => {
		expect(isOwnedAssetHost("ngestidharma.web.id")).toBe(true);
		expect(isOwnedAssetHost("img.ngestidharma.web.id")).toBe(true);
		expect(isOwnedAssetHost("ngesti-dharma.com")).toBe(true);
		expect(isOwnedAssetHost("img.ngesti-dharma.com")).toBe(true);
		expect(isOwnedAssetHost("localhost")).toBe(true);
		expect(isOwnedAssetHost("evil-ngestidharma.web.id")).toBe(false);
		expect(isOwnedAssetHost("example.com")).toBe(false);
	});
});

describe("STATIC_ASSET_KEYS", () => {
	it("mengenali kunci yang terdaftar, menolak yang tidak", () => {
		expect(isStaticAssetKey("body/Icon-Site-Gold.png")).toBe(true);
		expect(isStaticAssetKey("uploads/foto-admin.webp")).toBe(false);
	});

	it("tidak memuat body/hero-bgn (sudah folder-driven)", () => {
		// hero-bgn ditandai used lewat prefix di buildR2UsageIndex dan
		// worker/routes/hero.ts, jadi mendaftarkannya di sini cuma duplikasi.
		for (const key of STATIC_ASSET_KEYS) {
			expect(key.startsWith("body/hero-bgn/")).toBe(false);
		}
	});

	it("semua kunci berada di bawah prefix gambar publik", () => {
		for (const key of STATIC_ASSET_KEYS) {
			expect(isPublicImageKey(key)).toBe(true);
		}
	});

	// Penjaga pergeseran. Daftar ini cermin dari literal di kode, jadi gambar
	// hardcode baru harus ikut didaftarkan. Tanpa penjaga ini, gambar itu tampil
	// "orphan" di /admin/storage padahal dipakai, dan tombol hapus di sana tidak
	// bisa dibatalkan.
	it("mencakup setiap kunci R2 yang di-hardcode di src/ dan index.html", () => {
		const pattern =
			/(?:body|uploads|articles)\/[A-Za-z0-9._/-]+\.(?:png|jpe?g|webp|avif|gif)/g;

		// `import.meta.glob` dipakai alih-alih node:fs karena `shared/` di-compile
		// tanpa tipe Node (tsconfig.app.json: workers-types + vite/client).
		const sources = import.meta.glob("../../src/**/*.{ts,tsx}", {
			query: "?raw",
			import: "default",
			eager: true,
		}) as Record<string, string>;
		const html = import.meta.glob("../../index.html", {
			query: "?raw",
			import: "default",
			eager: true,
		}) as Record<string, string>;

		const scanned = Object.entries({ ...sources, ...html }).filter(
			// Literal di fixture tes tidak pernah ada di bucket.
			([path]) => !path.includes("__tests__"),
		);
		expect(scanned.length).toBeGreaterThan(20);

		const found = new Set<string>();
		for (const [, text] of scanned) {
			for (const line of text.split("\n")) {
				// Lewati komentar: JSDoc di image-transform.ts dan
				// transform-content-images.ts memakai body/hero.jpg dan
				// articles/123.jpg sebagai contoh, bukan objek nyata.
				const trimmed = line.trim();
				if (
					trimmed.startsWith("*") ||
					trimmed.startsWith("//") ||
					trimmed.startsWith("/*")
				) {
					continue;
				}
				for (const match of line.matchAll(pattern)) found.add(match[0]);
			}
		}
		// Sanity: pemindaian benar-benar menemukan sesuatu, bukan glob kosong
		// yang membuat tes ini lolos tanpa memeriksa apa pun.
		expect(found.size).toBeGreaterThan(5);

		const unregistered = [...found]
			.filter((key) => !key.startsWith("body/hero-bgn/"))
			.filter((key) => !isStaticAssetKey(key))
			.sort();

		expect(unregistered).toEqual([]);
	});
});
