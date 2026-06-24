export const TOOLBAR_TRANSITION_MS = 360;
export const TOOLBAR_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Inline style tokens — avoids ambiguous Tailwind arbitrary duration/ease utilities at build time. */
export const toolbarTransitionStyle = {
	transitionDuration: `${TOOLBAR_TRANSITION_MS}ms`,
	transitionTimingFunction: TOOLBAR_EASE,
} as const;