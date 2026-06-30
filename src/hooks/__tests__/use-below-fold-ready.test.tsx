import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { useBelowFoldReady } from "@/hooks/use-below-fold-ready";

describe("useBelowFoldReady", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("becomes ready after idle timeout fallback", () => {
		const { result } = renderHook(() => useBelowFoldReady());

		expect(result.current).toBe(false);
		act(() => {
			vi.runAllTimers();
		});
		expect(result.current).toBe(true);
	});
});