import type { D1Database } from "@cloudflare/workers-types";
import type { GalleryImage } from "@shared/types";
import type { Env } from "../core-utils";
import { buildUpdateSet } from "../lib/query-helpers";
import { pickStore } from "./registry";

interface GalleryRow {
	id: string;
	src: string;
	alt: string;
	title: string | null;
	created_at?: string;
	updated_at?: string;
}

/**
 * Row to API shape. `title` is DEFAULT '' in SCHEMA.md, but rows created before
 * migration 0011 read back as NULL. Normalizing here keeps GET and POST on one
 * shape (previously GET returned null while POST returned "").
 */
function toGalleryImage(row: GalleryRow): GalleryImage {
	return {
		id: row.id,
		src: row.src,
		alt: row.alt,
		title: row.title ?? "",
		created_at: row.created_at,
	};
}

export interface GalleryListQuery {
	limit: number;
	offset: number;
}

export interface GalleryListResult {
	items: GalleryImage[];
	total: number;
}

export interface GalleryInsert {
	id: string;
	src: string;
	alt: string;
	title: string;
}

export interface GalleryPatch {
	src?: string;
	alt?: string;
	title?: string;
}

export interface GalleryStore {
	list(query: GalleryListQuery): Promise<GalleryListResult>;
	listRandom(limit: number): Promise<GalleryImage[]>;
	findById(id: string): Promise<GalleryImage | null>;
	insert(image: GalleryInsert): Promise<GalleryImage>;
	/** Applies the patch and returns the fresh row, or null when the id is gone. */
	updateFields(id: string, patch: GalleryPatch): Promise<GalleryImage | null>;
	/** Returns the deleted row's src so callers can clean up R2, or null if absent. */
	remove(id: string): Promise<{ src: string } | null>;
	count(): Promise<number>;
	listSrcRefs(): Promise<string[]>;
}

function d1GalleryStore(db: D1Database): GalleryStore {
	return {
		async list(query) {
			// Window function keeps count + page in one round-trip.
			const { results } = await db
				.prepare(
					"SELECT *, COUNT(*) OVER() as _total FROM gallery_images ORDER BY created_at DESC LIMIT ? OFFSET ?",
				)
				.bind(query.limit, query.offset)
				.all<GalleryRow & { _total: number }>();

			return {
				total: results?.[0]?._total ?? 0,
				items: (results ?? []).map(({ _total: _, ...row }) =>
					toGalleryImage(row),
				),
			};
		},

		async listRandom(limit) {
			const { results } = await db
				.prepare("SELECT * FROM gallery_images ORDER BY RANDOM() LIMIT ?")
				.bind(limit)
				.all<GalleryRow>();
			return (results ?? []).map(toGalleryImage);
		},

		async findById(id) {
			const row = await db
				.prepare("SELECT * FROM gallery_images WHERE id = ?")
				.bind(id)
				.first<GalleryRow>();
			return row ? toGalleryImage(row) : null;
		},

		async insert(image) {
			await db
				.prepare(
					"INSERT INTO gallery_images (id, src, alt, title) VALUES (?, ?, ?, ?)",
				)
				.bind(image.id, image.src, image.alt, image.title)
				.run();
			return toGalleryImage({ ...image });
		},

		async updateFields(id, patch) {
			const update = buildUpdateSet({
				src: patch.src,
				alt: patch.alt,
				title: patch.title,
			});

			if (update) {
				const result = await db
					.prepare(
						`UPDATE gallery_images SET ${update.assignments} WHERE id = ?`,
					)
					.bind(...update.values, id)
					.run();
				if ((result.meta?.changes ?? 0) === 0) return null;
			}

			return this.findById(id);
		},

		async remove(id) {
			// Read src first so the caller can delete the R2 object after the row is gone.
			const existing = await db
				.prepare("SELECT src FROM gallery_images WHERE id = ?")
				.bind(id)
				.first<{ src: string }>();
			if (!existing) return null;

			const result = await db
				.prepare("DELETE FROM gallery_images WHERE id = ?")
				.bind(id)
				.run();
			if (!result.success) {
				throw new Error("Database operation failed during gallery delete");
			}
			if ((result.meta?.changes ?? 0) === 0) return null;

			return { src: existing.src };
		},

		async count() {
			const row = await db
				.prepare("SELECT COUNT(*) AS total FROM gallery_images")
				.first<{ total: number }>();
			return row?.total ?? 0;
		},

		async listSrcRefs() {
			const { results } = await db
				.prepare("SELECT src FROM gallery_images")
				.all<{ src: string }>();
			return (results ?? []).map((row) => row.src);
		},
	};
}

export function galleryStore(env: Env): GalleryStore {
	return pickStore(env, "gallery", () => d1GalleryStore(env.DB));
}
