/**
 * Legacy hero panel (kiri-atas, max-w-[400px]) — tidak dirender di HomePage.
 *
 * Restore: di HomePage.tsx, ganti <HomeHeroSection /> dengan:
 *   <HomeHeroPanelLegacy />
 * dan set heroImage kembali ke Sunrise-NgestiDharma.webp jika diperlukan.
 */
import { Link } from "react-router-dom";
import { Container } from "@/components/Container";
import { OptimizedImage } from "@/components/OptimizedImage";
import { Button } from "@/components/ui/button";
import {
	HERO_IMAGE_URL,
	GOOGLE_MAPS_URL,
} from "@/components/home/constants";

export function HomeHeroPanelLegacy() {
	return (
		<section
			id="hero"
			className="relative flex h-[56vh] min-h-[420px] items-start justify-start overflow-hidden text-left text-white sm:h-[68vh] sm:min-h-[520px] md:h-[82vh] md:min-h-[620px]"
			aria-label="Hero section"
		>
			<div className="absolute inset-0 z-10 bg-gradient-to-b from-black/50 via-transparent to-transparent" />
			<div className="absolute inset-0 z-10 bg-gradient-to-r from-black/25 via-transparent to-transparent" />
			<div className="absolute inset-0">
				<OptimizedImage
					src={HERO_IMAGE_URL}
					alt="Pemandangan matahari terbit di Pura Ngesti Dharma Sumberjo, Banyuwangi"
					priority={true}
					className="absolute inset-0 h-full w-full"
					objectFit="cover"
					sizes="100vw"
					width={1920}
					height={1080}
				/>
			</div>

			<Container className="relative z-20 pt-6 sm:pt-8 md:pt-10">
				<div className="max-w-[360px] rounded-lg border border-white/15 border-l-4 border-l-brand-saffron bg-black/35 px-3 py-3 shadow-floating backdrop-blur-sm sm:max-w-[400px] sm:px-5 sm:py-4">
					<h1 className="font-display text-2xl font-bold leading-[1.08] tracking-tight drop-shadow-sm sm:text-3xl md:text-4xl">
						<span className="block">Harmoni Spiritual di</span>
						<span className="block">Jantung Banyuwangi.</span>
					</h1>
					<p className="mt-2 text-[11px] leading-snug text-white/85 drop-shadow-sm sm:mt-2.5 sm:text-sm">
						Tempat suci umat Hindu di Sumberjo, Banyuwangi.
						<br />
						Temukan kedamaian, pelajari tradisi, dan jadilah
						<br />
						bagian dari komunitas kami.
					</p>

					<div className="mt-3 flex flex-wrap items-center gap-2">
						<Button
							asChild
							size="sm"
							className="h-7 rounded-full bg-brand-accent px-4 text-[11px] text-brand-text shadow-floating hover:bg-brand-accent-hover sm:text-xs"
						>
							<Link to="/about">Jadwal Sembahyang</Link>
						</Button>
						<Button
							asChild
							size="sm"
							variant="outline"
							className="h-7 rounded-full border-white/50 bg-white/10 px-4 text-[11px] text-white hover:bg-white/20 hover:text-white sm:text-xs"
						>
							<a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer">
								Lokasi Kami
							</a>
						</Button>
					</div>
				</div>
			</Container>
		</section>
	);
}