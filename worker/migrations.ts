/**
 * Durable Object Class Migration
 * This file maintains the GlobalDurableObject class for migration purposes.
 * After migration from Durable Objects to D1 is complete in production,
 * this can be removed with a delete-class migration.
 */

import { DurableObject } from "cloudflare:workers";

export class GlobalDurableObject extends DurableObject {
	async fetch(_request: Request): Promise<Response> {
		console.log(
			"[Deprecated] GlobalDurableObject.fetch called - data has been migrated to D1",
		);
		return new Response(
			JSON.stringify({
				status: "migrated",
				message:
					"This Durable Object has been deprecated and migrated to Cloudflare D1 database",
			}),
			{ status: 410, headers: { "Content-Type": "application/json" } },
		);
	}
}
