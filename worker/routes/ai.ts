import { Hono } from "hono";
import { Env, ok, bad, internalError, checkRateLimit } from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";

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
}
