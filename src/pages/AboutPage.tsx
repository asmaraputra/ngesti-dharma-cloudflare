import { ArrowDownRight } from "lucide-react";
import { Container } from "@/components/Container";
import { FadeInView } from "@/components/FadeInView";
import { OptimizedImage } from "@/components/OptimizedImage";
import OrnamentalDivider from "@/components/OrnamentalDivider";
import { SEO } from "@/components/SEO";
import { R2_BASE_URL } from "@/lib/image-transform";

function RuleLabel({ children, className = "" }: { children: string; className?: string }) {
	return (
		<div className={`flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-brand-primary ${className}`}>
			<span className="h-px w-10 bg-brand-accent" />
			{children}
		</div>
	);
}

export function AboutPage() {
	return (
		<div className="bg-brand-background font-sans text-brand-text">
			<SEO
				title="Tentang Kami"
				description="Sejarah, visi misi, dan nilai-nilai Pura Ngesti Dharma Sumberjo, Banyuwangi - tempat suci umat Hindu yang menjadi pusat spiritual komunitas sejak 1980."
				canonical="/about"
			/>

			<section className="relative min-h-[clamp(42rem,88svh,60rem)] overflow-hidden bg-brand-deep" aria-label="Bagian utama">
				<div className="absolute inset-0">
					<OptimizedImage
						src={`${R2_BASE_URL}/body/hero-image1.jpg`}
						alt="Pura Ngesti Dharma dalam cahaya pagi"
						priority
						width={1920}
						height={1080}
						sizes="100vw"
						showPlaceholder={false}
						className="h-full w-full opacity-70"
					/>
				</div>
				<div className="absolute inset-0 bg-gradient-to-t from-brand-deep via-brand-deep/25 to-brand-deep/10" />
				<Container className="relative flex min-h-[clamp(42rem,88svh,60rem)] flex-col justify-between py-8 sm:py-10">
					<div className="flex items-start justify-between text-sm text-brand-background/80">
						<span className="font-display text-2xl tracking-tight">Ngesti Dharma</span>
						<span className="hidden sm:block">ABOUT / 01</span>
					</div>
					<div className="max-w-4xl pb-10 sm:pb-14">
						<RuleLabel className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 text-brand-highlight">Tentang Pura</RuleLabel>
						<h1 className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-6 max-w-3xl font-display text-5xl leading-[0.94] tracking-[-0.035em] text-brand-background sm:text-7xl lg:text-8xl" style={{ animationDelay: "100ms" }}>
							Menjaga Tradisi, Menerangi Nurani.
						</h1>
						<p className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-7 max-w-xl text-base leading-relaxed text-brand-background/80 sm:text-lg" style={{ animationDelay: "200ms" }}>
							Pura Ngesti Dharma merawat warisan leluhur dan membina keharmonisan komunitas melalui ajaran Dharma.
						</p>
						<a href="#sejarah" className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-8 inline-flex min-h-touch items-center gap-3 border-b border-brand-highlight pb-2 text-sm font-semibold text-brand-background transition-[color,transform] hover:text-brand-highlight active:scale-[0.96]" style={{ animationDelay: "300ms" }}>
							Jelajahi kisah kami <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
						</a>
					</div>
				</Container>
			</section>

			<section id="sejarah" className="py-16 md:py-24" aria-labelledby="sejarah-heading">
				<Container>
					<div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
						<FadeInView className="lg:col-span-4">
							<div className="sticky top-28">
								<p className="font-display text-[clamp(7rem,15vw,13rem)] leading-none tracking-[-0.08em] text-brand-primary/15">1980</p>
								<RuleLabel>Sejarah Singkat</RuleLabel>
								<h2 id="sejarah-heading" className="mt-5 font-display text-4xl leading-none tracking-tight text-brand-primary sm:text-5xl">Akar yang Kokoh dalam Dharma</h2>
							</div>
						</FadeInView>
						<FadeInView delayMs={100} className="grid gap-8 sm:grid-cols-5 lg:col-span-8">
							<div className="sm:col-span-3">
								<div className="aspect-[4/5] overflow-hidden border border-brand-accent/20">
									<OptimizedImage src={`${R2_BASE_URL}/body/hero-image3.jpg`} alt="Detail ukiran batu Pura Ngesti Dharma" width={720} height={900} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 60vw, 40vw" className="h-full w-full" />
								</div>
								<p className="mt-3 text-xs uppercase tracking-widest text-brand-text-muted">Batu, doa, dan tangan yang merawat</p>
							</div>
							<div className="flex flex-col justify-end sm:col-span-2">
								<p className="border-l border-brand-accent pl-5 text-base leading-relaxed text-brand-text-muted">Pura ini didirikan oleh para tetua masyarakat sebagai pusat spiritual bagi komunitas Hindu di wilayah ini.</p>
								<p className="mt-6 border-l border-brand-accent pl-5 text-base leading-relaxed text-brand-text-muted">&ldquo;Ngesti Dharma&rdquo; berarti membangun kebenaran, sebuah tujuan untuk belajar, mempraktikkan, dan melestarikan Dharma.</p>
							</div>
						</FadeInView>
					</div>
				</Container>
			</section>

			<section className="bg-brand-surface-muted/50 py-16 md:py-24" aria-labelledby="visi-heading">
				<Container>
					<FadeInView className="max-w-3xl">
						<h2 id="visi-heading" className="font-display text-5xl uppercase leading-none tracking-tight text-brand-text sm:text-6xl">Visi &amp; Misi Kami</h2>
						<p className="mt-4 text-lg text-brand-primary sm:text-xl">Terwujudnya komunitas Hindu yang religius, berbudaya, dan harmonis.</p>
					</FadeInView>
					<OrnamentalDivider className="!py-10" />
					<FadeInView delayMs={100} className="grid gap-10 lg:grid-cols-12 lg:gap-14">
						<div className="border-l border-brand-accent/60 pl-6 lg:col-span-3">
							<h3 className="font-display text-3xl text-brand-primary">Visi</h3>
							<p className="mt-5 leading-relaxed text-brand-text-muted">Terwujudnya komunitas Hindu yang religius, berbudaya, dan harmonis, yang berlandaskan pada ajaran Tri Hita Karana.</p>
						</div>
						<div className="border-l border-brand-accent/60 pl-6 lg:col-span-4">
							<h3 className="font-display text-3xl text-brand-primary">Misi</h3>
							<p className="mt-5 leading-relaxed text-brand-text-muted">Menyelenggarakan upacara keagamaan secara rutin, menjadi pusat pendidikan dan pelestarian budaya Hindu, serta membangun kerukunan dan kegiatan sosial yang bermanfaat bagi umat.</p>
						</div>
						<div className="relative lg:col-span-5">
							<div className="aspect-[16/10] overflow-hidden">
								<OptimizedImage src={`${R2_BASE_URL}/body/hero-image1.jpg`} alt="Halaman dalam Pura Ngesti Dharma" width={720} height={450} className="h-full w-full" />
							</div>
							<div className="absolute -bottom-6 -right-2 w-28 overflow-hidden border-4 border-brand-surface bg-brand-surface shadow-lg sm:w-36">
								<div className="aspect-square overflow-hidden">
									<OptimizedImage src={`${R2_BASE_URL}/body/hero-image3.jpg`} alt="Relief teratai pada batu candi" width={288} height={288} className="h-full w-full" />
								</div>
							</div>
						</div>
					</FadeInView>
				</Container>
			</section>

			<section className="py-16 md:py-24" aria-labelledby="nilai-heading">
				<Container>
					<FadeInView className="max-w-xl">
						<h2 id="nilai-heading" className="inline-block border-b-2 border-brand-accent pb-2 font-display text-4xl uppercase tracking-tight text-brand-primary sm:text-5xl">&ldquo;Nilai-Nilai Kami&rdquo;</h2>
						<p className="mt-4 font-display text-2xl text-brand-text sm:text-3xl">Landasan Komunitas</p>
					</FadeInView>
					<div className="mt-14 grid gap-8 sm:grid-cols-3">
						{[
							{ img: `${R2_BASE_URL}/body/about/nilai-bhakti.webp`, title: "Bhakti", body: "Devosi yang tulus kepada Ida Sang Hyang Widhi Wasa.", offset: "" },
							{ img: `${R2_BASE_URL}/body/about/nilai-sewa.webp`, title: "Sewa", body: "Pelayanan kepada sesama dan lingkungan.", offset: "sm:mt-16" },
							{ img: `${R2_BASE_URL}/body/about/nilai-satya.webp`, title: "Satya", body: "Kebenaran dalam pikiran, perkataan, dan perbuatan.", offset: "sm:mt-32" },
						].map(({ img, title, body, offset }, index) => (
							<FadeInView key={title} delayMs={index * 120} className={offset}>
								<figure>
									<div className="aspect-[5/4] overflow-hidden [clip-path:polygon(6%_0,100%_0,94%_100%,0_100%)]">
										<OptimizedImage src={img} alt={`Perwujudan nilai ${title} di Pura Ngesti Dharma`} width={560} height={448} className="h-full w-full" />
									</div>
									<figcaption className="mt-4 border-l-2 border-brand-saffron pl-4">
										<h3 className="font-display text-2xl text-brand-text">{title}</h3>
										<p className="mt-1 leading-relaxed text-brand-text-muted">{body}</p>
									</figcaption>
								</figure>
							</FadeInView>
						))}
					</div>
				</Container>
			</section>
		</div>
	);
}
