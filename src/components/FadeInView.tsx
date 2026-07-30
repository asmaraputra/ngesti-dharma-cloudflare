import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FadeInView({
	children,
	className,
	delayMs = 0,
}: {
	children: ReactNode;
	className?: string;
	delayMs?: number;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [active, setActive] = useState(false);

	useEffect(() => {
		const el = ref.current;
		if (!el || active) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) {
					setActive(true);
					observer.disconnect();
				}
			},
			// Reveal while the block is entering, not after a quarter of it is
			// already parked on screen. The bottom inset keeps tall sections
			// (hero-sized cards) from animating only once they fill the viewport.
			{ threshold: 0.1, rootMargin: "0px 0px -8% 0px" },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, [active]);

	return (
		<div
			ref={ref}
			className={cn(
				className,
				active
					? "animate-fade-in-up motion-reduce:animate-none motion-reduce:opacity-100"
					: "opacity-0",
			)}
			style={active && delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
		>
			{children}
		</div>
	);
}