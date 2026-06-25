import {
	type ReactNode,
	Children,
	useEffect,
	useRef,
	useState,
} from "react";
import { cn } from "@/lib/utils";
import { TOOLBAR_EASE } from "./toolbar-motion";

interface CollapsibleToolbarPanelProps {
	expanded: boolean;
	className?: string;
	/** Classes applied to the inner content wrapper of every item.
	 *  Do NOT pass `gap-*` here — use the `gap` prop instead. */
	innerClassName?: string;
	/** Gap between items in rem (e.g. 0.5 = 0.125rem = 2px). */
	gap?: number;
	children: ReactNode;
}

/**
 * Horizontal expand/collapse shell for reader toolbars.
 *
 * Unlike a width-animated container (which visibly "jumps" open first),
 * this approach gives each item its own collapsible wrapper.  Every item
 * independently animates `width: 0→scrollWidth` + `opacity` + `translateX`
 * with a staggered delay, creating a fluid fan-out where items appear to
 * slide out one by one from behind the chevron.
 *
 * Inspired by the fluid-menu pattern (21st.dev).
 *
 * Collapse is instant (no delay) so the toolbar retracts immediately.
 */
export function CollapsibleToolbarPanel({
	expanded,
	className,
	innerClassName,
	gap = 0,
	children,
}: CollapsibleToolbarPanelProps) {
	const childArray = Children.toArray(children);
	const totalChildren = childArray.length;

	/** Per-item stagger delay (ms) — clamped so long toolbars don't feel sluggish. */
	const staggerStep = Math.min(45, totalChildren > 1 ? 360 / totalChildren : 0);
	const dur = 300; // animation duration per item

	return (
		<div
			className={cn(
				"flex items-center motion-reduce:transition-none",
				!expanded && "pointer-events-none",
				className,
			)}
		>
			{childArray.map((child, index) => {
				const delay = expanded ? `${index * staggerStep}ms` : "0ms";
				return (
					<CollapsibleItem
						key={index}
						expanded={expanded}
						delay={delay}
						duration={dur}
						innerClassName={innerClassName}
						marginRight={index < totalChildren - 1 ? `${gap}rem` : "0px"}
					>
						{child}
					</CollapsibleItem>
				);
			})}
		</div>
	);
}

// ─── per-item collapsible wrapper ─────────────────────────────────────

function CollapsibleItem({
	expanded,
	delay,
	duration,
	innerClassName,
	marginRight,
	children,
}: {
	expanded: boolean;
	delay: string;
	duration: number;
	innerClassName?: string;
	marginRight: string;
	children: ReactNode;
}) {
	const innerRef = useRef<HTMLDivElement>(null);
	const [measured, setMeasured] = useState(0);

	useEffect(() => {
		const el = innerRef.current;
		if (!el) return;
		const raf = requestAnimationFrame(() => {
			setMeasured(el.scrollWidth || 0);
		});
		return () => cancelAnimationFrame(raf);
	}, []);

	const openWidth = measured > 0 ? `${measured}px` : undefined;
	const trDelay = measured > 0 ? delay : "0ms";

	return (
		<div
			style={{
				width: expanded && measured > 0 ? openWidth : "0px",
				overflow: "hidden",
				flexShrink: 0,
				opacity: expanded && measured > 0 ? 1 : 0,
				transform:
					expanded && measured > 0 ? "translateX(0)" : "translateX(-10px)",
				transitionProperty: "width, opacity, transform",
				transitionDuration: `${duration}ms, ${duration}ms, ${duration}ms`,
				transitionTimingFunction: `${TOOLBAR_EASE}, ${TOOLBAR_EASE}, ${TOOLBAR_EASE}`,
				transitionDelay: trDelay,
				marginRight,
			}}
		>
			<div
				ref={innerRef}
				className={cn("flex items-center whitespace-nowrap", innerClassName)}
			>
				{children}
			</div>
		</div>
	);
}
