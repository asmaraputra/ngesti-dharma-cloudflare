import { Hono } from "hono";
import {
	Env,
	ok,
	bad,
	internalError,
	checkRateLimit,
	isValidUrl,
} from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import { categoryStore } from "../stores/categories";
import { isSafeR2Key, refToR2Key } from "../r2-usage";
import {
	DecisionApiError,
	buildArticleQualityRequest,
	buildCategorySuggestionRequest,
	buildImageQualityRequest,
	callGeminiDecision,
	parseArticleQuality,
	parseCategorySuggestion,
	parseImageQuality,
	uint8ArrayToBase64,
	type DecisionInputBlock,
} from "../lib/gemini-decision";

const MAX_DECISION_IMAGE_BYTES = 5 * 1024 * 1024;

function inferImageMimeFromUrl(url: string): string | null {
	try {
		const pathname = new URL(url).pathname.toLowerCase();
		if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) return "image/jpeg";
		if (pathname.endsWith(".png")) return "image/png";
		if (pathname.endsWith(".webp")) return "image/webp";
		if (pathname.endsWith(".gif")) return "image/gif";
		if (pathname.endsWith(".avif")) return "image/avif";
		return null;
	} catch {
		return null;
	}
}

function decisionUnavailable(
	c: { json: (body: { success: false; error: string }, status: 503) => Response },
) {
	return c.json(
		{
			success: false,
			error:
				"Fitur keputusan AI belum aktif. Tambahkan secret GEMINI_API_KEY pada konfigurasi Worker.",
		},
		503,
	);
}

function isAllowedDecisionR2Key(key: string): boolean {
	if (!isSafeR2Key(key)) return false;
	return (
		key.startsWith("uploads/") ||
		key.startsWith("body/") ||
		key.startsWith("articles/") ||
		key.startsWith("books/covers/")
	);
}

export function aiRoutes(app: Hono<{ Bindings: Env }>) {
	// Generate article summary using Workers AI
	// Protected: requires admin auth + rate limit (prevents billing abuse)
	app.post("/ai/summary", requireAuthCompat, async (c) => {
		try {
			if (!c.env.AI) {
				return bad(
					c,
					"AI tidak tersedia. Pastikan Workers AI sudah dikonfigurasi.",
				);
			}

			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`ai-summary:${ip}`,
				10,
				60,
				"open",
			);
			if (!allowed) {
				return c.json(
					{
						success: false,
						error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit.",
					},
					429,
				);
			}

			const { content, title } = await c.req.json<{
				content: string;
				title?: string;
			}>();

			if (!content || content.trim().length < 50) {
				return bad(c, "Konten artikel terlalu pendek. Minimal 50 karakter.");
			}

			// Strip HTML tags for cleaner input
			const plainText = content
				.replace(/<[^>]*>/g, " ")
				.replace(/\s+/g, " ")
				.trim()
				.substring(0, 3000); // Limit input to ~3000 chars

			const prompt = title
				? `Ringkas artikel "${title}":\n\n${plainText}`
				: `Ringkas artikel ini:\n\n${plainText}`;

			// llama-3.1-8b-instruct (non-fp8) was deprecated 2026-05-30 and now throws
			// 5028 at runtime; fp8 is the drop-in replacement in the same family.
			const response = await c.env.AI.run("@cf/meta/llama-3.1-8b-instruct-fp8", {
				messages: [
					{
						role: "system",
						content:
							'Kamu adalah penulis ringkasan artikel. Tulis HANYA ringkasan dalam 1-2 kalimat (maksimal 150 karakter). JANGAN tulis pengantar seperti "Berikut ringkasan" atau "Artikel ini membahas". Langsung tulis isi ringkasannya saja.',
					},
					{
						role: "user",
						content: prompt,
					},
				],
				max_tokens: 100,
				temperature: 0.7,
			});

			let summary = (response as { response?: string }).response?.trim() || "";

			// Remove common AI prefixes
			const prefixPatterns = [
				/^berikut\s+(adalah\s+)?ringkasan.*?:\s*/i,
				/^ringkasan\s+artikel\s+ini\s*/i,
				/^ringkasan.*?:\s*/i,
				/^artikel\s+ini\s+membahas\s+/i,
				/^artikel\s+ini\s+/i,
				/^["']/,
			];

			for (const pattern of prefixPatterns) {
				summary = summary.replace(pattern, "");
			}

			// Remove trailing quotes if present
			summary = summary.replace(/["']$/, "").trim();

			if (!summary) {
				return bad(c, "Gagal membuat ringkasan. Silakan coba lagi.");
			}

			return ok(c, { summary });
		} catch (error) {
			// 500, not 400: an AI.run failure (deprecated model, quota, outage) is
			// ours, and a 400 here reads as "bad input" in the browser console.
			return internalError(c, "AI summary failed", error);
		}
	});

	// Suggest a category from the categories table via Gemini Decision 1
	app.post("/ai/category-suggest", requireAuthCompat, async (c) => {
		try {
			const apiKey = c.env.GEMINI_API_KEY?.trim();
			if (!apiKey) return decisionUnavailable(c);

			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`ai-category:${ip}`,
				20,
				60,
				"open",
			);
			if (!allowed) {
				return c.json(
					{
						success: false,
						error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit.",
					},
					429,
				);
			}

			const body = await c.req.json<{
				title?: string;
				content?: string;
				contentKind?: "artikel" | "buku";
			}>();
			const title = body.title?.trim() ?? "";
			const content = body.content?.trim() ?? "";
			const contentKind = body.contentKind === "buku" ? "buku" : "artikel";

			if (title.length < 3 && content.length < 20) {
				return bad(
					c,
					"Isi judul atau ringkasan/konten terlebih dahulu untuk meminta saran kategori.",
				);
			}

			const categories = (await categoryStore(c.env).listAll()).map((cat) => cat.name);
			if (categories.length === 0) {
				return bad(
					c,
					"Belum ada kategori tersimpan. Tambahkan kategori terlebih dahulu.",
				);
			}

			const { input, questions, keyToCategory } = buildCategorySuggestionRequest({
				title,
				content,
				categories,
				contentKind,
			});

			const response = await callGeminiDecision({ apiKey, input, questions });
			const suggestion = parseCategorySuggestion({
				answers: response.answers,
				keyToCategory,
			});

			return ok(c, suggestion);
		} catch (error) {
			if (error instanceof DecisionApiError) {
				console.error("[AI CATEGORY SUGGEST]", error.message);
				return c.json(
					{
						success: false,
						error: "Layanan saran kategori sedang bermasalah. Coba lagi sebentar.",
					},
					502,
				);
			}
			return internalError(c, "AI category suggest failed", error);
		}
	});

	// Non-blocking article readiness check before publishing
	app.post("/ai/quality-check/article", requireAuthCompat, async (c) => {
		try {
			const apiKey = c.env.GEMINI_API_KEY?.trim();
			if (!apiKey) return decisionUnavailable(c);

			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`ai-quality-article:${ip}`,
				15,
				60,
				"open",
			);
			if (!allowed) {
				return c.json(
					{
						success: false,
						error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit.",
					},
					429,
				);
			}

			const body = await c.req.json<{
				title?: string;
				author?: string;
				category?: string;
				excerpt?: string;
				content?: string;
				hasImage?: boolean;
			}>();
			const title = body.title?.trim() ?? "";
			const content = body.content?.trim() ?? "";

			if (!title || content.length < 30) {
				return bad(
					c,
					"Judul dan konten artikel (minimal 30 karakter) wajib diisi sebelum pemeriksaan kualitas.",
				);
			}

			const { input, questions } = buildArticleQualityRequest({
				title,
				author: body.author,
				category: body.category,
				excerpt: body.excerpt,
				content,
				hasImage: Boolean(body.hasImage),
			});

			const response = await callGeminiDecision({ apiKey, input, questions });
			return ok(c, parseArticleQuality(response.answers));
		} catch (error) {
			if (error instanceof DecisionApiError) {
				console.error("[AI ARTICLE QUALITY]", error.message);
				return c.json(
					{
						success: false,
						error: "Pemeriksaan kualitas artikel gagal. Coba lagi sebentar.",
					},
					502,
				);
			}
			return internalError(c, "AI article quality check failed", error);
		}
	});

	// Non-blocking image quality gate for gallery items, article covers, and book covers
	app.post("/ai/quality-check/image", requireAuthCompat, async (c) => {
		try {
			const apiKey = c.env.GEMINI_API_KEY?.trim();
			if (!apiKey) return decisionUnavailable(c);

			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`ai-quality-image:${ip}`,
				15,
				60,
				"open",
			);
			if (!allowed) {
				return c.json(
					{
						success: false,
						error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit.",
					},
					429,
				);
			}

			const body = await c.req.json<{
				imageUrl?: string;
				coverKey?: string;
				purpose?: "gallery" | "book_cover" | "article_cover";
				title?: string;
				alt?: string;
			}>();
			const purpose =
				body.purpose === "book_cover" || body.purpose === "article_cover"
					? body.purpose
					: "gallery";

			let imageBlock: DecisionInputBlock | null = null;
			const r2Key = body.coverKey?.trim()
				? body.coverKey.trim()
				: body.imageUrl?.trim()
					? refToR2Key(body.imageUrl.trim())
					: null;

			if (r2Key) {
				if (!isAllowedDecisionR2Key(r2Key)) {
					return bad(c, "Lokasi gambar tidak valid untuk pemeriksaan.");
				}
				if (!c.env.R2_IMAGES) {
					return c.json(
						{ success: false, error: "Penyimpanan R2 belum dikonfigurasi." },
						503,
					);
				}
				const object = await c.env.R2_IMAGES.get(r2Key);
				if (!object) {
					return bad(c, "File gambar tidak ditemukan di penyimpanan.");
				}
				const contentType = object.httpMetadata?.contentType ?? "";
				if (!contentType.startsWith("image/")) {
					return bad(c, "Objek yang dipilih bukan file gambar.");
				}
				if (object.size > MAX_DECISION_IMAGE_BYTES) {
					return bad(c, "Ukuran gambar melebihi batas 5 MB untuk pemeriksaan.");
				}
				const buffer = await object.arrayBuffer();
				imageBlock = {
					type: "image",
					data: uint8ArrayToBase64(new Uint8Array(buffer)),
					mime_type: contentType,
					resolution: "medium",
				};
			} else if (body.imageUrl?.trim()) {
				const rawUrl = body.imageUrl.trim();
				if (!isValidUrl(rawUrl, c.req.header("Host"))) {
					return bad(c, "URL gambar tidak diizinkan untuk pemeriksaan.");
				}
				let parsed: URL;
				try {
					parsed = new URL(rawUrl);
				} catch {
					return bad(c, "Gunakan URL HTTPS publik atau unggah gambar terlebih dahulu.");
				}
				if (
					parsed.protocol !== "https:" ||
					parsed.hostname === "localhost" ||
					parsed.hostname === "127.0.0.1"
				) {
					return bad(
						c,
						"Pemeriksaan URL eksternal hanya mendukung tautan HTTPS publik. Unggah gambar ke penyimpanan terlebih dahulu.",
					);
				}
				const mimeType = inferImageMimeFromUrl(rawUrl);
				if (!mimeType) {
					return bad(
						c,
						"Format gambar URL tidak dikenali. Gunakan JPG, PNG, WebP, GIF, atau AVIF.",
					);
				}
				imageBlock = {
					type: "image",
					uri: rawUrl,
					mime_type: mimeType,
					resolution: "medium",
				};
			}

			if (!imageBlock) {
				return bad(c, "Pilih atau unggah gambar terlebih dahulu sebelum diperiksa.");
			}

			const { input, questions } = buildImageQualityRequest({
				imageBlock,
				purpose,
				title: body.title,
				alt: body.alt,
			});

			const response = await callGeminiDecision({ apiKey, input, questions });
			return ok(c, parseImageQuality(response.answers));
		} catch (error) {
			if (error instanceof DecisionApiError) {
				console.error("[AI IMAGE QUALITY]", error.message);
				return c.json(
					{
						success: false,
						error: "Pemeriksaan kualitas gambar gagal. Coba lagi sebentar.",
					},
					502,
				);
			}
			return internalError(c, "AI image quality check failed", error);
		}
	});
}
