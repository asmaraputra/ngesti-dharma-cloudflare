import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

const TOOLBAR_TRANSITION_MS = 360;
const TOOLBAR_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

interface CollapsibleToolbarPanelProps {
	expanded: boolean;
	className?: string;
	innerClassName?: string;
	children: ReactNode;
}

/**
 * Horizontal expand/collapse shell for reader toolbars.
 * Uses the CSS grid 0fr → 1fr trick so width animates to the true content
 * size instead of guessing a max-width.
 */
export function CollapsibleToolbarPanel({
	expanded,
	className,
	innerClassName,
	children,
}: CollapsibleToolbarPanelProps) {
	return (
		<div
			className={cn(
				"grid min-w-0 motion-reduce:transition-none",
				expanded ? "grid-cols-[1fr]" : "grid-cols-[0fr]",
				!expanded && "pointer-events-none",
				className,
			)}
			style={{
				transitionProperty: "grid-template-columns",
				transitionDuration: `${TOOLBAR_TRANSITION_MS}ms`,
				transitionTimingFunction: TOOLBAR_EASE,
				// Collapse width only after the inner fade starts.
				transitionDelay: expanded ? "0ms" : "70ms",
			}}
			aria-hidden={!expanded}
		>
			<div className="min-w-0 overflow-hidden">
				<div
					className={cn(
						"flex items-center whitespace-nowrap motion-reduce:transition-none",
						expanded ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2",
						innerClassName,
					)}
					style={{
						transitionProperty: "opacity, transform",
						transitionDuration: `${TOOLBAR_TRANSITION_MS}ms`,
						transitionTimingFunction: TOOLBAR_EASE,
						// Expand content slightly after the shell begins opening.
						transitionDelay: expanded ? "90ms" : "0ms",
					}}
				>
					{children}
				</div>
			</div>
		</div>
	);
}