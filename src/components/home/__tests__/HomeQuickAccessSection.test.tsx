import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GOOGLE_MAPS_URL } from "../constants";
import { HomeQuickAccessSection } from "../HomeQuickAccessSection";

describe("HomeQuickAccessSection", () => {
	afterEach(() => vi.restoreAllMocks());

	it("connects readers to existing pages, the Renungan filter, and Maps", () => {
		render(<MemoryRouter><HomeQuickAccessSection /></MemoryRouter>);
		for (const [name, href] of [
			["Jelajahi artikel", "/blog"],
			["Renungan & filosofi", "/blog?category=Renungan"],
			["Lihat galeri", "/gallery"],
			["Momen kebersamaan", "/gallery"],
			["Tentang pura", "/about"],
		]) {
			expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
		}
		const maps = screen.getByRole("link", { name: "Lokasi & petunjuk arah" });
		expect(maps).toHaveAttribute("href", GOOGLE_MAPS_URL);
		expect(maps).toHaveAttribute("target", "_blank");
		expect(maps).toHaveAttribute("rel", "noopener noreferrer");
	});

	it("scrolls both agenda actions to the existing timeline with its header offset", () => {
		vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
		const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		render(
			<MemoryRouter>
				<section id="events" aria-label="Agenda" />
				<HomeQuickAccessSection />
			</MemoryRouter>,
		);
		vi.spyOn(screen.getByRole("region", { name: "Agenda" }), "getBoundingClientRect")
			.mockReturnValue({ top: 400 } as DOMRect);
		for (const name of ["Lihat agenda", "Hari suci berikutnya"]) {
			fireEvent.click(screen.getByRole("link", { name }));
			expect(scrollTo).toHaveBeenLastCalledWith({
				top: 320,
				behavior: "instant",
			});
		}
	});
});
