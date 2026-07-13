/**
 * Client error reporter — window errors + unhandled rejections → POST /api/client-errors.
 * ponytail: single file; expand only if noise/dedupe becomes a problem.
 */

export interface ErrorReport {
	message: string;
	stack?: string;
	componentStack?: string;
	url: string;
	userAgent?: string;
	timestamp: string;
	level?: "error" | "warning" | "info";
	category?: string;
	errorBoundary?: boolean;
	source?: string;
}

const ENDPOINT = "/api/client-errors";

const recent = new Map<string, number>();
const DEDUPE_MS = 30_000;

function shouldSend(message: string): boolean {
	if (message.includes("[ErrorReporter]")) return false;
	if (message.includes("ResizeObserver loop")) return false;
	if (message.includes("Loading chunk") || message.includes("dynamically imported module"))
		return false;
	const now = Date.now();
	const last = recent.get(message);
	if (last && now - last < DEDUPE_MS) return false;
	recent.set(message, now);
	if (recent.size > 50) {
		const oldest = recent.keys().next().value;
		if (oldest) recent.delete(oldest);
	}
	return true;
}

async function send(report: ErrorReport): Promise<void> {
	try {
		await fetch(ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(report),
			keepalive: true,
		});
	} catch {
		// swallow
	}
}

function base(): Pick<ErrorReport, "url" | "timestamp" | "userAgent"> {
	return {
		url: typeof window !== "undefined" ? window.location.href : "",
		timestamp: new Date().toISOString(),
		userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
	};
}

class ErrorReporter {
	private ready = false;

	constructor() {
		if (typeof window === "undefined") return;
		window.addEventListener("error", (event) => {
			const message = event.message || String(event.error ?? "Unknown error");
			if (!shouldSend(message)) return;
			void send({
				...base(),
				message,
				stack: event.error?.stack,
				level: "error",
				source: event.filename,
			});
		});
		window.addEventListener("unhandledrejection", (event) => {
			const reason = event.reason;
			const message =
				reason instanceof Error
					? reason.message
					: typeof reason === "string"
						? reason
						: "Unhandled rejection";
			if (!shouldSend(message)) return;
			void send({
				...base(),
				message,
				stack: reason instanceof Error ? reason.stack : undefined,
				level: "error",
			});
		});
		this.ready = true;
	}

	report(error: Partial<ErrorReport> & { message: string }): void {
		if (!this.ready || !shouldSend(error.message)) return;
		void send({
			...base(),
			level: "error",
			...error,
		});
	}
}

export const errorReporter = new ErrorReporter();
