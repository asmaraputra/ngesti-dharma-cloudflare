import { cn } from "@/lib/utils";

interface PadmaOrnamentProps {
	className?: string;
	centered?: boolean;
}

export function PadmaOrnament({ className, centered = true }: PadmaOrnamentProps) {
	return (
		<div className={cn("flex items-center gap-2", centered && "justify-center", className)}>
			<span className="block h-px w-12 bg-brand-saffron/50" />
			<svg
				viewBox="0 0 20 20"
				className="h-4 w-4 flex-shrink-0 text-brand-saffron/80"
				fill="currentColor"
				aria-hidden="true"
			>
				<ellipse cx="10" cy="5.5" rx="1.8" ry="3.5" />
				<ellipse cx="10" cy="14.5" rx="1.8" ry="3.5" />
				<ellipse cx="5.5" cy="10" rx="3.5" ry="1.8" />
				<ellipse cx="14.5" cy="10" rx="3.5" ry="1.8" />
				<ellipse cx="6.7" cy="6.7" rx="1.5" ry="3" transform="rotate(45 6.7 6.7)" />
				<ellipse cx="13.3" cy="6.7" rx="1.5" ry="3" transform="rotate(-45 13.3 6.7)" />
				<ellipse cx="6.7" cy="13.3" rx="1.5" ry="3" transform="rotate(-45 6.7 13.3)" />
				<ellipse cx="13.3" cy="13.3" rx="1.5" ry="3" transform="rotate(45 13.3 13.3)" />
				<circle cx="10" cy="10" r="2" />
			</svg>
			<span className="block h-px w-12 bg-brand-saffron/50" />
		</div>
	);
}