import { Hono } from "hono";
import type { Env } from "../core-utils";
import {
	checkRateLimit,
	internalError,
	notFound,
	ok,
} from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import {
	persistErrorLog,
	pruneErrorLogs,
	scheduleBackgroundTask,
	toNonEmptyStringOrNull,
	updateErrorLogTriage,
} from "../lib/error-log";
import {
	DecisionApiError,
	ERROR_LOG_CATEGORIES,
	buildErrorTriageRequest,
	callGeminiDecision,
	parseErrorTriage,
} from "../lib/gemini-decision";
import type { ErrorLog, ErrorLogListResponse } from "@shared/types";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parseSeverity(value: unknown): string {
	if (typeof value !== "string") return "error";
	const normalized = value.trim().toLowerCase();
	if (normalized === "warning" || normalized === "warn") return "warning";
	if (normalized === "info") return "info";
	return "error";
}

function resolveClientSource(payload: Record<string, unknown>): string | null {
	const explicit = toNonEmptyStringOrNull(payload.source);
	if (explicit) return explicit;
	if (payload.errorBoundary === true) return "error-boundary";
	return "client";
}

async function triageErrorLogInBackground({
	env,
	id,
	log,
}: {
	env: Env;
	id: string;
	log: {
		message: string;
		source: string | null;
		url: string | null;
		severity: string;
		stack: string | null;
		componentStack: string | null;
		userAgent: string | null;
	};
}): Promise<void> {
	const apiKey = env.GEMINI_API_KEY?.trim();
	if (!apiKey) return;
	try {
		const { input, questions } = buildErrorTriageRequest(log);
		const response = await callGeminiDecision({ apiKey, input, questions });
		const triage = parseErrorTriage(response.answers);
		await updateErrorLogTriage(env.DB, id, triage);
	} catch (error) {
		console.error("[ERROR LOG TRIAGE]", id, error);
	}
}

export function clientErrorRoutes(app: Hono<{ Bindings: Env }>) {
	app.post("/api/client-errors", async (c) => {
		try {
			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`client-error:${ip}`,
				30,
				60,
				"open",
			);
			if (!allowed) {
				return c.json({ success: false, error: "Too many error reports" }, 429);
			}

			const raw = await c.req.json<unknown>();
			const payload: Record<string, unknown> =
				raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

			const message = toNonEmptyStringOrNull(payload.message);
			if (!message) {
				return c.json({ success: false, error: "Missing required fields" }, 400);
			}

			const stack = toNonEmptyStringOrNull(payload.stack);
			const url = toNonEmptyStringOrNull(payload.url);
			const userAgent =
				toNonEmptyStringOrNull(payload.userAgent) ??
				(c.req.header("user-agent")?.trim()?.slice(0, 4000) || null);
			const componentStack = toNonEmptyStringOrNull(payload.componentStack);
			const severity = parseSeverity(payload.level);
			const source = resolveClientSource(payload);
			const timestamp =
				toNonEmptyStringOrNull(payload.timestamp) ??
				new Date().toISOString();

			const lineno =
				typeof payload.lineno === "number" && Number.isFinite(payload.lineno)
					? payload.lineno
					: null;
			const colno =
				typeof payload.colno === "number" && Number.isFinite(payload.colno)
					? payload.colno
					: null;

			console.error("[CLIENT ERROR REPORT]", {
				message,
				severity,
				source,
				url,
				userAgent,
			});

			const id = await persistErrorLog(c.env.DB, {
				message,
				stack,
				url,
				userAgent,
				timestamp,
				severity,
				componentStack,
				source,
				lineno,
				colno,
			});

			scheduleBackgroundTask(c, pruneErrorLogs(c.env.DB));
			if (c.env.GEMINI_API_KEY?.trim()) {
				scheduleBackgroundTask(
					c,
					triageErrorLogInBackground({
						env: c.env,
						id,
						log: {
							message,
							source,
							url,
							severity,
							stack,
							componentStack,
							userAgent,
						},
					}),
				);
			}

			return c.json({ success: true, data: { id } });
		} catch (error) {
			console.error("[CLIENT ERROR INTAKE]", error);
			return c.json({ success: false, error: "Processing failed" }, 500);
		}
	});
}

export function adminErrorRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/errors", requireAuthCompat, async (c) => {
		try {
			const page = Math.max(
				1,
				parseInt(c.req.query("page") || String(DEFAULT_PAGE), 10) || DEFAULT_PAGE,
			);
			const limit = Math.min(
				Math.max(
					1,
					parseInt(c.req.query("limit") || String(DEFAULT_LIMIT), 10) ||
						DEFAULT_LIMIT,
				),
				MAX_LIMIT,
			);
			const severity = c.req.query("severity")?.trim().toLowerCase() || "";
			const triageCategory =
				c.req.query("triageCategory")?.trim().toLowerCase() || "";
			const search = c.req.query("search")?.trim() || "";

			const conditions: string[] = [];
			const bindValues: (string | number)[] = [];

			if (severity && ["error", "warning", "info"].includes(severity)) {
				conditions.push("severity = ?");
				bindValues.push(severity);
			}

			if (triageCategory === "untriaged") {
				conditions.push("triage_category IS NULL");
			} else if (
				triageCategory &&
				(ERROR_LOG_CATEGORIES as readonly string[]).includes(triageCategory)
			) {
				conditions.push("triage_category = ?");
				bindValues.push(triageCategory);
			}

			if (search) {
				conditions.push("(message LIKE ? OR url LIKE ? OR source LIKE ?)");
				const pattern = `%${search}%`;
				bindValues.push(pattern, pattern, pattern);
			}

			const whereClause =
				conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
			const offset = (page - 1) * limit;

			const { results } = await c.env.DB.prepare(
				`SELECT
          id, message, stack, url, user_agent, timestamp, severity,
          component_stack, source, lineno, colno,
          triage_category, triage_urgency, triage_ambiguous, triage_updated_at,
          COUNT(*) OVER() as _total
        FROM error_logs
        ${whereClause}
        ORDER BY timestamp DESC
        LIMIT ? OFFSET ?`,
			)
				.bind(...bindValues, limit, offset)
				.all<ErrorLog & { _total: number }>();

			const total = results?.[0]?._total ?? 0;
			const items =
				results?.map(({ _total: _, ...rest }) => ({
					...rest,
					user_agent: rest.user_agent ?? null,
					stack: rest.stack ?? null,
					url: rest.url ?? null,
					component_stack: rest.component_stack ?? null,
					source: rest.source ?? null,
					lineno: rest.lineno ?? null,
					colno: rest.colno ?? null,
					triage_category: rest.triage_category ?? null,
					triage_urgency: rest.triage_urgency ?? null,
					triage_ambiguous: rest.triage_ambiguous ?? null,
					triage_updated_at: rest.triage_updated_at ?? null,
				})) ?? [];

			const response: ErrorLogListResponse = {
				items,
				pagination: {
					page,
					limit,
					total,
					totalPages: Math.max(1, Math.ceil(total / limit)),
				},
			};

			return ok(c, response);
		} catch (error) {
			return internalError(c, "[ERROR LOGS LIST]", error);
		}
	});

	app.get("/errors/summary", requireAuthCompat, async (c) => {
		try {
			const { results } = await c.env.DB.prepare(
				`SELECT
          COUNT(*) as total,
          SUM(CASE WHEN severity = 'error' THEN 1 ELSE 0 END) as errors,
          SUM(CASE WHEN severity = 'warning' THEN 1 ELSE 0 END) as warnings,
          SUM(CASE WHEN timestamp >= datetime('now', '-24 hours') THEN 1 ELSE 0 END) as last24h
        FROM error_logs`,
			).all<{
				total: number;
				errors: number;
				warnings: number;
				last24h: number;
			}>();

			const row = results?.[0] ?? {
				total: 0,
				errors: 0,
				warnings: 0,
				last24h: 0,
			};

			return ok(c, {
				total: row.total ?? 0,
				errors: row.errors ?? 0,
				warnings: row.warnings ?? 0,
				last24h: row.last24h ?? 0,
			});
		} catch (error) {
			return internalError(c, "[ERROR LOGS SUMMARY]", error);
		}
	});

	app.post("/errors/:id/triage", requireAuthCompat, async (c) => {
		try {
			const apiKey = c.env.GEMINI_API_KEY?.trim();
			if (!apiKey) {
				return c.json(
					{
						success: false,
						error:
							"Fitur triase AI belum aktif. Tambahkan secret GEMINI_API_KEY pada konfigurasi Worker.",
					},
					503,
				);
			}

			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`error-triage:${ip}`,
				20,
				60,
				"open",
			);
			if (!allowed) {
				return c.json(
					{
						success: false,
						error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit.",
					},
					429,
				);
			}

			const id = c.req.param("id");
			if (!id) {
				return notFound(c, "Error log not found");
			}
			const row = await c.env.DB.prepare(
				`SELECT id, message, stack, url, user_agent, severity, component_stack, source
         FROM error_logs
         WHERE id = ?`,
			)
				.bind(id)
				.first<ErrorLog>();

			if (!row) {
				return notFound(c, "Error log not found");
			}

			const { input, questions } = buildErrorTriageRequest({
				message: row.message,
				source: row.source,
				url: row.url,
				severity: row.severity,
				stack: row.stack,
				componentStack: row.component_stack,
				userAgent: row.user_agent,
			});

			const response = await callGeminiDecision({ apiKey, input, questions });
			const triage = parseErrorTriage(response.answers);
			await updateErrorLogTriage(c.env.DB, id, triage);

			return ok(c, triage);
		} catch (error) {
			if (error instanceof DecisionApiError) {
				console.error("[ERROR LOG TRIAGE]", error.message);
				return c.json(
					{
						success: false,
						error: "Triase AI sedang bermasalah. Coba lagi sebentar.",
					},
					502,
				);
			}
			return internalError(c, "[ERROR LOG TRIAGE]", error);
		}
	});

	app.delete("/errors/:id", requireAuthCompat, async (c) => {
		try {
			const id = c.req.param("id");
			const result = await c.env.DB.prepare("DELETE FROM error_logs WHERE id = ?")
				.bind(id)
				.run();

			if (!result.meta.changes) {
				return notFound(c, "Error log not found");
			}

			return ok(c, { deleted: true });
		} catch (error) {
			return internalError(c, "[ERROR LOG DELETE]", error);
		}
	});

	app.delete("/errors", requireAuthCompat, async (c) => {
		try {
			const days = Math.min(
				365,
				Math.max(1, parseInt(c.req.query("olderThanDays") || "90", 10) || 90),
			);
			const cutoff = new Date(
				Date.now() - days * 24 * 60 * 60 * 1000,
			).toISOString();

			const result = await c.env.DB.prepare(
				"DELETE FROM error_logs WHERE timestamp < ?",
			)
				.bind(cutoff)
				.run();

			return ok(c, { deleted: result.meta.changes ?? 0, olderThanDays: days });
		} catch (error) {
			return internalError(c, "[ERROR LOGS PURGE]", error);
		}
	});
}