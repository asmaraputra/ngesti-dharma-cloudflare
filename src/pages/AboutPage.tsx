import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Check, MapPin } from "lucide-react";
import { Container } from "@/components/Container";
import { FadeInView } from "@/components/FadeInView";
import { OptimizedImage } from "@/components/OptimizedImage";
import SectionHeading from "@/components/SectionHeading";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { GOOGLE_MAPS_URL } from "@/components/home/constants";
import { R2_BASE_URL } from "@/lib/image-transform";

const CORE_VALUES = [
	{
		img: `${R2_BASE_URL}/body/about/nilai-bhakti.webp`,
		title: "Bhakti",
		body: "Devosi yang tulus kepada Ida Sang Hyang Widhi Wasa dalam setiap persembahyangan dan laku keseharian.",
	},
	{
		img: `${R2_BASE_URL}/body/about/nilai-sewa.webp`,
		title: "Sewa",
		body: "Pelayanan tanpa pamrih kepada sesama umat, masyarakat sekitar, dan kelestarian lingkungan.",
	},
	{
		img: `${R2_BASE_URL}/body/about/nilai-satya.webp`,
		title: "Satya",
		body: "Kebenaran, kejujuran, dan keselarasan dalam pikiran, perkataan, serta perbuatan.",
	},
] as const;

const VISIT_ETIQUETTE = [
	"Berpakaian sopan dan rapi",
	"Menjaga kesucian area pura",
	"Menjaga kebersihan lingkungan",
	"Menghormati jalannya upacara",
] as const;

export function AboutPage() {
	return (
		<div className="bg-brand-background font-sans text-brand-text">
			<SEO
				title="Tentang Kami"
				description="Sejarah, visi misi, dan nilai-nilai Pura Ngesti Dharma Sumberjo, Banyuwangi - tempat suci umat Hindu yang menjadi pusat spiritual komunitas sejak 1980."
				canonical="/about"
			/>

			<section
				className="relative flex min-h-[clamp(28rem,68svh,44rem)] items-end overflow-hidden bg-brand-deep"
				aria-label="Bagian utama"
			>
				<div className="absolute inset-0">
					<OptimizedImage
						src={`${R2_BASE_URL}/body/hero-image1.jpg`}
						alt="Pura Ngesti Dharma dalam cahaya pagi"
						priority
						width={1920}
						height={1080}
						sizes="100vw"
						showPlaceholder={false}
						className="h-full w-full opacity-75"
					/>
				</div>
				<div className="absolute inset-0 bg-gradient-to-t from-brand-deep via-brand-deep/45 to-brand-deep/15" />
				<Container className="relative py-12 sm:py-16 md:py-20">
					<div className="max-w-3xl">
						<span
							className="mb-5 block h-1 w-12 rounded-full bg-brand-highlight"
							aria-hidden="true"
						/>
						<h1 className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 font-display text-4xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl">
							Menjaga Tradisi, Menerangi Nurani.
						</h1>
						<p
							className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-5 max-w-xl text-base leading-relaxed text-brand-inverse-muted sm:text-lg"
							style={{ animationDelay: "100ms" }}
						>
							Pura Ngesti Dharma merawat warisan leluhur dan membina keharmonisan
							komunitas umat Hindu di Sumberjo, Banyuwangi melalui ajaran Dharma.
						</p>
						<a
							href="#sejarah"
							className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 mt-7 inline-flex min-h-touch items-center gap-2 border-b border-brand-highlight pb-1.5 text-sm font-semibold text-white transition-colors hover:text-brand-highlight focus-visible:outline-white"
							style={{ animationDelay: "200ms" }}
						>
							Pelajari kisah pura
							<ArrowDownRight className="h-4 w-4" aria-hidden="true" />
						</a>
					</div>
				</Container>
			</section>

			<section
				id="sejarah"
				className="scroll-mt-20 py-16 md:py-24"
				aria-labelledby="sejarah-heading"
			>
				<Container>
					<div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
						<FadeInView className="lg:col-span-6">
							<div className="mb-4 inline-flex items-baseline gap-2.5 text-brand-primary">
								<span className="font-display text-sm font-semibold">
									Berdiri sejak
								</span>
								<strong className="font-display text-3xl font-bold leading-none tabular-nums sm:text-4xl">
									1980
								</strong>
							</div>
							<SectionHeading id="sejarah-heading">
								Akar yang Kokoh dalam Dharma
							</SectionHeading>
							<div className="max-w-[65ch] space-y-5 text-base leading-relaxed text-brand-text">
								<p>
									Pura Ngesti Dharma didirikan oleh para tetua masyarakat sebagai
									pusat persembahyangan dan pembinaan spiritual bagi komunitas
									umat Hindu di Dusun Sumberjo, Desa Jambewangi, Kecamatan Sempu,
									Banyuwangi.
								</p>
								<blockquote className="font-editorial border-l-4 border-brand-primary bg-brand-tint/60 py-4 pl-5 pr-4 text-lg italic leading-relaxed text-brand-text">
									&ldquo;Ngesti Dharma&rdquo; berarti membangun dan menumbuhkan
									kebenaran: sebuah ruang untuk belajar, mempraktikkan, dan
									melestarikan ajaran Dharma bersama umat.
								</blockquote>
								<p className="text-brand-text-muted">
									Dari generasi ke generasi, halaman suci ini dirawat melalui
									semangat gotong royong sebagai tempat berteduh batin,
									melaksanakan upacara keagamaan, serta mewariskan nilai luhur
									kepada generasi muda.
								</p>
							</div>
						</FadeInView>

						<FadeInView delayMs={80} className="lg:col-span-6">
							<figure>
								<div className="image-edge aspect-[4/3] overflow-hidden rounded-lg border border-brand-border bg-brand-surface-muted">
									<OptimizedImage
										src={`${R2_BASE_URL}/body/hero-image3.jpg`}
										alt="Detail ukiran batu Pura Ngesti Dharma"
										width={960}
										height={720}
										sizes="(max-width: 1024px) 100vw, 48vw"
										className="h-full w-full"
									/>
								</div>
								<figcaption className="mt-3 text-xs text-brand-text-muted">
									Ukiran batu dan ruang sakral yang dirawat bersama oleh umat.
								</figcaption>
							</figure>
						</FadeInView>
					</div>
				</Container>
			</section>

			<section
				className="bg-brand-tint py-16 md:py-24"
				aria-labelledby="visi-heading"
			>
				<Container>
					<FadeInView className="max-w-2xl">
						<SectionHeading id="visi-heading">Visi &amp; Misi</SectionHeading>
						<p className="text-base leading-relaxed text-brand-text-muted sm:text-lg">
							Berlandaskan ajaran Tri Hita Karana dalam menjaga keharmonisan
							hubungan dengan Tuhan, sesama manusia, dan alam semesta.
						</p>
					</FadeInView>

					<FadeInView
						delayMs={80}
						className="mt-10 grid items-stretch gap-6 lg:grid-cols-12"
					>
						<div className="grid gap-6 sm:grid-cols-2 lg:col-span-7 lg:grid-cols-1">
							<article className="rounded-lg border border-brand-border bg-brand-surface p-6 shadow-soft sm:p-7">
								<h3 className="font-display text-xl font-bold text-brand-primary sm:text-2xl">
									Visi
								</h3>
								<p className="mt-3 text-base leading-relaxed text-brand-text">
									Terwujudnya komunitas Hindu yang religius, berbudaya, dan
									harmonis, yang berlandaskan pada ajaran Tri Hita Karana.
								</p>
							</article>
							<article className="rounded-lg border border-brand-border bg-brand-surface p-6 shadow-soft sm:p-7">
								<h3 className="font-display text-xl font-bold text-brand-primary sm:text-2xl">
									Misi
								</h3>
								<p className="mt-3 text-base leading-relaxed text-brand-text">
									Menyelenggarakan upacara keagamaan secara rutin, menjadi pusat
									pendidikan dan pelestarian budaya Hindu, serta membangun
									kerukunan dan kegiatan sosial yang bermanfaat bagi umat.
								</p>
							</article>
						</div>

						<div className="lg:col-span-5">
							<div className="image-edge h-full min-h-[260px] overflow-hidden rounded-lg border border-brand-border bg-brand-surface-muted">
								<OptimizedImage
									src={`${R2_BASE_URL}/body/hero-image1.jpg`}
									alt="Halaman dalam Pura Ngesti Dharma"
									width={960}
									height={720}
									sizes="(max-width: 1024px) 100vw, 42vw"
									className="h-full w-full"
								/>
							</div>
						</div>
					</FadeInView>
				</Container>
			</section>

			<section
				className="bg-brand-background py-16 md:py-24"
				aria-labelledby="nilai-heading"
			>
				<Container>
					<FadeInView className="max-w-2xl">
						<SectionHeading id="nilai-heading">Nilai-Nilai Kami</SectionHeading>
						<p className="text-base leading-relaxed text-brand-text-muted sm:text-lg">
							Tiga landasan hidup yang membimbing kebersamaan dan pelayanan di
							Pura Ngesti Dharma.
						</p>
					</FadeInView>

					<div className="mt-10 grid gap-6 sm:grid-cols-3 lg:gap-8">
						{CORE_VALUES.map(({ img, title, body }, index) => (
							<FadeInView key={title} delayMs={index * 80}>
								<article className="flex h-full flex-col overflow-hidden rounded-lg border border-brand-border bg-brand-surface shadow-soft">
									<div className="aspect-[4/3] overflow-hidden bg-brand-surface-muted">
										<OptimizedImage
											src={img}
											alt={`Perwujudan nilai ${title} di Pura Ngesti Dharma`}
											width={640}
											height={480}
											sizes="(max-width: 640px) 100vw, 33vw"
											className="h-full w-full"
										/>
									</div>
									<div className="flex flex-1 flex-col p-5 sm:p-6">
										<h3 className="font-display text-xl font-bold text-brand-text">
											{title}
										</h3>
										<p className="mt-2 text-sm leading-relaxed text-brand-text-muted">
											{body}
										</p>
									</div>
								</article>
							</FadeInView>
						))}
					</div>
				</Container>
			</section>

			<section
				className="bg-brand-tint py-16 md:py-20"
				aria-labelledby="kunjungan-heading"
			>
				<Container>
					<div className="rounded-lg bg-brand-deep p-7 text-white sm:p-10 lg:p-12">
						<div className="grid items-center gap-8 lg:grid-cols-12">
							<div className="lg:col-span-7">
								<span
									className="mb-4 block h-1 w-12 rounded-full bg-brand-highlight"
									aria-hidden="true"
								/>
								<h2
									id="kunjungan-heading"
									className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl"
								>
									Kunjungi Pura Ngesti Dharma
								</h2>
								<p className="mt-3 flex items-start gap-2.5 text-sm leading-relaxed text-brand-inverse-muted sm:text-base">
									<MapPin
										className="mt-0.5 h-4 w-4 shrink-0 text-brand-highlight"
										aria-hidden="true"
									/>
									<span>
										Dusun Sumberjo, Desa Jambewangi, Kec. Sempu, Kabupaten
										Banyuwangi, Jawa Timur 68468
									</span>
								</p>
								<ul className="mt-6 grid grid-cols-1 gap-2.5 text-sm text-brand-inverse-muted sm:grid-cols-2">
									{VISIT_ETIQUETTE.map((item) => (
										<li key={item} className="flex items-center gap-2.5">
											<Check
												className="h-4 w-4 shrink-0 text-brand-highlight"
												aria-hidden="true"
											/>
											<span>{item}</span>
										</li>
									))}
								</ul>
							</div>

							<div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:col-span-5 lg:justify-end">
								<Button
									asChild
									size="lg"
									className="bg-white text-brand-primary hover:bg-brand-tint"
								>
									<a
										href={GOOGLE_MAPS_URL}
										target="_blank"
										rel="noopener noreferrer"
									>
										Buka Rute di Google Maps
										<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
									</a>
								</Button>
								<Button
									asChild
									size="lg"
									variant="outline"
									className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
								>
									<Link to="/buku">Jelajahi Pustaka</Link>
								</Button>
							</div>
						</div>
					</div>
				</Container>
			</section>
		</div>
	);
}
