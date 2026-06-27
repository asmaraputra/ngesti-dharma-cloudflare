import { motion } from "framer-motion";
import { Target, Eye, Heart, HandHeart, Shield } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import OrnamentalDivider from "@/components/OrnamentalDivider";
import { OptimizedImage } from "@/components/OptimizedImage";
import { SEO } from "@/components/SEO";
import { fadeUp, entranceTransition } from "@/lib/motion";

const R2_BASE_URL = "https://img.ngesti-dharma.com";
const fadeInProps = fadeUp;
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
				className="relative py-20 md:py-32 flex items-center justify-center text-center text-white bg-brand-text"
				aria-label="Hero section"
			>
				<div
					className="absolute inset-0 bg-cover bg-center opacity-20"
					style={{
						backgroundImage: `url('${R2_BASE_URL}/body/hero-image1.jpg')`,
					}}
				></div>
				<Container className="relative z-10">
					<motion.h1
						className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-display font-bold mb-4 leading-tight"
						initial={{ opacity: 0, y: -20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.8 }}
					>
						Tentang Pura Ngesti Dharma
					</motion.h1>
					<motion.p
						className="text-base sm:text-lg md:text-xl max-w-2xl mx-auto text-brand-background/80 leading-relaxed"
						initial={{ opacity: 0, y: 20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.8, delay: 0.2 }}
					>
						Menjaga Api Spiritualitas, Merawat Warisan Budaya.
					</motion.p>
				</Container>
			</section>
			{/* About Section padding scaled down on mobile */}
				{/* History Section */}
				<section className="py-16 md:py-24">
					<Container className="grid md:grid-cols-2 gap-12 items-center">
						<motion.div {...fadeInProps}>
							<SectionHeading as="h1">Sejarah Singkat</SectionHeading>
							<div className="space-y-4 text-lg text-brand-text-muted leading-relaxed">
								<p>
									Pura Ngesti Dharma didirikan pada tahun 1980 oleh para tetua
									masyarakat dengan visi untuk menciptakan sebuah pusat
									spiritual yang kokoh bagi komunitas Hindu di wilayah ini.
									Dibangun di atas tanah anugerah, pura ini merupakan simbol
									gotong royong dan dedikasi.
								</p>
								<p>
									Nama "Ngesti Dharma" sendiri memiliki arti "Membangun
									Kebenaran", yang mencerminkan tujuan utama pura: menjadi
									tempat di mana umat dapat belajar, mempraktikkan, dan
									melestarikan ajaran Dharma untuk generasi yang akan datang.
								</p>
							</div>
						</motion.div>
						<motion.div
							{...fadeInProps}
							transition={{ ...fadeInProps.transition, delay: 0.2 }}
						>
							<OptimizedImage
								src={`${R2_BASE_URL}/body/hero-image3.jpg`}
								alt="Pura Ngesti Dharma Sumberjo"
								priority={true}
								width={1200}
								height={900}
								className="rounded-lg shadow-xl w-full h-auto"
							/>
						</motion.div>
					</Container>
				</section>
				{/* Vision & Mission Section */}
				<section className="py-16 md:py-24 bg-brand-surface-muted/50">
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
										<h3 className="text-3xl font-display text-brand-text">
											Visi
										</h3>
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
										<h3 className="text-3xl font-display text-brand-text">
											Misi
										</h3>
									</div>
									<ul className="list-disc list-inside space-y-2 text-brand-text-muted leading-relaxed">
										<li>Menyelenggarakan upacara keagamaan secara rutin.</li>
										<li>
											Menjadi pusat pendidikan dan pelestarian budaya Hindu.
										</li>
										<li>Membangun kerukunan internal dan eksternal umat.</li>
										<li>Mengembangkan kegiatan sosial yang bermanfaat.</li>
									</ul>
								</div>
							</motion.div>
						</div>
					</Container>
				</section>
				{/* Values Section */}
				<section className="py-16 md:py-24">
					<Container>
						<div className="grid items-start gap-10 lg:grid-cols-5 lg:gap-14">
							<motion.div {...fadeInProps} className="lg:col-span-2">
								<SectionHeading>Nilai-Nilai Kami</SectionHeading>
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
