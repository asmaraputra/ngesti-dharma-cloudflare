import {
	isOwnedAssetHost,
	isPublicImageKey,
} from "@shared/r2-keys";
import { verifyImageMagicBytes } from "./core-utils";
import { isPublicR2ImageKey, refToR2Key } from "./r2-usage";

export const ASSET_MIME_TO_EXT = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/gif": "gif",
	"image/webp": "webp",
	"image/avif": "avif",
	"application/pdf": "pdf",
} as const;

export type AllowedAssetMime = keyof typeof ASSET_MIME_TO_EXT;

export interface UploadValidatedR2Options {
	r2: R2Bucket | undefined;
	file: File | null;
	folder: string;
	allowedTypes: readonly AllowedAssetMime[];
	maxSize: number;
	cacheControl: string;
	randomLength?: number;
	invalidTypeMessage?: string;
	fileTooLargeMessage?: string;
	missingFileMessage?: string;
}

export type UploadValidatedR2Result =
	| { ok: true; key: string; size: number; type: AllowedAssetMime }
	| { ok: false; status: 400 | 503; error: string };

/** Proxy URL publik hanya untuk objek di bawah prefix gambar publik; aset lain null. */
export function publicImagePreviewUrl(key: string): string | null {
	return isPublicImageKey(key) ? `/api/v1/images/${key}` : null;
}

/**
 * Ubah referensi URL/path menjadi kunci R2 gambar publik milik situs ini.
 * Mengembalikan null untuk URL eksternal, traversal, atau objek non-publik (`books/*`).
 */
export function resolveOwnedPublicImageKey(ref: string): string | null {
	const trimmed = ref.trim();
	if (!trimmed) return null;

	if (/^https?:\/\//i.test(trimmed)) {
		try {
			const hostname = new URL(trimmed).hostname;
			if (!isOwnedAssetHost(hostname)) return null;
		} catch {
			return null;
		}
	}

	const key = refToR2Key(trimmed);
	return key && isPublicR2ImageKey(key) ? key : null;
}

/**
 * Layani gambar publik dari R2 dengan satu kontrak header untuk `/${prefix}/*`
 * dan `/api/v1/images/:path`. Tidak memakai `caches.default` karena stream R2
 * single-shot berisiko corrupt saat cache HIT; caching ditangani edge CDN.
 */
export async function servePublicR2Image(
	r2: R2Bucket | undefined,
	key: string,
): Promise<Response> {
	if (!r2) {
		return Response.json(
			{ success: false, error: "Storage not configured" },
			{ status: 503 },
		);
	}
	if (!isPublicR2ImageKey(key)) {
		return Response.json(
			{ success: false, error: "Image not found" },
			{ status: 404 },
		);
	}

	const object = await r2.get(key);
	if (!object) {
		return Response.json(
			{ success: false, error: "Image not found" },
			{ status: 404 },
		);
	}

	const contentType = object.httpMetadata?.contentType;
	if (!contentType?.startsWith("image/")) {
		return Response.json(
			{ success: false, error: "Image not found" },
			{ status: 404 },
		);
	}

	const headers = new Headers();
	headers.set("Content-Type", contentType);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("Cache-Control", "public, max-age=31536000, immutable");
	headers.set("CDN-Cache-Control", "public, max-age=31536000, immutable");
	if (object.httpEtag) {
		headers.set("ETag", object.httpEtag);
	}
	if (typeof object.size === "number") {
		headers.set("X-R2-Size", object.size.toString());
	}
	// Aset publik tanpa cookie/credentials sehingga wildcard CORS aman dipakai lintas origin.
	headers.set("Access-Control-Allow-Origin", "*");
	headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
	headers.set("Cross-Origin-Resource-Policy", "cross-origin");

	return new Response(object.body, { headers });
}

/** Validasi MIME + ukuran + magic bytes, lalu tulis objek R2 dengan ekstensi dari MIME terverifikasi. */
export async function uploadValidatedR2Object(
	options: UploadValidatedR2Options,
): Promise<UploadValidatedR2Result> {
	if (!options.r2) {
		return {
			ok: false,
			status: 503,
			error: "Storage not configured. Please check R2 binding.",
		};
	}
	if (!options.file) {
		return {
			ok: false,
			status: 400,
			error: options.missingFileMessage ?? "No file provided",
		};
	}

	const mime = options.file.type as AllowedAssetMime;
	if (!options.allowedTypes.includes(mime)) {
		return {
			ok: false,
			status: 400,
			error:
				options.invalidTypeMessage ??
				`Invalid file type: ${options.file.type || "unknown"}`,
		};
	}
	if (options.file.size > options.maxSize) {
		return {
			ok: false,
			status: 400,
			error: options.fileTooLargeMessage ?? "File too large",
		};
	}

	const verified = await verifyImageMagicBytes(options.file, options.allowedTypes);
	if ("error" in verified) {
		return { ok: false, status: 400, error: verified.error };
	}

	const ext = ASSET_MIME_TO_EXT[mime];
	const randomStr = crypto
		.randomUUID()
		.replace(/-/g, "")
		.slice(0, options.randomLength ?? 8);
	const key = `${options.folder}/${Date.now()}-${randomStr}.${ext}`;

	const customMetadata: Record<string, string> = {
		originalName: options.file.name,
		uploadedAt: new Date().toISOString(),
	};
	if (options.cacheControl.includes("immutable")) {
		customMetadata.cdnCache = options.cacheControl;
	}

	await options.r2.put(key, verified.buffer, {
		httpMetadata: {
			contentType: mime,
			cacheControl: options.cacheControl,
		},
		customMetadata,
	});

	return {
		ok: true,
		key,
		size: options.file.size,
		type: mime,
	};
}
