/**
 * Core Web Vitals RUM — thin beacon to worker analytics.
 */

export async function initWebVitals(): Promise<void> {
	try {
		const { onCLS, onLCP, onFCP, onTTFB, onINP } = await import("web-vitals");
		const queue: { name: string; value: number; rating: string }[] = [];
		let timer: number | null = null;

		const getSessionId = () => {
			try {
				const existing = sessionStorage.getItem("webvitals-session-id");
				if (existing) return existing;
				const id = crypto.randomUUID();
				sessionStorage.setItem("webvitals-session-id", id);
				return id;
			} catch {
				return crypto.randomUUID();
			}
		};

		const flush = () => {
			if (queue.length === 0) return;
			const metrics = queue.splice(0, queue.length);
			const body = JSON.stringify({
				metrics,
				page: window.location.pathname,
				timestamp: Date.now(),
				sessionId: getSessionId(),
				userAgent: navigator.userAgent,
			});
			void fetch("/api/v1/analytics/web-vitals", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body,
				keepalive: true,
			}).catch(() => {});
			if (timer !== null) {
				window.clearTimeout(timer);
				timer = null;
			}
		};

		const onMetric = (metric: {
			name: string;
			value: number;
			rating: string;
		}) => {
			queue.push({
				name: metric.name,
				value: metric.value,
				rating: metric.rating,
			});
			if (queue.length >= 5) {
				flush();
			} else {
				if (timer !== null) window.clearTimeout(timer);
				timer = window.setTimeout(flush, 5000);
			}
		};

		onCLS(onMetric);
		onLCP(onMetric);
		onFCP(onMetric);
		onTTFB(onMetric);
		onINP(onMetric);

		window.addEventListener("visibilitychange", () => {
			if (document.visibilityState === "hidden") flush();
		});
		window.addEventListener("pagehide", flush);
	} catch (error) {
		if (import.meta.env.DEV) {
			console.error("Failed to init Web Vitals:", error);
		}
	}
}
