import { useEffect, useRef, type RefObject } from "react";

interface ReadingProgressBarProps {
	targetRef: RefObject<HTMLElement | null>;
}

/**
 * GPU-composited top progress bar tracking scroll progress through the article body.
 * Updates DOM transform directly via rAF to avoid React re-renders during scroll.
 */
export function ReadingProgressBar({ targetRef }: ReadingProgressBarProps) {
	const barRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let rafId = 0;

		const update = () => {
			rafId = 0;
			const target = targetRef.current;
			const bar = barRef.current;
			if (!target || !bar) return;

			const rect = target.getBoundingClientRect();
			const articleTop = window.scrollY + rect.top;
			const readableDistance = Math.max(1, target.offsetHeight - window.innerHeight * 0.65);
			const raw = (window.scrollY - articleTop + window.innerHeight * 0.25) / readableDistance;
			const progress = Math.min(1, Math.max(0, raw));
			bar.style.transform = `scaleX(${progress})`;
		};

		const schedule = () => {
			if (rafId) return;
			rafId = window.requestAnimationFrame(update);
		};

		update();
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule, { passive: true });

		return () => {
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
			if (rafId) window.cancelAnimationFrame(rafId);
		};
	}, [targetRef]);

	return (
		<div
			className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] bg-transparent"
			aria-hidden="true"
		>
			<div
				ref={barRef}
				className="h-full w-full origin-left bg-brand-highlight will-change-transform"
				style={{ transform: "scaleX(0)" }}
			/>
		</div>
	);
}
