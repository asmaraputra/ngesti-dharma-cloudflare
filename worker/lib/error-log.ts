import type { Context } from "hono";
import type { D1Database } from "@cloudflare/workers-types";
import type { ErrorLogTriageResult } from "@shared/types";
import type { Env } from "../core-utils";

const MAX_FIELD = 4000;
const RETENTION_DAYS = 90;
const MAX_ROWS = 1000;
// Probabilistic prune: only ~1-in-N calls actually scan/delete. The DELETEs
// are unbounded full-table scans, and running them on every error report
// risks breaching the D1 50ms duration limit on the public /client-errors
// path. Skipping most runs keeps the table near-bounded without a cron.
// ponytail: coarse rate-limit on pruning; move to a Cron Trigger if the
// table needs a hard guarantee of timely retention.
const PRUNE_SAMPLE_RATE = 0.05;

export interface ErrorLogInput {
	message: string;
	stack?: string | null;
	url?: string | null;
	userAgent?: string | null;
	timestamp?: string;
	severity?: string;
	componentStack?: string | null;
	source?: string | null;
	lineno?: number | null;
	colno?: number | null;
}

export function truncateField(value: string | null | undefined): string | null {
	if (value == null) return null;
	const trimmed = value.trim().slice(0, MAX_FIELD);
	return trimmed.length > 0 ? trimmed : null;
}

export function toNonEmptyStringOrNull(value: unknown): string | null {
	if (typeof value !== "string") return null;
	return truncateField(value);
}

/**
 * Persist a single error row to D1 `error_logs`.
 * Fire-and-forget pruning keeps the table bounded without a cron job.
 */
export async function persistErrorLog(
	db: D1Database,
	input: ErrorLogInput,
): Promise<string> {
	const id = crypto.randomUUID();
	const timestamp = input.timestamp ?? new Date().toISOString();
	const severity = truncateField(input.severity) ?? "error";

	await db
		.prepare(
			`INSERT INTO error_logs (
        id, message, stack, url, user_agent, timestamp, severity,
        component_stack, source, lineno, colno
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			id,
			truncateField(input.message) ?? "Unknown error",
			truncateField(input.stack),
			truncateField(input.url),
			truncateField(input.userAgent),
			timestamp,
			severity,
			truncateField(input.componentStack),
			truncateField(input.source),
			input.lineno ?? null,
			input.colno ?? null,
		)
		.run();

	return id;
}

export async function updateErrorLogTriage(
	db: D1Database,
	id: string,
	triage: ErrorLogTriageResult,
): Promise<void> {
	await db
		.prepare(
			`UPDATE error_logs
       SET triage_category = ?, triage_urgency = ?, triage_ambiguous = ?, triage_updated_at = ?
       WHERE id = ?`,
		)
		.bind(
			triage.category,
			triage.urgency,
			triage.ambiguous ? 1 : 0,
			triage.updatedAt,
			id,
		)
		.run();
}

/** Run post-response work; falls back to fire-and-forget in test/Node. */
export function scheduleBackgroundTask(
	c: Context<{ Bindings: Env }>,
	task: Promise<unknown>,
): void {
	try {
		c.executionCtx.waitUntil(task);
	} catch {
		void task;
	}
}

export async function pruneErrorLogs(db: D1Database): Promise<void> {
	if (Math.random() >= PRUNE_SAMPLE_RATE) return;
	const cutoff = new Date(
		Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000,
	).toISOString();

	await db
		.prepare("DELETE FROM error_logs WHERE timestamp < ?")
		.bind(cutoff)
		.run();

	const { results } = await db
		.prepare("SELECT COUNT(*) as total FROM error_logs")
		.all<{ total: number }>();

	const total = results?.[0]?.total ?? 0;
	if (total <= MAX_ROWS) return;

	const excess = total - MAX_ROWS;
	await db
		.prepare(
			`DELETE FROM error_logs WHERE id IN (
        SELECT id FROM error_logs ORDER BY timestamp ASC LIMIT ?
      )`,
		)
		.bind(excess)
		.run();

	await db
		.prepare("DELETE FROM rate_limits WHERE reset_at < ?")
		.bind(Date.now())
		.run();
}