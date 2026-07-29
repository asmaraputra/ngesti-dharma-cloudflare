import type { Env } from "../core-utils";
import type { ArticleStore } from "./articles";
import type { BookStore } from "./books";
import type { CategoryStore } from "./categories";
import type { GalleryStore } from "./gallery";

export interface StoreBundle {
	articles: ArticleStore;
	books: BookStore;
	categories: CategoryStore;
	gallery: GalleryStore;
}

/**
 * Store seam. Production resolves a D1-backed store from `env.DB`; tests attach
 * an in-memory implementation under `__stores` so route assertions run against a
 * typed contract instead of emulated SQL strings.
 */
export type StoreEnv = Env & { __stores?: Partial<StoreBundle> };

export function pickStore<K extends keyof StoreBundle>(
	env: Env,
	key: K,
	create: () => StoreBundle[K],
): StoreBundle[K] {
	return (env as StoreEnv).__stores?.[key] ?? create();
}
