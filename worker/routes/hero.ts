import { Hono } from "hono";
import { Env, internalError, ok } from "../core-utils";

export const HERO_BGN_PREFIX = "body/hero-bgn/";
const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
// ponytail: apex domain — worker serves /body/* with immutable cache headers
const PUBLIC_BASE = "https://ngestidharma.web.id";
const CACHE_SECONDS = 300;

export interface HeroBackgroundSlide {
	src: string;
	alt: string;
}

// ponytail: pure fn so listing/filter logic is testable without FakeR2 list()
export function mapHeroBackgroundKeys(keys: string[]): HeroBackgroundSlide[] {
	return keys
		.filter((key) => key.startsWith(HERO_BGN_PREFIX) && IMAGE_EXT.test(key))
		.sort((a, b) => a.localeCompare(b))
		.map((key) => ({
			src: `${PUBLIC_BASE}/${key}`,
			alt: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
		}));
}

export function heroRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/hero-backgrounds", async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: true, data: [] });
			}

			const listed = await c.env.R2_IMAGES.list({
				prefix: HERO_BGN_PREFIX,
				limit: 20,
			});

			const response = ok(c, mapHeroBackgroundKeys(listed.objects.map((o) => o.key)));
			response.headers.set(
				"Cache-Control",
				`public, max-age=${CACHE_SECONDS}, stale-while-revalidate=600`,
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to list hero backgrounds", error);
		}
	});
}