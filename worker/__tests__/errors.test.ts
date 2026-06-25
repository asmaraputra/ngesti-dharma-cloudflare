// @vitest-environment node
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { Env } from "../core-utils";
import { clientErrorRoutes, adminErrorRoutes } from "../routes/errors";
import { createSession } from "../middleware/auth";

interface ErrorLogRow {
	id: string;
	message: string;
	stack: string | null;
	url: string | null;
	user_agent: string | null;
	timestamp: string;
	severity: string;
	component_stack: string | null;
	source: string | null;
	lineno: number | null;
	colno: number | null;
}

type RateLimitRecord = { count: number; reset_at: number };

class ErrorFakeDb {
	constructor(
		public logs: ErrorLogRow[] = [],
		public rateLimits = new Map<string, RateLimitRecord>(),
	) {}

	private async queryAll<T>(sql: string, params: unknown[] = []) {
					if (sql.includes("SELECT count, reset_at FROM rate_limits")) {
						const key = String(params[0]);
						const record = this.rateLimits.get(key);
						return { results: record ? [record as T] : ([] as T[]) };
					}

					if (sql.includes("FROM error_logs") && sql.includes("COUNT(*) OVER()")) {
						let filtered = [...this.logs];
						const filterParams = params.slice(0, Math.max(0, params.length - 2));
						let filterIndex = 0;

						if (sql.includes("severity = ?")) {
							const severity = String(filterParams[filterIndex]);
							filterIndex += 1;
							filtered = filtered.filter((row) => row.severity === severity);
						}

						if (sql.includes("message LIKE ?")) {
							const pattern = String(filterParams[filterIndex])
								.replace(/%/g, "")
								.toLowerCase();
							filtered = filtered.filter(
								(row) =>
									row.message.toLowerCase().includes(pattern) ||
									(row.url ?? "").toLowerCase().includes(pattern) ||
									(row.source ?? "").toLowerCase().includes(pattern),
							);
						}

						const limit = Number(params[params.length - 2]);
						const offset = Number(params[params.length - 1]);
						const pageRows = filtered
							.sort(
								(a, b) =>
									new Date(b.timestamp).getTime() -
									new Date(a.timestamp).getTime(),
							)
							.slice(offset, offset + limit)
							.map((row) => ({ ...row, _total: filtered.length }));

						return { results: pageRows as T[] };
					}

					if (
						sql.includes("COUNT(*) as total FROM error_logs") ||
						sql.includes("SELECT COUNT(*) as total FROM error_logs")
					) {
						return {
							results: [{ total: this.logs.length } as T],
						};
					}

					if (sql.includes("SUM(CASE WHEN severity = 'error'")) {
						const last24hCutoff = Date.now() - 24 * 60 * 60 * 1000;
						return {
							results: [
								{
									total: this.logs.length,
									errors: this.logs.filter((row) => row.severity === "error")
										.length,
									warnings: this.logs.filter(
										(row) => row.severity === "warning",
									).length,
									last24h: this.logs.filter(
										(row) =>
											new Date(row.timestamp).getTime() >= last24hCutoff,
									).length,
								} as T,
							],
						};
					}

		return { results: [] as T[] };
	}

	private async queryRun(sql: string, params: unknown[] = []) {
					if (sql.includes("INSERT OR REPLACE INTO rate_limits")) {
						const [key, count, resetAt] = params as [string, number, number];
						this.rateLimits.set(key, { count, reset_at: resetAt });
						return { meta: { changes: 1 } };
					}

					if (sql.includes("UPDATE rate_limits SET count = count + 1")) {
						const key = String(params[0]);
						const record = this.rateLimits.get(key);
						if (record) record.count += 1;
						return { meta: { changes: 1 } };
					}

					if (sql.includes("INSERT INTO error_logs")) {
						const row: ErrorLogRow = {
							id: String(params[0]),
							message: String(params[1]),
							stack: (params[2] as string | null) ?? null,
							url: (params[3] as string | null) ?? null,
							user_agent: (params[4] as string | null) ?? null,
							timestamp: String(params[5]),
							severity: String(params[6]),
							component_stack: (params[7] as string | null) ?? null,
							source: (params[8] as string | null) ?? null,
							lineno: (params[9] as number | null) ?? null,
							colno: (params[10] as number | null) ?? null,
						};
						this.logs.push(row);
						return { meta: { changes: 1 } };
					}

					if (sql.includes("DELETE FROM error_logs WHERE id = ?")) {
						const id = String(params[0]);
						const before = this.logs.length;
						this.logs = this.logs.filter((row) => row.id !== id);
						return { meta: { changes: before - this.logs.length } };
					}

					if (sql.includes("DELETE FROM error_logs WHERE timestamp < ?")) {
						const cutoff = String(params[0]);
						const before = this.logs.length;
						this.logs = this.logs.filter((row) => row.timestamp >= cutoff);
						return { meta: { changes: before - this.logs.length } };
					}

					if (sql.includes("DELETE FROM error_logs WHERE id IN")) {
						const excess = Number(params[0]);
						const sorted = [...this.logs].sort(
							(a, b) =>
								new Date(a.timestamp).getTime() -
								new Date(b.timestamp).getTime(),
						);
						const toDelete = sorted.slice(0, excess).map((row) => row.id);
						this.logs = this.logs.filter((row) => !toDelete.includes(row.id));
						return { meta: { changes: toDelete.length } };
					}

		return { meta: { changes: 0 } };
	}

	prepare(sql: string) {
		return {
			bind: (...params: unknown[]) => ({
				all: async <T>() => this.queryAll<T>(sql, params),
				run: async () => this.queryRun(sql, params),
				first: async <T>() => {
					const all = await this.queryAll<T>(sql, params);
					return all.results?.[0] ?? null;
				},
			}),
			all: async <T>() => this.queryAll<T>(sql),
			run: async () => this.queryRun(sql),
			first: async <T>() => {
				const all = await this.queryAll<T>(sql);
				return all.results?.[0] ?? null;
			},
		};
	}
}

function createTestApp(db: ErrorFakeDb) {
	const app = new Hono<{ Bindings: Env }>();

	const env = {
		DB: db as unknown as Env["DB"],
		SESSION_SECRET: "test-session-secret",
	} as Env;
	app.use("*", async (c, next) => {
		c.env = env;
		await next();
	});

	clientErrorRoutes(app);

	const v1 = new Hono<{ Bindings: Env }>();
	adminErrorRoutes(v1);
	app.route("/api/v1", v1);

	return { app, db, env };
}

describe("error tracking routes", () => {
	it("persists client error reports to error_logs", async () => {
		const { app, db } = createTestApp(new ErrorFakeDb());

		const response = await app.request("/api/client-errors", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"CF-Connecting-IP": "203.0.113.10",
			},
			body: JSON.stringify({
				message: "TypeError: Cannot read property",
				stack: "at HomePage (HomePage.tsx:42:10)",
				url: "https://ngesti-dharma.com/",
				level: "error",
				errorBoundary: true,
				componentStack: "in HomePage",
			}),
		});

		expect(response.status).toBe(200);
		const json = (await response.json()) as { success: boolean; data?: { id: string } };
		expect(json.success).toBe(true);
		expect(json.data?.id).toBeTruthy();
		expect(db.logs).toHaveLength(1);
		expect(db.logs[0]?.message).toBe("TypeError: Cannot read property");
		expect(db.logs[0]?.source).toBe("error-boundary");
		expect(db.logs[0]?.severity).toBe("error");
	});

	it("rejects client error reports without message", async () => {
		const { app } = createTestApp(new ErrorFakeDb());

		const response = await app.request("/api/client-errors", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ stack: "orphan stack" }),
		});

		expect(response.status).toBe(400);
	});

	it("requires auth for admin error log listing", async () => {
		const { app } = createTestApp(new ErrorFakeDb());

		const response = await app.request("/api/v1/errors");
		expect(response.status).toBe(401);
	});

	it("returns paginated error logs for authenticated admin", async () => {
		const db = new ErrorFakeDb([
			{
				id: "log-1",
				message: "Server exploded",
				stack: null,
				url: "/api/v1/articles",
				user_agent: null,
				timestamp: "2026-06-25T10:00:00.000Z",
				severity: "error",
				component_stack: null,
				source: "server",
				lineno: null,
				colno: null,
			},
		]);
		const { app, env } = createTestApp(db);
		const session = await createSession({ env } as never);

		const response = await app.request("/api/v1/errors?page=1&limit=10", {
			headers: {
				Cookie: `session=${session}`,
				Origin: "http://localhost:3002",
			},
		});

		expect(response.status).toBe(200);
		const json = (await response.json()) as {
			success: boolean;
			data: { items: ErrorLogRow[]; pagination: { total: number } };
		};
		expect(json.success).toBe(true);
		expect(json.data.items).toHaveLength(1);
		expect(json.data.pagination.total).toBe(1);
	});
});