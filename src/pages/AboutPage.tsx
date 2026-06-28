import { motion } from "framer-motion";
import { Target, Eye, Heart, HandHeart, Shield } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { OptimizedImage } from "@/components/OptimizedImage";
import { SEO } from "@/components/SEO";
import { fadeUp } from "@/lib/motion";

const R2_BASE_URL = "https://img.ngesti-dharma.com";
const fadeInProps = fadeUp;

function Eyebrow({ children }: { children: string }) {
	return (
		<div className="flex items-center gap-4 mb-4">
			<span className="h-px w-12 bg-brand-accent" />
			<span className="font-sans text-sm font-semibold uppercase tracking-widest text-brand-accent">
				{children}
			</span>
		</div>
	);
}

export function AboutPage() {
	return (
		<div className="bg-brand-background font-sans">
			<SEO
				title="Tentang Kami"
				description="Sejarah, visi misi, dan nilai-nilai Pura Ngesti Dharma Sumberjo, Banyuwangi - tempat suci umat Hindu yang menjadi pusat spiritual komunitas sejak 1980."
				canonical="/about"
			/>
			{/* Hero Section */}
			<section
				className="relative py-20 md:py-32 overflow-hidden text-center"
				aria-label="Hero section"
			>
				<div className="absolute inset-0 z-0">
					<div
						className="h-full w-full bg-cover bg-center opacity-100"
						style={{
							backgroundImage: `url('${R2_BASE_URL}/body/hero-image1.jpg')`,
						}}
					/>
					<div className="absolute inset-0 bg-gradient-to-b from-brand-background/80 via-brand-background/95 to-brand-background" />
				</div>
				<Container className="relative z-10 max-w-4xl mx-auto">
					<motion.svg
						viewBox="0 0 20 20"
						className="mx-auto mb-6 h-7 w-7 text-brand-saffron"
						fill="currentColor"
						aria-hidden="true"
						initial={{ opacity: 0, y: -20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.8 }}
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
					</motion.svg>
					<motion.h1
						className="font-display font-bold text-brand-primary text-4xl sm:text-5xl md:text-7xl leading-tight mb-6 tracking-tight"
						initial={{ opacity: 0, y: -20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.8 }}
					>
						Menjaga Tradisi, Menerangi Nurani.
					</motion.h1>
					<motion.p
						className="text-lg md:text-xl max-w-2xl mx-auto text-brand-text-muted leading-relaxed"
						initial={{ opacity: 0, y: 20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.8, delay: 0.2 }}
					>
						Pura Ngesti Dharma berdiri sebagai suaka kedamaian di tengah dinamika
						zaman. Kami berkomitmen untuk merawat warisan leluhur dan membina
						keharmonisan komunitas melalui ajaran Dharma.
					</motion.p>
				</Container>
			</section>
			{/* History Section — asymmetric layout */}
			<section className="py-16 md:py-24 bg-brand-surface-muted/40">
				<Container className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
					<motion.div {...fadeInProps} className="md:col-span-5 order-2 md:order-1">
						<Eyebrow>Sejarah Singkat</Eyebrow>
						<h2 className="font-display text-3xl md:text-4xl text-brand-primary mb-6 tracking-tight leading-[1.1]">
							Akar yang Kokoh dalam Dharma
						</h2>
						<div className="space-y-4 text-brand-text-muted leading-relaxed">
							<p>
								Pura Ngesti Dharma didirikan pada tahun 1980 oleh para tetua
								masyarakat dengan visi untuk menciptakan sebuah pusat spiritual
								yang kokoh bagi komunitas Hindu di wilayah ini. Dibangun di atas
								tanah anugerah, pura ini merupakan simbol gotong royong dan
								dedikasi.
							</p>
							<p>
								Nama "Ngesti Dharma" sendiri memiliki arti "Membangun
								Kebenaran", yang mencerminkan tujuan utama pura: menjadi tempat
								di mana umat dapat belajar, mempraktikkan, dan melestarikan
								ajaran Dharma untuk generasi yang akan datang.
							</p>
						</div>
					</motion.div>
					<motion.div
						{...fadeInProps}
						transition={{ ...fadeInProps.transition, delay: 0.2 }}
						className="md:col-span-7 order-1 md:order-2 relative"
					>
						<div className="grid grid-cols-2 gap-4">
							<div className="h-64 rounded-lg overflow-hidden border border-brand-accent/15">
								<OptimizedImage
									src={`${R2_BASE_URL}/body/hero-image3.jpg`}
									alt="Detail ukiran batu Pura Ngesti Dharma"
									priority={true}
									width={600}
									height={512}
									className="w-full h-full"
								/>
							</div>
							<div className="h-64 mt-12 rounded-lg overflow-hidden border border-brand-accent/15">
								<OptimizedImage
									src={`${R2_BASE_URL}/body/hero-image1.jpg`}
									alt="Kebersamaan umat di Pura Ngesti Dharma"
									width={600}
									height={512}
									className="w-full h-full"
								/>
							</div>
						</div>
						<div className="absolute -z-10 -bottom-8 -right-8 w-64 h-64 bg-brand-accent/10 rounded-full blur-3xl opacity-60" />
					</motion.div>
				</Container>
			</section>
			{/* Vision & Mission Section */}
			<section className="py-16 md:py-24">
				<Container>
					<motion.div {...fadeInProps} className="text-center mb-12">
						<SectionHeading center>Visi & Misi Kami</SectionHeading>
						<p className="text-lg text-brand-text-muted max-w-3xl mx-auto">
							Menjadi mercusuar spiritual yang menyinari jalan Dharma,
							mempromosikan keharmonisan, dan melayani umat dengan tulus.
						</p>
					</motion.div>
					<div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
						<motion.div {...fadeInProps}>
							<div className="h-full rounded-xl border border-brand-accent/15 bg-brand-surface p-8 shadow-soft">
								<div className="mb-4 flex items-center gap-4">
									<div className="rounded-full bg-brand-accent/20 p-3">
										<Eye className="h-8 w-8 text-brand-accent" />
									</div>
									<h3 className="text-3xl font-display text-brand-text">Visi</h3>
								</div>
								<p className="text-brand-text-muted leading-relaxed">
									Terwujudnya komunitas Hindu yang religius, berbudaya, dan
									harmonis, yang berlandaskan pada ajaran Tri Hita Karana.
								</p>
							</div>
						</motion.div>
						<motion.div
							{...fadeInProps}
							transition={{ ...fadeInProps.transition, delay: 0.2 }}
						>
							<div className="h-full rounded-xl border border-brand-accent/15 bg-brand-surface p-8 shadow-soft">
								<div className="mb-4 flex items-center gap-4">
									<div className="rounded-full bg-brand-accent/20 p-3">
										<Target className="h-8 w-8 text-brand-accent" />
									</div>
									<h3 className="text-3xl font-display text-brand-text">Misi</h3>
								</div>
								<ul className="list-disc list-inside space-y-2 text-brand-text-muted leading-relaxed">
									<li>Menyelenggarakan upacara keagamaan secara rutin.</li>
									<li>Menjadi pusat pendidikan dan pelestarian budaya Hindu.</li>
									<li>Membangun kerukunan internal dan eksternal umat.</li>
									<li>Mengembangkan kegiatan sosial yang bermanfaat.</li>
								</ul>
							</div>
						</motion.div>
					</div>
				</Container>
			</section>
			{/* Values Section */}
			<section className="py-16 md:py-24 bg-brand-surface-muted/40">
				<Container>
					<div className="grid items-start gap-10 lg:grid-cols-5 lg:gap-14">
						<motion.div {...fadeInProps} className="lg:col-span-2">
							<Eyebrow>Nilai-Nilai Kami</Eyebrow>
							<h2 className="font-display text-3xl md:text-4xl text-brand-primary mb-4 tracking-tight leading-[1.1]">
								Landasan Komunitas
							</h2>
							<p className="text-lg text-brand-text-muted leading-relaxed">
								Tiga landasan yang menuntun setiap kegiatan dan hubungan
								komunitas di Pura Ngesti Dharma.
							</p>
						</motion.div>

						<div className="space-y-6 lg:col-span-3">
							{[
								{
									icon: Heart,
									title: "Bhakti (Devosi)",
									body: "Menumbuhkan rasa cinta dan pengabdian yang tulus kepada Ida Sang Hyang Widhi Wasa.",
								},
								{
									icon: HandHeart,
									title: "Sewa (Pelayanan)",
									body: "Mengabdi kepada sesama dan lingkungan sebagai wujud implementasi ajaran Dharma.",
								},
								{
									icon: Shield,
									title: "Satya (Kebenaran)",
									body: "Menjunjung tinggi kejujuran dan kebenaran dalam pikiran, perkataan, dan perbuatan.",
								},
							].map((value, index) => {
								const Icon = value.icon;
								return (
									<motion.div
										key={value.title}
										{...fadeInProps}
										transition={{
											...fadeInProps.transition,
											delay: index * 0.1,
										}}
										className="flex gap-5 border-l-4 border-l-brand-saffron py-2 pl-5"
									>
										<div className="mt-1 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-accent/15">
											<Icon className="h-5 w-5 text-brand-accent" />
										</div>
										<div>
											<h3 className="font-display text-2xl text-brand-text mb-2">
												{value.title}
											</h3>
											<p className="text-brand-text-muted leading-relaxed">
												{value.body}
											</p>
										</div>
									</motion.div>
								);
							})}
						</div>
					</div>
				</Container>
			</section>
		</div>
	);
}
