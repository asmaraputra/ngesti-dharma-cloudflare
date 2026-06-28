import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SCROLL_DURATION_MS,
	easeOutCubic,
	scrollToElementId,
	scrollToTop,
} from "@/lib/smooth-scroll";

describe("smooth-scroll", () => {
	beforeEach(() => {
		vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		vi.spyOn(window, "matchMedia").mockReturnValue({
			matches: false,
			media: "",
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		});
		Object.defineProperty(window, "scrollY", { value: 0, writable: true });
		vi.spyOn(performance, "now").mockReturnValue(0);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("easeOutCubic eases toward 1", () => {
		expect(easeOutCubic(0)).toBe(0);
		expect(easeOutCubic(1)).toBe(1);
		expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
	});

	it("scrollToTop animates to y=0 over duration", () => {
		Object.defineProperty(window, "scrollY", { value: 800, writable: true });

		let frameCallback: FrameRequestCallback | null = null;
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
			frameCallback = cb;
			return 1;
		});

		scrollToTop();
		expect(window.requestAnimationFrame).toHaveBeenCalled();

		performance.now.mockReturnValue(SCROLL_DURATION_MS / 2);
		frameCallback?.(SCROLL_DURATION_MS / 2);
		expect(window.scrollTo).toHaveBeenCalledWith(0, expect.any(Number));

		performance.now.mockReturnValue(SCROLL_DURATION_MS);
		frameCallback?.(SCROLL_DURATION_MS);
		expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
	});

	it("scrollToElementId animates to element with header offset", () => {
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

		let frameCallback: FrameRequestCallback | null = null;
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
			frameCallback = cb;
			return 1;
		});

		scrollToElementId("events");

		performance.now.mockReturnValue(SCROLL_DURATION_MS);
		frameCallback?.(SCROLL_DURATION_MS);

		expect(window.scrollTo).toHaveBeenLastCalledWith(0, 420);
		section.remove();
	});

	it("scrollToElementId is no-op when element missing", () => {
		scrollToElementId("missing");
		expect(window.scrollTo).not.toHaveBeenCalled();
	});

	it("uses instant scroll when prefers-reduced-motion", () => {
		const rafSpy = vi.spyOn(window, "requestAnimationFrame");
		window.matchMedia.mockReturnValue({
			matches: true,
			media: "",
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		});
		Object.defineProperty(window, "scrollY", { value: 500, writable: true });

		scrollToTop();
		expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
		expect(rafSpy).not.toHaveBeenCalled();
	});
});