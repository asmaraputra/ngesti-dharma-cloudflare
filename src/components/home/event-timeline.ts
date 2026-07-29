import type { HolyDay } from "@/lib/holy-days";

/** Formatted parts of a Hari Suci date, in Indonesian locale. */
export interface EventDateParts {
	day: number;
	month: string;
	year: number;
	full: string;
}

export function formatEventDate(date: Date): EventDateParts {
	const day = date.getDate();
	const month = date.toLocaleDateString("id-ID", { month: "short" });
	const year = date.getFullYear();
	const full = date.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	});
	return { day, month, year, full };
}

/** Whole days from `now` to `date`, both floored to local midnight. */
export function daysUntil(date: Date, now: Date = new Date()): number {
	const today = new Date(now);
	today.setHours(0, 0, 0, 0);
	const target = new Date(date);
	target.setHours(0, 0, 0, 0);
	return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function statusLabel(days: number, isNext: boolean): string {
	if (days === 0) return "Hari ini";
	if (isNext) return "Berikutnya";
	if (days === 1) return "Besok";
	return `${days} hari lagi`;
}

export function eventKey(event: HolyDay): string {
	return `${event.name}-${event.date.getFullYear()}-${event.date.getMonth()}-${event.date.getDate()}`;
}

/** Map Embla scrollProgress (0–1) to a float snap index using snap positions. */
export function scrollProgressToIndex(
	scrollProgress: number,
	snapList: number[],
): number {
	const n = snapList.length;
	if (n <= 1) return 0;
	const p = Math.min(1, Math.max(0, scrollProgress));
	if (p <= snapList[0]!) return 0;
	if (p >= snapList[n - 1]!) return n - 1;
	for (let i = 0; i < n - 1; i++) {
		const a = snapList[i]!;
		const b = snapList[i + 1]!;
		if (p >= a && p <= b) {
			const span = b - a;
			return i + (span <= 0 ? 0 : (p - a) / span);
		}
	}
	return n - 1;
}
