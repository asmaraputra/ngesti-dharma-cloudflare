import { describe, expect, it } from "vitest";
import {
	bookFootprintWidth,
	isAtEnd,
	isAtStart,
	pageLabel,
	spreadStep,
	visiblePages,
} from "../flipbook-spread";

/**
 * These rules were duplicated in three components and are what broke the Next
 * button on two-page books (stepping by 1 lands back on the same spread).
 */
describe("spreadStep", () => {
	it("advances one page single-up and two pages across a spread", () => {
		expect(spreadStep(false)).toBe(1);
		expect(spreadStep(true)).toBe(2);
	});
});

describe("isAtEnd", () => {
	it("stops one page short in single-page mode", () => {
		expect(isAtEnd(38, 40, false)).toBe(false);
		expect(isAtEnd(39, 40, false)).toBe(true);
	});

	it("stops one spread short in two-page mode", () => {
		expect(isAtEnd(37, 40, true)).toBe(false);
		expect(isAtEnd(38, 40, true)).toBe(true);
		expect(isAtEnd(39, 40, true)).toBe(true);
	});

	it("reports the end for an empty book", () => {
		expect(isAtEnd(0, 0, false)).toBe(true);
		expect(isAtEnd(0, 0, true)).toBe(true);
	});

	it("reports the end for a single-page book", () => {
		expect(isAtEnd(0, 1, false)).toBe(true);
	});
});

describe("isAtStart", () => {
	it("is true only at the cover", () => {
		expect(isAtStart(0)).toBe(true);
		expect(isAtStart(1)).toBe(false);
	});
});

describe("pageLabel", () => {
	it("shows an empty placeholder before the PDF loads", () => {
		expect(pageLabel(0, 0, false)).toBe("—");
	});

	it("counts single pages", () => {
		expect(pageLabel(0, 40, false)).toBe("1 / 40");
		expect(pageLabel(39, 40, false)).toBe("40 / 40");
	});

	it("counts a spread as a range", () => {
		expect(pageLabel(2, 40, true)).toBe("3–4 / 40");
	});

	it("keeps the covers standing alone in a spread", () => {
		expect(pageLabel(0, 40, true)).toBe("1 / 40");
		expect(pageLabel(39, 40, true)).toBe("40 / 40");
	});

	it("never names a page past the end", () => {
		expect(pageLabel(38, 39, true)).toBe("39 / 39");
	});
});

describe("visiblePages", () => {
	it("returns one page single-up, two across a spread, 1-indexed", () => {
		expect(visiblePages(0, 40, false)).toEqual([1]);
		expect(visiblePages(2, 40, true)).toEqual([3, 4]);
	});

	it("drops pages past the end of the book", () => {
		expect(visiblePages(39, 40, true)).toEqual([40]);
	});

	it("returns nothing for an empty book", () => {
		expect(visiblePages(0, 0, true)).toEqual([]);
	});
});

describe("bookFootprintWidth", () => {
	it("doubles the slot width for a spread", () => {
		expect(bookFootprintWidth(400, false)).toBe(400);
		expect(bookFootprintWidth(400, true)).toBe(800);
	});
});
