import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UpcomingEventsSection } from "../UpcomingEventsSection";

describe("UpcomingEventsSection", () => {
	it("renders pilgrimage timeline with Hari Suci heading (not tab roles)", () => {
		// Embla measures container width in layout; jsdom has none.
		vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800);
		vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200);

		render(<UpcomingEventsSection />);

		expect(
			screen.getByRole("heading", { name: "Langkah Ritual Selanjutnya" }),
		).toBeInTheDocument();
		expect(screen.getByText("Hari Suci")).toBeInTheDocument();
		expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
		expect(screen.queryByRole("tab")).not.toBeInTheDocument();

		expect(screen.getByLabelText("Timeline hari suci")).toBeInTheDocument();
		expect(screen.getByText("Geser atau ketuk tanggal")).toBeInTheDocument();
	});

	it("exposes tappable timeline nodes and live detail region", () => {
		vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800);
		vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200);

		render(<UpcomingEventsSection />);

		const nodes = screen.getAllByRole("button", { name: /,/ });
		expect(nodes.length).toBeGreaterThan(1);

		// First node is active on load; click second should not throw (Embla may not snap in jsdom).
		expect(nodes[0]).toHaveAttribute("aria-current", "true");
		fireEvent.click(nodes[1]!);

		const detail = screen.getByRole("heading", { level: 3 });
		expect(detail).toBeInTheDocument();
		expect(detail.closest("[aria-live='polite']")).toBeTruthy();
	});
});
