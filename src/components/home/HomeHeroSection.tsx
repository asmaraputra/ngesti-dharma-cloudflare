import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
	HERO_IMAGE_URL,
	HERO_LCP_HEIGHT,
	HERO_LCP_WIDTH,
} from "@/components/home/constants";
import { api } from "@/lib/api-client";
import {
	HERO_SRCSET_WIDTHS,
	getOptimizedImageProps,
} from "@/lib/image-transform";
import { queryKeys } from "@/lib/query-keys";
import { scrollToElementId } from "@/lib/smooth-scroll";

const INTERVAL_MS = 5000;
const FADE_MS = 1000;

interface HeroBackgroundSlide {
	src: string;
	alt: string;
}

const FALLBACK_SLIDES: HeroBackgroundSlide[] = [
	{
		src: HERO_IMAGE_URL,
		alt: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
	},
];

export function HomeHeroSection() {
	const sectionRef = useRef<HTMLElement>(null);
	// Default true so first paint rotates before IO fires (and tests without IO callback).
	const [isInView, setIsInView] = useState(true);

	const { data } = useQuery({
		queryKey: queryKeys.hero.backgrounds,
		queryFn: () => api<HeroBackgroundSlide[]>("/api/v1/hero-backgrounds"),
		staleTime: 5 * 60 * 1000,
		placeholderData: FALLBACK_SLIDES,
	});

	const slides = useMemo(
		() => (data?.length ? data : FALLBACK_SLIDES),
		[data],
	);
	const slideKey = slides.map((slide) => slide.src).join("|");
	const slideCount = slides.length;
	const [index, setIndex] = useState(0);

	useEffect(() => {
		setIndex(0);
	}, [slideKey]);

	// Static #hero-lcp in index.html paints before JS; remove once React hero mounts.
	useEffect(() => {
		document.getElementById("hero-lcp")?.remove();
	}, []);

	useEffect(() => {
		const el = sectionRef.current;
		if (!el) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				setIsInView(entry?.isIntersecting ?? false);
			},
			{ threshold: 0 },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (slideCount <= 1 || !isInView) return;

		const timer = window.setInterval(
			() => setIndex((current) => (current + 1) % slideCount),
			INTERVAL_MS,
		);

		return () => window.clearInterval(timer);
	}, [slideCount, slideKey, isInView]);

	return (
		<section
			ref={sectionRef}
			id="hero"
			className="relative -mt-20 flex min-h-svh items-center justify-center overflow-hidden pt-20 text-center text-white"
			aria-label="Bagian utama"
		>
			<div className="absolute -top-px left-0 right-0 bottom-0 z-0" aria-hidden="true">
				{slides.map((slide, slideIndex) => {
					const { src, srcSet } = getOptimizedImageProps(slide.src, {
						defaultWidth: HERO_LCP_WIDTH,
						width: HERO_LCP_WIDTH,
						height: HERO_LCP_HEIGHT,
						quality: 75,
						fit: "cover",
						coverRefWidth: HERO_LCP_WIDTH,
						srcsetWidths: HERO_SRCSET_WIDTHS,
					});
					return (
						<img
							key={slide.src}
							src={src}
							srcSet={srcSet || undefined}
							sizes={srcSet ? "100vw" : undefined}
							alt={slide.alt}
							width={HERO_LCP_WIDTH}
							height={HERO_LCP_HEIGHT}
							loading={slideIndex === 0 ? "eager" : "lazy"}
							decoding={slideIndex === 0 ? "sync" : "async"}
							{...(slideIndex === 0 ? { fetchpriority: "high" } : {})}
							className={`absolute -top-px left-0 right-0 h-[calc(100%+2px)] w-full object-cover transition-opacity ease-in-out ${
								slideIndex === index ? "opacity-100" : "opacity-0"
							}`}
							style={{ transitionDuration: `${FADE_MS}ms` }}
						/>
					);
				})}
				<div className="absolute inset-0 bg-gradient-to-b from-brand-deep/40 via-transparent to-brand-background" />
			</div>

			<div className="relative z-10 mx-auto mt-8 max-w-4xl px-4 sm:px-6">
				<h1
					className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mb-6 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl"
					style={{
						textShadow:
							"0 2px 16px rgba(0,0,0,0.55), 0 1px 4px rgba(0,0,0,0.45)",
					}}
				>
					Pura Ngesti Dharma
				</h1>
				<p
					className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mx-auto mb-3 max-w-2xl font-display text-xl font-semibold leading-snug text-brand-surface sm:text-2xl md:text-3xl"
					style={{
						animationDelay: "100ms",
						textShadow: "0 1px 10px rgba(0,0,0,0.55), 0 1px 3px rgba(0,0,0,0.4)",
					}}
				>
					Keheningan Dalam Dharma
				</p>
				<p
					className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mx-auto mb-10 max-w-2xl text-base leading-relaxed text-brand-surface-muted/90 sm:text-lg md:text-xl"
					style={{
						animationDelay: "200ms",
						textShadow: "0 1px 8px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.4)",
					}}
				>
					Tempat suci umat Hindu di Sumberjo, Banyuwangi. Menyatu dengan semesta,
					merawat keseimbangan batin, untuk kontemplasi, persembahyangan, dan
					pemahaman spiritual yang mendalam.
				</p>
				<div
					className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 flex flex-col items-center justify-center gap-4 sm:flex-row"
					style={{ animationDelay: "300ms" }}
				>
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
