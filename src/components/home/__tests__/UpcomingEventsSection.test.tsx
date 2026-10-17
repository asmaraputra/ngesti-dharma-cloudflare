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
	it("renders the agenda without introductory copy and keeps its accessible name", () => {
		stubLayout();

		render(<UpcomingEventsSection />);

		expect(screen.getByRole("region", { name: "Agenda hari suci" })).toBeInTheDocument();
		for (const copy of ["Menjaga irama tradisi", "Hari suci & kegiatan", "Bersama dalam doa dan kebersamaan."]) {
			expect(screen.queryByText(copy)).not.toBeInTheDocument();
		}
		expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
		expect(screen.queryByRole("tab")).not.toBeInTheDocument();

		expect(screen.getByLabelText("Timeline hari suci")).toBeInTheDocument();
		expect(screen.queryByText("Geser atau ketuk tanggal")).not.toBeInTheDocument();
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

	it("keeps the live region mounted and remounts only its content on swap", () => {
		stubLayout();

		render(<UpcomingEventsSection events={EVENTS} now={NOW} />);

		const region = screen
			.getByRole("heading", { level: 3 })
			.closest("[aria-live='polite']");
		expect(region).toBeTruthy();

		// The animated wrapper must sit INSIDE the region. If the region itself
		// carries the entrance animation, it is being remounted per swap and
		// screen readers stop announcing the change reliably.
		expect(region).not.toHaveClass("animate-detail-swap");
		expect(region!.querySelector(".animate-detail-swap")).toBeTruthy();
	});

	it("swaps detail copy on the same tick as the node change, not after settle", async () => {
		stubLayout();

		render(<UpcomingEventsSection events={EVENTS} now={NOW} />);

		expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("Nyepi");

		// Embla emits `select` when the target snap changes and `settle` only once
		// the spring stops. jsdom runs no spring, so if the card were still driven
		// by `settle` alone this copy would never advance.
		fireEvent.click(screen.getByLabelText("Hari suci berikutnya"));

		await vi.waitFor(() => {
			expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
				"Ngembak Geni",
			);
		});
	});
});
