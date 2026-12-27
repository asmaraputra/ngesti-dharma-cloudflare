import type { HolyDay } from "@/lib/holy-days";

const TEMPLE_LOCATION =
	"Pura Ngesti Dharma, Dusun Sumberjo, Desa Jambewangi, Kec. Sempu, Banyuwangi";

function pad2(value: number): string {
	return String(value).padStart(2, "0");
}

/** Local calendar date formatted as YYYYMMDD for all-day RFC 5545 events. */
export function formatIcsDate(date: Date): string {
	return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

function formatIcsUtcStamp(date: Date): string {
	return (
		`${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
		`T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
	);
}

export function escapeIcsText(value: string): string {
	return value
		.replace(/\\/g, "\\\\")
		.replace(/\r?\n/g, "\\n")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,");
}

function slugifyName(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

export function holyDayIcsFilename(event: HolyDay): string {
	const slug = slugifyName(event.name) || "agenda";
	const datePart = `${event.date.getFullYear()}-${pad2(event.date.getMonth() + 1)}-${pad2(event.date.getDate())}`;
	return `hari-suci-${slug}-${datePart}.ics`;
}

export function buildHolyDayIcs(event: HolyDay, now: Date = new Date()): string {
	const start = new Date(
		event.date.getFullYear(),
		event.date.getMonth(),
		event.date.getDate(),
	);
	const end = new Date(
		event.date.getFullYear(),
		event.date.getMonth(),
		event.date.getDate() + 1,
	);
	const slug = slugifyName(event.name) || "agenda";
	const uid = `hari-suci-${slug}-${formatIcsDate(start)}@ngestidharma.web.id`;

	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Pura Ngesti Dharma//Agenda Hari Suci//ID",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		"BEGIN:VEVENT",
		`UID:${uid}`,
		`DTSTAMP:${formatIcsUtcStamp(now)}`,
		`DTSTART;VALUE=DATE:${formatIcsDate(start)}`,
		`DTEND;VALUE=DATE:${formatIcsDate(end)}`,
		`SUMMARY:${escapeIcsText(`Hari Suci ${event.name} - Pura Ngesti Dharma`)}`,
		`DESCRIPTION:${escapeIcsText(event.description)}`,
		`LOCATION:${escapeIcsText(TEMPLE_LOCATION)}`,
		"END:VEVENT",
		"END:VCALENDAR",
	];

	return `${lines.join("\r\n")}\r\n`;
}

export function downloadHolyDayIcs(event: HolyDay): void {
	const content = buildHolyDayIcs(event);
	const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = holyDayIcsFilename(event);
	document.body.appendChild(link);
	link.click();
	link.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
