import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { UnheadProvider, createHead } from "@unhead/react/client";
import { GOOGLE_MAPS_URL } from "@/components/home/constants";
import { AboutPage } from "../AboutPage";

function renderAboutPage() {
	const head = createHead();
	return render(
		<UnheadProvider head={head}>
			<MemoryRouter>
				<AboutPage />
			</MemoryRouter>
		</UnheadProvider>,
	);
}

describe("AboutPage", () => {
	it("presents history, vision/mission, values, and visit guidance without template numbering", () => {
		renderAboutPage();

		expect(
			screen.getByRole("heading", { level: 1, name: "Menjaga Tradisi, Menerangi Nurani." }),
		).toBeInTheDocument();
		expect(screen.queryByText("ABOUT / 01")).not.toBeInTheDocument();

		expect(screen.getByRole("heading", { name: "Akar yang Kokoh dalam Dharma" })).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Visi & Misi" })).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Nilai-Nilai Kami" })).toBeInTheDocument();

		for (const value of ["Bhakti", "Sewa", "Satya"]) {
			expect(screen.getByRole("heading", { name: value })).toBeInTheDocument();
		}

		const mapsLink = screen.getByRole("link", { name: /Buka Rute di Google Maps/i });
		expect(mapsLink).toHaveAttribute("href", GOOGLE_MAPS_URL);
		expect(mapsLink).toHaveAttribute("target", "_blank");
		expect(screen.getByRole("link", { name: "Jelajahi Pustaka" })).toHaveAttribute("href", "/buku");
	});
});
