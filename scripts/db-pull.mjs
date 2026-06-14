#!/usr/bin/env node
/**
 * db-pull — sinkronisasi data production → lokal (arah kebalikan dari deploy).
 *
 * Buku tersimpan di DUA tempat: metadata di D1 (tabel `books`) dan file fisik
 * di R2 (cover + PDF, opsional page-images). Skrip ini menarik keduanya dari
 * production ke environment lokal (.wrangler/state) sehingga dev lokal punya
 * konten yang sama dengan production.
 *
 * Pemakaian:
 *   bun run db:pull                  # tarik tabel books (D1) + cover & PDF (R2)
 *   bun run db:pull -- --with-pages  # ikut salin page-images (manifest + tiles)
 *   bun run db:pull -- --dry-run     # tampilkan rencana tanpa menulis apa pun
 *   bun run db:pull -- --table=books # tabel D1 yang disync (default: books)
 *
 * Catatan:
 * - Idempoten: baris D1 ditulis via INSERT OR REPLACE; objek R2 di-overwrite.
 * - Reader publik selalu render PDF langsung via pdf.js, jadi page-images
 *   TIDAK wajib — pakai --with-pages hanya bila Anda menguji mode page-images.
 */

import { execSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DB_NAME = "ngesti-dharma";
const BUCKET = "ngestidharma-images";

// --- argumen CLI -----------------------------------------------------------
const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(`--${name}`);
const getOpt = (name, fallback) => {
	const hit = args.find((a) => a.startsWith(`--${name}=`));
	return hit ? hit.slice(name.length + 3) : fallback;
};

const DRY_RUN = hasFlag("dry-run");
const WITH_PAGES = hasFlag("with-pages");
const TABLE = getOpt("table", "books");

// --- resolusi wrangler (hindari shim Bun lama di PATH, lihat AGENTS.md) -----
function resolveWrangler() {
	if (process.platform === "win32" && process.env.APPDATA) {
		const npmGlobal = join(process.env.APPDATA, "npm", "wrangler.cmd");
		if (existsSync(npmGlobal)) return npmGlobal;
	}
	return "wrangler";
}
const WRANGLER = resolveWrangler();
const IS_WIN = process.platform === "win32";

// Quote sebuah token untuk shell aktif. execFileSync menolak menjalankan .cmd
// di Windows (EINVAL pasca CVE-2024-27980), jadi kita rakit command string
// sendiri dan jalankan via execSync — quoting harus per-platform.
function quote(token) {
	if (IS_WIN) {
		// cmd.exe: bungkus dengan kutip ganda, escape kutip ganda internal.
		return `"${String(token).replace(/"/g, '""')}"`;
	}
	// POSIX sh: bungkus dengan kutip tunggal, escape kutip tunggal internal.
	return `'${String(token).replace(/'/g, `'\\''`)}'`;
}

function wrangler(wrArgs, { capture = false } = {}) {
	const cmd = [WRANGLER, ...wrArgs].map(quote).join(" ");
	return execSync(cmd, {
		stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
		encoding: "utf8",
		env: { ...process.env, CI: "true" },
		maxBuffer: 256 * 1024 * 1024,
	});
}

const log = (msg) => console.log(msg);
const step = (msg) => console.log(`\n\x1b[36m${msg}\x1b[0m`);
const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
const warn = (msg) => console.log(`  \x1b[33m!\x1b[0m ${msg}`);

// --- helper D1 -------------------------------------------------------------
// Semua SQL dikirim lewat file (--file), bukan --command inline. Ini
// menghindari masalah quoting/newline di shell (mis. kolom description
// multi-baris) yang akan merusak perintah inline.
function d1Query(remote, sql) {
	const out = wrangler(
		[
			"d1",
			"execute",
			DB_NAME,
			remote ? "--remote" : "--local",
			"--env=",
			"--command",
			sql,
			"--json",
		],
		{ capture: true },
	);
	const parsed = JSON.parse(extractJson(out));
	const block = Array.isArray(parsed) ? parsed[0] : parsed;
	return block?.results ?? [];
}

// Wrangler kadang membocorkan baris banner/progress ke stdout sebelum payload
// JSON (terutama lewat wrapper .cmd di Windows). Ambil hanya substring JSON-nya
// dari kurung pembuka pertama sampai penutup terakhir yang seimbang.
function extractJson(raw) {
	const start = raw.search(/[[{]/);
	if (start === -1) return raw;
	const open = raw[start];
	const close = open === "[" ? "]" : "}";
	const end = raw.lastIndexOf(close);
	return end > start ? raw.slice(start, end + 1) : raw.slice(start);
}

function d1ExecFile(file) {
	wrangler(["d1", "execute", DB_NAME, "--local", "--env=", "--file", file]);
}

function sqlValue(v) {
	if (v === null || v === undefined) return "NULL";
	if (typeof v === "number") return String(v);
	return `'${String(v).replace(/'/g, "''")}'`;
}

function buildInsertSql(table, rows) {
	if (rows.length === 0) return "";
	const cols = Object.keys(rows[0]);
	const lines = rows.map(
		(r) => `  (${cols.map((c) => sqlValue(r[c])).join(", ")})`,
	);
	return (
		`INSERT OR REPLACE INTO ${table}\n  (${cols.join(", ")})\nVALUES\n` +
		lines.join(",\n") +
		";\n"
	);
}

// --- helper R2 -------------------------------------------------------------
const CONTENT_TYPES = {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	webp: "image/webp",
	gif: "image/gif",
	avif: "image/avif",
	pdf: "application/pdf",
	json: "application/json",
};

function contentTypeFor(key) {
	const ext = key.split(".").pop()?.toLowerCase() ?? "";
	return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

function r2Get(key, file) {
	wrangler(
		["r2", "object", "get", `${BUCKET}/${key}`, "--file", file, "--remote", "--env="],
		{ capture: true },
	);
}

function r2Put(key, file) {
	wrangler([
		"r2",
		"object",
		"put",
		`${BUCKET}/${key}`,
		"--file",
		file,
		"--content-type",
		contentTypeFor(key),
		"--local",
		"--env=",
	]);
}

function copyR2Object(key, tmpDir) {
	const localFile = join(tmpDir, key.replace(/[/\\]/g, "_"));
	r2Get(key, localFile);
	const bytes = existsSync(localFile) ? readFileSync(localFile).length : 0;
	if (bytes === 0) {
		warn(`objek kosong / tidak ada: ${key}`);
		return false;
	}
	r2Put(key, localFile);
	ok(`${key} (${(bytes / 1024).toFixed(0)} KB)`);
	return true;
}

// --- main ------------------------------------------------------------------
async function main() {
	log("=== Ngesti Dharma — db:pull (production → lokal) ===");
	log(`Wrangler : ${WRANGLER}`);
	log(`Tabel    : ${TABLE}`);
	log(`Page img : ${WITH_PAGES ? "ya" : "tidak"}`);
	log(`Mode     : ${DRY_RUN ? "DRY-RUN (tanpa menulis)" : "tulis ke lokal"}`);

	const tmpDir = mkdtempSync(join(tmpdir(), "db-pull-"));
	try {
		step(`[1/3] Mengambil baris '${TABLE}' dari production…`);
		const rows = d1Query(true, `SELECT * FROM ${TABLE};`);
		ok(`${rows.length} baris ditemukan`);
		if (rows.length === 0) {
			warn("Tidak ada data untuk disinkronkan.");
			return;
		}
		for (const r of rows) {
			const label = r.title ?? r.slug ?? r.id ?? "(tanpa judul)";
			log(`    • ${label}`);
		}

		// Kumpulkan key R2 dari kolom yang dikenal (books) + opsional page-images.
		const r2Keys = new Set();
		const isBooks = TABLE === "books";
		if (isBooks) {
			for (const r of rows) {
				if (r.coverKey) r2Keys.add(r.coverKey);
				if (r.pdfKey) r2Keys.add(r.pdfKey);
			}
		}

		// Page-images (opsional): baca manifest dari R2 remote lalu kumpulkan
		// semua key tile (key/thumbKey/hqKey) + manifest itu sendiri.
		if (WITH_PAGES && isBooks) {
			step("[1b] Membaca manifest page-images dari production…");
			for (const r of rows) {
				const mKey = r.pageImageManifestKey;
				if (!r.pageImageReady || !mKey) continue;
				try {
					const mFile = join(tmpDir, `manifest_${r.slug}.json`);
					r2Get(mKey, mFile);
					const manifest = JSON.parse(readFileSync(mFile, "utf8"));
					r2Keys.add(mKey);
					for (const p of manifest.pages ?? []) {
						if (p.key) r2Keys.add(p.key);
						if (p.thumbKey) r2Keys.add(p.thumbKey);
						if (p.hqKey) r2Keys.add(p.hqKey);
					}
					ok(`${r.slug}: ${(manifest.pages ?? []).length} halaman`);
				} catch (err) {
					warn(`gagal baca manifest ${r.slug}: ${err.message}`);
				}
			}
		}

		step(`[2/3] Menulis ${rows.length} baris D1 ke lokal…`);
		const insertSql = buildInsertSql(TABLE, rows);
		if (DRY_RUN) {
			log(insertSql);
		} else {
			const sqlFile = join(tmpDir, "insert.sql");
			writeFileSync(sqlFile, insertSql, "utf8");
			d1ExecFile(sqlFile);
			ok("baris D1 tertulis (INSERT OR REPLACE)");
		}

		step(`[3/3] Menyalin ${r2Keys.size} objek R2 production → lokal…`);
		if (DRY_RUN) {
			for (const k of r2Keys) log(`    GET/PUT ${k}`);
		} else {
			let done = 0;
			for (const k of r2Keys) {
				if (copyR2Object(k, tmpDir)) done += 1;
			}
			ok(`${done}/${r2Keys.size} objek tersalin`);
		}

		log(`\n\x1b[32m✓ Selesai.\x1b[0m Jalankan dev server untuk verifikasi.`);
	} finally {
		rmSync(tmpDir, { recursive: true, force: true });
	}
}

main().catch((err) => {
	console.error(`\n\x1b[31m✗ db:pull gagal:\x1b[0m ${err.message}`);
	process.exit(1);
});
