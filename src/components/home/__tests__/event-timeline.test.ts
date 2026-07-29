import { describe, expect, it } from "vitest";
import {
	daysUntil,
	eventKey,
	formatEventDate,
	scrollProgressToIndex,
	statusLabel,
} from "../event-timeline";

const NOW = new Date(2026, 2, 15, 13, 45); // 15 Mar 2026, mid-afternoon

describe("daysUntil", () => {
	it("returns 0 for the same calendar day regardless of clock time", () => {
		expect(daysUntil(new Date(2026, 2, 15, 0, 5), NOW)).toBe(0);
		expect(daysUntil(new Date(2026, 2, 15, 23, 55), NOW)).toBe(0);
	});

	it("counts forward and backward in whole days", () => {
		expect(daysUntil(new Date(2026, 2, 16), NOW)).toBe(1);
		expect(daysUntil(new Date(2026, 2, 19), NOW)).toBe(4);
		expect(daysUntil(new Date(2026, 2, 14), NOW)).toBe(-1);
	});

	it("crosses a month boundary", () => {
		expect(daysUntil(new Date(2026, 3, 1), NOW)).toBe(17);
	});
});

describe("statusLabel", () => {
	it("prefers 'Hari ini' over the next-up label", () => {
		expect(statusLabel(0, true)).toBe("Hari ini");
		expect(statusLabel(0, false)).toBe("Hari ini");
	});

	it("labels the first upcoming event as 'Berikutnya'", () => {
		expect(statusLabel(1, true)).toBe("Berikutnya");
		expect(statusLabel(9, true)).toBe("Berikutnya");
	});

	it("uses 'Besok' then a day count for later events", () => {
		expect(statusLabel(1, false)).toBe("Besok");
		expect(statusLabel(2, false)).toBe("2 hari lagi");
	});
});

describe("formatEventDate", () => {
	it("splits a date into display parts", () => {
		const parts = formatEventDate(new Date(2026, 2, 19));
		expect(parts.day).toBe(19);
		expect(parts.year).toBe(2026);
		expect(parts.month.length).toBeGreaterThan(0);
		expect(parts.full).toContain("2026");
	});
});

describe("eventKey", () => {
	it("distinguishes the same holy day in different years", () => {
		const a = { name: "Nyepi", date: new Date(2026, 2, 19), description: "" };
		const b = { name: "Nyepi", date: new Date(2027, 2, 8), description: "" };
		expect(eventKey(a)).not.toBe(eventKey(b));
	});
});

describe("scrollProgressToIndex", () => {
	const snaps = [0, 0.25, 0.5, 0.75, 1];

	it("clamps below the first and above the last snap", () => {
		expect(scrollProgressToIndex(-1, snaps)).toBe(0);
		expect(scrollProgressToIndex(0, snaps)).toBe(0);
		expect(scrollProgressToIndex(1, snaps)).toBe(4);
		expect(scrollProgressToIndex(2, snaps)).toBe(4);
	});

	it("lands exactly on snap boundaries", () => {
		expect(scrollProgressToIndex(0.25, snaps)).toBe(1);
		expect(scrollProgressToIndex(0.5, snaps)).toBe(2);
	});

	it("interpolates between two snaps", () => {
		expect(scrollProgressToIndex(0.375, snaps)).toBeCloseTo(1.5);
		expect(scrollProgressToIndex(0.3125, snaps)).toBeCloseTo(1.25);
	});

	it("returns 0 when there is nothing to scroll", () => {
		expect(scrollProgressToIndex(0.5, [])).toBe(0);
		expect(scrollProgressToIndex(0.5, [0])).toBe(0);
	});

	it("handles zero-span snaps without dividing by zero", () => {
		expect(scrollProgressToIndex(0.5, [0, 0.5, 0.5, 1])).toBe(1);
	});
});
