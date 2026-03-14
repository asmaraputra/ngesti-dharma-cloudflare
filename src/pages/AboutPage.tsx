import { motion } from 'framer-motion';
import { Target, Eye, Heart, HandHeart, Shield } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import SectionHeading from '@/components/SectionHeading';
import OrnamentalDivider from '@/components/OrnamentalDivider';
import { OptimizedImage } from '@/components/OptimizedImage';

const R2_BASE_URL = 'https://img.ngesti-dharma.com';
const fadeInProps = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: 'easeOut' as const },
  viewport: { once: true, amount: 0.3 },
};
export function AboutPage() {
  return (
    <div className="bg-brand-background font-sans">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />
      {/* Hero Section */}
      <section 
        className="relative py-32 md:py-48 flex items-center justify-center text-center text-white bg-brand-text"
        aria-label="Hero section"
      >
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: `url('${R2_BASE_URL}/body/hero-image1.jpg')` }}
        ></div>
        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
          <motion.h1
            className="text-5xl md:text-7xl font-display font-bold mb-4"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            Tentang Pura Ngesti Dharma
          </motion.h1>
          <motion.p
            className="text-lg md:text-xl max-w-2xl mx-auto text-gray-200"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            Menjaga Api Spiritualitas, Merawat Warisan Budaya.
          </motion.p>
        </div>
      </section>
      <main id="main-content">
        {/* History Section */}
        <section className="py-20 md:py-28">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48 grid md:grid-cols-2 gap-12 items-center">
            <motion.div {...fadeInProps}>
              <SectionHeading>Sejarah Singkat</SectionHeading>
              <div className="space-y-4 text-lg text-gray-700 leading-relaxed">
                <p>
                  Pura Ngesti Dharma didirikan pada tahun 1980 oleh para tetua masyarakat dengan visi untuk menciptakan sebuah pusat spiritual yang kokoh bagi komunitas Hindu di wilayah ini. Dibangun di atas tanah anugerah, pura ini merupakan simbol gotong royong dan dedikasi.
                </p>
                <p>
                  Nama "Ngesti Dharma" sendiri memiliki arti "Membangun Kebenaran", yang mencerminkan tujuan utama pura: menjadi tempat di mana umat dapat belajar, mempraktikkan, dan melestarikan ajaran Dharma untuk generasi yang akan datang.
                </p>
              </div>
            </motion.div>
            <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.2 }}>
              <OptimizedImage
                src={`${R2_BASE_URL}/body/hero-image3.jpg`}
                alt="Pura Ngesti Dharma Sumberjo"
                priority={true}
                width={1200}
                height={900}
                className="rounded-lg shadow-xl w-full h-auto"
              />
            </motion.div>
          </div>
        </section>
        {/* Vision & Mission Section */}
        <section className="py-20 md:py-28 bg-stone-100">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
            <motion.div {...fadeInProps} className="text-center mb-12">
              <SectionHeading center>Visi & Misi Kami</SectionHeading>
              <p className="text-lg text-gray-700 max-w-3xl mx-auto">
                Menjadi mercusuar spiritual yang menyinari jalan Dharma, mempromosikan keharmonisan, dan melayani umat dengan tulus.
              </p>
            </motion.div>
            <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              <motion.div {...fadeInProps}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="bg-brand-accent/20 p-3 rounded-full">
                      <Eye className="h-8 w-8 text-brand-accent" />
                    </div>
                    <h3 className="text-3xl font-display text-brand-text">Visi</h3>
                  </div>
                  <p className="text-gray-700 leading-relaxed">
                    Terwujudnya komunitas Hindu yang religius, berbudaya, dan harmonis, yang berlandaskan pada ajaran Tri Hita Karana.
                  </p>
                </div>
              </motion.div>
              <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.2 }}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="bg-brand-accent/20 p-3 rounded-full">
                      <Target className="h-8 w-8 text-brand-accent" />
                    </div>
                    <h3 className="text-3xl font-display text-brand-text">Misi</h3>
                  </div>
                  <ul className="list-disc list-inside text-gray-700 space-y-2 leading-relaxed">
                    <li>Menyelenggarakan upacara keagamaan secara rutin.</li>
                    <li>Menjadi pusat pendidikan dan pelestarian budaya Hindu.</li>
                    <li>Membangun kerukunan internal dan eksternal umat.</li>
                    <li>Mengembangkan kegiatan sosial yang bermanfaat.</li>
                  </ul>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
        {/* Values Section */}
        <section className="py-20 md:py-28">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48 text-center">
            <motion.div {...fadeInProps}>
              <SectionHeading center>Nilai-Nilai Kami</SectionHeading>
            </motion.div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
              <motion.div {...fadeInProps}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full border border-stone-200/50 hover:shadow-xl transition-shadow duration-300">
                  <div className="bg-brand-accent/15 p-4 rounded-full w-fit mx-auto mb-4">
                    <Heart className="h-8 w-8 text-brand-accent" />
                  </div>
                  <h3 className="text-2xl font-display text-brand-accent mb-3">Bhakti (Devosi)</h3>
                  <p className="text-gray-700 leading-relaxed">Menumbuhkan rasa cinta dan pengabdian yang tulus kepada Ida Sang Hyang Widhi Wasa.</p>
                </div>
              </motion.div>
              <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.15 }}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full border border-stone-200/50 hover:shadow-xl transition-shadow duration-300">
                  <div className="bg-brand-accent/15 p-4 rounded-full w-fit mx-auto mb-4">
                    <HandHeart className="h-8 w-8 text-brand-accent" />
                  </div>
                  <h3 className="text-2xl font-display text-brand-accent mb-3">Sewa (Pelayanan)</h3>
                  <p className="text-gray-700 leading-relaxed">Mengabdi kepada sesama dan lingkungan sebagai wujud implementasi ajaran Dharma.</p>
                </div>
              </motion.div>
              <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.3 }}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full border border-stone-200/50 hover:shadow-xl transition-shadow duration-300">
                  <div className="bg-brand-accent/15 p-4 rounded-full w-fit mx-auto mb-4">
                    <Shield className="h-8 w-8 text-brand-accent" />
                  </div>
                  <h3 className="text-2xl font-display text-brand-accent mb-3">Satya (Kebenaran)</h3>
                  <p className="text-gray-700 leading-relaxed">Menjunjung tinggi kejujuran dan kebenaran dalam pikiran, perkataan, dan perbuatan.</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

      </main>
      <SiteFooter />
    </div>
  );
}
