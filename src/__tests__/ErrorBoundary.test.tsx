import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorReporter } from "@/lib/error-reporter";
import { ErrorBoundary } from "../components/ErrorBoundary";

vi.mock("@/lib/error-reporter", () => ({
	errorReporter: {
		report: vi.fn(),
	},
}));

function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
	if (shouldThrow) {
		throw new Error("Boom test error");
	}
	return <div>Konten aman</div>;
}

describe("ErrorBoundary", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.mocked(errorReporter.report).mockClear();
	});

	it("renders children when there is no error", () => {
		render(
			<ErrorBoundary>
				<ThrowingChild shouldThrow={false} />
			</ErrorBoundary>,
		);

		expect(screen.getByText("Konten aman")).toBeInTheDocument();
		expect(errorReporter.report).not.toHaveBeenCalled();
	});

	it("catches errors, shows fallback UI, and reports the error", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});

		render(
			<ErrorBoundary>
				<ThrowingChild shouldThrow={true} />
			</ErrorBoundary>,
		);

		expect(screen.getByText("Terjadi Kesalahan")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Coba Lagi" })).toBeInTheDocument();
		expect(errorReporter.report).toHaveBeenCalledWith(
			expect.objectContaining({
				message: "Boom test error",
				errorBoundary: true,
				level: "error",
			}),
		);
	});
});
