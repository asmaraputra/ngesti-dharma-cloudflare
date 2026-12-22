import { describe, expect, it } from "vitest";
import {
	bookFootprintWidth,
	flipbookConfig,
	isAtEnd,
	isAtStart,
	nextSpreadPage,
	pageLabel,
	prevSpreadPage,
	spreadRange,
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

describe("spreadRange", () => {
	it("returns null for an empty book", () => {
		expect(spreadRange(0, 0, false)).toBeNull();
		expect(spreadRange(0, 0, true)).toBeNull();
	});

	it("returns a single page range for a 1-page book in both modes", () => {
		expect(spreadRange(0, 1, false)).toEqual([0, 0]);
		expect(spreadRange(0, 1, true)).toEqual([0, 0]);
	});

	it("snaps even and odd currentPage indexes to the active pair", () => {
		expect(spreadRange(0, 40, true)).toEqual([0, 1]);
		expect(spreadRange(1, 40, true)).toEqual([0, 1]);
		expect(spreadRange(7, 40, true)).toEqual([6, 7]);
		expect(spreadRange(9, 40, true)).toEqual([8, 9]);
		expect(spreadRange(39, 40, true)).toEqual([38, 39]);
	});

	it("leaves the trailing page standalone on odd-page books", () => {
		expect(spreadRange(7, 9, true)).toEqual([6, 7]);
		expect(spreadRange(8, 9, true)).toEqual([8, 8]);
	});

	it("clamps out-of-range page indexes", () => {
		expect(spreadRange(-3, 9, false)).toEqual([0, 0]);
		expect(spreadRange(20, 9, true)).toEqual([8, 8]);
	});
});

describe("prevSpreadPage / nextSpreadPage", () => {
	it("returns 0 for empty or single-page books", () => {
		expect(prevSpreadPage(0, 0, true)).toBe(0);
		expect(nextSpreadPage(0, 0, true)).toBe(0);
		expect(prevSpreadPage(0, 1, true)).toBe(0);
		expect(nextSpreadPage(0, 1, true)).toBe(0);
	});

	it("steps across spreads cleanly on an odd-page book", () => {
		expect(prevSpreadPage(1, 9, true)).toBe(0);
		expect(nextSpreadPage(1, 9, true)).toBe(2);
		expect(prevSpreadPage(7, 9, true)).toBe(4);
		expect(nextSpreadPage(7, 9, true)).toBe(8);
		expect(prevSpreadPage(8, 9, true)).toBe(6);
		expect(nextSpreadPage(8, 9, true)).toBe(8);
	});

	it("steps by 1 in single-page mode and clamps to boundaries", () => {
		expect(prevSpreadPage(0, 9, false)).toBe(0);
		expect(nextSpreadPage(0, 9, false)).toBe(1);
		expect(prevSpreadPage(8, 9, false)).toBe(7);
		expect(nextSpreadPage(8, 9, false)).toBe(8);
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

	it("handles odd-page books", () => {
		expect(isAtEnd(7, 9, true)).toBe(false);
		expect(isAtEnd(8, 9, true)).toBe(true);
	});

	it("reports the end for an empty or single-page book", () => {
		expect(isAtEnd(0, 0, false)).toBe(true);
		expect(isAtEnd(0, 0, true)).toBe(true);
		expect(isAtEnd(0, 1, false)).toBe(true);
		expect(isAtEnd(0, 1, true)).toBe(true);
	});
});

describe("isAtStart", () => {
	it("treats page 0 as start in single-page mode and pair [0, 1] as start in two-page mode", () => {
		expect(isAtStart(0)).toBe(true);
		expect(isAtStart(1)).toBe(false);
		expect(isAtStart(0, true)).toBe(true);
		expect(isAtStart(1, true)).toBe(true);
		expect(isAtStart(2, true)).toBe(false);
	});
});

describe("pageLabel", () => {
	it("shows an empty placeholder before the PDF loads", () => {
		expect(pageLabel(0, 0, false)).toBe("—");
		expect(pageLabel(0, 0, true)).toBe("—");
	});

	it("counts single pages and 1-page books", () => {
		expect(pageLabel(0, 40, false)).toBe("1 / 40");
		expect(pageLabel(39, 40, false)).toBe("40 / 40");
		expect(pageLabel(0, 1, true)).toBe("1 / 1");
	});

	it("counts paired spreads with showCover: false, including cover pairs", () => {
		expect(pageLabel(0, 40, true)).toBe("1\u20132 / 40");
		expect(pageLabel(1, 40, true)).toBe("1\u20132 / 40");
		expect(pageLabel(2, 40, true)).toBe("3\u20134 / 40");
		expect(pageLabel(7, 40, true)).toBe("7\u20138 / 40");
		expect(pageLabel(9, 40, true)).toBe("9\u201310 / 40");
		expect(pageLabel(38, 40, true)).toBe("39\u201340 / 40");
		expect(pageLabel(39, 40, true)).toBe("39\u201340 / 40");
	});

	it("never names a page past the end on odd-page books", () => {
		expect(pageLabel(7, 9, true)).toBe("7\u20138 / 9");
		expect(pageLabel(8, 9, true)).toBe("9 / 9");
		expect(pageLabel(38, 39, true)).toBe("39 / 39");
	});
});

describe("visiblePages", () => {
	it("returns one page single-up, two across a spread, 1-indexed", () => {
		expect(visiblePages(0, 40, false)).toEqual([1]);
		expect(visiblePages(1, 40, true)).toEqual([1, 2]);
		expect(visiblePages(2, 40, true)).toEqual([3, 4]);
		expect(visiblePages(7, 9, true)).toEqual([7, 8]);
		expect(visiblePages(9, 40, true)).toEqual([9, 10]);
	});

	it("returns the full last spread or standalone odd final page", () => {
		expect(visiblePages(39, 40, true)).toEqual([39, 40]);
		expect(visiblePages(8, 9, true)).toEqual([9]);
		expect(visiblePages(0, 1, true)).toEqual([1]);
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

describe("flipbookConfig", () => {
	const base = {
		pageWidth: 400,
		pageHeight: 564,
		useMouseEvents: true,
		showPageCorners: true,
		mobileScrollSupport: false,
		maxWidth: 2400,
		maxHeight: 3200,
	};

	it("defaults to portrait mode and normal flip timing for backward compatibility", () => {
		const config = flipbookConfig(base);
		expect(config.usePortrait).toBe(true);
		expect(config.flippingTime).toBe(500);
		expect(config.showPageCorners).toBe(true);
	});

	it("sets usePortrait based on isTwoPage", () => {
		expect(flipbookConfig({ ...base, isTwoPage: true }).usePortrait).toBe(false);
		expect(flipbookConfig({ ...base, isTwoPage: false }).usePortrait).toBe(true);
	});

	it("shortens flip animation and hides corner curls under reduced motion", () => {
		const config = flipbookConfig({ ...base, reducedMotion: true });
		expect(config.flippingTime).toBe(1);
		expect(config.showPageCorners).toBe(false);
	});
});
