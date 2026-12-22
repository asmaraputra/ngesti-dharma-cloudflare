import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollapsibleToolbarPanel } from "../CollapsibleToolbarPanel";

describe("CollapsibleToolbarPanel", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("syncs inert DOM property and aria-hidden with expanded state", () => {
		const { container, rerender } = render(
			<CollapsibleToolbarPanel expanded={false}>
				<button type="button">Aksi 1</button>
				<button type="button">Aksi 2</button>
			</CollapsibleToolbarPanel>,
		);

		const panel = container.firstElementChild as HTMLDivElement;
		expect(panel.inert).toBe(true);
		expect(panel).toHaveAttribute("aria-hidden", "true");

		rerender(
			<CollapsibleToolbarPanel expanded={true}>
				<button type="button">Aksi 1</button>
				<button type="button">Aksi 2</button>
			</CollapsibleToolbarPanel>,
		);

		expect(panel.inert).toBe(false);
		expect(panel).not.toHaveAttribute("inert", "false");
		expect(panel).toHaveAttribute("aria-hidden", "false");
	});

	it("removes stagger delay and transition duration under reduced motion", () => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn().mockImplementation((query: string) => ({
				matches: query === "(prefers-reduced-motion: reduce)",
				media: query,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
			})),
		);

		const { container } = render(
			<CollapsibleToolbarPanel expanded={false}>
				<button type="button">Aksi 1</button>
				<button type="button">Aksi 2</button>
				<button type="button">Aksi 3</button>
			</CollapsibleToolbarPanel>,
		);

		const panel = container.firstElementChild as HTMLDivElement;
		expect(panel).toHaveClass("pointer-events-none");

		const items = Array.from(panel.children) as HTMLDivElement[];
		expect(items).toHaveLength(3);
		for (const item of items) {
			expect(item.style.transitionDelay).toBe("0ms, 0ms, 0ms, 0ms");
			expect(item.style.transitionDuration).toBe("0ms, 0ms, 0ms, 0ms");
		}
	});
});
