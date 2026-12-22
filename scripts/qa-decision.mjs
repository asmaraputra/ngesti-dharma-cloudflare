#!/usr/bin/env node
// Local screenshot QA tool powered by Gemini Decision 1.
// Usage:
//   node scripts/qa-decision.mjs --image path/to/screenshot.png --context "Home desktop 1440px"
//   node scripts/qa-decision.mjs --image path/to/screenshot.png --dry-run
//   GEMINI_API_KEY=... bun run qa:screenshot -- --image path/to/shot.png --json

import { readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/decisions";
const MODEL = "gemini-decision-1";
const YES_THRESHOLD = 0.7;
const NO_THRESHOLD = 0.3;

const MIME_BY_EXT = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif": "image/gif",
	".avif": "image/avif",
};

const VALID_RESOLUTIONS = new Set(["low", "medium", "high", "ultra_high"]);

function printHelp() {
	console.log(`QA Screenshot lokal dengan Gemini Decision 1

Pemakaian:
  node scripts/qa-decision.mjs --image <file> [opsi]

Opsi:
  --image <file>       Path file screenshot lokal (png, jpg, webp, gif, avif)
  --context <teks>     Konteks halaman/viewport, mis. "BookReader mobile 390px"
  --resolution <level> low | medium | high | ultra_high (default: medium)
  --json               Cetak output JSON mentah
  --dry-run            Validasi file dan tampilkan ringkasan payload tanpa memanggil API
  --help               Tampilkan bantuan ini`);
}

function parseArgs(argv) {
	const args = {
		image: "",
		context: "",
		resolution: "medium",
		json: false,
		dryRun: false,
		help: false,
	};

	for (let i = 0; i < argv.length; i += 1) {
		const token = argv[i];
		if (token === "--help" || token === "-h") args.help = true;
		else if (token === "--json") args.json = true;
		else if (token === "--dry-run") args.dryRun = true;
		else if (token === "--image") args.image = argv[++i] ?? "";
		else if (token === "--context") args.context = argv[++i] ?? "";
		else if (token === "--resolution") args.resolution = argv[++i] ?? "";
		else throw new Error(`Opsi tidak dikenal: ${token}`);
	}
	return args;
}

function findApiKey() {
	if (process.env.GEMINI_API_KEY?.trim()) {
		return process.env.GEMINI_API_KEY.trim();
	}
	if (process.env.APPDATA) {
		const sharedPath = join(
			process.env.APPDATA,
			"OpenBot",
			"agent-api-keys",
			".vault",
			"GEMINI_API_KEY",
		);
		try {
			return readFileSync(sharedPath, "utf8").trim();
		} catch {
			// Fall through to error below.
		}
	}
	throw new Error(
		"GEMINI_API_KEY belum tersedia di environment maupun vault lokal OpenBot.",
	);
}

function buildPayload({ imagePath, context, resolution, mimeType, bytes }) {
	const state = JSON.stringify({
		aplikasi: "Pura Ngesti Dharma",
		file: imagePath,
		konteks: context || "Tangkapan layar antarmuka web atau pembaca buku PDF",
	});

	return {
		model: MODEL,
		input: [
			{ type: "text", text: state },
			{
				type: "image",
				data: bytes.toString("base64"),
				mime_type: mimeType,
				resolution,
			},
		],
		questions: {
			has_clipped_text: {
				type: "noul",
				instructions:
					"Apakah ada teks yang terpotong, meluap keluar kotak, atau saling bertumpuk pada screenshot ini?",
				criteria: {
					true_description:
						"Ada huruf, kata, label tombol, atau judul yang terpotong atau bertabrakan dengan elemen lain.",
					false_description:
						"Semua teks yang terlihat terbaca utuh di dalam wadahnya masing-masing.",
				},
			},
			has_broken_layout: {
				type: "noul",
				instructions:
					"Apakah ada tata letak yang rusak jelas seperti elemen bergeser ekstrem, scroll horizontal tidak wajar, atau komponen tumpang tindih?",
				criteria: {
					true_description:
						"Susunan komponen jelas rusak, bertabrakan, atau keluar dari batas layar secara tidak sengaja.",
					false_description:
						"Susunan grid, header, konten, dan tombol terlihat rapi dan proporsional.",
				},
			},
			has_missing_media: {
				type: "noul",
				instructions:
					"Apakah ada gambar rusak, ikon kosong, atau area media/halaman buku yang gagal dimuat?",
				criteria: {
					true_description:
						"Terlihat ikon broken image, kotak kosong yang seharusnya berisi foto/PDF, atau error loading media.",
					false_description:
						"Seluruh foto, sampul, ikon, atau halaman dokumen yang tampak ter-render dengan benar.",
				},
			},
			has_low_contrast: {
				type: "noul",
				instructions:
					"Apakah ada teks penting yang sulit dibaca karena kontras warna terhadap latar terlalu rendah?",
				criteria: {
					true_description:
						"Teks menyatu dengan latar sehingga sulit dibaca dengan cepat.",
					false_description:
						"Teks utama, tautan, dan tombol memiliki kontras yang cukup jelas.",
				},
			},
			overall_polish: {
				type: "score",
				instructions:
					"Nilai kerapian visual antarmuka pada screenshot ini secara keseluruhan.",
				criteria: [
					"Buruk: ada cacat visual nyata yang mengganggu pembacaan atau fungsi.",
					"Perlu perbaikan kecil: dapat dipakai namun ada detail tata letak, jarak, atau kontras yang kurang rapi.",
					"Baik: visual bersih, terbaca, proporsional, dan siap digunakan.",
				],
			},
		},
	};
}

function classifyIssue(prob) {
	if (prob > YES_THRESHOLD) return "FAIL";
	if (prob >= NO_THRESHOLD) return "WARN";
	return "PASS";
}

function printReport(response, latencyMs) {
	const checks = [
		["Teks terpotong/tumpuk", response.answers.has_clipped_text?.noul],
		["Tata letak rusak", response.answers.has_broken_layout?.noul],
		["Media gagal dimuat", response.answers.has_missing_media?.noul],
		["Kontras rendah", response.answers.has_low_contrast?.noul],
	];

	let hasFailure = false;
	console.log(`Hasil QA Gemini Decision 1 (${latencyMs} ms):`);
	for (const [label, prob] of checks) {
		const value = typeof prob === "number" ? prob : 0.5;
		const status = classifyIssue(value);
		if (status === "FAIL") hasFailure = true;
		console.log(`  [${status}] ${label}: ${(value * 100).toFixed(1)}% indikasi masalah`);
	}

	const polish = response.answers.overall_polish?.score;
	if (typeof polish === "number") {
		console.log(`  [SKOR] Kerapian visual: ${polish.toFixed(2)} / 2.00`);
		if (polish < 0.8) hasFailure = true;
	}

	if (response.usage) {
		console.log(
			`  Token: ${response.usage.total_input_tokens ?? "?"} input, ${response.usage.total_output_tokens ?? 0} output`,
		);
	}
	return hasFailure;
}

async function main() {
	const args = parseArgs(process.argv.slice(2));
	if (args.help) {
		printHelp();
		return;
	}
	if (!args.image) {
		printHelp();
		process.exitCode = 2;
		return;
	}
	if (!VALID_RESOLUTIONS.has(args.resolution)) {
		throw new Error(`Resolusi tidak valid: ${args.resolution}`);
	}

	const fullPath = resolve(args.image);
	const mimeType = MIME_BY_EXT[extname(fullPath).toLowerCase()];
	if (!mimeType) {
		throw new Error(
			"Format gambar tidak didukung. Gunakan png, jpg, jpeg, webp, gif, atau avif.",
		);
	}

	const bytes = readFileSync(fullPath);
	const payload = buildPayload({
		imagePath: args.image,
		context: args.context,
		resolution: args.resolution,
		mimeType,
		bytes,
	});

	if (args.dryRun) {
		console.log(
			JSON.stringify(
				{
					endpoint: ENDPOINT,
					model: payload.model,
					mime_type: mimeType,
					bytes: bytes.byteLength,
					resolution: args.resolution,
					context: args.context || "(default)",
					questions: Object.keys(payload.questions),
				},
				null,
				2,
			),
		);
		return;
	}

	const apiKey = findApiKey();
	const started = Date.now();
	const res = await fetch(ENDPOINT, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"x-goog-api-key": apiKey,
		},
		body: JSON.stringify(payload),
		signal: AbortSignal.timeout(60_000),
	});
	const json = await res.json().catch(() => null);
	if (!res.ok) {
		const msg = json?.error?.message ?? "(no body)";
		throw new Error(`HTTP ${res.status} ${msg}`);
	}
	const latencyMs = Date.now() - started;

	if (args.json) {
		console.log(JSON.stringify({ ...json, latency_ms: latencyMs }, null, 2));
		return;
	}

	const hasFailure = printReport(json, latencyMs);
	if (hasFailure) process.exitCode = 1;
}

main().catch((err) => {
	console.error(`[QA DECISION ERROR] ${err instanceof Error ? err.message : err}`);
	process.exit(1);
});
