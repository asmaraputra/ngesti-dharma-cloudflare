// ponytail: local types — keep framer-motion out of the module graph for lazy pages only

interface MotionTransition {
	duration?: number;
	ease?: string;
	delay?: number;
}

type MotionVariants = Record<string, unknown>;

// Shared entrance transition — consistent 600 ms ease-out across all pages.
export const entranceTransition: MotionTransition = { duration: 0.6, ease: 'easeOut' };

// Standard fade-up for individual elements driven by viewport scroll.
export const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.25 },
} as const;

// Fade-down variant for hero headings that enter from above.
export const fadeDown = {
  initial: { opacity: 0, y: -20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
} as const;

// Stagger container — wraps a list whose children animate sequentially.
export const staggerContainer: MotionVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

// Individual child item inside a staggerContainer.
export const staggerItem: MotionVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { duration: 0.5, ease: 'easeOut' },
  },
};