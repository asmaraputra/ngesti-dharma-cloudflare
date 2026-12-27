import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { GOOGLE_MAPS_URL } from "../constants";
import { HomeQuickAccessSection } from "../HomeQuickAccessSection";

describe("HomeQuickAccessSection", () => {
	it("connects readers to unique destinations across blog, books, gallery, about, and Maps", () => {
		render(<MemoryRouter><HomeQuickAccessSection /></MemoryRouter>);
		for (const [name, href] of [
			["Jelajahi artikel", "/blog"],
			["Renungan & filosofi", "/blog?category=Renungan"],
			["Buka pustaka", "/buku"],
			["Baca offline", "/buku/offline"],
			["Lihat galeri", "/gallery"],
			["Kabar kegiatan umat", "/blog?category=Kegiatan%20Umat"],
			["Tentang pura", "/about"],
		]) {
			expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
		}
		const maps = screen.getByRole("link", { name: "Lokasi & petunjuk arah" });
		expect(maps).toHaveAttribute("href", GOOGLE_MAPS_URL);
		expect(maps).toHaveAttribute("target", "_blank");
		expect(maps).toHaveAttribute("rel", "noopener noreferrer");
	});
});
