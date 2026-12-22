// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
	DECISION_ENDPOINT,
	DecisionApiError,
	buildArticleQualityRequest,
	buildCategorySuggestionRequest,
	buildErrorTriageRequest,
	buildImageQualityRequest,
	callGeminiDecision,
	classifyNoul,
	isChoiceAmbiguous,
	parseArticleQuality,
	parseCategorySuggestion,
	parseErrorTriage,
	parseImageQuality,
	stripHtmlForDecision,
	uint8ArrayToBase64,
} from "../lib/gemini-decision";

describe("gemini-decision helpers", () => {
	it("classifies noul probabilities using 0.3 / 0.7 bands", () => {
		expect(classifyNoul(0.71)).toBe("yes");
		expect(classifyNoul(0.7)).toBe("unsettled");
		expect(classifyNoul(0.5)).toBe("unsettled");
		expect(classifyNoul(0.3)).toBe("unsettled");
		expect(classifyNoul(0.29)).toBe("no");
	});

	it("flags choices as ambiguous when top two options are closer than 0.25", () => {
		expect(isChoiceAmbiguous({ a: 0.48, b: 0.32, c: 0.2 })).toBe(true);
		expect(isChoiceAmbiguous({ a: 0.65, b: 0.25, c: 0.1 })).toBe(false);
		expect(isChoiceAmbiguous({ only: 1 })).toBe(false);
	});

	it("strips html tags and encodes binary bytes to base64 accurately", () => {
		expect(stripHtmlForDecision("<p>Om <b>Swastyastu</b></p><script>bad()</script>")).toBe(
			"Om Swastyastu",
		);
		const raw = new TextEncoder().encode("Dharma!");
		expect(uint8ArrayToBase64(raw)).toBe(Buffer.from(raw).toString("base64"));
	});

	it("throws DecisionApiError on non-2xx responses instead of pretending false", async () => {
		const fetchImpl = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ error: { message: "quota exceeded" } }), {
				status: 429,
				headers: { "content-type": "application/json" },
			}),
		);

		await expect(
			callGeminiDecision({
				apiKey: "test-key",
				input: "hello",
				questions: {
					check: {
						type: "noul",
						instructions: "Is this valid?",
						criteria: { true_description: "Yes", false_description: "No" },
					},
				},
				fetchImpl: fetchImpl as unknown as typeof fetch,
			}),
		).rejects.toThrow(DecisionApiError);

		expect(fetchImpl).toHaveBeenCalledWith(
			DECISION_ENDPOINT,
			expect.objectContaining({
				method: "POST",
				headers: expect.objectContaining({ "x-goog-api-key": "test-key" }),
			}),
		);
	});

	it("parses error triage results and marks close categories ambiguous", () => {
		const req = buildErrorTriageRequest({
			message: "NDHARMA envelope invalid",
			source: "pdf-reader",
			url: "/buku/kidung",
		});
		expect(req.questions.category.type).toBe("choice");
		expect("other" in req.questions.category.criteria).toBe(true);
		expect("none_of_the_above" in req.questions.category.criteria).toBe(false);

		const triage = parseErrorTriage(
			{
				category: {
					type: "choice",
					choice: "pdf_reader",
					probabilities: { pdf_reader: 0.52, network: 0.35, other: 0.13 },
					confidence: 0.4,
				},
				urgency: { type: "score", score: 2.345 },
				is_app_bug: { type: "noul", noul: 0.88, confidence: 0.9 },
			},
			"2026-12-22T04:00:00.000Z",
		);

		expect(triage).toEqual({
			category: "pdf_reader",
			urgency: 2.35,
			ambiguous: true,
			isAppBug: 0.88,
			updatedAt: "2026-12-22T04:00:00.000Z",
		});
	});

	it("distinguishes suggested, ambiguous, and no_match category suggestions", () => {
		const { keyToCategory } = buildCategorySuggestionRequest({
			title: "Upacara Purnama",
			content: "Tata cara persembahyangan Purnama di pura.",
			categories: ["Filosofi", "Upacara"],
			contentKind: "artikel",
		});

		const suggested = parseCategorySuggestion({
			keyToCategory,
			answers: {
				category_choice: {
					type: "choice",
					choice: "cat_001",
					probabilities: { cat_000: 0.1, cat_001: 0.85, other: 0.05 },
					confidence: 0.9,
				},
				fits_existing: { type: "noul", noul: 0.92, confidence: 0.9 },
			},
		});
		expect(suggested.status).toBe("suggested");
		expect(suggested.suggestedCategory).toBe("Upacara");

		const ambiguous = parseCategorySuggestion({
			keyToCategory,
			answers: {
				category_choice: {
					type: "choice",
					choice: "cat_000",
					probabilities: { cat_000: 0.46, cat_001: 0.41, other: 0.13 },
					confidence: 0.5,
				},
				fits_existing: { type: "noul", noul: 0.82, confidence: 0.8 },
			},
		});
		expect(ambiguous.status).toBe("ambiguous");
		expect(ambiguous.options.map((item) => item.category)).toEqual([
			"Filosofi",
			"Upacara",
		]);

		const noMatch = parseCategorySuggestion({
			keyToCategory,
			answers: {
				category_choice: {
					type: "choice",
					choice: "other",
					probabilities: { cat_000: 0.1, cat_001: 0.1, other: 0.8 },
					confidence: 0.8,
				},
				fits_existing: { type: "noul", noul: 0.2, confidence: 0.8 },
			},
		});
		expect(noMatch.status).toBe("no_match");
		expect(noMatch.suggestedCategory).toBeNull();
	});

	it("inverts placeholder check positively when evaluating article quality", () => {
		const req = buildArticleQualityRequest({
			title: "Makna Galungan",
			excerpt: "Penjelasan makna kemenangan dharma.",
			content: "<p>Galungan memperingati kemenangan dharma melawan adharma.</p>",
			hasImage: true,
		});
		expect(req.questions.has_placeholder_text.type).toBe("noul");

		const result = parseArticleQuality({
			is_complete: { type: "noul", noul: 0.9, confidence: 0.9 },
			excerpt_matches: { type: "noul", noul: 0.85, confidence: 0.8 },
			has_placeholder_text: { type: "noul", noul: 0.82, confidence: 0.9 },
			is_appropriate_tone: { type: "noul", noul: 0.95, confidence: 0.9 },
			readiness_score: { type: "score", score: 1.1 },
		});

		expect(result.overall).toBe("not_ready");
		expect(result.checks.find((item) => item.id === "no_placeholder")?.status).toBe(
			"fail",
		);
	});

	it("evaluates image quality checks and produces ready verdict when all pass", () => {
		const req = buildImageQualityRequest({
			imageBlock: { type: "image", data: "YWJj", mime_type: "image/webp" },
			purpose: "book_cover",
			title: "Kidung Suci",
			alt: "Sampul buku Kidung Suci",
		});
		expect(req.input).toHaveLength(2);

		const result = parseImageQuality({
			is_sharp: { type: "noul", noul: 0.91, confidence: 0.9 },
			is_oriented_correctly: { type: "noul", noul: 0.97, confidence: 0.95 },
			is_relevant: { type: "noul", noul: 0.84, confidence: 0.8 },
			visual_quality: { type: "score", score: 1.85 },
		});

		expect(result.overall).toBe("ready");
		expect(result.checks.every((item) => item.status === "pass")).toBe(true);
	});
});
