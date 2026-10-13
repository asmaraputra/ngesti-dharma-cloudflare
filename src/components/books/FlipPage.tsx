import { forwardRef, memo, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Subscription contract between a flipbook view and each rendered page.
 *
 * The reader pushes page-image URLs imperatively through this registry so
 * HTMLFlipBook's `children` reference stays STABLE across progressive loads.
 * Any churn in `children` makes react-pageflip re-run its first effect, which
 * resets `childRef.current` and, with `renderOnlyPageLengthChange`, skips the
 * `setPages` call when the page count is unchanged. The result is an empty
 * `pages` array and a book that never initialises (no `.stf__parent`, flip
 * dead). Mid-flip it instead triggers a bounds recalculation, which is the root
 * cause of the visible jitter. Keeping the children array tied only to
 * `numPages` avoids both.
 */
export type PageSrcSubscriber = (src: string | null) => void;

export interface PageImageRegistry {
	/** Subscribe a page; returns a teardown fn. */
	subscribe: (pageNumber: number, setSrc: PageSrcSubscriber) => () => void;
	/** Snapshot read for initial mount / remount scenarios. */
	getInitialSrc: (pageNumber: number) => string | null;
}

/** Placeholder styling per host: the inline reader is light, the overlay dark. */
export type FlipPageSurface = "light" | "dark";

interface FlipPageProps {
	pageNumber: number;
	registry: PageImageRegistry;
	/** Separate override channel so removing a hi-res URL restores the standard image. */
	hiResRegistry?: PageImageRegistry;
	surface?: FlipPageSurface;
}

/**
 * Owns its own src state and subscribes to the view's registry, so one page's
 * image arriving never re-renders the parent or HTMLFlipBook. Only this leaf
 * updates its `<img>` node.
 */
export const FlipPage = memo(
	forwardRef<HTMLDivElement, FlipPageProps>(function FlipPage(
		{ pageNumber, registry, hiResRegistry, surface = "light" },
		ref,
	) {
		const [standardSrc, setStandardSrc] = useState<string | null>(() =>
			registry.getInitialSrc(pageNumber),
		);
		const [hiResSrc, setHiResSrc] = useState<string | null>(() =>
			hiResRegistry?.getInitialSrc(pageNumber) ?? null,
		);
		const src = hiResSrc ?? standardSrc;

		useEffect(() => {
			setStandardSrc(registry.getInitialSrc(pageNumber));
			return registry.subscribe(pageNumber, setStandardSrc);
		}, [pageNumber, registry]);

		useEffect(() => {
			setHiResSrc(hiResRegistry?.getInitialSrc(pageNumber) ?? null);
			return hiResRegistry?.subscribe(pageNumber, setHiResSrc);
		}, [pageNumber, hiResRegistry]);

		return (
			<div ref={ref} className="relative overflow-hidden bg-white">
				{src ? (
					<img
						src={src}
						alt={`Halaman ${pageNumber}`}
						className="block h-full w-full object-contain select-none"
						style={{ imageRendering: "crisp-edges" }}
						draggable={false}
						loading="eager"
						decoding="async"
					/>
				) : (
					<div
						className={cn(
							"flex h-full w-full items-center justify-center",
							surface === "dark" ? "bg-[#444]/80" : "bg-white",
						)}
					>
						<Loader2
							className={cn(
								"h-6 w-6 animate-spin",
								surface === "dark" ? "text-white/40" : "text-neutral-400",
							)}
						/>
					</div>
				)}
			</div>
		);
	}),
);
FlipPage.displayName = "FlipPage";
