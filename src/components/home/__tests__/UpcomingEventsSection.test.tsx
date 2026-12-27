import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

	it("downloads an .ics reminder for the active holy day", () => {
		stubLayout();
		const createObjectURL = vi.fn(() => "blob:holy-day");
		const revokeObjectURL = vi.fn();
		vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
		const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

		render(<UpcomingEventsSection events={EVENTS} now={NOW} />);

		fireEvent.click(screen.getByRole("button", { name: "Simpan Nyepi ke kalender" }));

		expect(createObjectURL).toHaveBeenCalledOnce();
		expect(clickSpy).toHaveBeenCalledOnce();
		expect(screen.getByText("Diunduh (.ics)")).toBeInTheDocument();
	});
});

describe("agenda rail visibility", () => {
	const intersections = new Map<Element, (visible: boolean) => void>();
	const frames = new Map<number, FrameRequestCallback>();
	let nextFrame = 0;

	function flushFrame() {
		act(() => {
			const pending = [...frames.values()];
			frames.clear();
			pending.forEach((callback) => callback(0));
		});
	}

	function measureTrack() {
		const track = screen.getByLabelText("Timeline hari suci").parentElement!;
		const measure = vi.spyOn(track, "getBoundingClientRect")
			.mockReturnValue(new DOMRect(0, 0, 800, 200));
		track.querySelectorAll("[data-timeline-dot]").forEach((dot, index) => {
			vi.spyOn(dot, "getBoundingClientRect")
				.mockReturnValue(new DOMRect(100 + index * 200, 20, 20, 20));
		});
		const baseline = track.querySelector<HTMLElement>("[aria-hidden] > div")!;
		const setVisible = (visible: boolean) => {
			act(() => intersections.get(track)?.(visible));
			flushFrame();
		};
		return { track, measure, baseline, setVisible };
	}

	beforeEach(() => {
		stubLayout();
		intersections.clear();
		frames.clear();
		nextFrame = 0;
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
			frames.set(++nextFrame, callback);
			return nextFrame;
		});
		vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
			frames.delete(id);
		});
		vi.stubGlobal("IntersectionObserver", class {
			private targets = new Set<Element>();
			constructor(private callback: (entries: { target: Element; isIntersecting: boolean }[]) => void) {}
			observe(target: Element) {
				this.targets.add(target);
				intersections.set(target, (visible) => this.callback([{ target, isIntersecting: visible }]));
			}
			unobserve(target: Element) {
				this.targets.delete(target);
				intersections.delete(target);
			}
			disconnect() {
				this.targets.forEach((target) => intersections.delete(target));
				this.targets.clear();
			}
		});
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("defers geometry reads offscreen and aligns the rail when it enters view", () => {
		render(<UpcomingEventsSection events={EVENTS} now={NOW} />);
		const { measure, baseline, setVisible } = measureTrack();
		flushFrame();
		fireEvent(window, new Event("resize"));
		flushFrame();
		expect(measure).not.toHaveBeenCalled();
		expect(baseline.style.opacity).toBe("0");

		setVisible(true);
		expect(measure).toHaveBeenCalled();
		expect(baseline).toHaveStyle({ left: "110px", top: "30px", width: "400px", opacity: "1" });
		expect(baseline.parentElement).toHaveClass("opacity-100");
	});

	it("keeps navigation working offscreen and resynchronizes on reentry", () => {
		const view = render(<UpcomingEventsSection events={EVENTS} now={NOW} />);
		const { track, measure, baseline, setVisible } = measureTrack();
		setVisible(true);
		measure.mockClear();
		// A resize queued just before leaving must not measure the hidden track.
		fireEvent(window, new Event("resize"));
		setVisible(false);
		fireEvent.keyDown(screen.getByLabelText("Timeline hari suci"), { key: "ArrowRight" });
		flushFrame();
		expect(measure).not.toHaveBeenCalled();
		expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("Ngembak Geni");
		expect(screen.getByText("2 / 3")).toBeInTheDocument();

		track.querySelectorAll("[data-timeline-dot]").forEach((dot, index) => {
			vi.mocked(dot.getBoundingClientRect)
				.mockReturnValue(new DOMRect(200 + index * 250, 40, 20, 20));
		});
		setVisible(true);
		expect(measure).toHaveBeenCalled();
		expect(baseline).toHaveStyle({ left: "210px", top: "50px", width: "500px" });
		expect(screen.getByText("2 / 3")).toBeInTheDocument();
		measure.mockClear();
		fireEvent(window, new Event("resize"));
		view.unmount();
		flushFrame();
		expect(measure).not.toHaveBeenCalled();
	});

	it("starts measuring when an initially empty agenda receives events", () => {
		const view = render(<UpcomingEventsSection events={[]} now={NOW} />);
		view.rerender(<UpcomingEventsSection events={EVENTS} now={NOW} />);
		const { baseline, setVisible } = measureTrack();
		setVisible(true);
		expect(baseline).toHaveStyle({ width: "400px", opacity: "1" });
		expect(baseline.parentElement).toHaveClass("opacity-100");
	});
});
