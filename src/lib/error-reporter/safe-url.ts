/** Strip query string and hash before reporting — avoids leaking tokens/PII. */
export function safeReportUrl(): string {
	const u = new URL(window.location.href);
	u.search = "";
	u.hash = "";
	return u.toString();
}