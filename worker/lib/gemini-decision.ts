import type {
	CategorySuggestionResult,
	DecisionCheckStatus,
	ErrorLogCategory,
	ErrorLogTriageResult,
	QualityCheckItem,
	QualityGateOverall,
	QualityGateResult,
} from "@shared/types";

export const DECISION_ENDPOINT =
	"https://generativelanguage.googleapis.com/v1beta/decisions";
export const DECISION_MODEL = "gemini-decision-1";
export const DECISION_TIMEOUT_MS = 15_000;

export const NOUL_YES_THRESHOLD = 0.7;
export const NOUL_NO_THRESHOLD = 0.3;
export const CHOICE_AMBIGUITY_GAP = 0.25;
export const MAX_CHOICE_CATEGORIES = 254;
export const MAX_DECISION_TEXT_CHARS = 4_000;

export const ERROR_LOG_CATEGORIES: readonly ErrorLogCategory[] = [
	"pdf_reader",
	"network",
	"auth",
	"ui_bug",
	"third_party",
	"other",
] as const;

export type DecisionInputBlock =
	| { type: "text"; text: string }
	| {
			type: "image";
			data?: string;
			uri?: string;
			mime_type: string;
			resolution?: "low" | "medium" | "high" | "ultra_high";
	  };

export type DecisionQuestion =
	| {
			type: "noul";
			instructions: string;
			criteria: {
				true_description: string;
				false_description: string;
			};
	  }
	| {
			type: "choice";
			instructions: string;
			criteria: Record<string, string>;
	  }
	| {
			type: "score";
			instructions: string;
			criteria: string[];
	  };

export interface DecisionNoulAnswer {
	type: "noul";
	noul: number;
	confidence: number;
}

export interface DecisionChoiceAnswer {
	type: "choice";
	choice: string;
	probabilities: Record<string, number>;
	confidence: number;
}

export interface DecisionScoreAnswer {
	type: "score";
	score: number;
	probabilities?: Record<string, number>;
	legend?: Record<string, string>;
}

export type DecisionAnswer =
	| DecisionNoulAnswer
	| DecisionChoiceAnswer
	| DecisionScoreAnswer;

export interface DecisionResponse {
	answers: Record<string, DecisionAnswer>;
	usage?: {
		total_input_tokens?: number;
		total_output_tokens?: number;
	};
}

export class DecisionApiError extends Error {
	constructor(
		message: string,
		readonly status?: number,
	) {
		super(message);
		this.name = "DecisionApiError";
	}
}

export type NoulBand = "yes" | "no" | "unsettled";

export function classifyNoul(probability: number): NoulBand {
	if (probability > NOUL_YES_THRESHOLD) return "yes";
	if (probability < NOUL_NO_THRESHOLD) return "no";
	return "unsettled";
}

export function isChoiceAmbiguous(
	probabilities: Record<string, number>,
): boolean {
	const sorted = Object.values(probabilities).sort((a, b) => b - a);
	if (sorted.length < 2) return false;
	return sorted[0] - sorted[1] < CHOICE_AMBIGUITY_GAP;
}

export function stripHtmlForDecision(
	raw: string,
	maxChars = MAX_DECISION_TEXT_CHARS,
): string {
	return raw
		.replace(/<script[\s\S]*?<\/script>/gi, " ")
		.replace(/<style[\s\S]*?<\/style>/gi, " ")
		.replace(/<[^>]*>/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, maxChars);
}

const BASE64_ALPHABET =
	"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Pure-JS base64 encoder safe in both Workers and Node without Buffer/btoa limits. */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
	let output = "";
	for (let i = 0; i < bytes.length; i += 3) {
		const b0 = bytes[i];
		const hasB1 = i + 1 < bytes.length;
		const hasB2 = i + 2 < bytes.length;
		const b1 = hasB1 ? bytes[i + 1] : 0;
		const b2 = hasB2 ? bytes[i + 2] : 0;

		output += BASE64_ALPHABET[b0 >> 2];
		output += BASE64_ALPHABET[((b0 & 3) << 4) | (b1 >> 4)];
		output += hasB1 ? BASE64_ALPHABET[((b1 & 15) << 2) | (b2 >> 6)] : "=";
		output += hasB2 ? BASE64_ALPHABET[b2 & 63] : "=";
	}
	return output;
}

export async function callGeminiDecision({
	apiKey,
	input,
	questions,
	fetchImpl = fetch,
}: {
	apiKey: string;
	input: string | DecisionInputBlock[];
	questions: Record<string, DecisionQuestion>;
	fetchImpl?: typeof fetch;
}): Promise<DecisionResponse> {
	const trimmedKey = apiKey.trim();
	if (!trimmedKey) {
		throw new DecisionApiError("GEMINI_API_KEY belum dikonfigurasi");
	}

	const res = await fetchImpl(DECISION_ENDPOINT, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"x-goog-api-key": trimmedKey,
		},
		body: JSON.stringify({
			model: DECISION_MODEL,
			input,
			questions,
		}),
		signal: AbortSignal.timeout(DECISION_TIMEOUT_MS),
	});

	const json = (await res.json().catch(() => null)) as
		| (DecisionResponse & { error?: { code?: number | string; message?: string } })
		| null;

	if (!res.ok) {
		const detail = json?.error?.message ?? "no body";
		throw new DecisionApiError(
			`Decision API HTTP ${res.status}: ${detail}`,
			res.status,
		);
	}

	if (!json || typeof json.answers !== "object" || json.answers === null) {
		throw new DecisionApiError("Respons Decision API tidak valid", res.status);
	}

	return json;
}

function getNoul(answers: Record<string, DecisionAnswer>, key: string): number {
	const answer = answers[key];
	if (!answer || answer.type !== "noul" || typeof answer.noul !== "number") {
		throw new DecisionApiError(`Jawaban noul "${key}" tidak tersedia`);
	}
	return Math.min(1, Math.max(0, answer.noul));
}

function getChoice(
	answers: Record<string, DecisionAnswer>,
	key: string,
): DecisionChoiceAnswer {
	const answer = answers[key];
	if (
		!answer ||
		answer.type !== "choice" ||
		typeof answer.choice !== "string" ||
		!answer.probabilities
	) {
		throw new DecisionApiError(`Jawaban choice "${key}" tidak tersedia`);
	}
	return answer;
}

function getScore(answers: Record<string, DecisionAnswer>, key: string): number {
	const answer = answers[key];
	if (!answer || answer.type !== "score" || typeof answer.score !== "number") {
		throw new DecisionApiError(`Jawaban score "${key}" tidak tersedia`);
	}
	return answer.score;
}

function positiveCheckStatus(probability: number): DecisionCheckStatus {
	const band = classifyNoul(probability);
	if (band === "yes") return "pass";
	if (band === "no") return "fail";
	return "warn";
}

function negativeCheckStatus(probability: number): DecisionCheckStatus {
	const band = classifyNoul(probability);
	if (band === "no") return "pass";
	if (band === "yes") return "fail";
	return "warn";
}

function resolveOverallQuality(
	checks: QualityCheckItem[],
	score: number,
): QualityGateOverall {
	if (checks.some((item) => item.status === "fail") || score < 0.8) {
		return "not_ready";
	}
	if (checks.some((item) => item.status === "warn") || score < 1.4) {
		return "review";
	}
	return "ready";
}

export function buildErrorTriageRequest(log: {
	message: string;
	source?: string | null;
	url?: string | null;
	severity?: string | null;
	stack?: string | null;
	componentStack?: string | null;
	userAgent?: string | null;
}): { input: string; questions: Record<string, DecisionQuestion> } {
	const state = {
		message: log.message.slice(0, 1200),
		source: log.source ?? null,
		url: log.url ?? null,
		severity: log.severity ?? "error",
		stack: log.stack ? log.stack.slice(0, 1200) : null,
		componentStack: log.componentStack
			? log.componentStack.slice(0, 500)
			: null,
		userAgent: log.userAgent ? log.userAgent.slice(0, 240) : null,
	};

	return {
		input: JSON.stringify(state),
		questions: {
			category: {
				type: "choice",
				instructions:
					"Berdasarkan field JSON error log (message, source, url, stack, componentStack), kategori akar masalah mana yang paling tepat?",
				criteria: {
					auth: "Kegagalan login, sesi kedaluwarsa, CSRF, 401/403, atau otorisasi admin.",
					network:
						"Kegagalan koneksi, fetch gagal, timeout, CORS, offline, atau respons HTTP 5xx/502/503 jaringan.",
					other:
						"Tidak termasuk kategori auth, network, pdf_reader, third_party, atau ui_bug.",
					pdf_reader:
						"Kesalahan terkait pembaca buku PDF, pdf.js, flipbook, envelope NDHARMA, atau penyimpanan offline buku.",
					third_party:
						"Kesalahan dari layanan atau skrip eksternal seperti Disqus, TinyMCE, reCAPTCHA, Google Fonts, analitik Cloudflare, atau ekstensi browser.",
					ui_bug:
						"Bug rendering React, TypeError/ReferenceError di komponen antarmuka, state error, atau boundary aplikasi sendiri.",
				},
			},
			urgency: {
				type: "score",
				instructions:
					"Seberapa mendesak error ini perlu ditangani berdasarkan dampak pada pengguna situs Pura Ngesti Dharma?",
				criteria: [
					"Rendah: kosmetik, pesan minor, atau gangguan dari ekstensi/skrip pihak ketiga yang tidak menghambat fitur utama.",
					"Sedang: gangguan parsial pada halaman atau aksi non-kritis yang masih punya jalan alternatif.",
					"Tinggi: fitur inti seperti membaca buku, memuat artikel, atau mengunggah konten admin terganggu bagi banyak pengguna.",
					"Kritis: aplikasi crash total, halaman tidak bisa diakses, kegagalan server luas, atau risiko kehilangan data.",
				],
			},
			is_app_bug: {
				type: "noul",
				instructions:
					"Apakah error ini berasal dari kode aplikasi kita sendiri dan bukan dari ekstensi browser, adblocker, atau gangguan jaringan pengguna?",
				criteria: {
					true_description:
						"Stack trace, URL, atau pesan jelas menunjukkan kesalahan pada kode frontend atau worker kita.",
					false_description:
						"Error berasal dari skrip eksternal, ekstensi browser, pemblokir iklan, atau koneksi pengguna.",
				},
			},
		},
	};
}

export function parseErrorTriage(
	answers: Record<string, DecisionAnswer>,
	updatedAt = new Date().toISOString(),
): ErrorLogTriageResult {
	const categoryAnswer = getChoice(answers, "category");
	const rawCategory = categoryAnswer.choice;
	const category: ErrorLogCategory = (
		ERROR_LOG_CATEGORIES as readonly string[]
	).includes(rawCategory)
		? (rawCategory as ErrorLogCategory)
		: "other";
	const urgency = Math.min(3, Math.max(0, Number(getScore(answers, "urgency").toFixed(2))));
	const isAppBug = Number(getNoul(answers, "is_app_bug").toFixed(3));
	const ambiguous = isChoiceAmbiguous(categoryAnswer.probabilities);

	return {
		category,
		urgency,
		ambiguous,
		isAppBug,
		updatedAt,
	};
}

export function buildCategorySuggestionRequest({
	title,
	content,
	categories,
	contentKind,
}: {
	title: string;
	content: string;
	categories: string[];
	contentKind: "artikel" | "buku";
}): {
	input: string;
	questions: Record<string, DecisionQuestion>;
	keyToCategory: Record<string, string>;
} {
	const limitedCategories = categories
		.map((name) => name.trim())
		.filter((name) => name.length > 0)
		.slice(0, MAX_CHOICE_CATEGORIES);

	const criteria: Record<string, string> = {
		other: "Tidak cocok dengan kategori mana pun yang tersedia.",
	};
	const keyToCategory: Record<string, string> = {};

	for (const [index, name] of limitedCategories.entries()) {
		const key = `cat_${String(index).padStart(3, "0")}`;
		keyToCategory[key] = name;
		criteria[key] = `Kategori "${name}" untuk ${contentKind} situs Pura Ngesti Dharma.`;
	}

	const input = JSON.stringify({
		jenis: contentKind,
		judul: title.trim().slice(0, 300),
		isi: stripHtmlForDecision(content, 2500),
	});

	return {
		input,
		keyToCategory,
		questions: {
			category_choice: {
				type: "choice",
				instructions: `Pilih satu kategori yang paling sesuai untuk ${contentKind} berdasarkan field judul dan isi.`,
				criteria,
			},
			fits_existing: {
				type: "noul",
				instructions: `Apakah ${contentKind} ini cocok dengan salah satu kategori yang tersedia: ${limitedCategories.join(", ")}?`,
				criteria: {
					true_description:
						"Topik utama jelas sesuai dengan minimal satu kategori pada daftar.",
					false_description:
						"Topik di luar semua kategori pada daftar atau informasi terlalu minim untuk menentukan kategori.",
				},
			},
		},
	};
}

export function parseCategorySuggestion({
	answers,
	keyToCategory,
}: {
	answers: Record<string, DecisionAnswer>;
	keyToCategory: Record<string, string>;
}): CategorySuggestionResult {
	const choiceAnswer = getChoice(answers, "category_choice");
	const fitsProbability = Number(getNoul(answers, "fits_existing").toFixed(3));
	const ambiguousChoice = isChoiceAmbiguous(choiceAnswer.probabilities);

	const options = Object.entries(choiceAnswer.probabilities)
		.filter(([key]) => key in keyToCategory)
		.map(([key, probability]) => ({
			category: keyToCategory[key],
			probability: Number(probability.toFixed(3)),
		}))
		.sort((a, b) => b.probability - a.probability)
		.slice(0, 3);

	if (
		choiceAnswer.choice === "other" ||
		!(choiceAnswer.choice in keyToCategory) ||
		classifyNoul(fitsProbability) === "no"
	) {
		return {
			status: "no_match",
			suggestedCategory: null,
			fitsProbability,
			ambiguous: false,
			options,
		};
	}

	const topCategory = keyToCategory[choiceAnswer.choice];
	const isAmbiguous =
		ambiguousChoice || classifyNoul(fitsProbability) !== "yes";

	return {
		status: isAmbiguous ? "ambiguous" : "suggested",
		suggestedCategory: topCategory,
		fitsProbability,
		ambiguous: isAmbiguous,
		options,
	};
}

export function buildArticleQualityRequest(article: {
	title: string;
	author?: string;
	category?: string;
	excerpt?: string;
	content: string;
	hasImage: boolean;
}): { input: string; questions: Record<string, DecisionQuestion> } {
	const plainContent = stripHtmlForDecision(article.content, MAX_DECISION_TEXT_CHARS);
	const wordCount = plainContent ? plainContent.split(/\s+/).length : 0;

	const input = JSON.stringify({
		judul: article.title.trim().slice(0, 300),
		penulis: article.author?.trim().slice(0, 120) || null,
		kategori: article.category?.trim().slice(0, 120) || null,
		ringkasan: article.excerpt?.trim().slice(0, 600) || null,
		adaGambarSampul: article.hasImage,
		jumlahKataCuplikan: wordCount,
		cuplikanIsi: plainContent,
	});

	return {
		input,
		questions: {
			is_complete: {
				type: "noul",
				instructions:
					"Apakah isi artikel pada field cuplikanIsi terasa utuh dan selesai dibaca (bukan potongan kalimat atau catatan kasar)?",
				criteria: {
					true_description:
						"Paragraf terbaca utuh dengan ide lengkap dan penutup yang wajar.",
					false_description:
						"Teks terlalu singkat, terpotong di tengah kalimat, atau berupa poin catatan kasar.",
				},
			},
			excerpt_matches: {
				type: "noul",
				instructions:
					"Apakah field ringkasan akurat menggambarkan topik pada field judul dan cuplikanIsi?",
				criteria: {
					true_description:
						"Ringkasan sejalan dengan pokok bahasan judul dan isi artikel.",
					false_description:
						"Ringkasan kosong, tidak nyambung, atau bertentangan dengan isi artikel.",
				},
			},
			has_placeholder_text: {
				type: "noul",
				instructions:
					"Apakah judul, ringkasan, atau cuplikanIsi mengandung teks sementara seperti lorem ipsum, TODO, TBD, XXX, atau penanda draf?",
				criteria: {
					true_description:
						"Terdapat teks pengisi sementara, tanda belum selesai, atau catatan internal editor.",
					false_description:
						"Tidak ada teks sementara atau catatan internal; seluruh teks siap dibaca publik.",
				},
			},
			is_appropriate_tone: {
				type: "noul",
				instructions:
					"Apakah bahasa artikel sopan, rapi, dan pantas dipublikasikan di situs keagamaan Pura Ngesti Dharma?",
				criteria: {
					true_description:
						"Bahasa sopan, jelas, dan selaras dengan konteks informasi atau spiritual.",
					false_description:
						"Bahasa kasar, mengandung ujaran kebencian, spam, atau sangat tidak rapi.",
				},
			},
			readiness_score: {
				type: "score",
				instructions:
					"Seberapa siap artikel ini dipublikasikan ke halaman publik berdasarkan semua field JSON?",
				criteria: [
					"Belum siap: ada kekurangan besar seperti placeholder, teks belum selesai, atau ringkasan tidak sesuai.",
					"Perlu tinjauan: sebagian besar sudah baik tetapi ada bagian minor yang sebaiknya dicek ulang editor.",
					"Siap terbit: artikel utuh, sopan, ringkasan selaras, dan bebas teks sementara.",
				],
			},
		},
	};
}

export function parseArticleQuality(
	answers: Record<string, DecisionAnswer>,
): QualityGateResult {
	const completeProb = getNoul(answers, "is_complete");
	const excerptProb = getNoul(answers, "excerpt_matches");
	const placeholderProb = getNoul(answers, "has_placeholder_text");
	const toneProb = getNoul(answers, "is_appropriate_tone");
	const score = Number(
		Math.min(2, Math.max(0, getScore(answers, "readiness_score"))).toFixed(2),
	);

	const checks: QualityCheckItem[] = [
		{
			id: "is_complete",
			label: "Kelengkapan isi",
			status: positiveCheckStatus(completeProb),
			probability: Number(completeProb.toFixed(3)),
			detail:
				positiveCheckStatus(completeProb) === "pass"
					? "Isi artikel tampak utuh dan selesai."
					: positiveCheckStatus(completeProb) === "fail"
						? "Isi artikel tampak belum selesai atau terlalu pendek."
						: "Perlu dicek manual apakah alur isi sudah lengkap.",
		},
		{
			id: "excerpt_matches",
			label: "Kesesuaian ringkasan",
			status: positiveCheckStatus(excerptProb),
			probability: Number(excerptProb.toFixed(3)),
			detail:
				positiveCheckStatus(excerptProb) === "pass"
					? "Ringkasan sejalan dengan judul dan isi."
					: positiveCheckStatus(excerptProb) === "fail"
						? "Ringkasan kurang sesuai atau belum mencerminkan isi."
						: "Kesesuaian ringkasan perlu ditinjau ulang.",
		},
		{
			id: "no_placeholder",
			label: "Bebas teks sementara",
			status: negativeCheckStatus(placeholderProb),
			probability: Number((1 - placeholderProb).toFixed(3)),
			detail:
				negativeCheckStatus(placeholderProb) === "pass"
					? "Tidak terdeteksi lorem ipsum, TODO, atau catatan draf."
					: negativeCheckStatus(placeholderProb) === "fail"
						? "Terdeteksi indikasi teks sementara atau penanda draf."
						: "Pastikan tidak ada catatan internal yang tertinggal.",
		},
		{
			id: "appropriate_tone",
			label: "Kesesuaian bahasa",
			status: positiveCheckStatus(toneProb),
			probability: Number(toneProb.toFixed(3)),
			detail:
				positiveCheckStatus(toneProb) === "pass"
					? "Bahasa sopan dan layak tayang."
					: positiveCheckStatus(toneProb) === "fail"
						? "Nada bahasa kurang pantas atau terlihat seperti spam."
						: "Perlu tinjauan singkat pada gaya bahasa.",
		},
	];

	return {
		overall: resolveOverallQuality(checks, score),
		score,
		maxScore: 2,
		checks,
	};
}

export function buildImageQualityRequest({
	imageBlock,
	purpose,
	title,
	alt,
}: {
	imageBlock: DecisionInputBlock;
	purpose: "gallery" | "book_cover" | "article_cover";
	title?: string;
	alt?: string;
}): {
	input: DecisionInputBlock[];
	questions: Record<string, DecisionQuestion>;
} {
	const purposeLabel =
		purpose === "book_cover"
			? "sampul buku digital"
			: purpose === "article_cover"
				? "gambar sampul artikel"
				: "foto dokumentasi galeri";

	const contextText = JSON.stringify({
		tujuan: purposeLabel,
		judul: title?.trim().slice(0, 200) || null,
		teksAlt: alt?.trim().slice(0, 300) || null,
	});

	return {
		input: [{ type: "text", text: contextText }, imageBlock],
		questions: {
			is_sharp: {
				type: "noul",
				instructions:
					"Apakah gambar terlihat cukup tajam dan jelas untuk ditampilkan di web (tidak buram parah, tidak pecah piksel ekstrem, dan tidak terlalu gelap)?",
				criteria: {
					true_description:
						"Subjek utama jelas, pencahayaan wajar, dan ketajaman memadai untuk web.",
					false_description:
						"Gambar buram parah, sangat gelap, pecah ekstrem, atau sulit dikenali.",
				},
			},
			is_oriented_correctly: {
				type: "noul",
				instructions:
					"Apakah orientasi gambar sudah benar (tegak lurus sesuai objek aslinya, tidak terbalik atau miring 90/180 derajat)?",
				criteria: {
					true_description: "Objek, bangunan, atau teks berada dalam posisi tegak normal.",
					false_description: "Gambar tampak miring 90 derajat atau terbalik 180 derajat.",
				},
			},
			is_relevant: {
				type: "noul",
				instructions: `Apakah gambar ini relevan dan layak sebagai ${purposeLabel} untuk situs Pura Ngesti Dharma sesuai konteks judul dan teksAlt?`,
				criteria: {
					true_description:
						"Visual pantas dan sesuai dengan konteks kegiatan, dokumentasi, artikel, atau buku.",
					false_description:
						"Gambar tampak salah unggah, tidak sesuai keterangan, atau tidak pantas.",
				},
			},
			visual_quality: {
				type: "score",
				instructions: `Nilai kelayakan visual gambar ini sebagai ${purposeLabel} di situs web.`,
				criteria: [
					"Kualitas rendah: buram, miring/terbalik, gelap, atau tidak layak tampil.",
					"Cukup layak: dapat dipakai tetapi pencahayaan, komposisi, atau ketajamannya kurang optimal.",
					"Baik: tajam, tegak, relevan, dan layak langsung dipublikasikan.",
				],
			},
		},
	};
}

export function parseImageQuality(
	answers: Record<string, DecisionAnswer>,
): QualityGateResult {
	const sharpProb = getNoul(answers, "is_sharp");
	const orientationProb = getNoul(answers, "is_oriented_correctly");
	const relevantProb = getNoul(answers, "is_relevant");
	const score = Number(
		Math.min(2, Math.max(0, getScore(answers, "visual_quality"))).toFixed(2),
	);

	const checks: QualityCheckItem[] = [
		{
			id: "is_sharp",
			label: "Ketajaman & pencahayaan",
			status: positiveCheckStatus(sharpProb),
			probability: Number(sharpProb.toFixed(3)),
			detail:
				positiveCheckStatus(sharpProb) === "pass"
					? "Gambar cukup tajam dan jelas."
					: positiveCheckStatus(sharpProb) === "fail"
						? "Gambar tampak buram, pecah, atau terlalu gelap."
						: "Perlu dicek ulang ketajaman gambar pada ukuran penuh.",
		},
		{
			id: "is_oriented_correctly",
			label: "Orientasi gambar",
			status: positiveCheckStatus(orientationProb),
			probability: Number(orientationProb.toFixed(3)),
			detail:
				positiveCheckStatus(orientationProb) === "pass"
					? "Posisi gambar terlihat tegak normal."
					: positiveCheckStatus(orientationProb) === "fail"
						? "Gambar tampak miring atau terbalik."
						: "Pastikan orientasi gambar sudah sesuai.",
		},
		{
			id: "is_relevant",
			label: "Relevansi dengan konteks",
			status: positiveCheckStatus(relevantProb),
			probability: Number(relevantProb.toFixed(3)),
			detail:
				positiveCheckStatus(relevantProb) === "pass"
					? "Visual selaras dengan konteks dan keterangan."
					: positiveCheckStatus(relevantProb) === "fail"
						? "Gambar berpotensi salah unggah atau tidak relevan."
						: "Tinjau kecocokan gambar dengan judul/teks alt.",
		},
	];

	return {
		overall: resolveOverallQuality(checks, score),
		score,
		maxScore: 2,
		checks,
	};
}
