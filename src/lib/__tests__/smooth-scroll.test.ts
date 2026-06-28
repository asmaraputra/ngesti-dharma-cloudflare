import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scrollToElementId, scrollToTop } from "@/lib/smooth-scroll";

describe("smooth-scroll", () => {
	beforeEach(() => {
		vi.spyOn(window, "scrollTo").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("scrollToTop scrolls to y=0 with smooth behavior", () => {
		scrollToTop();
		expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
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
});