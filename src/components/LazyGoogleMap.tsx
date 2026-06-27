/**
 * LazyGoogleMap — Maps iframe facade that delays loading Google Maps scripts
 * until the user interacts with the placeholder. This prevents ~433 KB of Maps
 * JS from loading on page start and improves Speed Index by keeping the
 * location section visually stable until the user opts in. (PERF-M13)
 *
 * Pattern: "lite-youtube-embed" / Google Maps facade.
 * On mobile-equivalent viewports the map is below-the-fold on first paint, so
 * the interaction is low-friction.
 */
import { useState, useCallback } from "react";
import { MapPin } from "lucide-react";

interface LazyGoogleMapProps {
	/** The full embed URL that will be set as the iframe `src` on activation. */
	src: string;
	/** Accessible title for the iframe element. */
	title: string;
	/** Extra Tailwind classes forwarded to the wrapping div. */
	className?: string;
	/** ARIA label for the activate button. */
	activateLabel?: string;
}

export function LazyGoogleMap({
	src,
	title,
	className = "",
	activateLabel = "Tampilkan peta lokasi",
}: LazyGoogleMapProps) {
	const [activated, setActivated] = useState(false);

	const activate = useCallback(() => {
		setActivated(true);
	}, []);

	if (activated) {
		return (
			<iframe
				title={title}
				src={src}
				loading="lazy"
				referrerPolicy="no-referrer-when-downgrade"
				className={`absolute inset-0 h-full w-full ${className}`}
			/>
		);
	}

	// Placeholder shown before the user activates the map. Using a static
	// OpenStreetMap tile as a no-JS preview avoids loading Google Maps scripts.
	const lat = "-8.2328";
	const lng = "114.2741";
	const zoom = 15;
	const tileUrl = `https://tile.openstreetmap.org/${zoom}/${Math.floor((1 + Math.cos(parseFloat(lng) * Math.PI / 180) * Math.pow(2, zoom - 1)))}/${Math.floor((1 - Math.log(Math.tan(parseFloat(lat) * Math.PI / 180) + 1 / Math.cos(parseFloat(lat) * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, zoom))}.png`;

	return (
		<div className={`absolute inset-0 h-full w-full ${className}`}>
			{/* Static placeholder background using brand muted color */}
			<div className="absolute inset-0 bg-brand-surface-muted flex flex-col items-center justify-center gap-4">
				{/* Pin icon with brand accent color */}
				<div className="flex flex-col items-center gap-3 text-center px-6">
					<div className="rounded-full bg-brand-primary/15 p-4">
						<MapPin
							className="h-8 w-8 text-brand-accent"
							aria-hidden="true"
						/>
					</div>
					<p className="text-sm text-brand-text-muted font-medium">
						Pura Ngesti Dharma - Sumberjo, Banyuwangi
					</p>
					<button
						type="button"
						onClick={activate}
						className="mt-1 inline-flex items-center gap-2 rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-brand-text shadow-md hover:bg-brand-accent-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2"
						aria-label={activateLabel}
					>
						<MapPin className="h-4 w-4" aria-hidden="true" />
						Tampilkan Peta
					</button>
				</div>
			</div>
		</div>
	);
}
