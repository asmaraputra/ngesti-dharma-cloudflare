import { OptimizedImage } from "@/components/OptimizedImage";
import { Button } from "@/components/ui/button";
import { PadmaOrnament } from "@/components/home/PadmaOrnament";
import { HERO_IMAGE_URL } from "@/components/home/constants";
import { scrollToElementId } from "@/lib/smooth-scroll";

export function HomeHeroSection() {
	return (
		<section
			id="hero"
			className="relative flex min-h-[90vh] items-center justify-center overflow-hidden pt-20 text-center text-white"
			aria-label="Hero section"
		>
			<div className="absolute inset-0 z-0">
				<OptimizedImage
					src={HERO_IMAGE_URL}
					alt="Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi"
					priority={true}
					className="absolute inset-0 h-full w-full"
					objectFit="cover"
					sizes="100vw"
					width={1920}
					height={1080}
				/>
				<div className="absolute inset-0 bg-gradient-to-b from-brand-deep/40 via-transparent to-brand-background" />
			</div>

			<div className="relative z-10 mx-auto mt-12 max-w-4xl px-4 sm:px-6">
				<PadmaOrnament className="mb-6" />
				<h1
					className="mb-6 font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl"
					style={{ textShadow: '0 2px 16px rgba(0,0,0,0.55), 0 1px 4px rgba(0,0,0,0.45)' }}
				>
					Keheningan Dalam Dharma
				</h1>
				<p
					className="mx-auto mb-10 max-w-2xl text-base leading-relaxed text-brand-surface-muted/90 sm:text-lg md:text-xl"
					style={{ textShadow: '0 1px 8px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.4)' }}
				>
					Menyatu dengan semesta, merawat keseimbangan batin. Sebuah tempat suci
					untuk kontemplasi, persembahyangan, dan pemahaman spiritual yang mendalam.
				</p>
				<div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
					<Button
						type="button"
						size="lg"
						className="w-full rounded-full bg-brand-accent px-8 text-brand-text shadow-floating hover:bg-brand-accent-hover sm:w-auto"
						onClick={() => scrollToElementId("events")}
					>
						Agenda & Upacara
					</Button>
					<Button
						type="button"
						size="lg"
						variant="outline"
						className="w-full rounded-full border-brand-accent/80 bg-white/10 px-8 text-white backdrop-blur-sm hover:bg-brand-accent/10 hover:text-white sm:w-auto"
						onClick={() => scrollToElementId("location")}
					>
						Lokasi Kami
					</Button>
				</div>
			</div>
		</section>
	);
}