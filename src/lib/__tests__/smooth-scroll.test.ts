import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";
import {
	SCROLL_DURATION_MS,
	easeOutCubic,
	scrollToElementId,
	scrollToTop,
} from "@/lib/smooth-scroll";

// Boxed so TS does not narrow the variable to `never` at the call site: the
// rAF callback fires later, outside the control-flow graph the checker sees.
function captureFrameCallback(spyTarget: Window): { call: (time: number) => void } {
	const box: { cb: FrameRequestCallback | null } = { cb: null };
	vi.spyOn(spyTarget, "requestAnimationFrame").mockImplementation((cb) => {
		box.cb = cb;
		return 1;
	});
	return {
		call(time: number) {
			box.cb?.(time);
		},
	};
}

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
	let nowSpy: MockInstance<() => number>;
	let matchMediaSpy: MockInstance<(query: string) => MediaQueryList>;

	beforeEach(() => {
		vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		matchMediaSpy = vi
			.spyOn(window, "matchMedia")
			.mockReturnValue(stubMatchMedia(false));
		Object.defineProperty(window, "scrollY", { value: 0, writable: true });
		nowSpy = vi.spyOn(performance, "now").mockReturnValue(0);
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

		const frame = captureFrameCallback(window);

		scrollToTop();
		expect(window.requestAnimationFrame).toHaveBeenCalled();

		nowSpy.mockReturnValue(SCROLL_DURATION_MS / 2);
		frame.call(SCROLL_DURATION_MS / 2);
		expect(window.scrollTo).toHaveBeenCalledWith(0, expect.any(Number));

		nowSpy.mockReturnValue(SCROLL_DURATION_MS);
		frame.call(SCROLL_DURATION_MS);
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

		const frame = captureFrameCallback(window);

		scrollToElementId("events");

		nowSpy.mockReturnValue(SCROLL_DURATION_MS);
		frame.call(SCROLL_DURATION_MS);

		expect(window.scrollTo).toHaveBeenLastCalledWith(0, 420);
		section.remove();
	});

	it("scrollToElementId is no-op when element missing", () => {
		scrollToElementId("missing");
		expect(window.scrollTo).not.toHaveBeenCalled();
	});

	it("uses instant scroll when prefers-reduced-motion", () => {
		const rafSpy = vi.spyOn(window, "requestAnimationFrame");
		matchMediaSpy.mockReturnValue(stubMatchMedia(true));
		Object.defineProperty(window, "scrollY", { value: 500, writable: true });

		scrollToTop();
		expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
		expect(rafSpy).not.toHaveBeenCalled();
	});
});