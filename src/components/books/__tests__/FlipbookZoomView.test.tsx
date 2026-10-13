import { forwardRef } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FlipbookZoomView } from "../FlipbookZoomView";

vi.mock("react-pageflip", () => {
	return { default: forwardRef(() => null) };
});

const props = {
	pageImages: ["blob:page-1", "blob:page-2"],
	currentPage: 0,
	numPages: 2,
	containerSize: { width: 1280, height: 900 },
	pageAspectRatio: 1.4,
	hiResImages: new Map<number, string>(),
	onRequestHiRes: vi.fn(),
	onFlip: vi.fn(),
	onExitZoom: vi.fn(),
};

let frames: FrameRequestCallback[];
function flushFrame() {
	act(() => {
		const pending = frames.splice(0);
		for (const callback of pending) callback(0);
	});
}

describe("FlipbookZoomView", () => {
	beforeEach(() => {
		frames = [];
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
			frames.push(callback);
			return frames.length;
		});
	});

	it("applies every wheel zoom in a frame to the image and percentage", () => {
		const view = render(<FlipbookZoomView {...props} />);
		flushFrame();
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
		const wrapper = stage.querySelector<HTMLElement>('[style*="will-change: transform"]')!;

		act(() => {
			for (let index = 0; index < 3; index++) {
				const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100 });
				// happy-dom omits the MouseEvent modifiers and coordinates on WheelEvent.
				Object.defineProperties(event, {
					ctrlKey: { value: true },
					clientX: { value: 640 },
					clientY: { value: 450 },
				});
				fireEvent(stage, event);
			}
		});
		flushFrame();

		const scale = Number(wrapper.style.transform.match(/scale\(([^)]+)\)/)?.[1]);
		expect(scale).toBeCloseTo(1.568312, 6);
		expect(screen.getByText("157%")).toBeInTheDocument();
	});

	it("resets both the image scale and zoom controls on resize", () => {
		const view = render(<FlipbookZoomView {...props} />);
		flushFrame();
		fireEvent.keyDown(window, { key: "+" });
		flushFrame();
		expect(screen.getByText("150%")).toBeInTheDocument();

		view.rerender(<FlipbookZoomView {...props} containerSize={{ width: 1100, height: 820 }} />);
		flushFrame();

		expect(screen.getByText("100%")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Reset zoom" })).toBeDisabled();
	});
});
