import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";
import { scrollToElementId, scrollToTop } from "@/lib/smooth-scroll";

function stubMatchMedia(matches: boolean): MediaQueryList {
	return {
		matches,
		media: "",
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	} as unknown as MediaQueryList;
}

describe("smooth-scroll", () => {
	let matchMediaSpy: MockInstance<(query: string) => MediaQueryList>;

	beforeEach(() => {
		vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		matchMediaSpy = vi
			.spyOn(window, "matchMedia")
			.mockReturnValue(stubMatchMedia(false));
		Object.defineProperty(window, "scrollY", { value: 0, writable: true });
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("scrollToTop uses native smooth scroll to y=0", () => {
		Object.defineProperty(window, "scrollY", { value: 800, writable: true });

		scrollToTop();
		expect(window.scrollTo).toHaveBeenCalledWith({
			top: 0,
			behavior: "smooth",
		});
	});

	it("scrollToElementId scrolls to element with header offset", () => {
		const section = document.createElement("section");
		section.id = "events";
		vi.spyOn(section, "getBoundingClientRect").mockReturnValue({
			top: 400,
			left: 0,
			right: 0,
			bottom: 0,
			width: 0,
			height: 0,
			x: 0,
			y: 400,
			toJSON: () => ({}),
		});
		document.body.appendChild(section);
		Object.defineProperty(window, "scrollY", { value: 100, writable: true });

		scrollToElementId("events");

		expect(window.scrollTo).toHaveBeenCalledWith({
			top: 420,
			behavior: "smooth",
		});
		section.remove();
	});

	it("scrollToElementId is no-op when element missing", () => {
		scrollToElementId("missing");
		expect(window.scrollTo).not.toHaveBeenCalled();
	});

	it("uses instant scroll when prefers-reduced-motion", () => {
		matchMediaSpy.mockReturnValue(stubMatchMedia(true));
		Object.defineProperty(window, "scrollY", { value: 500, writable: true });

		scrollToTop();
		expect(window.scrollTo).toHaveBeenCalledWith({
			top: 0,
			behavior: "instant",
		});
	});
});