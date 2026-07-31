import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
	ReaderToolbarButton,
	ReaderToolbarDivider,
	ReaderToolbarExtras,
} from "../ReaderToolbar";

describe("ReaderToolbarButton", () => {
	// `title` dan `aria-label` dulu ditulis terpisah di 13 tempat. Tooltip yang
	// tidak cocok dengan yang dibacakan pembaca layar adalah bug a11y yang sunyi,
	// jadi satu prop `label` mengisi keduanya.
	it("memakai satu label untuk title dan aria-label", () => {
		render(
			<ReaderToolbarButton label="Halaman berikutnya" onClick={() => {}}>
				<span>ikon</span>
			</ReaderToolbarButton>,
		);

		const button = screen.getByRole("button", { name: "Halaman berikutnya" });
		expect(button.getAttribute("title")).toBe("Halaman berikutnya");
		expect(button.getAttribute("aria-label")).toBe("Halaman berikutnya");
	});

	// Tombol di dalam panel yang terlipat tidak terlihat tapi masih bisa di-Tab
	// kalau tabIndex dibiarkan default — perangkap fokus.
	it("menurunkan tabIndex ke -1 saat tidak fokusabel", () => {
		const { rerender } = render(
			<ReaderToolbarButton label="Perbesar" onClick={() => {}} focusable>
				<span>ikon</span>
			</ReaderToolbarButton>,
		);
		expect(screen.getByRole("button").tabIndex).toBe(0);

		rerender(
			<ReaderToolbarButton
				label="Perbesar"
				onClick={() => {}}
				focusable={false}
			>
				<span>ikon</span>
			</ReaderToolbarButton>,
		);
		expect(screen.getByRole("button").tabIndex).toBe(-1);
	});

	it("target sentuh 44px pada size touch, kompak pada size sm", () => {
		const { rerender } = render(
			<ReaderToolbarButton label="Perkecil" onClick={() => {}} size="touch">
				<span>ikon</span>
			</ReaderToolbarButton>,
		);
		// h-11 w-11 = 44px, ambang minimum target sentuh di repo ini.
		expect(screen.getByRole("button").className).toContain("h-11 w-11");

		rerender(
			<ReaderToolbarButton label="Perkecil" onClick={() => {}} size="sm">
				<span>ikon</span>
			</ReaderToolbarButton>,
		);
		expect(screen.getByRole("button").className).toContain("h-8 w-8");
	});

	it("meneruskan disabled dan aria-expanded", () => {
		const onClick = vi.fn();
		render(
			<ReaderToolbarButton
				label="Sembunyikan toolbar"
				onClick={onClick}
				disabled
				ariaExpanded={false}
			>
				<span>ikon</span>
			</ReaderToolbarButton>,
		);

		const button = screen.getByRole("button", { name: "Sembunyikan toolbar" });
		expect(button).toBeDisabled();
		expect(button.getAttribute("aria-expanded")).toBe("false");
	});
});

describe("ReaderToolbarDivider", () => {
	it("selalu aria-hidden supaya tidak dibacakan sebagai konten", () => {
		const { container } = render(<ReaderToolbarDivider />);
		const divider = container.firstElementChild;
		expect(divider?.getAttribute("aria-hidden")).toBe("true");
	});
});

describe("ReaderToolbarExtras", () => {
	// Pola ini dulu ditulis tiga kali; divider tanpa slot menyisakan garis
	// menggantung di ujung toolbar.
	it("tidak merender divider saat slot kosong", () => {
		const { container } = render(
			<ReaderToolbarExtras>{null}</ReaderToolbarExtras>,
		);
		expect(container.innerHTML).toBe("");
	});

	it("merender divider saat slot terisi", () => {
		const { container } = render(
			<ReaderToolbarExtras>
				<button type="button">Simpan Offline</button>
			</ReaderToolbarExtras>,
		);
		expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
		expect(
			screen.getByRole("button", { name: "Simpan Offline" }),
		).toBeInTheDocument();
	});
});
