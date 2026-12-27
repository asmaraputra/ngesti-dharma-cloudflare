import { describe, expect, it } from "vitest";
import {
	buildHolyDayIcs,
	escapeIcsText,
	formatIcsDate,
	holyDayIcsFilename,
} from "../calendar-ics";

describe("calendar-ics", () => {
	const sampleEvent = {
		name: "Nyepi",
		date: new Date(2027, 2, 8),
		description: "Tahun Baru Saka, Hari Keheningan",
	};

	it("formats all-day dates in local YYYYMMDD", () => {
		expect(formatIcsDate(sampleEvent.date)).toBe("20270308");
	});

	it("escapes RFC 5545 special characters", () => {
		expect(escapeIcsText("Doa, bhakti; damai\nbersama\\umat")).toBe(
			"Doa\\, bhakti\\; damai\\nbersama\\\\umat",
		);
	});

	it("builds a valid all-day VEVENT with next-day DTEND and CRLF endings", () => {
		const ics = buildHolyDayIcs(sampleEvent, new Date("2026-12-27T07:00:00Z"));
		expect(ics).toContain("BEGIN:VCALENDAR\r\n");
		expect(ics).toContain("DTSTART;VALUE=DATE:20270308\r\n");
		expect(ics).toContain("DTEND;VALUE=DATE:20270309\r\n");
		expect(ics).toContain("SUMMARY:Hari Suci Nyepi - Pura Ngesti Dharma\r\n");
		expect(ics).toContain("DESCRIPTION:Tahun Baru Saka\\, Hari Keheningan\r\n");
		expect(ics).toContain("DTSTAMP:20261227T070000Z\r\n");
		expect(ics).toContain("UID:hari-suci-nyepi-20270308@ngestidharma.web.id\r\n");
		expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
	});

	it("generates a clean filename for downloads", () => {
		expect(holyDayIcsFilename(sampleEvent)).toBe("hari-suci-nyepi-2027-03-08.ics");
	});
});
