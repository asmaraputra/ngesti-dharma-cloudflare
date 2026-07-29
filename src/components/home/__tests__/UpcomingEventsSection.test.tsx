import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { HolyDay } from "@/lib/holy-days";
import { UpcomingEventsSection } from "../UpcomingEventsSection";

/** Embla measures container width in layout; jsdom has none. */
function stubLayout() {
	vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800);
	vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200);
}

const NOW = new Date(2026, 2, 15);

const EVENTS: HolyDay[] = [
	{ name: "Nyepi", date: new Date(2026, 2, 15), description: "Hari Keheningan" },
	{ name: "Ngembak Geni", date: new Date(2026, 2, 16), description: "Silaturahmi" },
	{ name: "Saraswati", date: new Date(2026, 2, 22), description: "Hari ilmu" },
];

describe("UpcomingEventsSection", () => {
	it("renders pilgrimage timeline with Hari Suci heading (not tab roles)", () => {
		stubLayout();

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
		stubLayout();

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

	it("labels each holy day against the injected date", () => {
		stubLayout();

		render(<UpcomingEventsSection events={EVENTS} now={NOW} />);

		// Today's event is labelled as such, not as "Berikutnya".
		expect(screen.getAllByText("Hari ini").length).toBeGreaterThan(0);
		expect(screen.getByText("Besok")).toBeInTheDocument();
		expect(screen.getByText("7 hari lagi")).toBeInTheDocument();
	});

	it("renders one node and one dot per event", () => {
		stubLayout();

		render(<UpcomingEventsSection events={EVENTS} now={NOW} />);

		expect(screen.getAllByRole("button", { name: /,/ })).toHaveLength(3);
		expect(screen.getByRole("group", { name: "Navigasi hari suci" })).toBeInTheDocument();
		expect(screen.getByText("1 / 3")).toBeInTheDocument();
	});

	it("renders nothing when there are no upcoming holy days", () => {
		stubLayout();

		const { container } = render(<UpcomingEventsSection events={[]} now={NOW} />);

		expect(container).toBeEmptyDOMElement();
	});

	it("hides carousel chrome for a single event", () => {
		stubLayout();

		render(<UpcomingEventsSection events={[EVENTS[0]!]} now={NOW} />);

		expect(screen.queryByLabelText("Hari suci berikutnya")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("group", { name: "Navigasi hari suci" }),
		).not.toBeInTheDocument();
	});
});
