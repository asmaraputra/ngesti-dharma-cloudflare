import {
	type ReactNode,
	Children,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import { cn } from "@/lib/utils";
import { TOOLBAR_EASE, TOOLBAR_TRANSITION_MS } from "./toolbar-motion";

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
 * Collapse mirrors expand with reverse stagger so items fan back in behind
 * the chevron instead of snapping shut.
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
	const panelRef = useRef<HTMLDivElement>(null);

	/** Per-item stagger delay (ms) - clamped so long toolbars don't feel sluggish. */
	const reducedMotion = prefersReducedMotion();
	const staggerStep = reducedMotion
		? 0
		: Math.min(45, totalChildren > 1 ? 360 / totalChildren : 0);
	const dur = reducedMotion ? 0 : TOOLBAR_TRANSITION_MS;
	const collapseTotalMs = reducedMotion
		? 0
		: (totalChildren > 0 ? (totalChildren - 1) * staggerStep : 0) + dur;

	const [pointerEventsEnabled, setPointerEventsEnabled] = useState(expanded);

	useLayoutEffect(() => {
		const el = panelRef.current;
		if (!el) return;
		// Set DOM property directly because React 18 serializes inert={false} as inert="false".
		el.inert = !expanded;
	}, [expanded]);

	useEffect(() => {
		if (expanded) {
			setPointerEventsEnabled(true);
			return;
		}
		if (collapseTotalMs === 0) {
			setPointerEventsEnabled(false);
			return;
		}
		const timer = window.setTimeout(
			() => setPointerEventsEnabled(false),
			collapseTotalMs,
		);
		return () => window.clearTimeout(timer);
	}, [expanded, collapseTotalMs]);

	return (
		<div
			ref={panelRef}
			aria-hidden={!expanded}
			className={cn(
				"flex items-center motion-reduce:transition-none",
				!pointerEventsEnabled && "pointer-events-none",
				className,
			)}
		>
			{childArray.map((child, index) => {
				const staggerIndex = expanded
					? index
					: totalChildren - 1 - index;
				const delay = `${staggerIndex * staggerStep}ms`;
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
	const isOpen = expanded && measured > 0;

	return (
		<div
			className="motion-reduce:transition-none"
			style={{
				width: isOpen ? openWidth : "0px",
				overflow: "hidden",
				flexShrink: 0,
				opacity: isOpen ? 1 : 0,
				transform: isOpen ? "translateX(0)" : "translateX(-10px)",
				transitionProperty: "width, opacity, transform, margin-right",
				transitionDuration: `${duration}ms, ${duration}ms, ${duration}ms, ${duration}ms`,
				transitionTimingFunction: `${TOOLBAR_EASE}, ${TOOLBAR_EASE}, ${TOOLBAR_EASE}, ${TOOLBAR_EASE}`,
				transitionDelay: `${trDelay}, ${trDelay}, ${trDelay}, ${trDelay}`,
				marginRight: isOpen ? marginRight : "0px",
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